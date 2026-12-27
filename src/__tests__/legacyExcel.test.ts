import { describe, expect, it } from "vitest";
import { parseLegacyRows } from "../domain/legacyExcel";

// Synthetic fixture in the old export layout (invented data only).
function syntheticRows(): unknown[][] {
  const rows: unknown[][] = [];
  rows.push(["ID:", "TEST_001", "Dzimums:", "Sieviete"]);
  rows.push(["Dzimšanas datums:", "1950-01-01"]);
  rows.push(["Aptaujas datums:", "2020-06-09"]);
  // Period block (6 rows): header, day types, categories, subcategories, values, blank
  rows.push([
    'Periods "Darbs" (no 1970-01-01 līdz 1979-12-31; ilgums: 9 gadi, 11 mēneši, 29 dienas; dzīvesvieta: Rīga; masa: 65 kg, augums: 169 cm, sava fiziskā aktivitāte: 5)',
  ]);
  rows.push([
    "", "", "Darba dienas|1", "", "", "", "", "", "",
    "Nedēļas nogales|2", "", "", "",
    "Atvaļinājums|3", "", "",
  ]);
  rows.push([
    "Apjoms", "", "Nodarbinātība", "", "Miegs", "Sports", "", "Brīvais laiks", "",
    "Apjoms", "", "Miegs", "Brīvais laiks",
    "Apjoms", "", "Miegs",
  ]);
  rows.push([
    "Dienas nedēļā", "Nedēļas gadā",
    "Izglītība, pedagoģija un bibliotēkzinātne (pedagogi, bibliotekāri)", "Komentārs",
    "Miegs", "Basketbols", "Komentārs", "Citur neminēti atpūtas veidi 1", "Komentārs",
    "Dienas nedēļā", "Nedēļas gadā", "Miegs", "Lasīšana",
    "Dienas nedēļā", "Nedēļas gadā", "Miegs",
  ]);
  rows.push([
    5, 48.18, "8.00 h/d", "skola", "8.00 h/d", "2.00 h/ned", "", "7.60 h/d", "",
    2, 48.18, "9.00 h/d", "60.00 min/d",
    7, 4, "9.00 h/d",
  ]);
  rows.push([]);
  // Second period: unknown subcategory + category without subcategory
  rows.push([
    'Periods "Pensija" (no 1980-01-01 līdz 1990-12-31; ilgums: 10 gadi, 11 mēneši, 30 dienas; dzīvesvieta: Lauki; masa: 70 kg, augums: 168 cm, sava fiziskā aktivitāte: 1)',
  ]);
  rows.push(["", "", "Darba dienas|1", "", "", ""]);
  rows.push(["Apjoms", "", "Sports", "", "Brīvais laiks", ""]);
  rows.push([
    "Dienas nedēļā", "Nedēļas gadā", "Peldēšana", "Komentārs", "", "Komentārs",
  ]);
  rows.push([7, 52.18, "1.00 h/d", "", "2.00 h/d", ""]);
  rows.push([]);
  return rows;
}

describe("parseLegacyRows", () => {
  it("parses general data, periods, day types and entries", () => {
    const preview = parseLegacyRows(syntheticRows(), "synthetic.xlsx");
    const r = preview.respondent;
    expect(r.id).toBe("TEST_001");
    expect(r.gender).toBe("female");
    expect(r.birthDate).toBe("1950-01-01");
    expect(r.surveyDate).toBe("2020-06-09");
    expect(r.source).toBe("legacy-excel");
    expect(preview.stats.periods).toBe(2);

    const p = r.periods[0];
    expect(p.name).toBe("Darbs");
    expect(p.from).toBe("1970-01-01");
    expect(p.to).toBe("1979-12-31");
    expect(p.residence).toBe("Rīga");
    expect(p.weightKg).toBe(65);
    expect(p.heightCm).toBe(169);
    expect(p.selfEval).toBe(5);
    expect(p.dayTypes.map((d) => d.kind)).toEqual(["workdays", "weekends", "vacation"]);
    expect(p.dayTypes[0].daysPerWeek).toBe(5);
    expect(p.dayTypes[0].weeksPerYear).toBe(48.18);
    expect(p.dayTypes[2].daysPerWeek).toBe(7);
    expect(p.dayTypes[2].weeksPerYear).toBe(4);

    const work = p.dayTypes[0].entries.find((e) => e.categoryCode === "work")!;
    expect(work.subcategoryCode).toBe("sub_work_007");
    expect(work.value).toBe(8);
    expect(work.unit).toBe("h/day");
    expect(work.comment).toBe("skola");

    const basket = p.dayTypes[0].entries.find((e) => e.categoryCode === "sport")!;
    expect(basket.subcategoryCode).toBe("sub_sport_002");
    expect(basket.unit).toBe("h/week");

    // Workday closure: 8 + 8 + 2/5 + 7.6 = 24.0
    expect(preview.stats.dayTypeClosures[0]).toBeCloseTo(24, 3);
  });

  it("reports unknown subcategories and category-only entries", () => {
    const preview = parseLegacyRows(syntheticRows(), "synthetic.xlsx");
    expect(preview.unknownSubcategories).toContain("Peldēšana");
    const codes = preview.warnings.map((w) => w.code);
    expect(codes).toContain("unknown-subcategory");
    expect(codes).toContain("category-without-subcategory");
    const unknown = preview.respondent.periods[1].dayTypes[0].entries
      .find((e) => e.originalName === "Peldēšana")!;
    expect(unknown.subcategoryCode).toBeNull();
  });

  it("detects duplicate IDs", () => {
    const preview = parseLegacyRows(syntheticRows(), "synthetic.xlsx", ["TEST_001"]);
    expect(preview.duplicateId).toBe(true);
    const fresh = parseLegacyRows(syntheticRows(), "synthetic.xlsx", ["OTHER"]);
    expect(fresh.duplicateId).toBe(false);
  });
});
