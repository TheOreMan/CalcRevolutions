// Sync engine: local IndexedDB replica <-> Supabase central database.
//
// Rules (decided 2026-12-27): offline work always continues locally;
// sync happens on login, on reconnect and on demand; a conflict is
// never silently overwritten — it is stored locally and resolved by a
// human in the conflict UI. Server keeps every version in history.

import type { CalcDb } from "./db";
import { supabase } from "./supabaseClient";
import type { Period, Respondent } from "./domain/types";

/** Server copy kept locally while a conflict waits for resolution. */
export interface ConflictInfo {
  serverData: Respondent;
  serverRevision: number;
  serverUpdatedAt: string | null;
  serverDeleted: boolean;
}

/** A respondent as stored in IndexedDB: document + sync bookkeeping. */
export interface LocalRespondent extends Respondent {
  /** Server revision this local copy is based on; null = never synced. */
  baseRevision: number | null;
  /** Local changes not yet pushed. */
  dirty: boolean;
  /** Tombstone: deleted locally, deletion not yet (or already) synced. */
  deletedAt: string | null;
  lastSyncedAt: string | null;
  conflict: ConflictInfo | null;
}

export type SyncStatus = "synced" | "waiting" | "conflict" | "localOnly";

export function syncStatusOf(r: LocalRespondent, configured: boolean): SyncStatus {
  if (r.conflict) return "conflict";
  if (!configured || r.baseRevision === null) return "localOnly";
  return r.dirty ? "waiting" : "synced";
}

/** Strip sync bookkeeping before sending/storing the document itself. */
export function toServerData(r: LocalRespondent): Respondent {
  const { baseRevision: _b, dirty: _d, deletedAt: _del, lastSyncedAt: _s, conflict: _c, ...doc } = r;
  return doc;
}

export function asLocal(r: Respondent): LocalRespondent {
  return {
    ...r,
    baseRevision: null,
    dirty: true,
    deletedAt: null,
    lastSyncedAt: null,
    conflict: null,
  };
}

/** Shape of a row returned from the respondents table. */
export interface ServerRow {
  id: string;
  pseudonym: string | null;
  data: Respondent;
  revision: number;
  updated_at: string | null;
  deleted_at: string | null;
}

export type PullAction =
  | { kind: "insert"; record: LocalRespondent }
  | { kind: "overwrite"; record: LocalRespondent }
  | { kind: "keep-local" }
  | { kind: "conflict"; record: LocalRespondent }
  | { kind: "remove" };

/**
 * Decide what a pulled server row does to the local copy. Pure function,
 * unit-tested. Never discards dirty local work.
 */
export function decidePull(local: LocalRespondent | undefined, server: ServerRow): PullAction {
  const serverDeleted = server.deleted_at !== null;
  if (!local) {
    if (serverDeleted) return { kind: "keep-local" }; // tombstone for unknown id: nothing to do
    return {
      kind: "insert",
      record: {
        ...server.data,
        baseRevision: server.revision,
        dirty: false,
        deletedAt: null,
        lastSyncedAt: new Date().toISOString(),
        conflict: null,
      },
    };
  }
  const serverChanged = local.baseRevision === null || server.revision !== local.baseRevision;
  if (!serverChanged) return { kind: "keep-local" };
  if (!local.dirty && !local.conflict) {
    if (serverDeleted) return { kind: "remove" };
    return {
      kind: "overwrite",
      record: {
        ...server.data,
        baseRevision: server.revision,
        dirty: false,
        deletedAt: null,
        lastSyncedAt: new Date().toISOString(),
        conflict: null,
      },
    };
  }
  // Dirty local + changed server = conflict; keep both copies.
  return {
    kind: "conflict",
    record: {
      ...local,
      conflict: {
        serverData: server.data,
        serverRevision: server.revision,
        serverUpdatedAt: server.updated_at,
        serverDeleted,
      },
    },
  };
}

export interface MergeResult {
  merged: Respondent;
  /** Period uuids present in both copies with different content (mine kept). */
  differingPeriods: { uuid: string; mineName: string; theirsName: string }[];
}

/**
 * Merge two copies: union of periods by uuid. A period present in both
 * with different content keeps "mine" and is reported. General data
 * (id, dates, status...) comes from mine. Pure function, unit-tested.
 */
export function mergeRespondents(mine: Respondent, theirs: Respondent): MergeResult {
  const differing: MergeResult["differingPeriods"] = [];
  const mineByUuid = new Map(mine.periods.map((p) => [p.uuid, p]));
  const periods: Period[] = [...mine.periods];
  for (const tp of theirs.periods) {
    const mp = mineByUuid.get(tp.uuid);
    if (!mp) {
      periods.push(tp);
    } else if (JSON.stringify(mp) !== JSON.stringify(tp)) {
      differing.push({ uuid: tp.uuid, mineName: mp.name, theirsName: tp.name });
    }
  }
  periods.sort((a, b) => (a.from || "9999").localeCompare(b.from || "9999"));
  return {
    merged: { ...mine, periods, updatedAt: new Date().toISOString(), revision: mine.revision + 1 },
    differingPeriods: differing,
  };
}

// ------------------------------------------------------------ engine

export interface SyncReport {
  pulled: number;
  pushed: number;
  conflicts: number;
  errors: string[];
  at: string;
  /** True when sync could not reach the server (no internet). This is
   * a calm offline state, not an error: local work simply waits. */
  offline: boolean;
}

/**
 * Is this failure just "no network"? Browsers report it as a TypeError
 * ("Failed to fetch" in Chrome, "NetworkError…" in Firefox,
 * "Load failed" in Safari); supabase-js surfaces it in error.message.
 * Pure function, unit-tested.
 */
export function isNetworkError(err: unknown): boolean {
  const message =
    err instanceof Error ? err.message
    : typeof err === "string" ? err
    : (err as { message?: unknown } | null)?.message;
  if (typeof message !== "string") return false;
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet_disconnected|err_network/i.test(
    message,
  );
}

function emptyReport(): SyncReport {
  return { pulled: 0, pushed: 0, conflicts: 0, errors: [], at: "", offline: false };
}

/** Abort sync if the signed-in user changed since it started, so one
 * user's local records are never pushed under another account. */
async function sessionStill(expectedUserId: string): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id === expectedUserId;
}

async function pullAll(db: CalcDb, report: SyncReport): Promise<void> {
  if (!supabase) return;
  const { data, error } = await supabase
    .from("respondents")
    .select("id, pseudonym, data, revision, updated_at, deleted_at");
  if (error) {
    if (isNetworkError(error)) report.offline = true;
    else report.errors.push(`pull: ${error.message}`);
    return;
  }
  for (const row of (data ?? []) as ServerRow[]) {
    const local = await db.respondents.get(row.id);
    const action = decidePull(local, row);
    if (action.kind === "insert" || action.kind === "overwrite") {
      await db.respondents.put(action.record);
      report.pulled++;
    } else if (action.kind === "conflict") {
      await db.respondents.put(action.record);
      report.conflicts++;
    } else if (action.kind === "remove") {
      await db.respondents.delete(row.id);
      report.pulled++;
    }
  }
}

async function pushOne(db: CalcDb, r: LocalRespondent, report: SyncReport): Promise<void> {
  if (!supabase) return;
  const { data, error } = await supabase.rpc("push_respondent", {
    p_id: r.uuid,
    p_pseudonym: r.id || null,
    p_data: toServerData(r),
    p_base_revision: r.baseRevision ?? 0,
    p_deleted: r.deletedAt !== null,
  });
  if (error) {
    if (isNetworkError(error)) report.offline = true;
    else report.errors.push(`push ${r.id || r.uuid}: ${error.message}`);
    return;
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    report.errors.push(`push ${r.id || r.uuid}: empty response`);
    return;
  }
  if (row.status === "ok") {
    if (r.deletedAt !== null) {
      await db.respondents.delete(r.uuid); // tombstone acknowledged
    } else {
      await db.respondents.put({
        ...r,
        baseRevision: row.revision as number,
        dirty: false,
        lastSyncedAt: new Date().toISOString(),
        conflict: null,
      });
    }
    report.pushed++;
  } else {
    // Conflict: fetch the full server row (incl. tombstone flag) and
    // store both copies for the resolution UI.
    const { data: serverRows } = await supabase
      .from("respondents")
      .select("id, pseudonym, data, revision, updated_at, deleted_at")
      .eq("id", r.uuid);
    const server = (serverRows?.[0] ?? null) as ServerRow | null;
    await db.respondents.put({
      ...r,
      conflict: {
        serverData: (server?.data ?? row.server_data) as Respondent,
        serverRevision: row.revision as number,
        serverUpdatedAt: server?.updated_at ?? null,
        serverDeleted: server?.deleted_at != null,
      },
    });
    report.conflicts++;
  }
}

/**
 * Full sync: pull first (so conflicts surface before pushing), then
 * push every dirty record that is not already in conflict.
 * Researcher role is read-only: pass canWrite=false to only pull.
 */
export async function syncNow(
  db: CalcDb,
  canWrite: boolean,
  expectedUserId: string,
): Promise<SyncReport> {
  const report: SyncReport = { ...emptyReport(), at: new Date().toISOString() };
  if (!supabase) {
    report.errors.push("supabase-not-configured");
    return report;
  }
  try {
    if (!(await sessionStill(expectedUserId))) {
      report.errors.push("session-changed");
      return report;
    }
    await pullAll(db, report);
    if (canWrite && !report.offline) {
      const dirty = (await db.respondents.toArray()).filter((r) => r.dirty && !r.conflict);
      for (const r of dirty) {
        if (!(await sessionStill(expectedUserId))) {
          report.errors.push("session-changed");
          break;
        }
        await pushOne(db, r, report);
        if (report.offline) break; // network went away mid-sync; rest waits
      }
    }
  } catch (err) {
    // supabase-js usually returns errors, but a raw fetch rejection can
    // still escape; classify it the same way.
    if (isNetworkError(err)) report.offline = true;
    else report.errors.push(err instanceof Error ? err.message : String(err));
  }
  report.at = new Date().toISOString();
  return report;
}

export type ConflictChoice = "mine" | "theirs" | "merge";

/**
 * Resolve one conflict. "mine" force-pushes local data using the server
 * revision as base (server version stays in history). "theirs" discards
 * local changes. "merge" unions periods, then pushes like "mine".
 * Returns merge details when choice is "merge".
 */
export async function resolveConflict(
  db: CalcDb,
  uuid: string,
  choice: ConflictChoice,
  expectedUserId: string,
): Promise<{ ok: boolean; error?: string; merge?: MergeResult }> {
  if (!(await sessionStill(expectedUserId))) return { ok: false, error: "session-changed" };
  const local = await db.respondents.get(uuid);
  if (!local?.conflict) return { ok: false, error: "no-conflict" };
  const { serverData, serverRevision, serverDeleted } = local.conflict;

  if (choice === "theirs") {
    if (serverDeleted) {
      await db.respondents.delete(uuid);
    } else {
      await db.respondents.put({
        ...serverData,
        baseRevision: serverRevision,
        dirty: false,
        deletedAt: null,
        lastSyncedAt: new Date().toISOString(),
        conflict: null,
      });
    }
    return { ok: true };
  }

  let doc: Respondent = toServerData(local);
  let merge: MergeResult | undefined;
  if (choice === "merge") {
    merge = mergeRespondents(doc, serverData);
    doc = merge.merged;
  }
  const record: LocalRespondent = {
    ...doc,
    baseRevision: serverRevision, // force: base = current server revision
    dirty: true,
    deletedAt: choice === "mine" ? local.deletedAt : null,
    lastSyncedAt: local.lastSyncedAt,
    conflict: null,
  };
  await db.respondents.put(record);
  const report: SyncReport = emptyReport();
  await pushOne(db, record, report);
  if (report.offline) return { ok: false, error: "offline", merge };
  if (report.errors.length > 0) return { ok: false, error: report.errors.join("; "), merge };
  if (report.conflicts > 0) return { ok: false, error: "conflict-again", merge };
  return { ok: true, merge };
}
