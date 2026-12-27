// Sync engine: local IndexedDB replica <-> Supabase central database.
//
// Rules (decided 2026-12-27): offline work always continues locally;
// sync happens on login, on reconnect and on demand; a conflict is
// never silently overwritten — it is stored locally and resolved by a
// human in the conflict UI. Server keeps every version in history.

import { db } from "./db";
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
}

async function pullAll(report: SyncReport): Promise<void> {
  if (!supabase) return;
  const { data, error } = await supabase
    .from("respondents")
    .select("id, pseudonym, data, revision, updated_at, deleted_at");
  if (error) {
    report.errors.push(`pull: ${error.message}`);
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

async function pushOne(r: LocalRespondent, report: SyncReport): Promise<void> {
  if (!supabase) return;
  const { data, error } = await supabase.rpc("push_respondent", {
    p_id: r.uuid,
    p_pseudonym: r.id || null,
    p_data: toServerData(r),
    p_base_revision: r.baseRevision ?? 0,
    p_deleted: r.deletedAt !== null,
  });
  if (error) {
    report.errors.push(`push ${r.id || r.uuid}: ${error.message}`);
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
export async function syncNow(canWrite: boolean): Promise<SyncReport> {
  const report: SyncReport = { pulled: 0, pushed: 0, conflicts: 0, errors: [], at: new Date().toISOString() };
  if (!supabase) {
    report.errors.push("supabase-not-configured");
    return report;
  }
  await pullAll(report);
  if (canWrite) {
    const dirty = (await db.respondents.toArray()).filter((r) => r.dirty && !r.conflict);
    for (const r of dirty) await pushOne(r, report);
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
  uuid: string,
  choice: ConflictChoice,
): Promise<{ ok: boolean; error?: string; merge?: MergeResult }> {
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
  const report: SyncReport = { pulled: 0, pushed: 0, conflicts: 0, errors: [], at: "" };
  await pushOne(record, report);
  if (report.errors.length > 0) return { ok: false, error: report.errors.join("; "), merge };
  if (report.conflicts > 0) return { ok: false, error: "conflict-again", merge };
  return { ok: true, merge };
}
