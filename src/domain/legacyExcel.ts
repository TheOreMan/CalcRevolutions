// Legacy CalcReloaded Excel import.
//
// Old export layout (presentation format, parsed by position):
//   row 0: "ID:" | <id> | "Dzimums:" | <gender>
//   row 1: "Dzimšanas datums:" | <date>
//   row 2: "Aptaujas datums:" | <date>
//   then 6-row period blocks:
//     header sentence, day-type names ("Darba dienas|1" ...),
//     category row (with "Apjoms" volume columns), subcategory row,
//     values row (text with units, e.g. "7.00 h/d"), blank row.
// Latvian and English exports are recognised; subcategory names are mapped
// through the catalogue in both languages. Unknown names are reported,
// never silently dropped or given 0 MET without a warning.

import { normalizeName, subcategoryByName } from "./catalog";
import { dayTypeHours, validateRespondent, type ValidationWarning } from "./calc";
import {
  newUuid,
  type CategoryCode,
  type DayType,
  type DayTypeKind,
  type Entry,
  type Period,
  type Respondent,
  type Unit,
} from "./types";

export interface ImportPreview {
  respondent: Respondent;
  sourceFileName: string;
  warnings: ValidationWarning[];
  unknownSubcategories: string[];
  duplicateId: boolean;
  stats: {
    periods: number;
    entries: number;
    /** Hours per active day type, for the 24h closure check. */
    dayTypeClosures: number[];
  };
}

const CATEGORY_BY_NAME = new Map<string, CategoryCode>([
  ["nodarbinātība", "work"], ["employment", "work"],
  ["miegs", "sleep"], ["sleep", "sleep"],
  ["pārvietošanās", "walk"], ["movement", "walk"],
  ["sports", "sport"],
  ["sadzīves aktivitātes", "home"], ["household activities", "home"],
  ["pašaprūpe", "self"], ["self-care", "self"],
  ["brīvais laiks", "free"], ["free time", "free"],
]);

const UNIT_BY_SUFFIX = new Map<string, Unit>([
  ["min/d", "min/day"],
  ["h/d", "h/day"],
  ["h/ned", "h/week"], ["h/w", "h/week"], ["h/week", "h/week"],
  ["h/mēn", "h/month"], ["h/m", "h/month"], ["h/month", "h/month"],
]);

function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

function cellDate(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = cellText(v);
  const m = /(\d{4}-\d{2}-\d{2})/.exec(s);
  return m ? m[1] : s;
}

function cellNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = cellText(v).replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

interface PeriodHeader {
  name: string;
  from: string;
  to: string;
  residence: string;
  weightKg: number | null;
  heightCm: number | null;
  selfEval: number | null;
}

function parsePeriodHeader(text: string): PeriodHeader | null {
  // Latvian: Periods "X" (no 1962-09-01 līdz 1967-06-15; ilgums: ...;
  //   dzīvesvieta: Rīga; masa: 65 kg, augums: 169 cm, sava fiziskā aktivitāte: 1)
  let m = /Periods\s*"([^"]*)"\s*\(no\s+(\d{4}-\d{2}-\d{2})\s+līdz\s+(\d{4}-\d{2}-\d{2});[^;]*;\s*dzīvesvieta:\s*([^;]+);\s*masa:\s*([\d.,]+)\s*kg,\s*augums:\s*([\d.,]+)\s*cm,\s*sava fiziskā aktivitāte:\s*([\d.,]+)\)/.exec(text);
  if (m) {
    return {
      name: m[1], from: m[2], to: m[3], residence: m[4].trim(),
      weightKg: cellNumber(m[5]), heightCm: cellNumber(m[6]), selfEval: cellNumber(m[7]),
    };
  }
  // English variant (best effort).
  m = /Period\s*"([^"]*)"\s*\(from\s+(\d{4}-\d{2}-\d{2})\s+to\s+(\d{4}-\d{2}-\d{2});[^;]*;\s*(?:residence|living place):\s*([^;]+);\s*(?:weight|mass):\s*([\d.,]+)\s*kg,\s*height:\s*([\d.,]+)\s*cm,[^:]*:\s*([\d.,]+)\)/i.exec(text);
  if (m) {
    return {
      name: m[1], from: m[2], to: m[3], residence: m[4].trim(),
      weightKg: cellNumber(m[5]), heightCm: cellNumber(m[6]), selfEval: cellNumber(m[7]),
    };
  }
  return null;
}

function dayTypeKind(typeSuffix: string, name: string): DayTypeKind {
  if (typeSuffix === "1") return "workdays";
  if (typeSuffix === "2") return "weekends";
  if (typeSuffix === "3") return "vacation";
  const n = normalizeName(name);
  if (n.includes("darba") || n.includes("workday")) return "workdays";
  if (n.includes("nogal") || n.includes("weekend") || n.includes("brīvdien")) return "weekends";
  if (n.includes("atvaļinājum") || n.includes("vacation")) return "vacation";
  return "custom";
}

export function parseLegacyRows(
  rows: unknown[][],
  sourceFileName: string,
  existingIds: string[] = [],
): ImportPreview {
  const get = (r: number, c: number): unknown => rows[r]?.[c];
  const text = (r: number, c: number): string => cellText(get(r, c));
  const maxCol = Math.max(0, ...rows.map((r) => r.length));

  // Locate the ID label (normally A1).
  let idRow = 0;
  let idCol = 0;
  outer: for (let r = 0; r < Math.min(10, rows.length); r++) {
    for (let c = 0; c < Math.min(10, maxCol); c++) {
      if (text(r, c).replace(/:$/, "").toUpperCase() === "ID") {
        idRow = r; idCol = c; break outer;
      }
    }
  }

  const id = text(idRow, idCol + 1);
  const genderText = normalizeName(text(idRow, idCol + 3));
  const gender =
    genderText === "sieviete" || genderText === "female" || genderText === "woman"
      ? "female"
      : genderText === "vīrietis" || genderText === "male" || genderText === "man"
        ? "male"
        : "";
  const birthDate = cellDate(get(idRow + 1, idCol + 1));
  const surveyDate = cellDate(get(idRow + 2, idCol + 1));

  const unknown = new Set<string>();
  const periods: Period[] = [];
  let entryCount = 0;
  const closures: number[] = [];

  for (let r = 0; r < rows.length; r++) {
    const headerText = text(r, 0);
    if (!/^Periods?\s*"/.test(headerText)) continue;
    const header = parsePeriodHeader(headerText);
    if (!header) continue;

    const dayTypeRow = r + 1;
    const categoryRow = r + 2;
    const subRow = r + 3;
    const valueRow = r + 4;

    const volumeCols: number[] = [];
    for (let c = 0; c < maxCol; c++) {
      const label = normalizeName(text(categoryRow, c));
      if (label === "apjoms" || label === "volume") volumeCols.push(c);
    }

    const dayTypes: DayType[] = [];
    volumeCols.forEach((ac, idx) => {
      const endCol = idx + 1 < volumeCols.length ? volumeCols[idx + 1] : maxCol;
      let dtName = "";
      for (let c = ac; c < endCol; c++) {
        if (text(dayTypeRow, c)) { dtName = text(dayTypeRow, c); break; }
      }
      const [namePart, typeSuffix = ""] = dtName.split("|").map((s) => s.trim());
      const kind = dayTypeKind(typeSuffix, namePart);
      const dayType: DayType = {
        uuid: newUuid(),
        kind,
        name: kind === "custom" ? namePart : "",
        daysPerWeek: cellNumber(get(valueRow, ac)) ?? 0,
        weeksPerYear: cellNumber(get(valueRow, ac + 1)) ?? 0,
        entries: [],
      };

      let currentCategory: CategoryCode | null = null;
      let lastEntry: Entry | null = null;
      for (let c = ac + 2; c < endCol; c++) {
        const catLabel = normalizeName(text(categoryRow, c));
        if (CATEGORY_BY_NAME.has(catLabel)) {
          currentCategory = CATEGORY_BY_NAME.get(catLabel)!;
        }
        const subName = text(subRow, c);
        const rawValue = text(valueRow, c);
        if (normalizeName(subName) === "komentārs" || normalizeName(subName) === "comment") {
          if (rawValue && lastEntry) lastEntry.comment = rawValue;
          continue;
        }
        if (!rawValue || !currentCategory) continue;
        const vm = /^([0-9]+(?:[.,][0-9]+)?)\s+(\S+)$/.exec(rawValue);
        if (!vm) continue;
        const unit = UNIT_BY_SUFFIX.get(vm[2].toLowerCase());
        if (!unit) continue;
        const value = cellNumber(vm[1]) ?? 0;

        let subcategoryCode: string | null = null;
        let originalName: string | undefined;
        if (subName) {
          const found = subcategoryByName.get(normalizeName(subName));
          if (found) subcategoryCode = found.code;
          else {
            originalName = subName;
            unknown.add(subName);
          }
        }
        const entry: Entry = {
          uuid: newUuid(),
          categoryCode: currentCategory,
          subcategoryCode,
          value,
          unit,
          comment: "",
          uncertain: false,
          ...(originalName ? { originalName } : {}),
        };
        dayType.entries.push(entry);
        lastEntry = entry;
        entryCount++;
      }

      if (dayType.daysPerWeek > 0 && dayType.weeksPerYear > 0) {
        closures.push(Math.round(dayTypeHours(dayType) * 1000) / 1000);
      }
      dayTypes.push(dayType);
    });

    periods.push({
      uuid: newUuid(),
      name: header.name,
      kind: "other",
      from: header.from,
      to: header.to,
      residence: header.residence,
      weightKg: header.weightKg,
      heightCm: header.heightCm,
      selfEval: header.selfEval,
      notes: "",
      dayTypes,
    });
  }

  const now = new Date().toISOString();
  const respondent: Respondent = {
    uuid: newUuid(),
    id,
    gender,
    birthDate,
    surveyDate,
    status: "draft",
    source: "legacy-excel",
    sourceFileName,
    revision: 1,
    createdAt: now,
    updatedAt: now,
    periods,
  };

  return {
    respondent,
    sourceFileName,
    warnings: validateRespondent(respondent),
    unknownSubcategories: [...unknown].sort(),
    duplicateId: !!id && existingIds.includes(id),
    stats: { periods: periods.length, entries: entryCount, dayTypeClosures: closures },
  };
}

export async function parseLegacyWorkbook(
  data: ArrayBuffer,
  sourceFileName: string,
  existingIds: string[] = [],
): Promise<ImportPreview> {
  const XLSX = await import("xlsx"); // lazy: keeps the main bundle small
  const wb = XLSX.read(data, { type: "array", cellDates: true });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: "",
  });
  return parseLegacyRows(rows, sourceFileName, existingIds);
}
