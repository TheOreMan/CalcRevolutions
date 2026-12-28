import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHANGELOG } from "../domain/changelog";
import { APP_VERSION } from "../domain/version";

// Keeps the four version records in sync: CHANGELOG.md (source of truth),
// the embedded src/domain/changelog.ts, APP_VERSION and package.json.
// Tests run from the repo root (npm test), so paths are relative to cwd.
describe("version records stay in sync", () => {
  const changelogMd = readFileSync("CHANGELOG.md", "utf8");
  const headings = [...changelogMd.matchAll(/^## \[(\d+\.\d+\.\d+)\] — (\d{4}-\d{2}-\d{2})$/gm)]
    .map((m) => ({ version: m[1], date: m[2] }));

  it("CHANGELOG.md has at least one version heading", () => {
    expect(headings.length).toBeGreaterThan(0);
  });

  it("embedded changelog matches CHANGELOG.md versions and dates, newest first", () => {
    expect(CHANGELOG.map(({ version, date }) => ({ version, date }))).toEqual(headings);
  });

  it("APP_VERSION and package.json equal the latest changelog entry", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
    expect(APP_VERSION).toBe(headings[0].version);
    expect(pkg.version).toBe(headings[0].version);
  });

  it("every entry has lv and en items", () => {
    for (const entry of CHANGELOG) {
      expect(entry.items.lv.length).toBeGreaterThan(0);
      expect(entry.items.en.length).toBe(entry.items.lv.length);
    }
  });
});
