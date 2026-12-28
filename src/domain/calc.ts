// Pure calculation module: no UI, no storage dependencies. Fully unit-tested.
//
// Method (documented, single primary kcal method):
//   kcal/week = MET-hours/day / 24 * BMR * 7
// BMR by Mifflin-St Jeor (default) or revised Harris-Benedict (Roza & Shizgal
// 1984, women's constant 447.593 — the old tool's 477.593 was wrong).
// Period days are counted directly from dates, inclusive both ends.
// A day type's share of an average day is daysPerWeek*weeksPerYear / 365.26.

import { subcategoryByCode } from "./catalog";
import type {
  BmrMethod,
  CategoryCode,
  DayType,
  Entry,
  Gender,
  Period,
  Respondent,
} from "./types";

export const WEEKS_PER_YEAR = 52.18;
export const DAYS_PER_YEAR = WEEKS_PER_YEAR * 7; // 365.26
export const WEEKS_PER_MONTH = DAYS_PER_YEAR / 12 / 7;

/** Parse a number accepting decimal comma or point; null when not a number. */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(/\s+/g, "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Inclusive day count from dates; 0 for missing/invalid/reversed dates. */
export function inclusiveDays(from: string, to: string): number {
  const a = parseIsoDate(from);
  const b = parseIsoDate(to);
  if (!a || !b) return 0;
  const diff = Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
  return diff > 0 ? diff : 0;
}

/**
 * Continuous age in years (fractional), matching the old tool's convention
 * so BMR/kcal stay comparable with legacy results. Edgars, 2026-12-28.
 */
export function ageAt(birthDate: string, onDate: string): number | null {
  const b = parseIsoDate(birthDate);
  const o = parseIsoDate(onDate);
  if (!b || !o) return null;
  return (o.getTime() - b.getTime()) / (365.25 * 86_400_000);
}

function midpointDate(from: string, to: string): string {
  const a = parseIsoDate(from);
  const b = parseIsoDate(to);
  if (!a || !b) return from || to;
  const mid = new Date((a.getTime() + b.getTime()) / 2);
  return mid.toISOString().slice(0, 10);
}

/** Basal metabolic rate, kcal/day. Null when inputs are missing/implausible. */
export function bmr(
  method: BmrMethod,
  gender: Gender,
  weightKg: number | null,
  heightCm: number | null,
  ageYears: number | null,
): number | null {
  if (!weightKg || !heightCm || ageYears === null || gender === "") return null;
  if (weightKg <= 0 || heightCm <= 0 || ageYears < 0) return null;
  if (method === "mifflin") {
    const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
    return gender === "male" ? base + 5 : base - 161;
  }
  // Revised Harris-Benedict (Roza & Shizgal 1984).
  return gender === "male"
    ? 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * ageYears
    : 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.33 * ageYears;
}

/**
 * Hours per day of this day type (e.g. per workday).
 * Uses the day type's actual volume for h/week and h/month, including
 * custom day types (the old tool silently used 7 for custom types).
 */
export function entryHoursPerDayTypeDay(entry: Entry, dayType: DayType): number {
  if (!Number.isFinite(entry.value) || entry.value < 0) return 0;
  switch (entry.unit) {
    case "min/day":
      return entry.value / 60;
    case "h/day":
      return entry.value;
    case "h/week":
      return dayType.daysPerWeek > 0 ? entry.value / dayType.daysPerWeek : 0;
    case "h/month":
      return dayType.daysPerWeek > 0
        ? entry.value / (dayType.daysPerWeek * WEEKS_PER_MONTH)
        : 0;
  }
}

export function entryMet(entry: Entry): number {
  if (!entry.subcategoryCode) return 0;
  return subcategoryByCode.get(entry.subcategoryCode)?.met ?? 0;
}

/** Total hours in one day of this day type (24h closure check). */
export function dayTypeHours(dayType: DayType): number {
  return dayType.entries.reduce(
    (sum, e) => sum + entryHoursPerDayTypeDay(e, dayType),
    0,
  );
}

/** Days of this type in an average year. */
export function dayTypeAnnualDays(dayType: DayType): number {
  return Math.max(0, dayType.daysPerWeek) * Math.max(0, dayType.weeksPerYear);
}

export interface CategoryTotals {
  categoryCode: CategoryCode;
  hoursPerDay: number;
  metHoursPerDay: number;
  metPerWeek: number;
  /** null when BMR cannot be computed (missing weight/height/birth date). */
  kcalPerWeek: number | null;
}

export interface PeriodAnalysis {
  periodUuid: string;
  periodDays: number;
  bmr: number | null;
  bmrMethod: BmrMethod;
  categories: CategoryTotals[];
  total: CategoryTotals;
}

const CATEGORY_CODES: CategoryCode[] = [
  "work", "sleep", "walk", "sport", "home", "self", "free",
];

export function analyzePeriod(
  respondent: Respondent,
  period: Period,
  method: BmrMethod = "mifflin",
): PeriodAnalysis {
  const age = ageAt(respondent.birthDate, midpointDate(period.from, period.to));
  const bmrValue = bmr(method, respondent.gender, period.weightKg, period.heightCm, age);

  const byCategory = new Map<CategoryCode, { hours: number; metHours: number }>();
  for (const code of CATEGORY_CODES) byCategory.set(code, { hours: 0, metHours: 0 });

  for (const dayType of period.dayTypes) {
    const share = dayTypeAnnualDays(dayType) / DAYS_PER_YEAR;
    if (share === 0) continue;
    for (const entry of dayType.entries) {
      const bucket = byCategory.get(entry.categoryCode);
      if (!bucket) continue;
      const h = entryHoursPerDayTypeDay(entry, dayType) * share;
      bucket.hours += h;
      bucket.metHours += h * entryMet(entry);
    }
  }

  const toTotals = (
    categoryCode: CategoryCode,
    hours: number,
    metHours: number,
  ): CategoryTotals => ({
    categoryCode,
    hoursPerDay: hours,
    metHoursPerDay: metHours,
    metPerWeek: metHours * 7,
    kcalPerWeek: bmrValue === null ? null : (metHours / 24) * bmrValue * 7,
  });

  const categories = CATEGORY_CODES.map((code) => {
    const b = byCategory.get(code)!;
    return toTotals(code, b.hours, b.metHours);
  });
  const totalHours = categories.reduce((s, c) => s + c.hoursPerDay, 0);
  const totalMetHours = categories.reduce((s, c) => s + c.metHoursPerDay, 0);

  return {
    periodUuid: period.uuid,
    periodDays: inclusiveDays(period.from, period.to),
    bmr: bmrValue,
    bmrMethod: method,
    categories,
    total: toTotals("free", totalHours, totalMetHours),
  };
}

export interface RangeAnalysis {
  categories: CategoryTotals[];
  total: CategoryTotals;
  /** Denominator days: interval length, or total period days for overall. */
  totalDays: number;
  /** Union of period days inside the range (overlaps counted once). */
  coveredDays: number;
  coveragePct: number;
  from: string;
  to: string;
}

function overlapDays(
  periodFrom: string, periodTo: string, from: string, to: string,
): number {
  const start = periodFrom > from ? periodFrom : from;
  const end = periodTo < to ? periodTo : to;
  return start <= end ? inclusiveDays(start, end) : 0;
}

/**
 * Weighted analysis over all periods (overall) or a date interval.
 * Each period contributes its per-day averages weighted by the number of
 * its days inside the range. Interval averages divide by the whole
 * interval length (gaps dilute, coverage % shows how much is covered);
 * overall averages divide by total covered period days. Empty input
 * yields zeros, never NaN. kcal is null if any contributing period
 * lacks a computable BMR.
 */
export function analyzeRange(
  respondent: Respondent,
  method: BmrMethod = "mifflin",
  from?: string,
  to?: string,
): RangeAnalysis {
  const dated = respondent.periods.filter(
    (p) => parseIsoDate(p.from) && parseIsoDate(p.to) && p.from <= p.to,
  );
  const rangeFrom = from ?? dated.reduce((m, p) => (p.from < m ? p.from : m), dated[0]?.from ?? "");
  const rangeTo = to ?? dated.reduce((m, p) => (p.to > m ? p.to : m), dated[0]?.to ?? "");
  const intervalDays = rangeFrom && rangeTo ? inclusiveDays(rangeFrom, rangeTo) : 0;

  const acc = new Map<CategoryCode, { hours: number; metHours: number; kcal: number }>();
  for (const code of CATEGORY_CODES) acc.set(code, { hours: 0, metHours: 0, kcal: 0 });
  let weightedDays = 0;
  let kcalKnown = true;
  const coveredIntervals: [string, string][] = [];

  for (const period of dated) {
    const days = overlapDays(period.from, period.to, rangeFrom, rangeTo);
    if (days === 0) continue;
    coveredIntervals.push([
      period.from > rangeFrom ? period.from : rangeFrom,
      period.to < rangeTo ? period.to : rangeTo,
    ]);
    const a = analyzePeriod(respondent, period, method);
    weightedDays += days;
    if (a.total.kcalPerWeek === null) kcalKnown = false;
    for (const c of a.categories) {
      const bucket = acc.get(c.categoryCode)!;
      bucket.hours += c.hoursPerDay * days;
      bucket.metHours += c.metHoursPerDay * days;
      bucket.kcal += (c.kcalPerWeek ?? 0) * days;
    }
  }

  // Union coverage (overlapping periods counted once).
  coveredIntervals.sort((a, b) => a[0].localeCompare(b[0]));
  let coveredDays = 0;
  let curStart = "";
  let curEnd = "";
  for (const [s, e] of coveredIntervals) {
    if (!curStart) { curStart = s; curEnd = e; }
    else if (s <= curEnd) { if (e > curEnd) curEnd = e; }
    else { coveredDays += inclusiveDays(curStart, curEnd); curStart = s; curEnd = e; }
  }
  if (curStart) coveredDays += inclusiveDays(curStart, curEnd);

  const isInterval = from !== undefined || to !== undefined;
  const denominator = isInterval ? intervalDays : weightedDays;
  const toTotals = (code: CategoryCode): CategoryTotals => {
    const b = acc.get(code)!;
    const hours = denominator > 0 ? b.hours / denominator : 0;
    const metHours = denominator > 0 ? b.metHours / denominator : 0;
    return {
      categoryCode: code,
      hoursPerDay: hours,
      metHoursPerDay: metHours,
      metPerWeek: metHours * 7,
      kcalPerWeek: kcalKnown && denominator > 0 ? b.kcal / denominator : null,
    };
  };
  const categories = CATEGORY_CODES.map(toTotals);
  const total: CategoryTotals = {
    categoryCode: "free",
    hoursPerDay: categories.reduce((s, c) => s + c.hoursPerDay, 0),
    metHoursPerDay: categories.reduce((s, c) => s + c.metHoursPerDay, 0),
    metPerWeek: categories.reduce((s, c) => s + c.metPerWeek, 0),
    kcalPerWeek: kcalKnown && denominator > 0
      ? categories.reduce((s, c) => s + (c.kcalPerWeek ?? 0), 0)
      : null,
  };
  return {
    categories,
    total,
    totalDays: denominator,
    coveredDays,
    coveragePct: intervalDays > 0 ? (coveredDays / intervalDays) * 100 : 0,
    from: rangeFrom,
    to: rangeTo,
  };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type WarningCode =
  | "missing-id"
  | "missing-gender"
  | "missing-birth-date"
  | "missing-survey-date"
  | "period-missing-dates"
  | "period-reversed-dates"
  | "period-after-survey"
  | "period-before-birth"
  | "period-overlap"
  | "period-gap"
  | "period-out-of-order"
  | "missing-weight"
  | "missing-height"
  | "height-looks-like-metres"
  | "volume-out-of-range"
  | "day-type-not-24h"
  | "category-without-subcategory"
  | "unknown-subcategory"
  | "negative-value"
  | "self-eval-missing";

export interface ValidationWarning {
  code: WarningCode;
  periodUuid?: string;
  dayTypeUuid?: string;
  detail?: string;
}

const CLOSURE_TOLERANCE_H = 0.25;

/**
 * Periods in chronological order by start date. Stable: periods with
 * the same start date keep their relative order, and undated periods
 * go last (also in their original relative order). Pure, unit-tested.
 */
export function sortPeriods(periods: Period[]): Period[] {
  return periods
    .map((period, index) => ({ period, index }))
    .sort((a, b) => {
      const aDated = parseIsoDate(a.period.from) !== null;
      const bDated = parseIsoDate(b.period.from) !== null;
      if (aDated && bDated) {
        const byDate = a.period.from.localeCompare(b.period.from);
        if (byDate !== 0) return byDate;
      } else if (aDated !== bDated) {
        return aDated ? -1 : 1;
      }
      return a.index - b.index;
    })
    .map(({ period }) => period);
}

/** True when dated periods are not already in chronological list order. */
export function periodsOutOfOrder(periods: Period[]): boolean {
  const dated = periods.filter(
    (p) => parseIsoDate(p.from) && parseIsoDate(p.to) && p.from <= p.to,
  );
  const sorted = sortPeriods(dated);
  return dated.some((p, i) => p.uuid !== sorted[i].uuid);
}

export function validateRespondent(r: Respondent): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];
  if (!r.id.trim()) warnings.push({ code: "missing-id" });
  if (r.gender === "") warnings.push({ code: "missing-gender" });
  if (!parseIsoDate(r.birthDate)) warnings.push({ code: "missing-birth-date" });
  if (!parseIsoDate(r.surveyDate)) warnings.push({ code: "missing-survey-date" });

  for (const period of r.periods) {
    const from = parseIsoDate(period.from);
    const to = parseIsoDate(period.to);
    if (!from || !to) {
      warnings.push({ code: "period-missing-dates", periodUuid: period.uuid });
    } else {
      if (to < from)
        warnings.push({ code: "period-reversed-dates", periodUuid: period.uuid });
      if (r.surveyDate && period.to > r.surveyDate)
        warnings.push({ code: "period-after-survey", periodUuid: period.uuid, detail: period.to });
      if (r.birthDate && period.from < r.birthDate)
        warnings.push({ code: "period-before-birth", periodUuid: period.uuid });
    }

    if (!period.weightKg) warnings.push({ code: "missing-weight", periodUuid: period.uuid });
    if (!period.heightCm) warnings.push({ code: "missing-height", periodUuid: period.uuid });
    else if (period.heightCm < 3)
      warnings.push({ code: "height-looks-like-metres", periodUuid: period.uuid });
    if (period.selfEval === null)
      warnings.push({ code: "self-eval-missing", periodUuid: period.uuid });

    for (const dayType of period.dayTypes) {
      if (
        dayType.daysPerWeek < 0 || dayType.daysPerWeek > 7 ||
        dayType.weeksPerYear < 0 || dayType.weeksPerYear > WEEKS_PER_YEAR
      ) {
        warnings.push({ code: "volume-out-of-range", periodUuid: period.uuid, dayTypeUuid: dayType.uuid });
      }
      const active = dayTypeAnnualDays(dayType) > 0;
      if (active) {
        const hours = dayTypeHours(dayType);
        if (Math.abs(hours - 24) > CLOSURE_TOLERANCE_H) {
          warnings.push({
            code: "day-type-not-24h",
            periodUuid: period.uuid,
            dayTypeUuid: dayType.uuid,
            detail: hours.toFixed(2),
          });
        }
      }
      for (const entry of dayType.entries) {
        if (entry.value < 0)
          warnings.push({ code: "negative-value", periodUuid: period.uuid, dayTypeUuid: dayType.uuid });
        if (entry.value > 0 && !entry.subcategoryCode && !entry.originalName)
          warnings.push({
            code: "category-without-subcategory",
            periodUuid: period.uuid,
            dayTypeUuid: dayType.uuid,
            detail: entry.categoryCode,
          });
        if (entry.originalName && !entry.subcategoryCode)
          warnings.push({
            code: "unknown-subcategory",
            periodUuid: period.uuid,
            dayTypeUuid: dayType.uuid,
            detail: entry.originalName,
          });
        if (entry.subcategoryCode && !subcategoryByCode.has(entry.subcategoryCode))
          warnings.push({
            code: "unknown-subcategory",
            periodUuid: period.uuid,
            dayTypeUuid: dayType.uuid,
            detail: entry.subcategoryCode,
          });
      }
    }
  }

  // Gap/overlap are judged on chronological order, not list order:
  // periods listed out of order are their own (cosmetic) warning and
  // must not produce false gaps/overlaps.
  const dated = r.periods.filter(
    (p) => parseIsoDate(p.from) && parseIsoDate(p.to) && p.from <= p.to,
  );
  const sorted = sortPeriods(dated);
  if (periodsOutOfOrder(r.periods)) {
    warnings.push({ code: "period-out-of-order" });
  }
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    if (cur.from <= prev.to) {
      warnings.push({ code: "period-overlap", periodUuid: cur.uuid });
    } else {
      const gapDays = inclusiveDays(prev.to, cur.from) - 2;
      if (gapDays > 0)
        warnings.push({ code: "period-gap", periodUuid: cur.uuid, detail: String(gapDays) });
    }
  }
  return warnings;
}

/** Rough completeness 0..1 for the respondent list. */
export function completeness(r: Respondent): number {
  let score = 0;
  let max = 0;
  const check = (ok: boolean) => { max++; if (ok) score++; };
  check(!!r.id.trim());
  check(r.gender !== "");
  check(!!parseIsoDate(r.birthDate));
  check(!!parseIsoDate(r.surveyDate));
  check(r.periods.length > 0);
  for (const p of r.periods) {
    check(!!parseIsoDate(p.from) && !!parseIsoDate(p.to));
    check(!!p.weightKg && !!p.heightCm);
    for (const dt of p.dayTypes) {
      if (dayTypeAnnualDays(dt) === 0) continue;
      check(Math.abs(dayTypeHours(dt) - 24) <= CLOSURE_TOLERANCE_H);
    }
  }
  return max === 0 ? 0 : score / max;
}
