import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { db } from "./db";
import { supabase, supabaseConfigured, type Role } from "./supabaseClient";
import {
  asLocal, resolveConflict, syncNow, syncStatusOf,
  type ConflictChoice, type LocalRespondent,
} from "./sync";
import { CATEGORIES, MET_TABLE_VERSION, SUBCATEGORIES, subcategoryByCode } from "./domain/catalog";
import {
  analyzePeriod,
  completeness,
  dayTypeHours,
  inclusiveDays,
  parseDecimal,
  validateRespondent,
} from "./domain/calc";
import { t, warningLabel } from "./domain/i18n";
import { parseLegacyWorkbook, type ImportPreview } from "./domain/legacyExcel";
import {
  emptyPeriod,
  emptyRespondent,
  newUuid,
  type BmrMethod,
  type DayType,
  type Entry,
  type Language,
  type Period,
  type Respondent,
  type Unit,
} from "./domain/types";

type View = "list" | "editor" | "analysis" | "import" | "conflicts";

const UNITS: Unit[] = ["min/day", "h/day", "h/week", "h/month"];

function cloneWithNewUuids(period: Period): Period {
  const copy: Period = JSON.parse(JSON.stringify(period));
  copy.uuid = newUuid();
  for (const dt of copy.dayTypes) {
    dt.uuid = newUuid();
    for (const e of dt.entries) e.uuid = newUuid();
  }
  return copy;
}

export default function App() {
  const [lang, setLang] = useState<Language>("lv");
  const [respondents, setRespondents] = useState<LocalRespondent[]>([]);
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  const [view, setView] = useState<View>("list");
  const [search, setSearch] = useState("");
  const [bmrMethod, setBmrMethod] = useState<BmrMethod>("mifflin");
  const [previews, setPreviews] = useState<ImportPreview[]>([]);
  const [savedAt, setSavedAt] = useState<string>("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string>("");
  const [syncErrors, setSyncErrors] = useState<string[]>([]);
  const [online, setOnline] = useState(navigator.onLine);
  const roleRef = useRef<Role | null>(null);
  roleRef.current = role;

  const reload = useCallback(async () => {
    const all = await db.respondents.toArray();
    setRespondents(all.sort((a, b) => a.id.localeCompare(b.id)));
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const doSync = useCallback(async () => {
    if (!supabase || syncing) return;
    setSyncing(true);
    try {
      const report = await syncNow(roleRef.current === "admin" || roleRef.current === "interviewer");
      setLastSync(new Date(report.at).toLocaleTimeString());
      setSyncErrors(report.errors);
      await reload();
    } finally {
      setSyncing(false);
    }
  }, [reload, syncing]);

  // Session + role; auto-sync on login. Local data stays usable offline
  // and logged out — sync simply does not run without a session.
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const applySession = async (email: string | null, userId: string | null) => {
      setUserEmail(email);
      if (!userId) { setRole(null); return; }
      const { data } = await client.from("profiles").select("role").eq("id", userId).single();
      setRole((data?.role as Role) ?? "interviewer");
      void doSync();
    };
    void client.auth.getSession().then(({ data }) =>
      applySession(data.session?.user.email ?? null, data.session?.user.id ?? null));
    const { data: sub } = client.auth.onAuthStateChange((_e, session) => {
      void applySession(session?.user.email ?? null, session?.user.id ?? null);
    });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onOnline = () => { setOnline(true); void doSync(); };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [doSync]);

  const login = async () => {
    if (!supabase) return;
    setLoginError("");
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail, password: loginPassword,
    });
    if (error) setLoginError(error.message);
    setLoginPassword("");
  };

  const logout = async () => { await supabase?.auth.signOut(); };

  const selected = respondents.find((r) => r.uuid === selectedUuid) ?? null;

  const save = useCallback(async (r: Respondent) => {
    const existing = await db.respondents.get(r.uuid);
    const updated: LocalRespondent = {
      ...(existing ?? asLocal(r)),
      ...r,
      baseRevision: existing?.baseRevision ?? null,
      deletedAt: existing?.deletedAt ?? null,
      lastSyncedAt: existing?.lastSyncedAt ?? null,
      conflict: existing?.conflict ?? null,
      dirty: true,
      updatedAt: new Date().toISOString(),
      revision: r.revision + 1,
    };
    await db.respondents.put(updated);
    setRespondents((prev) => {
      const rest = prev.filter((x) => x.uuid !== updated.uuid);
      return [...rest, updated].sort((a, b) => a.id.localeCompare(b.id));
    });
    setSavedAt(new Date().toLocaleTimeString());
    return updated;
  }, []);

  const updateSelected = useCallback(
    (mutate: (r: Respondent) => void) => {
      if (!selected) return;
      const copy: Respondent = JSON.parse(JSON.stringify(selected));
      mutate(copy);
      void save(copy);
    },
    [selected, save],
  );

  const createRespondent = async () => {
    const r = emptyRespondent();
    await save(r);
    setSelectedUuid(r.uuid);
    setView("editor");
  };

  const onImportFiles = async (files: FileList | null) => {
    if (!files) return;
    const existingIds = respondents.map((r) => r.id);
    const results: ImportPreview[] = [];
    for (const file of Array.from(files)) {
      const data = await file.arrayBuffer();
      results.push(await parseLegacyWorkbook(data, file.name, existingIds));
    }
    setPreviews(results);
  };

  const confirmImport = async (preview: ImportPreview) => {
    if (preview.duplicateId) return;
    await save(preview.respondent);
    setPreviews((prev) => prev.filter((p) => p !== preview));
  };

  const deleteRespondent = async (r: LocalRespondent) => {
    if (!window.confirm(t(lang, "confirmDelete"))) return;
    if (r.baseRevision === null) {
      await db.respondents.delete(r.uuid); // never synced: nothing to tombstone
    } else {
      await db.respondents.put({ ...r, deletedAt: new Date().toISOString(), dirty: true });
    }
    setView("list");
    await reload();
    void doSync();
  };

  const visible = respondents.filter((r) => r.deletedAt === null);
  const conflicts = visible.filter((r) => r.conflict);
  const filtered = useMemo(
    () => visible.filter((r) => r.id.toLowerCase().includes(search.toLowerCase())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [respondents, search],
  );

  return (
    <>
      <header>
        <div>
          <h1>{t(lang, "appTitle")}</h1>
          <div className="subtitle">{t(lang, "appSubtitle")} · MET {MET_TABLE_VERSION}</div>
        </div>
        <div className="row">
          {savedAt && <small>{t(lang, "autosaved")} {savedAt}</small>}
          <span className="badge">{online ? t(lang, "online") : t(lang, "offline")}</span>
          {supabaseConfigured && userEmail && (
            <>
              <small>
                {t(lang, "loggedInAs")} {userEmail}
                {role && <> · {t(lang, `role_${role}`)}</>}
              </small>
              <button onClick={() => void doSync()} disabled={syncing || !online}>
                {syncing ? t(lang, "syncing") : t(lang, "syncNow")}
              </button>
              <small>{t(lang, "lastSync")}: {lastSync || t(lang, "never")}</small>
              <button onClick={() => void logout()}>{t(lang, "logout")}</button>
            </>
          )}
          {supabaseConfigured && !userEmail && (
            <>
              <input placeholder={t(lang, "email")} type="email" value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)} />
              <input placeholder={t(lang, "password")} type="password" value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void login(); }} />
              <button onClick={() => void login()}>{t(lang, "login")}</button>
            </>
          )}
          <button onClick={() => setLang("lv")} disabled={lang === "lv"}>LV</button>
          <button onClick={() => setLang("en")} disabled={lang === "en"}>EN</button>
        </div>
      </header>
      <main>
        {!supabaseConfigured && (
          <section className="card warn">{t(lang, "supabaseNotConfigured")}</section>
        )}
        {loginError && (
          <section className="card closure-bad">{t(lang, "loginFailed")}: {loginError}</section>
        )}
        {role === "researcher" && (
          <section className="card warn">{t(lang, "readOnly")}</section>
        )}
        {syncErrors.length > 0 && (
          <section className="card closure-bad">
            {t(lang, "syncErrors")}: {syncErrors.join("; ")}
          </section>
        )}
        {conflicts.length > 0 && view !== "conflicts" && (
          <section className="card">
            <button className="primary" onClick={() => setView("conflicts")}>
              {t(lang, "conflicts")} ({conflicts.length})
            </button>
          </section>
        )}
        {view === "conflicts" && (
          <Conflicts lang={lang} conflicts={conflicts}
            onResolved={async () => { await reload(); }} />
        )}
        {view === "list" && (
          <section className="card">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h2>{t(lang, "respondents")}</h2>
              <div className="row">
                <input
                  placeholder={t(lang, "search")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {role !== "researcher" && (
                  <>
                    <button className="primary" onClick={createRespondent}>
                      {t(lang, "newRespondent")}
                    </button>
                    <button onClick={() => setView("import")}>{t(lang, "importExcel")}</button>
                  </>
                )}
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>{t(lang, "status")}</th>
                  <th>{t(lang, "periods")}</th><th>{t(lang, "completeness")}</th>
                  <th>{t(lang, "warnings")}</th><th>{t(lang, "sync")}</th><th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.uuid}>
                    <td>{r.id || "—"}</td>
                    <td><span className="badge">{t(lang, r.status)}</span></td>
                    <td>{r.periods.length}</td>
                    <td>{Math.round(completeness(r) * 100)}%</td>
                    <td className="warn">{validateRespondent(r).length}</td>
                    <td>
                      <span className="badge">
                        {t(lang, `sync_${syncStatusOf(r, supabaseConfigured && !!userEmail)}`)}
                      </span>
                    </td>
                    <td>
                      <button onClick={() => { setSelectedUuid(r.uuid); setView("editor"); }}>
                        {t(lang, "editor")}
                      </button>{" "}
                      {role !== "researcher" && (
                        <button className="danger" onClick={() => void deleteRespondent(r)}>
                          {t(lang, "delete")}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {view === "import" && (
          <section className="card">
            <button onClick={() => setView("list")}>{t(lang, "back")}</button>
            <h2>{t(lang, "importTitle")}</h2>
            <p>{t(lang, "importHint")}</p>
            <input type="file" accept=".xlsx,.xls" multiple
              onChange={(e) => void onImportFiles(e.target.files)} />
            {previews.map((p, i) => (
              <div key={i} className="daytype">
                <strong>{p.sourceFileName}</strong> — ID: {p.respondent.id || "—"} ·{" "}
                {p.stats.periods} {t(lang, "periods").toLowerCase()} ·{" "}
                {p.stats.entries} {t(lang, "entries")} ·{" "}
                {p.stats.dayTypeClosures.map((c) => c.toFixed(2)).join(" / ")} h
                {p.duplicateId && <p className="closure-bad">{t(lang, "duplicateId")}</p>}
                {p.unknownSubcategories.length > 0 && (
                  <p className="warn">
                    {t(lang, "unknownSubs")}: {p.unknownSubcategories.join(", ")}
                  </p>
                )}
                <ul>
                  {p.warnings.slice(0, 20).map((w, j) => (
                    <li key={j} className="warn">
                      {warningLabel(lang, w.code)}{w.detail ? `: ${w.detail}` : ""}
                    </li>
                  ))}
                </ul>
                <button className="primary" disabled={p.duplicateId}
                  onClick={() => void confirmImport(p)}>
                  {t(lang, "confirmImport")}
                </button>
              </div>
            ))}
          </section>
        )}

        {(view === "editor" || view === "analysis") && selected && (
          <>
            <div className="row tabs" style={{ marginBottom: 12 }}>
              <button onClick={() => setView("list")}>{t(lang, "back")}</button>
              <button className={view === "editor" ? "active" : ""}
                onClick={() => setView("editor")}>{t(lang, "editor")}</button>
              <button className={view === "analysis" ? "active" : ""}
                onClick={() => setView("analysis")}>{t(lang, "analysis")}</button>
              <span className="badge">
                {t(lang, `sync_${syncStatusOf(selected, supabaseConfigured && !!userEmail)}`)}
              </span>
            </div>
            {view === "editor" ? (
              <fieldset disabled={role === "researcher"} style={{ border: 0, padding: 0, margin: 0 }}>
                <Editor lang={lang} respondent={selected} update={updateSelected} />
              </fieldset>
            ) : (
              <Analysis lang={lang} respondent={selected}
                method={bmrMethod} setMethod={setBmrMethod} />
            )}
          </>
        )}
      </main>
    </>
  );
}

function Editor({
  lang, respondent, update,
}: {
  lang: Language;
  respondent: Respondent;
  update: (mutate: (r: Respondent) => void) => void;
}) {
  const warnings = validateRespondent(respondent);
  return (
    <>
      <section className="card">
        <h2>{t(lang, "generalData")}</h2>
        <div className="row">
          <label>{t(lang, "id")}
            <input value={respondent.id}
              onChange={(e) => update((r) => { r.id = e.target.value; })} />
          </label>
          <label>{t(lang, "gender")}
            <select value={respondent.gender}
              onChange={(e) => update((r) => { r.gender = e.target.value as Respondent["gender"]; })}>
              <option value="">{t(lang, "choose")}</option>
              <option value="female">{t(lang, "female")}</option>
              <option value="male">{t(lang, "male")}</option>
            </select>
          </label>
          <label>{t(lang, "birthDate")}
            <input type="date" value={respondent.birthDate}
              onChange={(e) => update((r) => { r.birthDate = e.target.value; })} />
          </label>
          <label>{t(lang, "surveyDate")}
            <input type="date" value={respondent.surveyDate}
              onChange={(e) => update((r) => { r.surveyDate = e.target.value; })} />
          </label>
          <label>{t(lang, "status")}
            <select value={respondent.status}
              onChange={(e) => update((r) => { r.status = e.target.value as Respondent["status"]; })}>
              <option value="draft">{t(lang, "draft")}</option>
              <option value="complete">{t(lang, "complete")}</option>
              <option value="checked">{t(lang, "checked")}</option>
            </select>
          </label>
        </div>
        {warnings.length > 0 && (
          <>
            <h3>{t(lang, "warnings")} ({warnings.length})</h3>
            <ul>
              {warnings.slice(0, 30).map((w, i) => (
                <li key={i} className="warn">
                  {warningLabel(lang, w.code)}{w.detail ? `: ${w.detail}` : ""}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {respondent.periods.map((period, pi) => (
        <section className="card" key={period.uuid}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h3>
              {period.name || `${t(lang, "periods")} ${pi + 1}`}
              {period.from && period.to && (
                <small className="muted"> · {inclusiveDays(period.from, period.to)} {t(lang, "days")}</small>
              )}
            </h3>
            <div className="row">
              <button onClick={() => update((r) => {
                r.periods.splice(pi + 1, 0, cloneWithNewUuids(r.periods[pi]));
              })}>{t(lang, "duplicate")}</button>
              <button className="danger" onClick={() => update((r) => {
                r.periods.splice(pi, 1);
              })}>{t(lang, "delete")}</button>
            </div>
          </div>
          <div className="row">
            <label>{t(lang, "periodName")}
              <input value={period.name}
                onChange={(e) => update((r) => { r.periods[pi].name = e.target.value; })} />
            </label>
            <label>{t(lang, "periodKind")}
              <select value={period.kind}
                onChange={(e) => update((r) => { r.periods[pi].kind = e.target.value as Period["kind"]; })}>
                {(["studies", "work", "army", "abroad", "retirement", "other"] as const).map((k) => (
                  <option key={k} value={k}>{t(lang, `kind_${k}`)}</option>
                ))}
              </select>
            </label>
            <label>{t(lang, "from")}
              <input type="date" value={period.from}
                onChange={(e) => update((r) => { r.periods[pi].from = e.target.value; })} />
            </label>
            <label>{t(lang, "to")}
              <input type="date" value={period.to}
                onChange={(e) => update((r) => { r.periods[pi].to = e.target.value; })} />
            </label>
            <label>{t(lang, "residence")}
              <input value={period.residence}
                onChange={(e) => update((r) => { r.periods[pi].residence = e.target.value; })} />
            </label>
            <label>{t(lang, "weight")}
              <input inputMode="decimal" defaultValue={period.weightKg ?? ""}
                key={`w-${period.uuid}-${period.weightKg}`}
                onBlur={(e) => update((r) => { r.periods[pi].weightKg = parseDecimal(e.target.value); })} />
            </label>
            <label>{t(lang, "height")}
              <input inputMode="decimal" defaultValue={period.heightCm ?? ""}
                key={`h-${period.uuid}-${period.heightCm}`}
                onBlur={(e) => update((r) => { r.periods[pi].heightCm = parseDecimal(e.target.value); })} />
            </label>
            <label>{t(lang, "selfEval")}
              <input inputMode="numeric" defaultValue={period.selfEval ?? ""}
                key={`s-${period.uuid}-${period.selfEval}`}
                onBlur={(e) => update((r) => { r.periods[pi].selfEval = parseDecimal(e.target.value); })} />
            </label>
          </div>
          <label style={{ marginTop: 8 }}>{t(lang, "notes")}
            <textarea value={period.notes} rows={2}
              onChange={(e) => update((r) => { r.periods[pi].notes = e.target.value; })} />
          </label>

          {period.dayTypes.map((dayType, di) => (
            <DayTypeEditor key={dayType.uuid} lang={lang} dayType={dayType}
              update={(mutate) => update((r) => mutate(r.periods[pi].dayTypes[di]))} />
          ))}
        </section>
      ))}
      <button className="primary" onClick={() => update((r) => { r.periods.push(emptyPeriod()); })}>
        {t(lang, "addPeriod")}
      </button>
    </>
  );
}

function DayTypeEditor({
  lang, dayType, update,
}: {
  lang: Language;
  dayType: DayType;
  update: (mutate: (dt: DayType) => void) => void;
}) {
  const [picker, setPicker] = useState("");
  const hours = dayTypeHours(dayType);
  const active = dayType.daysPerWeek > 0 && dayType.weeksPerYear > 0;
  const title = dayType.kind === "custom"
    ? dayType.name || t(lang, "custom")
    : t(lang, dayType.kind === "vacation" ? "vacation" : dayType.kind);

  const addEntry = () => {
    if (!picker) return;
    let entry: Entry;
    if (picker.startsWith("cat:")) {
      entry = {
        uuid: newUuid(), categoryCode: picker.slice(4) as Entry["categoryCode"],
        subcategoryCode: null, value: 0, unit: "h/day", comment: "", uncertain: false,
      };
    } else {
      const sub = subcategoryByCode.get(picker);
      if (!sub) return;
      entry = {
        uuid: newUuid(), categoryCode: sub.categoryCode, subcategoryCode: sub.code,
        value: 0, unit: "h/day", comment: "", uncertain: false,
      };
    }
    update((dt) => { dt.entries.push(entry); });
  };

  return (
    <div className="daytype">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong>{title}</strong>
        {active && (
          <span className={Math.abs(hours - 24) <= 0.25 ? "closure-ok" : "closure-bad"}>
            {t(lang, "closure")}: {hours.toFixed(2)} / 24 h
          </span>
        )}
      </div>
      <div className="row">
        <label>{t(lang, "daysPerWeek")}
          <input inputMode="decimal" defaultValue={dayType.daysPerWeek}
            key={`d-${dayType.uuid}-${dayType.daysPerWeek}`}
            onBlur={(e) => update((dt) => { dt.daysPerWeek = parseDecimal(e.target.value) ?? 0; })} />
        </label>
        <label>{t(lang, "weeksPerYear")}
          <input inputMode="decimal" defaultValue={dayType.weeksPerYear}
            key={`w-${dayType.uuid}-${dayType.weeksPerYear}`}
            onBlur={(e) => update((dt) => { dt.weeksPerYear = parseDecimal(e.target.value) ?? 0; })} />
        </label>
      </div>

      {dayType.entries.map((entry, ei) => {
        const sub = entry.subcategoryCode ? subcategoryByCode.get(entry.subcategoryCode) : null;
        const cat = CATEGORIES.find((c) => c.code === entry.categoryCode);
        return (
          <div className="entry" key={entry.uuid}>
            <span className="name">
              {sub ? sub.names[lang] : entry.originalName ?? cat?.names[lang]}
              {sub && <small className="muted"> · {sub.met} MET</small>}
              {!sub && <small className="warn"> · 0 MET</small>}
            </span>
            <input style={{ width: 80 }} inputMode="decimal" defaultValue={entry.value}
              key={`v-${entry.uuid}-${entry.value}`}
              aria-label={t(lang, "value")}
              onBlur={(e) => update((dt) => {
                dt.entries[ei].value = parseDecimal(e.target.value) ?? 0;
              })} />
            <select value={entry.unit} aria-label={t(lang, "unit")}
              onChange={(e) => update((dt) => { dt.entries[ei].unit = e.target.value as Unit; })}>
              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
            <input placeholder={t(lang, "comment")} value={entry.comment}
              onChange={(e) => update((dt) => { dt.entries[ei].comment = e.target.value; })} />
            <label style={{ flexDirection: "row", alignItems: "center" }}>
              <input type="checkbox" checked={entry.uncertain}
                onChange={(e) => update((dt) => { dt.entries[ei].uncertain = e.target.checked; })} />
              {t(lang, "uncertain")}
            </label>
            <button className="danger" onClick={() => update((dt) => { dt.entries.splice(ei, 1); })}>
              {t(lang, "delete")}
            </button>
          </div>
        );
      })}

      <div className="row" style={{ marginTop: 8 }}>
        <select value={picker} onChange={(e) => setPicker(e.target.value)} style={{ maxWidth: 520 }}>
          <option value="">{t(lang, "choose")}</option>
          {CATEGORIES.map((cat) => (
            <optgroup key={cat.code} label={cat.names[lang]}>
              <option value={`cat:${cat.code}`}>
                {cat.names[lang]} {t(lang, "categoryOnly")}
              </option>
              {SUBCATEGORIES.filter((s) => s.categoryCode === cat.code).map((s) => (
                <option key={s.code} value={s.code}>
                  {s.names[lang]} · {s.met} MET
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button onClick={addEntry} disabled={!picker}>{t(lang, "addEntry")}</button>
      </div>
    </div>
  );
}

function Analysis({
  lang, respondent, method, setMethod,
}: {
  lang: Language;
  respondent: Respondent;
  method: BmrMethod;
  setMethod: (m: BmrMethod) => void;
}) {
  const warnings = validateRespondent(respondent);
  return (
    <section className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>{t(lang, "analysis")} — {respondent.id}</h2>
        <label>{t(lang, "bmrMethod")}
          <select value={method} onChange={(e) => setMethod(e.target.value as BmrMethod)}>
            <option value="mifflin">{t(lang, "mifflin")}</option>
            <option value="harris">{t(lang, "harris")}</option>
          </select>
        </label>
      </div>
      <p><small className="muted">MET {MET_TABLE_VERSION} · kcal/week = MET-hours/day / 24 × BMR × 7</small></p>
      {respondent.periods.map((period) => {
        const a = analyzePeriod(respondent, period, method);
        return (
          <div key={period.uuid}>
            <h3>
              {period.name || period.from} ({period.from} – {period.to}, {a.periodDays} {t(lang, "days")})
              {a.bmr !== null && <small className="muted"> · BMR {a.bmr.toFixed(0)} kcal/day</small>}
            </h3>
            <table>
              <thead>
                <tr>
                  <th>{t(lang, "category")}</th>
                  <th className="num">{t(lang, "hoursPerDay")}</th>
                  <th className="num">{t(lang, "metPerWeek")}</th>
                  <th className="num">{t(lang, "kcalPerWeek")}</th>
                </tr>
              </thead>
              <tbody>
                {a.categories.map((c) => (
                  <tr key={c.categoryCode}>
                    <td>{CATEGORIES.find((x) => x.code === c.categoryCode)?.names[lang]}</td>
                    <td className="num">{c.hoursPerDay.toFixed(2)}</td>
                    <td className="num">{c.metPerWeek.toFixed(2)}</td>
                    <td className="num">{c.kcalPerWeek === null ? "—" : c.kcalPerWeek.toFixed(0)}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td>{t(lang, "total")}</td>
                  <td className="num">{a.total.hoursPerDay.toFixed(2)}</td>
                  <td className="num">{a.total.metPerWeek.toFixed(2)}</td>
                  <td className="num">{a.total.kcalPerWeek === null ? "—" : a.total.kcalPerWeek.toFixed(0)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        );
      })}
      <h3>{t(lang, "warnings")}</h3>
      {warnings.length === 0 ? <p>{t(lang, "noWarnings")}</p> : (
        <ul>
          {warnings.map((w, i) => (
            <li key={i} className="warn">
              {warningLabel(lang, w.code)}{w.detail ? `: ${w.detail}` : ""}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}


function Conflicts({
  lang, conflicts, onResolved,
}: {
  lang: Language;
  conflicts: LocalRespondent[];
  onResolved: () => Promise<void>;
}) {
  const [message, setMessage] = useState("");
  const resolve = async (uuid: string, choice: ConflictChoice) => {
    const res = await resolveConflict(uuid, choice);
    if (!res.ok) setMessage(res.error ?? "error");
    else if (res.merge && res.merge.differingPeriods.length > 0) {
      setMessage(
        res.merge.differingPeriods
          .map((d) => `${d.mineName || d.uuid} / ${d.theirsName || d.uuid}`)
          .join("; "),
      );
    } else setMessage("");
    await onResolved();
  };
  const summary = (r: Respondent, updated: string | null, revision: number | null) => (
    <div>
      <strong>{r.id || "—"}</strong> · {r.periods.length} {t(lang, "periodsCount")}
      <br />
      <small className="muted">
        {t(lang, "updatedAtLabel")}: {updated ? new Date(updated).toLocaleString() : "—"}
        {revision !== null && <> · {t(lang, "revisionLabel")} {revision}</>}
      </small>
      <ul>
        {r.periods.map((p) => (
          <li key={p.uuid}>{p.name || p.from || p.uuid} ({p.from} – {p.to})</li>
        ))}
      </ul>
    </div>
  );
  return (
    <section className="card">
      <h2>{t(lang, "conflicts")} ({conflicts.length})</h2>
      <p>{t(lang, "conflictHint")}</p>
      {message && <p className="warn">{message}</p>}
      {conflicts.map((r) => (
        <div key={r.uuid} className="daytype">
          {r.conflict!.serverDeleted && <p className="closure-bad">{t(lang, "serverDeleted")}</p>}
          <div className="row" style={{ alignItems: "start" }}>
            <div style={{ flex: 1 }}>
              <h3>{t(lang, "mine")}</h3>
              {summary(r, r.updatedAt, r.baseRevision)}
            </div>
            <div style={{ flex: 1 }}>
              <h3>{t(lang, "theirs")}</h3>
              {summary(r.conflict!.serverData, r.conflict!.serverUpdatedAt, r.conflict!.serverRevision)}
            </div>
          </div>
          <div className="row">
            <button className="primary" onClick={() => void resolve(r.uuid, "mine")}>
              {t(lang, "keepMine")}
            </button>
            <button onClick={() => void resolve(r.uuid, "theirs")}>
              {t(lang, "takeTheirs")}
            </button>
            {!r.conflict!.serverDeleted && (
              <button onClick={() => void resolve(r.uuid, "merge")}>
                {t(lang, "mergePeriods")}
              </button>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
