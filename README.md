# CalcRevolutions

Lifetime activity calculator — new version, replacing CalcReloaded.
Phase 2: local IndexedDB replica + Supabase central database with
accounts, roles and conflict-safe sync. Until the anon key is configured
(see setup below) the app runs local-only and shows a banner.

The old tool (`theoreman/CalcReloaded`) is untouched and keeps working.
This repository is `TheOreMan/CalcRevolutions`; the future GitHub Pages
address is https://theoreman.github.io/CalcRevolutions/ (Vite `base` is set
to `/CalcRevolutions/`).

## Run / test / build

```bash
npm install
npm run dev      # local development
npm test         # Vitest unit tests (calculations + legacy Excel import)
npm run build    # typecheck + production build into dist/
npm run preview  # preview the production build
```

## What phase 1 contains

- Respondent list (search, status, completeness, warning count, sync
  placeholder "local only"), create/edit respondents with autosave to
  IndexedDB on every change.
- Periods (add/duplicate/delete) with day types and sensible volume defaults
  (workdays 5, weekends 2, vacation 7 × 4 weeks), activity entries picked
  from the subcategory catalogue with MET shown, decimal comma accepted.
- Analysis per period: h/day, MET/week, kcal/week with a total column.
  BMR method selector: **Mifflin-St Jeor by default**, Harris-Benedict
  (revised, women's constant 447.593) selectable. Single documented kcal
  method: `kcal/week = MET-hours/day / 24 × BMR × 7`.
- Validation warnings instead of silent wrong numbers: category without
  subcategory (0 MET), unknown subcategory, day type ≠ 24 h, period
  overlap/gap/out-of-order/after survey date, missing weight/height,
  volume out of range. Empty periods produce zeros, never NaN.
- Legacy Excel import: parses the old tool's export layout (Latvian and
  English), maps subcategory names to codes, shows a preview with a
  validation report, unknown subcategories and duplicate-ID detection
  before anything is saved.
- Catalogue: 7 categories, 121 subcategories with MET values transcribed as
  data from CalcReloaded v4.3 (`src/domain/catalog.ts`,
  `MET_TABLE_VERSION = "legacy-4.3"`; original MET sources were not
  documented in the old tool and still need documenting).
- UI languages: Latvian and English complete; data is stored by codes, so
  the other five legacy languages (it/es/fr/uk/vi) can be added as
  dictionaries + subcategory names without touching data.
- CI workflow (test + build) and a GitHub Pages deploy workflow
  (`.github/workflows/`). Pages must be enabled in repo settings with
  source "GitHub Actions" before the deploy workflow can publish.

## Phase 2: Supabase setup (one-time, for Edgars)

Supabase project: `fytgehgzacvozexcojkf`
(https://fytgehgzacvozexcojkf.supabase.co), free plan, Central EU
(Frankfurt). Do these steps once, in order:

1. **Create the schema.** Supabase dashboard → SQL Editor → New query →
   paste the whole `supabase/migrations/0001_init.sql` → Run. It creates
   `profiles`, `respondents`, `respondent_history`, `app_health`, row-
   level security, the `push_respondent` function and a trigger that
   gives every new user an interviewer profile. Safe to re-run.
2. **Lock down sign-ups.** Authentication → Sign In / Providers → Email:
   keep email+password enabled, but turn **off** "Allow new users to
   sign up". Accounts are created manually only.
3. **Create users.** Authentication → Users → **Invite user** (the
   person receives an email and sets their own password) or **Add
   user** with a temporary password (tell them to change it in the app
   under "Mans konts" / "My account" after signing in). Each gets role
   `interviewer` automatically. One account per person is enough — an
   admin can also conduct interviews with the same account.
   Invite/reset emails come from Supabase's default sender. For the
   links in them to land in the app, set in Authentication → URL
   Configuration:
   - **Site URL**: `https://theoreman.github.io/CalcRevolutions/`
   - **Redirect URLs**: add `https://theoreman.github.io/CalcRevolutions/`
4. **Promote the first admin** in the SQL Editor (replace the email):
   `update public.profiles set role = 'admin' where email = 'you@example.com';`
   After that, roles are managed in the app itself: admins see a
   "Lietotāji" (Users) view listing all profiles with a role dropdown
   (the last admin cannot be demoted). Roles: admin = everything incl.
   account management and hard delete; interviewer = sees and edits
   all respondents; researcher = view only. Users change their own
   password under "Mans konts"; "Aizmirsu paroli" on the login form
   sends a reset email. User creation/deletion stays in the Supabase
   dashboard (it needs the service key, which never goes in the app).
   Each person can enter their first and last name under "Mans konts";
   it is shown in the admin user list next to the email.
4b. **Display-name migration (v0.4.4, one-time).** SQL Editor → paste
   the whole `supabase/migrations/0002_display_name.sql` → Run. It adds
   `profiles.display_name`, an own-row update policy, a trigger that
   stops non-admins changing role/email/id/created_at, and the
   `set_display_name` function the app uses. Safe to re-run. Until it
   is run, the app still works — the name field is just disabled with
   a note.
5. **Give the app the anon key.** Settings → API → copy the `anon`
   public key. Either paste it into `FALLBACK_ANON_KEY` in
   `src/supabaseClient.ts`, or (preferred) add GitHub Actions
   **variables** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
   (repo Settings → Secrets and variables → Actions → Variables) and
   re-run the Pages workflow. The anon key is publishable — row-level
   security protects the data. Never put the `service_role` key in code.
6. **Health + backup secrets.** Repo Settings → Secrets and variables →
   Actions → Secrets, add:
   - `SUPABASE_URL` = `https://fytgehgzacvozexcojkf.supabase.co`
   - `SUPABASE_SERVICE_KEY` = service-role key (Settings → API)
   - `SUPABASE_DB_URL` = database connection string (Settings →
     Database → Connection string → URI; use the direct/session
     connection, with the database password filled in)
   Then run both workflows once manually (Actions → Supabase health
   check / weekly backup → Run workflow) to verify. Afterwards the
   health check runs daily (real query + `app_health` stamp, keeps the
   free project from pausing; failure = GitHub emails the repo owner)
   and the backup runs weekly (pg_dump artifact, kept 30 days).
   Service key and DB URL live only in GitHub secrets — never in code
   or chat.

### How sync and conflicts work

- The app always works offline against the local IndexedDB replica;
  every change autosaves locally and marks the respondent dirty.
- Sync runs on login, when the connection returns, and via the
  "Sinhronizēt" button. Pull first, then push.
- Each respondent carries the server revision it is based on. Pushing
  with a stale base never overwrites: the server answers "conflict"
  and the app keeps both copies. The conflict screen offers keep-mine,
  take-server's, or merge-periods (union by period uuid; a period
  changed in both copies keeps yours and is listed). Every accepted
  version is kept in `respondent_history`.
- Deleting a respondent writes a tombstone (`deleted_at`) that syncs
  to other devices; history remains. Hard delete is admin-only in the
  database.
- Per-respondent status in the list: sinhronizēts / gaida
  sinhronizāciju / konflikts / tikai lokāli.
- If the free Supabase project ever pauses anyway, local work
  continues; sync resumes after restoring it in the dashboard.

Still later: Excel/PDF report export and tidy researcher table; cohort
views; life-timeline visualisation; remaining five UI languages.

## Offline use (PWA)

The production build is an installable PWA (`public/manifest.webmanifest`
+ `public/sw.js`, registered in `src/main.tsx`). The **first load needs
internet**; after that the app shell and assets are cached by the service
worker, so reloading with no connection opens the app with all local
IndexedDB data, and interviews can continue offline. Sync resumes
automatically when the connection returns. To install: open the site in
Chrome/Edge and use "Install app" (or "Add to Home screen" on mobile).
Navigations are network-first, so a new deploy is picked up when online;
hashed assets are cache-first. Bump `CACHE_VERSION` in `public/sw.js`
when its logic changes.

## Versioning and rollback

The footer shows the app version and links to the version history,
visible to every user (also logged out and researcher). `CHANGELOG.md`
in the repo root is the source of truth; `src/domain/changelog.ts` is an
embedded lv/en copy so the history works offline. For each release bump
all four together: `CHANGELOG.md` (new entry on top), `package.json`
version, `APP_VERSION` in `src/domain/version.ts`, and the entry in
`src/domain/changelog.ts`. `src/__tests__/changelog.test.ts` fails if
they drift apart.

Rollback to a previous version = redeploy that version's code (ask the
administrator/Muse, naming the version number from the history). Only
the app code changes; respondent data in Supabase and in browsers is
not rolled back.

The in-app help page ("Palīdzība" / "Help", content in
`src/domain/help.ts`, lv/en, visible also logged out) documents the
workflow and the exact calculation formulas. It must be updated in
the same release as any feature, workflow or formula change it
describes — treat a stale help page as a release blocker.

## Data notes

- Exact birth date is stored, as in the old tool (decision 2026-12-27).
- No respondent data or secrets belong in this repository. Local data
  lives in the browser's IndexedDB; once synced, the central copy is in
  Supabase (Frankfurt) with full version history. Unsynced local changes
  are lost if browser data is cleared.
