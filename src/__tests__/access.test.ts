import { describe, expect, it } from "vitest";
import {
  canAccessData, canShowView, dbNameForOwner, localOwnerKey, showLoginScreen,
  type AccessState, type AppView,
} from "../access";
import { dbForOwner } from "../db";

const signedOut: AccessState = {
  configured: true, authReady: true, userId: null, recovery: false,
};
const signedIn: AccessState = { ...signedOut, userId: "user-a" };
const checking: AccessState = { ...signedOut, authReady: false, userId: "user-a" };
const localOnly: AccessState = {
  configured: false, authReady: true, userId: null, recovery: false,
};

const DATA_VIEWS: AppView[] = ["list", "editor", "analysis", "import", "conflicts"];

describe("access gating (0.4.5 privacy fix)", () => {
  it("signed out: no respondent data, login screen for data views", () => {
    expect(canAccessData(signedOut)).toBe(false);
    for (const view of [...DATA_VIEWS, "users", "account"] as AppView[]) {
      expect(canShowView(signedOut, view)).toBe(false);
      expect(showLoginScreen(signedOut, view)).toBe(true);
    }
  });

  it("signed out: help and version history stay public", () => {
    expect(canShowView(signedOut, "help")).toBe(true);
    expect(canShowView(signedOut, "versions")).toBe(true);
    expect(showLoginScreen(signedOut, "help")).toBe(false);
    expect(showLoginScreen(signedOut, "versions")).toBe(false);
  });

  it("while the session is being checked, data stays hidden", () => {
    expect(canAccessData(checking)).toBe(false);
    expect(showLoginScreen(checking, "list")).toBe(false); // "checking" card
    expect(localOwnerKey(checking)).toBeNull();
  });

  it("signed in (incl. offline with a persisted session): data accessible", () => {
    expect(canAccessData(signedIn)).toBe(true);
    for (const view of DATA_VIEWS) expect(canShowView(signedIn, view)).toBe(true);
    expect(showLoginScreen(signedIn, "list")).toBe(false);
  });

  it("password recovery reaches the account view only", () => {
    const recovery: AccessState = { ...signedOut, recovery: true };
    expect(canShowView(recovery, "account")).toBe(true);
    expect(canAccessData(recovery)).toBe(false);
    expect(canShowView(recovery, "list")).toBe(false);
  });

  it("local-only mode works without login, account/users unavailable", () => {
    expect(canAccessData(localOnly)).toBe(true);
    expect(showLoginScreen(localOnly, "list")).toBe(false);
    expect(canShowView(localOnly, "account")).toBe(false);
    expect(canShowView(localOnly, "users")).toBe(false);
    expect(localOwnerKey(localOnly)).toBe("local-only");
  });
});

describe("per-user local database isolation", () => {
  it("owner key is the user id, null when signed out", () => {
    expect(localOwnerKey(signedIn)).toBe("user-a");
    expect(localOwnerKey(signedOut)).toBeNull();
  });

  it("different users get different databases; same user the same", () => {
    expect(dbNameForOwner("user-a")).not.toBe(dbNameForOwner("user-b"));
    expect(dbForOwner("user-a").name).toBe(dbNameForOwner("user-a"));
    expect(dbForOwner("user-a")).toBe(dbForOwner("user-a"));
    expect(dbForOwner("user-b").name).not.toBe(dbForOwner("user-a").name);
    expect(dbForOwner("local-only").name).toBe("calcrevolutions-local-only");
  });

  it("owner keys are sanitised for the database name", () => {
    expect(dbNameForOwner("a/b c@d")).toBe("calcrevolutions-a_b_c_d");
  });
});
