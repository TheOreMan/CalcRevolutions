import { describe, expect, it } from "vitest";
import { HELP } from "../domain/help";
import { MET_TABLE_VERSION } from "../domain/catalog";

// The help page must stay complete in both languages and keep stating
// the exact calculation facts it documents.
describe("help page content", () => {
  it("has the same sections in lv and en, all non-empty", () => {
    expect(HELP.en.sections.length).toBe(HELP.lv.sections.length);
    expect(HELP.lv.sections.length).toBe(10);
    for (const lang of ["lv", "en"] as const) {
      expect(HELP[lang].title.length).toBeGreaterThan(0);
      for (const section of HELP[lang].sections) {
        expect(section.heading.length).toBeGreaterThan(0);
        const items =
          (section.paragraphs?.length ?? 0) +
          (section.bullets?.length ?? 0) +
          (section.formulas?.length ?? 0);
        expect(items).toBeGreaterThan(0);
      }
    }
  });

  it("documents the exact formulas and MET table version", () => {
    for (const lang of ["lv", "en"] as const) {
      const text = JSON.stringify(HELP[lang]);
      expect(text).toContain(MET_TABLE_VERSION);
      expect(text).toMatch(/365[.,]26/);
      expect(text).toMatch(/447[.,]593/);
      expect(text).toContain("kcal");
      expect(text).toContain("24");
    }
    const formulas = HELP.lv.sections.flatMap((s) => s.formulas ?? []);
    expect(formulas.some((f) => f.includes("kcal/nedēļā = MET stundas dienā / 24 × BMR × 7"))).toBe(true);
  });
});
