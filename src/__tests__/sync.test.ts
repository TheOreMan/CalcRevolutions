import { describe, expect, it } from "vitest";
import { decidePull, isNetworkError, mergeRespondents, syncStatusOf, toServerData, type LocalRespondent, type ServerRow } from "../sync";
import { emptyPeriod, emptyRespondent, type Respondent } from "../domain/types";

function local(over: Partial<LocalRespondent> = {}): LocalRespondent {
  return {
    ...emptyRespondent(),
    uuid: "r1",
    id: "RSU_001",
    baseRevision: 3,
    dirty: false,
    deletedAt: null,
    lastSyncedAt: null,
    conflict: null,
    ...over,
  };
}

function server(over: Partial<ServerRow> = {}): ServerRow {
  const doc: Respondent = { ...emptyRespondent(), uuid: "r1", id: "RSU_001" };
  return {
    id: "r1",
    pseudonym: "RSU_001",
    data: doc,
    revision: 3,
    updated_at: "2026-12-27T20:00:00Z",
    deleted_at: null,
    ...over,
  };
}

describe("decidePull", () => {
  it("inserts unknown server respondent as clean local copy", () => {
    const a = decidePull(undefined, server());
    expect(a.kind).toBe("insert");
    if (a.kind === "insert") {
      expect(a.record.baseRevision).toBe(3);
      expect(a.record.dirty).toBe(false);
    }
  });

  it("ignores tombstone for unknown respondent", () => {
    expect(decidePull(undefined, server({ deleted_at: "2026-12-27T21:00:00Z" })).kind).toBe("keep-local");
  });

  it("keeps local copy when server revision equals base", () => {
    expect(decidePull(local({ dirty: true }), server()).kind).toBe("keep-local");
  });

  it("overwrites clean local copy when server moved on", () => {
    const a = decidePull(local(), server({ revision: 4 }));
    expect(a.kind).toBe("overwrite");
    if (a.kind === "overwrite") expect(a.record.baseRevision).toBe(4);
  });

  it("removes clean local copy on server tombstone", () => {
    expect(decidePull(local(), server({ revision: 4, deleted_at: "2026-12-27T21:00:00Z" })).kind).toBe("remove");
  });

  it("dirty local + changed server = conflict, local data preserved", () => {
    const mine = local({ dirty: true, id: "RSU_001_MINE" });
    const a = decidePull(mine, server({ revision: 4 }));
    expect(a.kind).toBe("conflict");
    if (a.kind === "conflict") {
      expect(a.record.id).toBe("RSU_001_MINE");
      expect(a.record.conflict?.serverRevision).toBe(4);
      expect(a.record.conflict?.serverDeleted).toBe(false);
    }
  });

  it("dirty local + server tombstone = conflict flagged deleted", () => {
    const a = decidePull(local({ dirty: true }), server({ revision: 4, deleted_at: "2026-12-27T21:00:00Z" }));
    expect(a.kind).toBe("conflict");
    if (a.kind === "conflict") expect(a.record.conflict?.serverDeleted).toBe(true);
  });

  it("never-synced dirty local colliding with server row = conflict", () => {
    const a = decidePull(local({ baseRevision: null, dirty: true }), server());
    expect(a.kind).toBe("conflict");
  });
});

describe("mergeRespondents", () => {
  it("unions periods by uuid and reports differing shared periods", () => {
    const shared = { ...emptyPeriod(), uuid: "p-shared", name: "Work", from: "1990-01-01", to: "2000-01-01" };
    const sharedTheirs = { ...shared, name: "Work (theirs)" };
    const onlyMine = { ...emptyPeriod(), uuid: "p-mine", name: "Studies", from: "1980-01-01", to: "1985-01-01" };
    const onlyTheirs = { ...emptyPeriod(), uuid: "p-theirs", name: "Pension", from: "2010-01-01", to: "2020-01-01" };
    const mine: Respondent = { ...emptyRespondent(), periods: [shared, onlyMine] };
    const theirs: Respondent = { ...emptyRespondent(), periods: [sharedTheirs, onlyTheirs] };
    const { merged, differingPeriods } = mergeRespondents(mine, theirs);
    expect(merged.periods.map((p) => p.uuid)).toEqual(["p-mine", "p-shared", "p-theirs"]);
    expect(merged.periods.find((p) => p.uuid === "p-shared")?.name).toBe("Work");
    expect(differingPeriods).toHaveLength(1);
    expect(differingPeriods[0].theirsName).toBe("Work (theirs)");
  });

  it("identical shared periods are not reported as differing", () => {
    const p = { ...emptyPeriod(), uuid: "p1", name: "Work" };
    const mine: Respondent = { ...emptyRespondent(), periods: [p] };
    const theirs: Respondent = { ...emptyRespondent(), periods: [JSON.parse(JSON.stringify(p))] };
    expect(mergeRespondents(mine, theirs).differingPeriods).toHaveLength(0);
  });
});

describe("sync helpers", () => {
  it("toServerData strips sync bookkeeping", () => {
    const doc = toServerData(local({ dirty: true }));
    expect(doc).not.toHaveProperty("dirty");
    expect(doc).not.toHaveProperty("baseRevision");
    expect(doc).not.toHaveProperty("conflict");
    expect(doc.id).toBe("RSU_001");
  });

  it("syncStatusOf covers all states", () => {
    expect(syncStatusOf(local(), true)).toBe("synced");
    expect(syncStatusOf(local({ dirty: true }), true)).toBe("waiting");
    expect(syncStatusOf(local({ baseRevision: null, dirty: true }), true)).toBe("localOnly");
    expect(syncStatusOf(local(), false)).toBe("localOnly");
    const conflicted = local({
      dirty: true,
      conflict: { serverData: emptyRespondent(), serverRevision: 4, serverUpdatedAt: null, serverDeleted: false },
    });
    expect(syncStatusOf(conflicted, true)).toBe("conflict");
  });
});

describe("isNetworkError", () => {
  it("recognises browser network failures", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkError({ message: "TypeError: Failed to fetch" })).toBe(true);
    expect(isNetworkError("NetworkError when attempting to fetch resource.")).toBe(true);
    expect(isNetworkError(new TypeError("Load failed"))).toBe(true);
  });

  it("does not classify server/auth errors as offline", () => {
    expect(isNetworkError({ message: "JWT expired" })).toBe(false);
    expect(isNetworkError({ message: "permission denied for table respondents" })).toBe(false);
    expect(isNetworkError(null)).toBe(false);
    expect(isNetworkError(undefined)).toBe(false);
    expect(isNetworkError({})).toBe(false);
  });
});
