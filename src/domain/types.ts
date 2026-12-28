// Core data model. Data is stored by stable codes, never by display names,
// so the UI language can change at any time and export language can differ.

export type Language = "lv" | "en";
// Structure is ready for the other five legacy languages (it, es, fr, uk, vi):
// add them to Language, to i18n dictionaries and to subcategory names.

export type Gender = "female" | "male" | "";
export type RespondentStatus = "draft" | "complete" | "checked";
export type RespondentSource = "new" | "legacy-excel";

export type CategoryCode =
  | "work"
  | "sleep"
  | "walk"
  | "sport"
  | "home"
  | "self"
  | "free";

export type PeriodKind =
  | "studies"
  | "work"
  | "army"
  | "abroad"
  | "retirement"
  | "other";

export type DayTypeKind = "workdays" | "weekends" | "vacation" | "custom";

export type Unit = "min/day" | "h/day" | "h/week" | "h/month";

export type BmrMethod = "mifflin" | "harris";

export interface Subcategory {
  code: string;
  categoryCode: CategoryCode;
  met: number;
  names: Record<Language, string>;
}

export interface Entry {
  uuid: string;
  categoryCode: CategoryCode;
  /** null = time recorded on the category only; contributes 0 MET (warned). */
  subcategoryCode: string | null;
  value: number;
  unit: Unit;
  comment: string;
  uncertain: boolean;
  /** Original name when imported from legacy Excel and not recognised. */
  originalName?: string;
}

export interface DayType {
  uuid: string;
  kind: DayTypeKind;
  /** User-set display name for any kind; empty = translated default from i18n. */
  name: string;
  daysPerWeek: number;
  weeksPerYear: number;
  entries: Entry[];
}

export interface Period {
  uuid: string;
  name: string;
  kind: PeriodKind;
  /** ISO dates yyyy-mm-dd, inclusive both ends. */
  from: string;
  to: string;
  residence: string;
  weightKg: number | null;
  heightCm: number | null;
  selfEval: number | null;
  notes: string;
  dayTypes: DayType[];
}

export interface Respondent {
  /** Internal stable identity (sync/conflict handling in phase 2). */
  uuid: string;
  /** Pseudonymous research ID, e.g. RSU_001_XXXX. */
  id: string;
  gender: Gender;
  /** Exact birth date, ISO yyyy-mm-dd (decision 2026-12-27). */
  birthDate: string;
  surveyDate: string;
  status: RespondentStatus;
  source: RespondentSource;
  /** Source file name for legacy imports. */
  sourceFileName?: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  periods: Period[];
}

export function newUuid(): string {
  return crypto.randomUUID();
}

/**
 * Duplicate a day type (volume + all entries, fresh uuids). The copy
 * becomes a custom type named "<display name> (<copy suffix>)" so two
 * variants of e.g. workdays can be described separately.
 */
export function duplicateDayType(
  dayType: DayType,
  displayName: string,
  copySuffix: string,
): DayType {
  const copy: DayType = JSON.parse(JSON.stringify(dayType));
  copy.uuid = newUuid();
  copy.kind = "custom";
  copy.name = `${displayName} (${copySuffix})`;
  for (const e of copy.entries) e.uuid = newUuid();
  return copy;
}

export function emptyDayTypes(): DayType[] {
  return [
    { uuid: newUuid(), kind: "workdays", name: "", daysPerWeek: 5, weeksPerYear: 48.18, entries: [] },
    { uuid: newUuid(), kind: "weekends", name: "", daysPerWeek: 2, weeksPerYear: 48.18, entries: [] },
    { uuid: newUuid(), kind: "vacation", name: "", daysPerWeek: 7, weeksPerYear: 4, entries: [] },
  ];
}

export function emptyPeriod(): Period {
  return {
    uuid: newUuid(),
    name: "",
    kind: "other",
    from: "",
    to: "",
    residence: "",
    weightKg: null,
    heightCm: null,
    selfEval: null,
    notes: "",
    dayTypes: emptyDayTypes(),
  };
}

export function emptyRespondent(): Respondent {
  const now = new Date().toISOString();
  return {
    uuid: newUuid(),
    id: "",
    gender: "",
    birthDate: "",
    surveyDate: new Date().toISOString().slice(0, 10),
    status: "draft",
    source: "new",
    revision: 1,
    createdAt: now,
    updatedAt: now,
    periods: [emptyPeriod()],
  };
}
