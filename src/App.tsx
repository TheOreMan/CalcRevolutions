import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { claimLegacyDb, dbForOwner, type CalcDb } from "./db";
import { canAccessData, canShowView, localOwnerKey, showLoginScreen, type AccessState } from "./access";
import { supabase, supabaseAnonKey, supabaseConfigured, supabaseUrl, type Role } from "./supabaseClient";
import { nextConnectivity, pingSupabase, type Connectivity } from "./connectivity";
import {
  asLocal, resolveConflict, syncNow, syncStatusOf,
  type ConflictChoice, type LocalRespondent,
} from "./sync";
import { CATEGORIES, MET_TABLE_VERSION, SUBCATEGORIES, subcategoryByCode } from "./domain/catalog";
import {
  analyzePeriod,
  analyzeRange,
  completeness,
  dayTypeHours,
  entryHoursPerDayTypeDay,
  entryMet,
  inclusiveDays,
  parseDecimal,
  periodsOutOfOrder,
  sortPeriods,
  validateRespondent,
  type CategoryTotals,
} from "./domain/calc";
import { t, warningLabel } from "./domain/i18n";
import { APP_VERSION } from "./domain/version";
import { CHANGELOG } from "./domain/changelog";
import { HELP } from "./domain/help";
import { parseLegacyWorkbook, type ImportPreview } from "./domain/legacyExcel";
import { cleanDisplayName, decideRoleChange, isDisplayNameMissing, profileLabel, type UserProfile } from "./domain/users";
import {
  duplicateDayType,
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

type View = "list" | "editor" | "analysis" | "import" | "conflicts" | "versions" | "users" | "account" | "help";

const UNITS: Unit[] = ["min/day", "h/day", "h/week", "h/month"];

// Last-sync timestamp is stored per user, like the local database.
function storedLastSync(ownerKey: string): string {
  try {
    return localStorage.getItem(`calcrevolutions.lastSyncAt.${ownerKey}`) ?? "";
  } catch {
    return "";
  }
}

function cachedRole(ownerKey: string): Role | null {
  try {
    const r = localStorage.getItem(`calcrevolutions.role.${ownerKey}`);
    return r === "admin" || r === "interviewer" || r === "researcher" ? r : null;
  } catch {
    return null;
  }
}

function formatSurveyDate(lang: Language, iso: string): string {
  if (!iso) return "—";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(lang === "lv" ? "lv-LV" : "en-GB");
}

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
  // View to return to from the version history (opened from the footer).
  const [prevView, setPrevView] = useState<View>("list");
  const [search, setSearch] = useState("");
  const [bmrMethod, setBmrMethod] = useState<BmrMethod>("mifflin");
  const [previews, setPreviews] = useState<ImportPreview[]>([]);
  const [savedAt, setSavedAt] = useState<string>("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  // False until the initial session lookup resolves; respondent data
  // stays hidden until then so nothing flashes before we know who is
  // signed in. Local-only mode needs no session.
  const [authReady, setAuthReady] = useState(!supabaseConfigured);
  const [role, setRole] = useState<Role | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  // False until migration 0002 has been run (display_name column missing);
  // the app must keep working normally in that state.
  const [nameAvailable, setNameAvailable] = useState(true);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [recovery, setRecovery] = useState(
    () => window.location.hash.includes("type=recovery"),
  );
  const [syncing, setSyncing] = useState(false);
  // ISO timestamp of the last successful sync, persisted across reloads
  // so it does not reset to "never" on every page load.
  const [lastSync, setLastSync] = useState<string>("");
  const [syncErrors, setSyncErrors] = useState<string[]>([]);
  // Connectivity is actively pinged (navigator.onLine stays true when
  // Wi-Fi is up but internet is gone). Until the first ping answers we
  // honestly show "checking", not "online".
  const [connectivity, setConnectivity] = useState<Connectivity>(
    supabaseConfigured ? "checking" : navigator.onLine ? "online" : "offline",
  );
  const online = connectivity === "online";
  const connectivityRef = useRef(connectivity);
  connectivityRef.current = connectivity;
  const roleRef = useRef<Role | null>(null);
  roleRef.current = role;

  const accessState: AccessState = {
    configured: supabaseConfigured,
    authReady,
    userId,
    recovery,
  };
  const ownerKey = localOwnerKey(accessState);
  const activeDb: CalcDb | null = ownerKey ? dbForOwner(ownerKey) : null;
  const dataAccessible = canAccessData(accessState);
  const ownerRef = useRef<string | null>(null);
  ownerRef.current = ownerKey;
  const userIdRef = useRef<string | null>(null);
  userIdRef.current = userId;

  const reload = useCallback(async () => {
    const owner = ownerRef.current;
    if (!owner) { setRespondents([]); return; }
    const all = await dbForOwner(owner).respondents.toArray();
    if (ownerRef.current !== owner) return; // user changed meanwhile
    setRespondents(all.sort((a, b) => a.id.localeCompare(b.id)));
  }, []);

  useEffect(() => {
    // Local-only mode: adopt any pre-0.4.5 shared-database records.
    if (!supabaseConfigured) void claimLegacyDb("local-only").then(() => reload());
    else void reload();
  }, [reload, ownerKey]);

  const doSync = useCallback(async () => {
    const uid = userIdRef.current;
    if (!supabase || !uid || syncing) return;
    if (connectivityRef.current === "offline") {
      // Known offline: do not even try; the connectivity check retries
      // sync when the server becomes reachable again.
      return;
    }
    setSyncing(true);
    try {
      const report = await syncNow(
        dbForOwner(uid),
        roleRef.current === "admin" || roleRef.current === "interviewer",
        uid,
      );
      if (userIdRef.current !== uid) return; // signed out / switched
      if (report.offline) {
        // Network unreachable despite navigator.onLine: calm offline
        // state, not a red error. Changes simply wait.
        setConnectivity("offline");
        setSyncErrors([]);
      } else {
        setConnectivity("online");
        setSyncErrors(report.errors.filter((e) => e !== "session-changed"));
        if (report.errors.length === 0) {
          setLastSync(report.at);
          try {
            localStorage.setItem(`calcrevolutions.lastSyncAt.${uid}`, report.at);
          } catch {
            // storage unavailable; timestamp still shows for this session
          }
        }
      }
      await reload();
    } finally {
      setSyncing(false);
    }
  }, [reload, syncing]);

  const doSyncRef = useRef(doSync);
  doSyncRef.current = doSync;

  // Session + role; auto-sync on login. Respondent data is bound to
  // the signed-in user: signing out (or session expiry) immediately
  // clears it from the screen and locks the local copy behind login;
  // the same user's unsynced work is still there at next sign-in.
  // A locally persisted session keeps working offline.
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let lastUid: string | null | undefined = undefined;
    const clearUserData = () => {
      setRespondents([]);
      setSelectedUuid(null);
      setPreviews([]);
      setSearch("");
      setSyncErrors([]);
      setSavedAt("");
      setLastSync("");
    };
    const applySession = async (email: string | null, uid: string | null) => {
      if (uid !== lastUid) {
        // Signed out, expired, or a different user: nothing of the
        // previous user's data may remain visible.
        clearUserData();
        setRole(uid ? cachedRole(uid) : null);
        setDisplayName(null);
        if (!uid) setView((v) => (v === "help" || v === "versions" ? v : "list"));
      }
      lastUid = uid;
      setUserEmail(email);
      setUserId(uid);
      userIdRef.current = uid;
      setAuthReady(true);
      if (!uid) return;
      setLastSync(storedLastSync(uid));
      await claimLegacyDb(uid);
      if (userIdRef.current !== uid) return;
      await reload();
      const { data, error } = await client.from("profiles")
        .select("role,display_name").eq("id", uid).single();
      if (userIdRef.current !== uid) return;
      if (error && isDisplayNameMissing(error)) {
        // Migration 0002 not run yet: fall back to role only.
        setNameAvailable(false);
        const { data: fallback } = await client.from("profiles")
          .select("role").eq("id", uid).single();
        if (userIdRef.current !== uid) return;
        const r = (fallback?.role as Role) ?? cachedRole(uid) ?? "interviewer";
        setRole(r);
        roleRef.current = r;
        setDisplayName(null);
      } else if (!error) {
        setNameAvailable(true);
        const r = (data?.role as Role) ?? "interviewer";
        setRole(r);
        roleRef.current = r;
        try { localStorage.setItem(`calcrevolutions.role.${uid}`, r); } catch { /* ignore */ }
        setDisplayName(cleanDisplayName(data?.display_name as string | null));
      }
      // On profile fetch failure (offline) the cached role stands, so
      // a researcher stays read-only and offline work keeps its rules.
      void doSyncRef.current();
    };
    void client.auth.getSession().then(({ data }) =>
      applySession(data.session?.user.email ?? null, data.session?.user.id ?? null));
    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecovery(true);
        setView("account");
      }
      void applySession(session?.user.email ?? null, session?.user.id ?? null);
    });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Active connectivity check: ping Supabase on load, on online/offline
  // events, when the tab becomes visible, and every 30 s. A failed ping
  // flips the badge to offline immediately (no sync attempt needed);
  // offline -> online triggers one sync. Pings never trigger sync by
  // themselves otherwise.
  useEffect(() => {
    if (!supabaseConfigured) {
      const onOnline = () => setConnectivity("online");
      const onOffline = () => setConnectivity("offline");
      window.addEventListener("online", onOnline);
      window.addEventListener("offline", onOffline);
      return () => {
        window.removeEventListener("online", onOnline);
        window.removeEventListener("offline", onOffline);
      };
    }
    let cancelled = false;
    let inFlight = false;
    const check = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const reachable = navigator.onLine
          ? await pingSupabase(supabaseUrl, supabaseAnonKey)
          : false;
        if (cancelled) return;
        const { state, cameOnline } = nextConnectivity(connectivityRef.current, reachable);
        setConnectivity(state);
        if (cameOnline) void doSyncRef.current();
      } finally {
        inFlight = false;
      }
    };
    void check();
    const timer = setInterval(() => void check(), 30_000);
    const onOnline = () => void check();
    const onOffline = () => setConnectivity("offline");
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const login = async () => {
    if (!supabase) return;
    setLoginError("");
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail, password: loginPassword,
    });
    if (error) setLoginError(`${t(lang, "loginFailed")}: ${error.message}`);
    setLoginPassword("");
  };

  const logout = async () => {
    const unsynced = respondents.filter((r) => r.dirty || r.conflict).length;
    if (unsynced > 0 && !window.confirm(
      `${t(lang, "logoutUnsynced")} (${unsynced})`,
    )) return;
    // Clear the screen immediately; the auth event locks the rest.
    // Local data stays on this device, bound to this account.
    setRespondents([]);
    setSelectedUuid(null);
    setPreviews([]);
    setView("list");
    await supabase?.auth.signOut();
  };

  const forgotPassword = async () => {
    if (!supabase) return;
    setLoginError("");
    setAuthMessage("");
    if (!loginEmail.trim()) {
      setLoginError(t(lang, "enterEmailFirst"));
      return;
    }
    const redirectTo = window.location.origin + import.meta.env.BASE_URL;
    const { error } = await supabase.auth.resetPasswordForEmail(loginEmail.trim(), { redirectTo });
    if (error) {
      setLoginError(`${t(lang, "resetEmailFailed")}: ${error.message}`);
    } else {
      // Same wording whether or not the account exists (no enumeration).
      setAuthMessage(t(lang, "resetEmailSent"));
    }
  };

  // Guard: data views need a session (see access.ts), users view is
  // admin-only, account view needs a session (recovery counts).
  // Direct state access falls back to the list / login screen.
  useEffect(() => {
    if (view === "users" && role !== null && role !== "admin") setView("list");
    if (!canShowView(accessState, view)) setView("list");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, role, userId, authReady, recovery]);

  const selected = respondents.find((r) => r.uuid === selectedUuid) ?? null;

  const save = useCallback(async (r: Respondent) => {
    const owner = ownerRef.current;
    if (!owner) return null; // signed out: nothing may be written
    const database = dbForOwner(owner);
    const existing = await database.respondents.get(r.uuid);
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
    await database.respondents.put(updated);
    if (ownerRef.current !== owner) return updated;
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
    if (!dataAccessible || role === "researcher") return;
    const r = emptyRespondent();
    if (!(await save(r))) return;
    setSelectedUuid(r.uuid);
    setView("editor");
  };

  const onImportFiles = async (files: FileList | null) => {
    if (!files || !dataAccessible || role === "researcher") return;
    const existingIds = respondents.map((r) => r.id);
    const results: ImportPreview[] = [];
    for (const file of Array.from(files)) {
      const data = await file.arrayBuffer();
      results.push(await parseLegacyWorkbook(data, file.name, existingIds));
    }
    setPreviews(results);
  };

  const confirmImport = async (preview: ImportPreview) => {
    if (preview.duplicateId || !dataAccessible || role === "researcher") return;
    await save(preview.respondent);
    setPreviews((prev) => prev.filter((p) => p !== preview));
  };

  const deleteRespondent = async (r: LocalRespondent) => {
    if (!activeDb || !dataAccessible || role === "researcher") return;
    if (!window.confirm(t(lang, "confirmDelete"))) return;
    if (r.baseRevision === null) {
      await activeDb.respondents.delete(r.uuid); // never synced: nothing to tombstone
    } else {
      await activeDb.respondents.put({ ...r, deletedAt: new Date().toISOString(), dirty: true });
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
          <button type="button" className="brand" title={t(lang, "home")}
            aria-label={t(lang, "home")} onClick={() => setView("list")}>
            <AppIcon />
            <h1>{t(lang, "appTitle")}</h1>
          </button>
          <div className="subtitle">{t(lang, "appSubtitle")} · <span title={t(lang, "metTableHint")}>{t(lang, "metTable")}: {MET_TABLE_VERSION}</span></div>
        </div>
        <div className="row">
          {savedAt && dataAccessible && <small>{t(lang, "autosaved")} {savedAt}</small>}
          <span className={`badge badge-${connectivity}`}>
            {t(lang, connectivity === "checking" ? "checkingConnection" : connectivity)}
          </span>
          {supabaseConfigured && userEmail && (
            <>
              <small>
                {t(lang, "loggedInAs")} {displayName ? `${displayName} (${userEmail})` : userEmail}
                {role && <> · {t(lang, `role_${role}`)}</>}
              </small>
              <button onClick={() => void doSync()} disabled={syncing || !online}>
                {syncing ? t(lang, "syncing") : t(lang, "syncNow")}
              </button>
              <small>
                {t(lang, "lastSync")}:{" "}
                {lastSync ? new Date(lastSync).toLocaleString() : t(lang, "never")}
              </small>
              {role === "admin" && (
                <button className={view === "users" ? "active" : ""}
                  onClick={() => setView("users")}>{t(lang, "users")}</button>
              )}
              <button className={view === "account" ? "active" : ""}
                onClick={() => setView("account")}>{t(lang, "myAccount")}</button>
              <button onClick={() => void logout()}>{t(lang, "logout")}</button>
            </>
          )}
          <button className={view === "help" ? "active" : ""}
            onClick={() => { if (view !== "help" && view !== "versions") setPrevView(view); setView("help"); }}>
            {t(lang, "help")}
          </button>
          <button type="button" className={`lang-btn ${lang === "lv" ? "active" : ""}`}
            aria-pressed={lang === "lv"} aria-label="Latviešu valoda / Latvian"
            title="Latviešu valoda / Latvian" onClick={() => setLang("lv")}>
            <FlagLv /> LV
          </button>
          <button type="button" className={`lang-btn ${lang === "en" ? "active" : ""}`}
            aria-pressed={lang === "en"} aria-label="English / Angļu valoda"
            title="English / Angļu valoda" onClick={() => setLang("en")}>
            <FlagUk /> EN
          </button>
        </div>
      </header>
      <main>
        {!supabaseConfigured && (
          <section className="card warn">{t(lang, "supabaseNotConfigured")}</section>
        )}
        {loginError && (
          <section className="card closure-bad">{loginError}</section>
        )}
        {authMessage && (
          <section className="card">{authMessage}</section>
        )}
        {role === "researcher" && dataAccessible && (
          <section className="card warn">{t(lang, "readOnly")}</section>
        )}
        {syncErrors.length > 0 && dataAccessible && (
          <section className="card closure-bad">
            {t(lang, "syncErrors")}: {syncErrors.join("; ")}
          </section>
        )}
        {connectivity === "offline" && supabaseConfigured && userEmail && (
          <section className="card warn">
            {visible.some((r) => r.dirty)
              ? t(lang, "offlineWaiting")
              : t(lang, "offlineLocal")}
          </section>
        )}
        {dataAccessible && conflicts.length > 0 && view !== "conflicts" && (
          <section className="card">
            <button className="primary" onClick={() => setView("conflicts")}>
              {t(lang, "conflicts")} ({conflicts.length})
            </button>
          </section>
        )}
        {supabaseConfigured && !authReady && view !== "help" && view !== "versions" && (
          <section className="card">{t(lang, "checkingSession")}</section>
        )}
        {showLoginScreen(accessState, view) && (
          <section className="card">
            <h2>{t(lang, "loginTitle")}</h2>
            <p>{t(lang, "loginHint")}</p>
            {connectivity === "offline" && (
              <p className="warn">{t(lang, "loginNeedsConnection")}</p>
            )}
            <div className="row">
              <input placeholder={t(lang, "email")} type="email" value={loginEmail}
                autoComplete="username"
                onChange={(e) => setLoginEmail(e.target.value)} />
              <input placeholder={t(lang, "password")} type="password" value={loginPassword}
                autoComplete="current-password"
                onChange={(e) => setLoginPassword(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void login(); }} />
              <button className="primary" onClick={() => void login()}>{t(lang, "login")}</button>
              <button onClick={() => void forgotPassword()}>{t(lang, "forgotPassword")}</button>
            </div>
          </section>
        )}
        {view === "conflicts" && dataAccessible && activeDb && userId && (
          <Conflicts lang={lang} conflicts={conflicts} database={activeDb} userId={userId}
            onResolved={async () => { await reload(); }} />
        )}
        {view === "versions" && (
          <VersionHistory lang={lang} onBack={() => setView(prevView)} />
        )}
        {view === "help" && (
          <HelpPage lang={lang} onBack={() => setView(prevView)} />
        )}
        {view === "users" && role === "admin" && canShowView(accessState, view) && (
          <UserAdmin lang={lang} currentUserId={userId} online={online}
            onOwnRoleChanged={(r) => { setRole(r); if (r !== "admin") setView("list"); }} />
        )}
        {view === "users" && role !== "admin" && canShowView(accessState, view) && (
          <section className="card warn">{t(lang, "usersOffline")}</section>
        )}
        {view === "account" && canShowView(accessState, view) && (
          <Account lang={lang} email={userEmail} recovery={recovery}
            displayName={displayName} nameAvailable={nameAvailable} online={online}
            onNameSaved={setDisplayName}
            onPasswordSet={() => { setRecovery(false); setView("list"); }} />
        )}
        {view === "list" && dataAccessible && (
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
            <div className="table-scroll">
            <table className="respondent-table">
              <thead>
                <tr>
                  <th>ID</th><th>{t(lang, "status")}</th>
                  <th>{t(lang, "surveyDate")}</th>
                  <th>{t(lang, "periods")}</th><th>{t(lang, "completeness")}</th>
                  <th>{t(lang, "warnings")}</th><th>{t(lang, "sync")}</th><th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.uuid}>
                    <td>{r.id || "—"}</td>
                    <td><span className="badge">{t(lang, r.status)}</span></td>
                    <td>{formatSurveyDate(lang, r.surveyDate)}</td>
                    <td>{r.periods.length}</td>
                    <td>{Math.round(completeness(r) * 100)}%</td>
                    <td className="warn">{validateRespondent(r).length}</td>
                    <td>
                      <span className="badge">
                        {t(lang, `sync_${syncStatusOf(r, supabaseConfigured && !!userEmail)}`)}
                      </span>
                    </td>
                    <td>
                      <button onClick={() => { setSelectedUuid(r.uuid); setView("analysis"); }}>
                        {t(lang, "analysis")}
                      </button>{" "}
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
            </div>
          </section>
        )}

        {view === "import" && dataAccessible && role !== "researcher" && (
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

        {(view === "editor" || view === "analysis") && dataAccessible && selected && (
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
      <footer>
        <span>
          <button type="button" className="footer-brand" title={t(lang, "home")}
            onClick={() => setView("list")}><strong>CalcRevolutions</strong></button>
          {" "}v{APP_VERSION} · {t(lang, "footerTagline")}
        </span>
        <span className="row">
          <button className="footer-link"
            onClick={() => { if (view !== "help" && view !== "versions") setPrevView(view); setView("help"); }}>
            {t(lang, "help")}
          </button>
          <button className="footer-link"
            onClick={() => { if (view !== "versions" && view !== "help") setPrevView(view); setView("versions"); }}>
            {t(lang, "versionHistory")}
          </button>
        </span>
      </footer>
    </>
  );
}

// Clock mark, same design as public/icon.svg (PWA icon).
function AppIcon() {
  return (
    <svg className="app-icon" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="110" fill="#2c4066" />
      <circle cx="256" cy="256" r="150" fill="none" stroke="#ffffff" strokeWidth="38" />
      <path d="M256 256 L256 150 M256 256 L342 302" stroke="#ffffff"
        strokeWidth="38" strokeLinecap="round" fill="none" />
      <circle cx="256" cy="256" r="26" fill="#e8a13a" />
    </svg>
  );
}


// Inline flag icons for the language switcher (no external images).
function FlagLv() {
  return (
    <svg className="flag" viewBox="0 0 60 30" aria-hidden="true" focusable="false">
      <rect width="60" height="30" fill="#9e3039" />
      <rect y="12" width="60" height="6" fill="#ffffff" />
    </svg>
  );
}

function FlagUk() {
  return (
    <svg className="flag" viewBox="0 0 60 30" aria-hidden="true" focusable="false">
      <rect width="60" height="30" fill="#012169" />
      <path d="M0 0 L60 30 M60 0 L0 30" stroke="#ffffff" strokeWidth="6" />
      <path d="M0 0 L60 30 M60 0 L0 30" stroke="#c8102e" strokeWidth="2.4" />
      <path d="M30 0 V30 M0 15 H60" stroke="#ffffff" strokeWidth="10" />
      <path d="M30 0 V30 M0 15 H60" stroke="#c8102e" strokeWidth="6" />
    </svg>
  );
}

const ROLES: Role[] = ["admin", "interviewer", "researcher"];

function UserAdmin({
  lang, currentUserId, online, onOwnRoleChanged,
}: {
  lang: Language;
  currentUserId: string | null;
  online: boolean;
  onOwnRoleChanged: (role: Role) => void;
}) {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    let data: UserProfile[] | null = null;
    let err: { message: string } | null = null;
    ({ data, error: err } = await supabase
      .from("profiles")
      .select("id,email,display_name,role,created_at")
      .order("email") as { data: UserProfile[] | null; error: { message: string } | null });
    if (err && isDisplayNameMissing(err)) {
      // Migration 0002 not run yet: list still works, names just absent.
      ({ data, error: err } = await supabase
        .from("profiles")
        .select("id,email,role,created_at")
        .order("email") as { data: UserProfile[] | null; error: { message: string } | null });
    }
    setLoading(false);
    if (err) {
      setError(`${t(lang, "usersLoadFailed")}: ${err.message}`);
    } else {
      setError("");
      const rows = data ?? [];
      rows.sort((a, b) => profileLabel(a).localeCompare(profileLabel(b), lang));
      setProfiles(rows);
    }
  }, [lang]);

  useEffect(() => { void load(); }, [load]);

  const changeRole = async (target: UserProfile, newRole: Role) => {
    if (!supabase) return;
    setNotice("");
    setError("");
    const decision = decideRoleChange(profiles, currentUserId, target.id, newRole);
    if (!decision.allowed) {
      if (decision.reason === "last-admin") setError(t(lang, "lastAdminWarning"));
      return;
    }
    if (decision.needsConfirm && !window.confirm(t(lang, "confirmDemoteAdmin"))) return;
    setBusyId(target.id);
    const { error: err } = await supabase
      .from("profiles")
      .update({ role: newRole })
      .eq("id", target.id);
    setBusyId(null);
    if (err) {
      setError(`${t(lang, "roleChangeFailed")}: ${err.message}`);
      await load();
      return;
    }
    setNotice(`${t(lang, "roleChanged")}: ${profileLabel(target)} → ${t(lang, `role_${newRole}_short`)}`);
    await load();
    if (target.id === currentUserId) onOwnRoleChanged(newRole);
  };

  return (
    <section className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>{t(lang, "users")}</h2>
        <button onClick={() => void load()} disabled={loading || !online}>
          {t(lang, "refresh")}
        </button>
      </div>
      <p><small className="muted">{t(lang, "usersHint")}</small></p>
      {!online && <p className="warn">{t(lang, "usersOffline")}</p>}
      {error && <p className="closure-bad">{error}</p>}
      {notice && <p>{notice}</p>}
      {loading ? (
        <p>{t(lang, "usersLoading")}</p>
      ) : (
        <div className="table-scroll">
        <table className="users-table">
          <thead>
            <tr>
              <th>{t(lang, "userEmail")}</th>
              <th>{t(lang, "userRole")}</th>
              <th>{t(lang, "userCreated")}</th>
            </tr>
          </thead>
          <tbody>
            {profiles.map((p) => (
              <tr key={p.id}>
                <td>
                  {cleanDisplayName(p.display_name) ? (
                    <>
                      {cleanDisplayName(p.display_name)}
                      <br /><small className="muted">{p.email}</small>
                    </>
                  ) : (
                    p.email
                  )}
                  {p.id === currentUserId && (
                    <span className="badge" style={{ marginLeft: 8 }}>{t(lang, "you")}</span>
                  )}
                </td>
                <td>
                  <select value={p.role} disabled={!online || busyId === p.id}
                    onChange={(e) => void changeRole(p, e.target.value as Role)}>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>{t(lang, `role_${r}_short`)}</option>
                    ))}
                  </select>
                </td>
                <td>
                  {p.created_at
                    ? new Date(p.created_at).toLocaleDateString(lang === "lv" ? "lv-LV" : "en-GB")
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </section>
  );
}

function Account({
  lang, email, recovery, displayName, nameAvailable, online, onNameSaved, onPasswordSet,
}: {
  lang: Language;
  email: string | null;
  recovery: boolean;
  displayName: string | null;
  nameAvailable: boolean;
  online: boolean;
  onNameSaved: (name: string | null) => void;
  onPasswordSet: () => void;
}) {
  const [name, setName] = useState(displayName ?? "");
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState("");
  const [nameNotice, setNameNotice] = useState("");
  useEffect(() => { setName(displayName ?? ""); }, [displayName]);

  const saveName = async () => {
    if (!supabase) return;
    setNameError("");
    setNameNotice("");
    setNameBusy(true);
    const cleaned = cleanDisplayName(name);
    const { error: err } = await supabase.rpc("set_display_name", { p_name: cleaned });
    setNameBusy(false);
    if (err) {
      setNameError(isDisplayNameMissing(err)
        ? t(lang, "nameNotAvailable")
        : `${t(lang, "nameSaveFailed")}: ${err.message}`);
      return;
    }
    setName(cleaned ?? "");
    onNameSaved(cleaned);
    setNameNotice(t(lang, "nameSaved"));
  };
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!supabase) return;
    setError("");
    setNotice("");
    if (password.length < 8) { setError(t(lang, "passwordTooShort")); return; }
    if (password !== repeat) { setError(t(lang, "passwordsDontMatch")); return; }
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError(`${t(lang, "passwordChangeFailed")}: ${err.message}`);
      return;
    }
    setPassword("");
    setRepeat("");
    setNotice(t(lang, "passwordChanged"));
    if (recovery) onPasswordSet();
  };

  return (
    <section className="card">
      <h2>{recovery ? t(lang, "setNewPassword") : t(lang, "myAccount")}</h2>
      {email && <p><small className="muted">{t(lang, "loggedInAs")} {email}</small></p>}
      {!recovery && (
        <>
          <h3>{t(lang, "displayName")}</h3>
          <p><small className="muted">{t(lang, "displayNameHint")}</small></p>
          {!nameAvailable && <p className="warn">{t(lang, "nameNotAvailable")}</p>}
          {nameError && <p className="closure-bad">{nameError}</p>}
          {nameNotice && <p>{nameNotice}</p>}
          <div className="row">
            <input type="text" autoComplete="name" maxLength={100}
              placeholder={t(lang, "displayNamePlaceholder")} value={name}
              disabled={!nameAvailable || !online}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void saveName(); }} />
            <button className="primary" disabled={nameBusy || !nameAvailable || !online}
              onClick={() => void saveName()}>
              {t(lang, "saveName")}
            </button>
          </div>
          <h3>{t(lang, "changePassword")}</h3>
        </>
      )}
      <p><small className="muted">
        {recovery ? t(lang, "recoveryHint") : t(lang, "changePasswordHint")}
      </small></p>
      {error && <p className="closure-bad">{error}</p>}
      {notice && <p>{notice}</p>}
      <div className="row">
        <input type="password" autoComplete="new-password"
          placeholder={t(lang, "newPassword")} value={password}
          onChange={(e) => setPassword(e.target.value)} />
        <input type="password" autoComplete="new-password"
          placeholder={t(lang, "repeatPassword")} value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void submit(); }} />
        <button className="primary" disabled={busy} onClick={() => void submit()}>
          {recovery ? t(lang, "setNewPassword") : t(lang, "changePassword")}
        </button>
      </div>
    </section>
  );
}

function HelpPage({ lang, onBack }: { lang: Language; onBack: () => void }) {
  const help = HELP[lang];
  return (
    <section className="card help-page">
      <button onClick={onBack}>{t(lang, "backGeneric")}</button>
      <h2>{help.title}</h2>
      <p>{help.intro}</p>
      <nav className="help-toc">
        {help.sections.map((section, i) => (
          <a key={i} href={`#help-${i}`}>{section.heading}</a>
        ))}
      </nav>
      {help.sections.map((section, i) => (
        <div key={i} id={`help-${i}`} className="help-section">
          <h3>{section.heading}</h3>
          {section.paragraphs?.map((paragraph, j) => <p key={j}>{paragraph}</p>)}
          {section.bullets && (
            <ul>
              {section.bullets.map((bullet, j) => <li key={j}>{bullet}</li>)}
            </ul>
          )}
          {section.formulas && (
            <pre className="help-formulas">{section.formulas.join("\n")}</pre>
          )}
        </div>
      ))}
    </section>
  );
}

function VersionHistory({ lang, onBack }: { lang: Language; onBack: () => void }) {
  return (
    <section className="card">
      <button onClick={onBack}>{t(lang, "backGeneric")}</button>
      <h2>{t(lang, "versionHistory")}</h2>
      <p><small className="muted">{t(lang, "versionHistoryNote")}</small></p>
      {CHANGELOG.map((entry) => (
        <div key={entry.version} className="version-entry">
          <h3>
            v{entry.version}
            <small className="muted"> · {entry.date}</small>
            {entry.version === APP_VERSION && (
              <span className="badge" style={{ marginLeft: 8 }}>
                {t(lang, "currentVersion")}
              </span>
            )}
          </h3>
          <ul>
            {entry.items[lang].map((item, i) => <li key={i}>{item}</li>)}
          </ul>
        </div>
      ))}
    </section>
  );
}

function dayTypeDefaultName(lang: Language, dayType: DayType): string {
  return t(lang, dayType.kind === "vacation" ? "vacation" : dayType.kind);
}

/** Display name: the user's own name when set, else the translated default. */
function dayTypeTitle(lang: Language, dayType: DayType): string {
  return dayType.name.trim() || dayTypeDefaultName(lang, dayType);
}

function Editor({
  lang, respondent, update,
}: {
  lang: Language;
  respondent: Respondent;
  update: (mutate: (r: Respondent) => void) => void;
}) {
  const warnings = validateRespondent(respondent);
  // Collapsible periods/day types; state remembered while editing.
  // Default: first period open, others collapsed; day types open.
  const [openPeriods, setOpenPeriods] = useState<Record<string, boolean>>({});
  const [openDayTypes, setOpenDayTypes] = useState<Record<string, boolean>>({});
  const periodOpen = (uuid: string, index: number) => openPeriods[uuid] ?? index === 0;
  const dayTypeOpen = (uuid: string) => openDayTypes[uuid] ?? true;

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
            <select value={respondent.status} title={t(lang, "statusHint")}
              onChange={(e) => update((r) => { r.status = e.target.value as Respondent["status"]; })}>
              <option value="draft">{t(lang, "draft")}</option>
              <option value="complete">{t(lang, "complete")}</option>
              <option value="checked">{t(lang, "checked")}</option>
            </select>
            <small className="muted">{t(lang, "statusHint")}</small>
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
            {periodsOutOfOrder(respondent.periods) && (
              <button onClick={() => update((r) => { r.periods = sortPeriods(r.periods); })}>
                {t(lang, "sortPeriods")}
              </button>
            )}
          </>
        )}
      </section>

      {respondent.periods.map((period, pi) => {
        const open = periodOpen(period.uuid, pi);
        const closures = period.dayTypes
          .filter((dt) => dt.daysPerWeek > 0 && dt.weeksPerYear > 0)
          .map((dt) => `${dayTypeTitle(lang, dt)} ${dayTypeHours(dt).toFixed(2)} h`)
          .join(" · ");
        return (
        <section className="card" key={period.uuid}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <button className="toggle" aria-expanded={open}
              title={open ? t(lang, "collapse") : t(lang, "expand")}
              onClick={() => setOpenPeriods((s) => ({ ...s, [period.uuid]: !open }))}>
              {open ? "▾" : "▸"}{" "}
              <strong>{period.name || `${t(lang, "periods")} ${pi + 1}`}</strong>
              <small className="muted">
                {period.from && period.to && (
                  <> · {period.from} – {period.to} · {inclusiveDays(period.from, period.to)} {t(lang, "days")}</>
                )}
                {closures && <> · {closures}</>}
              </small>
            </button>
            <div className="row">
              <button onClick={() => update((r) => {
                r.periods.splice(pi + 1, 0, cloneWithNewUuids(r.periods[pi]));
              })}>{t(lang, "duplicate")}</button>
              <button className="danger" onClick={() => update((r) => {
                r.periods.splice(pi, 1);
              })}>{t(lang, "delete")}</button>
            </div>
          </div>
          {open && (
          <>
          <div className="row">
            <label>{t(lang, "periodName")}
              <input value={period.name}
                onChange={(e) => update((r) => { r.periods[pi].name = e.target.value; })} />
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
              open={dayTypeOpen(dayType.uuid)}
              onToggle={() => setOpenDayTypes((s) => ({ ...s, [dayType.uuid]: !dayTypeOpen(dayType.uuid) }))}
              onDuplicate={() => update((r) => {
                const src = r.periods[pi].dayTypes[di];
                r.periods[pi].dayTypes.splice(di + 1, 0,
                  duplicateDayType(src, dayTypeTitle(lang, src), t(lang, "copySuffix")));
              })}
              onDelete={() => update((r) => { r.periods[pi].dayTypes.splice(di, 1); })}
              update={(mutate) => update((r) => mutate(r.periods[pi].dayTypes[di]))} />
          ))}
          <button onClick={() => update((r) => {
            r.periods[pi].dayTypes.push({
              uuid: newUuid(), kind: "custom", name: "",
              daysPerWeek: 1, weeksPerYear: 52.18, entries: [],
            });
          })}>{t(lang, "addDayType")}</button>
          </>
          )}
        </section>
        );
      })}
      <button className="primary" onClick={() => update((r) => { r.periods.push(emptyPeriod()); })}>
        {t(lang, "addPeriod")}
      </button>
    </>
  );
}

function DayTypeEditor({
  lang, dayType, open, onToggle, onDuplicate, onDelete, update,
}: {
  lang: Language;
  dayType: DayType;
  open: boolean;
  onToggle: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  update: (mutate: (dt: DayType) => void) => void;
}) {
  const [pickers, setPickers] = useState<Record<string, string>>({});
  const hours = dayTypeHours(dayType);
  const active = dayType.daysPerWeek > 0 && dayType.weeksPerYear > 0;
  const title = dayTypeTitle(lang, dayType);

  const addEntry = (categoryCode: Entry["categoryCode"]) => {
    const sub = subcategoryByCode.get(pickers[categoryCode] ?? "");
    if (!sub || sub.categoryCode !== categoryCode) return;
    const entry: Entry = {
      uuid: newUuid(), categoryCode: sub.categoryCode, subcategoryCode: sub.code,
      value: 0, unit: "h/day", comment: "", uncertain: false,
    };
    update((dt) => { dt.entries.push(entry); });
  };

  return (
    <div className="daytype">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button className="toggle" aria-expanded={open}
          title={open ? t(lang, "collapse") : t(lang, "expand")} onClick={onToggle}>
          {open ? "▾" : "▸"} <strong>{title}</strong>
          <small className="muted">
            {" "}· {dayType.daysPerWeek} × {dayType.weeksPerYear}
            {active && <> · {t(lang, "closure")}: {hours.toFixed(2)} / 24 h</>}
          </small>
        </button>
        <div className="row">
          {active && (
            <span className={Math.abs(hours - 24) <= 0.25 ? "closure-ok" : "closure-bad"}>
              {hours.toFixed(2)} / 24 h
            </span>
          )}
          <button onClick={onDuplicate}>{t(lang, "duplicateDayType")}</button>
          <button className="danger" onClick={onDelete}>{t(lang, "delete")}</button>
        </div>
      </div>
      {open && (
      <>
      <div className="row">
        <label>{t(lang, "dayTypeName")}
          <input value={dayType.name} placeholder={dayTypeDefaultName(lang, dayType)}
            onChange={(e) => update((dt) => { dt.name = e.target.value; })} />
        </label>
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

      {CATEGORIES.map((cat) => {
        const entries = dayType.entries
          .map((entry, ei) => ({ entry, ei }))
          .filter(({ entry }) => entry.categoryCode === cat.code);
        const subHours = entries.reduce(
          (s, { entry }) => s + entryHoursPerDayTypeDay(entry, dayType), 0);
        const subMetWeek = entries.reduce(
          (s, { entry }) => s + entryHoursPerDayTypeDay(entry, dayType) * entryMet(entry), 0)
          * dayType.daysPerWeek * dayType.weeksPerYear / 52.18;
        return (
          <div key={cat.code} className="category-group">
            <div className="row category-header" style={{ justifyContent: "space-between" }}>
              <strong>{cat.names[lang]}</strong>
              <small className="muted">
                {subHours.toFixed(2)} {t(lang, "hoursPerDay")} · {subMetWeek.toFixed(2)} {t(lang, "metPerWeek")}
              </small>
            </div>
            {entries.map(({ entry, ei }) => {
              const sub = entry.subcategoryCode
                ? subcategoryByCode.get(entry.subcategoryCode) : null;
              return (
                <div className="entry" key={entry.uuid} style={{ marginLeft: 24 }}>
                  <span className="name">
                    {sub ? sub.names[lang] : entry.originalName ?? cat.names[lang]}
                    {sub && <small className="muted"> · {sub.met} MET</small>}
                    {!sub && (
                      <span className="badge warn-badge">{t(lang, "categoryOnlyWarning")}</span>
                    )}
                  </span>
                  {!sub && (
                    <select aria-label={t(lang, "assignSubcategory")} value=""
                      onChange={(e) => update((dt) => {
                        dt.entries[ei].subcategoryCode = e.target.value;
                        delete dt.entries[ei].originalName;
                      })}>
                      <option value="">{t(lang, "assignSubcategory")}</option>
                      {SUBCATEGORIES.filter((s) => s.categoryCode === cat.code).map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.names[lang]} · {s.met} MET
                        </option>
                      ))}
                    </select>
                  )}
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
                  <label style={{ flexDirection: "row", alignItems: "center" }}
                    title={t(lang, "uncertainHint")}>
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
            <div className="row" style={{ marginLeft: 24, marginTop: 4 }}>
              <select value={pickers[cat.code] ?? ""} style={{ maxWidth: 520 }}
                aria-label={`${t(lang, "addEntry")}: ${cat.names[lang]}`}
                onChange={(e) => setPickers((s) => ({ ...s, [cat.code]: e.target.value }))}>
                <option value="">{t(lang, "choose")}</option>
                {SUBCATEGORIES.filter((s) => s.categoryCode === cat.code).map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.names[lang]} · {s.met} MET
                  </option>
                ))}
              </select>
              <button onClick={() => addEntry(cat.code)} disabled={!pickers[cat.code]}>
                {t(lang, "addEntry")}
              </button>
            </div>
          </div>
        );
      })}
      </>
      )}
    </div>
  );
}

function CategoryTable({
  lang, categories, total,
}: {
  lang: Language;
  categories: CategoryTotals[];
  total: CategoryTotals;
}) {
  return (
    <div className="table-scroll">
    <table className="analysis-table">
      <thead>
        <tr>
          <th>{t(lang, "category")}</th>
          <th className="num">{t(lang, "hoursPerDay")}</th>
          <th className="num">{t(lang, "metPerWeek")}</th>
          <th className="num">{t(lang, "kcalPerWeek")}</th>
        </tr>
      </thead>
      <tbody>
        {categories.map((c) => (
          <tr key={c.categoryCode}>
            <td>{CATEGORIES.find((x) => x.code === c.categoryCode)?.names[lang]}</td>
            <td className="num">{c.hoursPerDay.toFixed(2)}</td>
            <td className="num">{c.metPerWeek.toFixed(2)}</td>
            <td className="num">{c.kcalPerWeek === null ? "—" : c.kcalPerWeek.toFixed(0)}</td>
          </tr>
        ))}
        <tr className="total">
          <td>{t(lang, "total")}</td>
          <td className="num">{total.hoursPerDay.toFixed(2)}</td>
          <td className="num">{total.metPerWeek.toFixed(2)}</td>
          <td className="num">{total.kcalPerWeek === null ? "—" : total.kcalPerWeek.toFixed(0)}</td>
        </tr>
      </tbody>
    </table>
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
  const dated = respondent.periods.filter((p) => p.from && p.to);
  const defaultFrom = dated.reduce((m, p) => (p.from < m ? p.from : m), dated[0]?.from ?? "");
  const defaultTo = dated.reduce((m, p) => (p.to > m ? p.to : m), dated[0]?.to ?? "");
  const [intervalFrom, setIntervalFrom] = useState(defaultFrom);
  const [intervalTo, setIntervalTo] = useState(defaultTo);
  const overall = analyzeRange(respondent, method);
  const interval = analyzeRange(
    respondent, method, intervalFrom || defaultFrom, intervalTo || defaultTo);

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
      <p><small className="muted"><span title={t(lang, "metTableHint")}>{t(lang, "metTable")}: {MET_TABLE_VERSION}</span> · kcal/week = MET-hours/day / 24 × BMR × 7</small></p>

      <h3>
        {t(lang, "overallAnalysis")}
        <small className="muted">
          {" "}· {overall.from} – {overall.to} · {overall.coveredDays} {t(lang, "days")}
        </small>
      </h3>
      <CategoryTable lang={lang} categories={overall.categories} total={overall.total} />

      <h3>{t(lang, "intervalAnalysis")}</h3>
      <div className="row">
        <label>{t(lang, "from")}
          <input type="date" value={intervalFrom}
            onChange={(e) => setIntervalFrom(e.target.value)} />
        </label>
        <label>{t(lang, "to")}
          <input type="date" value={intervalTo}
            onChange={(e) => setIntervalTo(e.target.value)} />
        </label>
        <span className="badge">
          {t(lang, "coverage")}: {interval.coveragePct.toFixed(1)}%
          {" "}({interval.coveredDays} / {interval.totalDays} {t(lang, "coveredDays")})
        </span>
      </div>
      <CategoryTable lang={lang} categories={interval.categories} total={interval.total} />

      {respondent.periods.map((period) => {
        const a = analyzePeriod(respondent, period, method);
        return (
          <div key={period.uuid}>
            <h3>
              {period.name || period.from} ({period.from} – {period.to}, {a.periodDays} {t(lang, "days")})
              {a.bmr !== null && <small className="muted"> · BMR {a.bmr.toFixed(0)} kcal/day</small>}
            </h3>
            <CategoryTable lang={lang} categories={a.categories} total={a.total} />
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
  lang, conflicts, database, userId, onResolved,
}: {
  lang: Language;
  conflicts: LocalRespondent[];
  database: CalcDb;
  userId: string;
  onResolved: () => Promise<void>;
}) {
  const [message, setMessage] = useState("");
  const resolve = async (uuid: string, choice: ConflictChoice) => {
    const res = await resolveConflict(database, uuid, choice, userId);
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
