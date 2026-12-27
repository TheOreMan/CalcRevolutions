import Dexie, { type Table } from "dexie";
import type { Respondent } from "./domain/types";

// Phase 1: local IndexedDB only (autosave on every change).
// Phase 2 adds Supabase sync on top of this local replica.
class CalcDb extends Dexie {
  respondents!: Table<Respondent, string>;
  constructor() {
    super("calcrevolutions");
    this.version(1).stores({
      respondents: "uuid, id, status, updatedAt",
    });
  }
}

export const db = new CalcDb();
