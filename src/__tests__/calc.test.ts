import { describe, expect, it } from "vitest";
import {
  analyzePeriod,
  bmr,
  dayTypeHours,
  entryHoursPerDayTypeDay,
  inclusiveDays,
  parseDecimal,
  validateRespondent,
} from "../domain/calc";
import {
  emptyDayTypes,
  emptyPeriod,
  emptyRespondent,
  newUuid,
  type DayType,
  type Entry,
  type Respondent,
} from "../domain/types";

function entry(partial: Partial<Entry>): Entry {
  return {
    uuid: newUuid(),
    categoryCode: "sport",
    subcategoryCode: "sub_sport_002", // Basketball, 8 MET
    value: 0,
    unit: "h/day",
    comment: "",
    uncertain: false,
    ...partial,
  };
}

function respondentWith(period = emptyPeriod()): Respondent {
  const r = emptyRespondent();
  r.id = "TEST_001";
  r.gender = "male";
  r.birthDate = "1980-01-01";
  r.surveyDate = "2026-12-27";
  r.periods = [period];
  return r;
}

describe("parseDecimal", () => {
  it("accepts decimal comma and point", () => {
    expect(parseDecimal("1,5")).toBe(1.5);
    expect(parseDecimal("1.5")).toBe(1.5);
    expect(parseDecimal(" 2,25 ")).toBe(2.25);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
  });
});

describe("inclusiveDays", () => {
  it("counts both ends directly from dates", () => {
    expect(inclusiveDays("2020-01-01", "2020-12-31")).toBe(366); // leap year
    expect(inclusiveDays("2021-01-01", "2021-01-31")).toBe(31);
    expect(inclusiveDays("2021-01-01", "2021-01-01")).toBe(1);
    expect(inclusiveDays("", "")).toBe(0);
    expect(inclusiveDays("2021-02-01", "2021-01-01")).toBe(0);
  });
});

describe("entry conversion uses actual day-type volume", () => {
  const custom: DayType = {
    uuid: newUuid(), kind: "custom", name: "Maiņas",
    daysPerWeek: 3, weeksPerYear: 40, entries: [],
  };
  it("h/week on a custom 3-day type is not divided by 7", () => {
    expect(entryHoursPerDayTypeDay(entry({ value: 6, unit: "h/week" }), custom)).toBe(2);
  });
  it("h/month uses daysPerWeek * weeksPerMonth", () => {
    const h = entryHoursPerDayTypeDay(entry({ value: 13.045, unit: "h/month" }), custom);
    expect(h).toBeCloseTo(1, 2);
  });
  it("min/day and h/day", () => {
    expect(entryHoursPerDayTypeDay(entry({ value: 90, unit: "min/day" }), custom)).toBe(1.5);
    expect(entryHoursPerDayTypeDay(entry({ value: 2, unit: "h/day" }), custom)).toBe(2);
  });
  it("zero volume does not produce NaN/Infinity", () => {
    const zero = { ...custom, daysPerWeek: 0 };
    expect(entryHoursPerDayTypeDay(entry({ value: 6, unit: "h/week" }), zero)).toBe(0);
  });
});

describe("BMR", () => {
  it("Mifflin-St Jeor", () => {
    expect(bmr("mifflin", "male", 80, 175, 40)).toBeCloseTo(1698.75, 2);
    expect(bmr("mifflin", "female", 60, 165, 60)).toBeCloseTo(1170.25, 2);
  });
  it("Harris-Benedict with corrected women's constant 447.593", () => {
    // Old tool used 477.593 and got ~1284 for this case.
    expect(bmr("harris", "female", 60, 165, 60)).toBeCloseTo(1253.78, 1);
    expect(bmr("harris", "male", 80, 175, 40)).toBeCloseTo(1772.87, 1);
  });
  it("missing inputs give null, not NaN", () => {
    expect(bmr("mifflin", "male", null, 175, 40)).toBeNull();
    expect(bmr("mifflin", "", 80, 175, 40)).toBeNull();
  });
});

describe("analyzePeriod", () => {
  it("weights day types and computes MET/kcal per week", () => {
    const period = emptyPeriod();
    period.from = "2020-01-01";
    period.to = "2020-12-31";
    period.weightKg = 80;
    period.heightCm = 175;
    period.dayTypes = emptyDayTypes();
    // Basketball 2 h/week on workdays (5 d/wk, 48.18 wk/yr), sleep 8 h/day everywhere.
    period.dayTypes[0].entries.push(entry({ value: 2, unit: "h/week" }));
    for (const dt of period.dayTypes) {
      dt.entries.push(entry({
        categoryCode: "sleep", subcategoryCode: "sub_sleep_000",
        value: 8, unit: "h/day",
      }));
    }
    const r = respondentWith(period);
    const a = analyzePeriod(r, period, "mifflin");
    expect(a.periodDays).toBe(366);
    const sport = a.categories.find((c) => c.categoryCode === "sport")!;
    // 0.4 h/workday * (5*48.18)/365.26 share
    expect(sport.hoursPerDay).toBeCloseTo(0.4 * (240.9 / 365.26), 4);
    expect(sport.metPerWeek).toBeCloseTo(sport.hoursPerDay * 8 * 7, 4);
    expect(sport.kcalPerWeek).toBeCloseTo((sport.metHoursPerDay / 24) * a.bmr! * 7, 4);
    const sleep = a.categories.find((c) => c.categoryCode === "sleep")!;
    expect(sleep.hoursPerDay).toBeCloseTo(8, 3); // volumes cover the full year
    expect(a.total.hoursPerDay).toBeCloseTo(
      a.categories.reduce((s, c) => s + c.hoursPerDay, 0), 6,
    );
    expect(Number.isNaN(a.total.metPerWeek)).toBe(false);
  });

  it("empty period yields zeros, never NaN", () => {
    const period = emptyPeriod();
    const a = analyzePeriod(respondentWith(period), period);
    expect(a.periodDays).toBe(0);
    expect(a.total.hoursPerDay).toBe(0);
    expect(a.total.metPerWeek).toBe(0);
    expect(a.total.kcalPerWeek).toBeNull(); // no weight/height
    for (const c of a.categories) {
      expect(Number.isNaN(c.hoursPerDay)).toBe(false);
      expect(Number.isNaN(c.metPerWeek)).toBe(false);
    }
  });

  it("category without subcategory gives time but 0 MET", () => {
    const period = emptyPeriod();
    period.from = "2020-01-01"; period.to = "2020-12-31";
    period.weightKg = 80; period.heightCm = 175;
    period.dayTypes[0].entries.push(entry({
      categoryCode: "work", subcategoryCode: null, value: 8, unit: "h/day",
    }));
    const a = analyzePeriod(respondentWith(period), period);
    const work = a.categories.find((c) => c.categoryCode === "work")!;
    expect(work.hoursPerDay).toBeGreaterThan(0);
    expect(work.metPerWeek).toBe(0);
    expect(work.kcalPerWeek).toBe(0);
  });
});

describe("24h closure and validation", () => {
  it("dayTypeHours sums converted entries", () => {
    const dt = emptyDayTypes()[0];
    dt.entries.push(entry({ value: 8, unit: "h/day" }));
    dt.entries.push(entry({ value: 960, unit: "min/day" }));
    expect(dayTypeHours(dt)).toBe(24);
  });

  it("warns about the old tool's silent failure modes", () => {
    const p1 = emptyPeriod();
    p1.name = "A"; p1.from = "2000-01-01"; p1.to = "2010-12-31";
    // no weight/height/selfEval; work without subcategory; day type not 24h
    p1.dayTypes[0].entries.push(entry({
      categoryCode: "work", subcategoryCode: null, value: 8, unit: "h/day",
    }));
    p1.dayTypes[0].entries.push(entry({
      categoryCode: "sport", subcategoryCode: null,
      originalName: "Peldēšana", value: 1, unit: "h/day",
    }));
    const p2 = emptyPeriod();
    p2.name = "B"; p2.from = "2005-01-01"; p2.to = "2030-01-01"; // overlap + after survey
    p2.weightKg = 70; p2.heightCm = 1.75; p2.selfEval = 5; // height in metres
    p2.dayTypes[0].daysPerWeek = 9; // volume out of range
    const r = respondentWith(p1);
    r.periods = [p1, p2];
    const codes = validateRespondent(r).map((w) => w.code);
    expect(codes).toContain("category-without-subcategory");
    expect(codes).toContain("unknown-subcategory");
    expect(codes).toContain("day-type-not-24h");
    expect(codes).toContain("missing-weight");
    expect(codes).toContain("missing-height");
    expect(codes).toContain("height-looks-like-metres");
    expect(codes).toContain("period-overlap");
    expect(codes).toContain("period-after-survey");
    expect(codes).toContain("volume-out-of-range");
    expect(codes).toContain("self-eval-missing");
  });

  it("warns about gaps and out-of-order periods", () => {
    const p1 = emptyPeriod();
    p1.from = "2010-01-01"; p1.to = "2015-12-31";
    p1.weightKg = 70; p1.heightCm = 170; p1.selfEval = 5;
    const p2 = emptyPeriod();
    p2.from = "2000-01-01"; p2.to = "2005-12-31";
    p2.weightKg = 70; p2.heightCm = 170; p2.selfEval = 5;
    const r = respondentWith(p1);
    r.periods = [p1, p2];
    const codes = validateRespondent(r).map((w) => w.code);
    expect(codes).toContain("period-out-of-order");
  });
});
