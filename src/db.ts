import Dexie, { type Table } from "dexie";
import type { LocalRespondent } from "./sync";

// Local IndexedDB replica. Phase 1 stored plain respondents; phase 2
// adds sync bookkeeping (baseRevision / dirty / deletedAt / conflict).
// The version-2 upgrade backfills those fields so existing local
// respondents are kept and simply start out as "never synced".
class CalcDb extends Dexie {
  respondents!: Table<LocalRespondent, string>;
  constructor() {
    super("calcrevolutions");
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

export const db = new CalcDb();
