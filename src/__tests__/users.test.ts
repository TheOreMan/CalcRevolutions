import { describe, expect, it } from "vitest";
import { cleanDisplayName, decideRoleChange, isDisplayNameMissing, profileLabel, type UserProfile } from "../domain/users";

const admin: UserProfile = { id: "a1", email: "a@example.lv", role: "admin" };
const admin2: UserProfile = { id: "a2", email: "b@example.lv", role: "admin" };
const interviewer: UserProfile = { id: "i1", email: "c@example.lv", role: "interviewer" };
const researcher: UserProfile = { id: "r1", email: "d@example.lv", role: "researcher" };

describe("decideRoleChange", () => {
  it("blocks demoting the only admin (self)", () => {
    expect(decideRoleChange([admin, interviewer], "a1", "a1", "interviewer"))
      .toEqual({ allowed: false, reason: "last-admin" });
  });

  it("blocks demoting the only admin (by someone else)", () => {
    expect(decideRoleChange([admin, interviewer], "i1", "a1", "researcher"))
      .toEqual({ allowed: false, reason: "last-admin" });
  });

  it("allows self-demotion when another admin remains, without confirm", () => {
    expect(decideRoleChange([admin, admin2], "a1", "a1", "interviewer"))
      .toEqual({ allowed: true, needsConfirm: false });
  });

  it("requires confirm when demoting another admin", () => {
    expect(decideRoleChange([admin, admin2], "a1", "a2", "researcher"))
      .toEqual({ allowed: true, needsConfirm: true });
  });

  it("allows promoting interviewer/researcher without confirm", () => {
    expect(decideRoleChange([admin, interviewer], "a1", "i1", "admin"))
      .toEqual({ allowed: true, needsConfirm: false });
    expect(decideRoleChange([admin, researcher], "a1", "r1", "interviewer"))
      .toEqual({ allowed: true, needsConfirm: false });
  });

  it("rejects no-change and unknown user", () => {
    expect(decideRoleChange([admin], "a1", "a1", "admin"))
      .toEqual({ allowed: false, reason: "no-change" });
    expect(decideRoleChange([admin], "a1", "nope", "admin"))
      .toEqual({ allowed: false, reason: "unknown-user" });
  });
});

describe("display name helpers", () => {
  it("cleans whitespace and empties", () => {
    expect(cleanDisplayName("  Anna   Bērziņa ")).toBe("Anna Bērziņa");
    expect(cleanDisplayName("   ")).toBeNull();
    expect(cleanDisplayName(null)).toBeNull();
    expect(cleanDisplayName(undefined)).toBeNull();
  });
  it("label prefers name, falls back to email", () => {
    expect(profileLabel({ display_name: "Anna Bērziņa", email: "a@x.lv" })).toBe("Anna Bērziņa");
    expect(profileLabel({ display_name: null, email: "a@x.lv" })).toBe("a@x.lv");
    expect(profileLabel({ email: "a@x.lv" })).toBe("a@x.lv");
  });
  it("detects missing-migration errors only", () => {
    expect(isDisplayNameMissing({ message: "column profiles.display_name does not exist" })).toBe(true);
    expect(isDisplayNameMissing({ message: "Could not find the function public.set_display_name" })).toBe(true);
    expect(isDisplayNameMissing({ message: "permission denied" })).toBe(false);
    expect(isDisplayNameMissing(null)).toBe(false);
  });
});
