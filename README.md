# CalcRevolutions

Lifetime activity calculator — new version, replacing CalcReloaded.
Phase-1 prototype: **local only** (IndexedDB autosave, no accounts, no sync yet).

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

## Phase 2 (not in this prototype)

- Supabase (free plan, Central EU / Frankfurt) as the central database:
  accounts and roles (admin / interviewer / researcher; interviewers see
  all respondents), row-level security, sync of the local IndexedDB
  replica with revision-based conflict detection and three-way merge.
- Daily health/backup check in GitHub Actions (real database query,
  respondent/revision check, weekly backup export, failure alert) so the
  free Supabase project does not pause after 7 days of low activity.
- Excel/PDF report export and tidy researcher table; cohort views;
  life-timeline visualisation; PWA offline install.

## Data notes

- Exact birth date is stored, as in the old tool (decision 2026-12-27).
- No respondent data or secrets belong in this repository. Local data
  lives in the browser's IndexedDB; clearing browser data deletes it until
  phase-2 sync exists.
