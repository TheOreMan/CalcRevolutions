// Access gating (0.4.5 privacy fix).
//
// When Supabase is configured, respondent data is only accessible with
// a signed-in session. Help and version history stay public; the
// account view is reachable during password recovery (which itself is
// a session). Local-only mode (no Supabase config, development) keeps
// working without login and is labelled as such in the UI.
//
// Pure functions, unit-tested in src/__tests__/access.test.ts.

export type AppView =
  | "list" | "editor" | "analysis" | "import" | "conflicts"
  | "versions" | "users" | "account" | "help";

export interface AccessState {
  /** Supabase configured (real deployment) vs local-only dev mode. */
  configured: boolean;
  /** False until the initial session lookup has resolved. While false,
   * no respondent data may be shown (avoids a flash of the previous
   * user's data before we know who, if anyone, is signed in). */
  authReady: boolean;
  /** Signed-in user id, or null when signed out / session expired. */
  userId: string | null;
  /** Password-recovery link opened (recovery session). */
  recovery: boolean;
}

const PUBLIC_VIEWS: ReadonlySet<AppView> = new Set(["help", "versions"]);

/** May respondent data (list/editor/analysis/import/conflicts) be
 * loaded and shown at all? */
export function canAccessData(state: AccessState): boolean {
  if (!state.configured) return true; // local-only mode
  return state.authReady && state.userId !== null;
}

/** Is this view allowed in the current access state? Admin/account
 * role checks happen on top of this in the UI. */
export function canShowView(state: AccessState, view: AppView): boolean {
  if (PUBLIC_VIEWS.has(view)) return true;
  if (view === "account") {
    if (!state.configured) return false;
    return state.recovery || (state.authReady && state.userId !== null);
  }
  if (view === "users") {
    return state.configured && state.authReady && state.userId !== null;
  }
  return canAccessData(state);
}

/** Show the login screen instead of the requested view? */
export function showLoginScreen(state: AccessState, view: AppView): boolean {
  if (!state.configured) return false;
  if (!state.authReady) return false; // show "checking session" instead
  return !canShowView(state, view);
}

/**
 * Local database owner key: the signed-in user's id, a fixed key in
 * local-only mode, or null when data must stay locked (configured but
 * signed out / session not yet known). Each owner gets a separate
 * IndexedDB database, so one user's local respondents — including
 * unsynced work — are never shown to or synced under another account
 * on the same browser.
 */
export function localOwnerKey(state: AccessState): string | null {
  if (!state.configured) return "local-only";
  if (!state.authReady || state.userId === null) return null;
  return state.userId;
}

/** IndexedDB database name for an owner key. Sanitised so any user id
 * shape is safe; distinct owners always get distinct names. */
export function dbNameForOwner(ownerKey: string): string {
  const safe = ownerKey.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `calcrevolutions-${safe}`;
}
