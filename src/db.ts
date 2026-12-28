import Dexie, { type Table } from "dexie";
import { dbNameForOwner } from "./access";
import type { LocalRespondent } from "./sync";

// Local IndexedDB replica, namespaced per signed-in user (0.4.5
// privacy fix): each account gets its own database
// (calcrevolutions-<user-id>), so after signing out the data is locked
// behind login, a different user on the same browser never sees or
// syncs the previous user's local respondents, and unsynced work is
// still there when the same user signs back in. Local-only mode uses
// calcrevolutions-local-only.
//
// Schema: phase 1 stored plain respondents; phase 2 adds sync
// bookkeeping (baseRevision / dirty / deletedAt / conflict). The
// version-2 upgrade backfills those fields so existing local
// respondents are kept and simply start out as "never synced".
export class CalcDb extends Dexie {
  respondents!: Table<LocalRespondent, string>;
  constructor(name: string) {
    super(name);
    this.version(1).stores({
      respondents: "uuid, id, status, updatedAt",
    });
    this.version(2)
      .stores({
        respondents: "uuid, id, status, updatedAt",
      })
      .upgrade(async (tx) => {
        await tx
          .table("respondents")
          .toCollection()
          .modify((r: Record<string, unknown>) => {
            r.baseRevision = r.baseRevision ?? null;
            r.dirty = r.dirty ?? true;
            r.deletedAt = r.deletedAt ?? null;
            r.lastSyncedAt = r.lastSyncedAt ?? null;
            r.conflict = r.conflict ?? null;
          });
      });
  }
}

const cache = new Map<string, CalcDb>();

/** Database for one owner key (see access.ts localOwnerKey). */
export function dbForOwner(ownerKey: string): CalcDb {
  let existing = cache.get(ownerKey);
  if (!existing) {
    existing = new CalcDb(dbNameForOwner(ownerKey));
    cache.set(ownerKey, existing);
  }
  return existing;
}

// Pre-0.4.5 the app used one shared database named "calcrevolutions"
// with no owner. On the first sign-in after the upgrade its records
// are moved into that user's database (records already present there
// win) and the shared copy is cleared, so the data is preserved for
// the person who was using this browser but never exposed again.
// Note: respondents are shared between interviewers on the server by
// design, so synced records would be pulled back anyway; this mainly
// preserves unsynced local work.
const LEGACY_CLAIMED_KEY = "calcrevolutions.legacyDbClaimedBy";

export async function claimLegacyDb(ownerKey: string): Promise<number> {
  try {
    if (localStorage.getItem(LEGACY_CLAIMED_KEY)) return 0;
  } catch {
    return 0;
  }
  const legacy = new CalcDb("calcrevolutions");
  try {
    const records = await legacy.respondents.toArray();
    if (records.length > 0) {
      const target = dbForOwner(ownerKey);
      for (const record of records) {
        const existing = await target.respondents.get(record.uuid);
        if (!existing) await target.respondents.put(record);
      }
      await legacy.respondents.clear();
    }
    try {
      localStorage.setItem(LEGACY_CLAIMED_KEY, ownerKey);
    } catch {
      // storage unavailable; records were still moved and cleared
    }
    return records.length;
  } catch {
    return 0;
  } finally {
    legacy.close();
  }
}
