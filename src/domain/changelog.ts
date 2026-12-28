import type { Language } from "./types";

// Embedded copy of CHANGELOG.md (repo root) so the version history works
// offline and without fetching. CHANGELOG.md is the source of truth;
// src/__tests__/changelog.test.ts checks that the versions and dates here
// match its headings and that the newest entry equals APP_VERSION.
// Newest first. When releasing: add the entry here (lv + en), in
// CHANGELOG.md, and bump package.json + src/domain/version.ts together.
export interface ChangelogEntry {
  version: string;
  date: string; // YYYY-MM-DD
  items: Record<Language, string[]>;
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.4.6",
    date: "2026-12-28",
    items: {
      lv: [
        "Palīdzības lapā un redaktorā pie statusa lauka izskaidroti respondenta statusi: melnraksts (intervija vēl notiek), pabeigts (ievade pabeigta, gatavs pārbaudei) un pārbaudīts (cits cilvēks pārskatījis un pieņēmis). Statuss mainās tikai manuāli un neko nebloķē.",
      ],
      en: [
        "The help page and the editor status field now explain the respondent statuses: draft (interview still in progress), complete (entry finished, ready for review) and checked (another person reviewed and accepted it). Status is changed only manually and blocks nothing.",
      ],
    },
  },
  {
    version: "0.4.5",
    date: "2026-12-28",
    items: {
      lv: [
        "Privātuma labojums: pēc izrakstīšanās respondentu dati vairs nav redzami vai rediģējami — rādās pieteikšanās ekrāns, un jaunu respondentu izveidot vai importēt nevar. Palīdzība un versiju vēsture paliek pieejama visiem.",
        "Mobilais izkārtojums: lietotne pielāgota tālruņa ekrānam (arī instalētai kā lietotne) — lapa vairs neiziet ārpus ekrāna platuma, galvene un pogas aplaužas, tabulas ritinās savā rāmī, ievades lauki kārtojas viens zem otra.",
        "Lokālie dati ierīcē ir piesaistīti kontam: cits lietotājs tajā pašā pārlūkā tavus lokālos respondentus neredz un nesinhronizē ar savu kontu. Nesinhronizētas izmaiņas pēc izrakstīšanās saglabājas un ir redzamas, piesakoties atkal ar to pašu kontu; izrakstoties lietotne par tām brīdina.",
      ],
      en: [
        "Privacy fix: after signing out, respondent data is no longer visible or editable — a sign-in screen is shown, and creating or importing respondents is not possible. Help and version history remain available to everyone.",
        "Mobile layout: the app is adapted to phone screens (including installed as an app) — the page no longer overflows the screen width, the header and buttons wrap, tables scroll within their own frame, and input fields stack one below another.",
        "Local data on the device is bound to the account: another user in the same browser does not see your local respondents or sync them under their account. Unsynced changes are kept after signing out and are visible when you sign in again with the same account; the app warns about them when you sign out.",
      ],
    },
  },
  {
    version: "0.4.4",
    date: "2026-12-28",
    items: {
      lv: [
        "Katrs lietotājs sadaļā \"Mans konts\" var ievadīt savu vārdu un uzvārdu; administrators to redz lietotāju sarakstā blakus e-pastam, un tas rādās arī galvenē. Ja vārds nav ievadīts, rādās tikai e-pasts.",
      ],
      en: [
        "Each user can enter their first and last name under \"My account\"; the administrator sees it in the user list next to the email, and it also shows in the header. If no name is entered, only the email is shown.",
      ],
    },
  },
  {
    version: "0.4.3",
    date: "2026-12-28",
    items: {
      lv: [
        "Salabota tiešsaistes/bezsaistes statusa noteikšana: savienojums tiek aktīvi pārbaudīts (ielādējot lapu, ik pēc 30 sekundēm un atgriežoties cilnē), tāpēc \"bezsaiste\" parādās uzreiz, arī ja Wi-Fi ir ieslēgts, bet interneta nav, un arī pēc lapas pārlādes. Kamēr pārbaude nav atbildējusi, rādās \"pārbauda savienojumu…\".",
        "Galvenes nosaukums \"CalcRevolutions\" ar ikonu ir klikšķināms un ved uz sākumlapu (respondentu sarakstu); tāpat kājenē.",
        "Sadaļā \"Mans konts\" neitrāls teksts: paroli var mainīt jebkurā laikā.",
        "Valodu pārslēdzējam pievienoti karodziņi (LV — Latvijas, EN — Lielbritānijas), aktīvā valoda izcelta.",
        "Palīdzības lapā un lietotāju pārvaldībā piebilde, ka uzaicinājuma un paroles atjaunošanas e-pasti nāk no Supabase un cilvēks par tiem iepriekš jābrīdina.",
      ],
      en: [
        "Fixed online/offline detection: the connection is actively checked (on page load, every 30 seconds, and when returning to the tab), so \"offline\" appears immediately, even when Wi-Fi is on but there is no internet, and also after a page reload. Until the check answers, it shows \"checking connection…\".",
        "The \"CalcRevolutions\" header title with its icon is clickable and leads home (respondent list); same in the footer.",
        "Neutral wording under \"My account\": the password can be changed at any time.",
        "Flag icons added to the language switcher (LV — Latvian flag, EN — UK flag), active language highlighted.",
        "Help page and user management now note that invitation and password-reset emails come from Supabase and the person should be warned beforehand.",
      ],
    },
  },
  {
    version: "0.4.2",
    date: "2026-12-28",
    items: {
      lv: [
        "Pievienota palīdzības lapa \"Palīdzība\" visiem lietotājiem (arī bez pieteikšanās), latviski un angliski: darba gaita, 24 h noslēgums, precīzas aprēķinu formulas, brīdinājumu skaidrojumi, bezsaiste un sinhronizācija, Excel imports, lomas un konti, versiju vēsture, datu drošība.",
        "Galvenē un analīzē \"MET legacy-4.3\" tagad rakstīts pašsaprotami: \"MET tabula: legacy-4.3\" ar paskaidrojumu, ka tā ir apakškategoriju MET vērtību tabulas versija, mantota no CalcReloaded v4.3.",
      ],
      en: [
        "Added a \"Help\" page for every user (also without signing in), in Latvian and English: workflow, 24 h closure, exact calculation formulas, warning explanations, offline work and sync, Excel import, roles and accounts, version history, data security.",
        "\"MET legacy-4.3\" in the header and analysis is now written self-explanatorily as \"MET table: legacy-4.3\", with a note that it is the subcategory MET value table version inherited from CalcReloaded v4.3.",
      ],
    },
  },
  {
    version: "0.4.1",
    date: "2026-12-28",
    items: {
      lv: [
        "Administratora skats \"Lietotāji\": visi konti ar lomām, lomu maiņa ar izvēlni (pēdējo administratoru pazemināt nevar).",
        "Katrs lietotājs var nomainīt savu paroli sadaļā \"Mans konts\" (piemēram, pagaidu paroli, ko izveidoja administrators).",
        "\"Aizmirsu paroli\" pieteikšanās formā: atjaunošanas saite e-pastā, jaunas paroles iestatīšana lietotnē.",
      ],
      en: [
        "Admin \"Users\" view: all accounts with roles, role change via dropdown (the last admin cannot be demoted).",
        "Every user can change their own password under \"My account\" (e.g. a temporary password created by an admin).",
        "\"Forgot password\" on the login form: reset link by email, set a new password in the app.",
      ],
    },
  },
  {
    version: "0.4.0",
    date: "2026-12-28",
    items: {
      lv: [
        "Pievienota kājene ar lietotnes nosaukumu un versijas numuru.",
        "Versiju vēsture pieejama visiem lietotājiem (arī bez pieteikšanās), ar pašreizējās versijas atzīmi.",
        "Atgriešanās pie iepriekšējās versijas notiek, to atkārtoti publicējot (jautāt administratoram); datubāzes dati netiek atgriezti.",
      ],
      en: [
        "Added a footer with the app name and version number.",
        "Version history is available to every user (also without logging in), with the current version marked.",
        "Returning to a previous version is done by redeploying it (ask the administrator); database data is not rolled back.",
      ],
    },
  },
  {
    version: "0.3.1",
    date: "2026-12-28",
    items: {
      lv: [
        "Izlabota drukas kļūda statusā: \"melnsraksts\" → \"melnraksts\".",
        "Poga periodu pārkārtošanai hronoloģiskā secībā pie brīdinājuma par nepareizu periodu secību.",
        "Respondentu tabulā pievienota kolonna \"Aptaujas datums\".",
        "Visu dienas tipu nosaukumus var mainīt, arī dublētajam uzreiz pēc dublēšanas.",
        "Bezsaistes statusa labojumi: statuss vairs nerāda \"tiešsaiste\" bez interneta, pēdējās sinhronizācijas laiks saglabājas starp sesijām, bezsaistē nerādās sarkana sinhronizācijas kļūda.",
      ],
      en: [
        "Fixed a typo in the status label (\"melnsraksts\" → \"melnraksts\", draft).",
        "Button to reorder periods chronologically, next to the out-of-order warning.",
        "Added a \"Survey date\" column to the respondent table.",
        "Every day type can be renamed, including a duplicated one right after duplicating.",
        "Offline status fixes: no longer shows \"online\" without internet, last-sync time persists across sessions, no red sync error while offline.",
      ],
    },
  },
  {
    version: "0.3.0",
    date: "2026-12-28",
    items: {
      lv: [
        "Periodi un dienas tipi ir kolapsējami, ar kopsavilkuma rindu.",
        "Kategorijas rādās kā virsraksti ar starpsummām, apakškategorijas zem tām; ievada tikai apakškategoriju laikus.",
        "Dienas tipu var dublēt (piemēram, divu veidu darba dienām vienā periodā).",
        "Analīze pieejama tieši no respondentu saraksta; pievienota kopējā analīze pa visiem periodiem un intervāla analīze ar pārklājuma procentu.",
        "PWA bezsaistes režīms: pēc pirmās ielādes ar internetu lietotne atveras un strādā arī bezsaistē, to var instalēt kā lietotni.",
        "BMR aprēķinā vecums ir nepārtraukts kā vecajā rīkā, lai kcal būtu salīdzināmi ar vecajiem datiem.",
        "Validācijas labojumi: caurumi un pārklāšanās tiek pārbaudīti hronoloģiskā secībā, viltus brīdinājumu vairs nav.",
        "\"Nenoteikti\" atzīme pārsaukta par \"Aptuveni\" ar paskaidrojumu.",
        "Noņemta perioda \"Tips\" izvēlne; perioda nosaukums ir brīvs teksts.",
        "Salabots tiešsaistes statusa kontrasts galvenes joslā.",
      ],
      en: [
        "Periods and day types are collapsible, with a summary line.",
        "Categories appear as headings with subtotals, subcategories below them; only subcategory times are entered.",
        "Day types can be duplicated (e.g. two kinds of workdays in one period).",
        "Analysis is reachable directly from the respondent list; added overall analysis across all periods and interval analysis with coverage percentage.",
        "PWA offline mode: after the first load with internet the app opens and works offline too, and can be installed as an app.",
        "BMR uses continuous age like the old tool, so kcal stay comparable with legacy data.",
        "Validation fixes: gaps and overlaps are checked in chronological order, no more false warnings.",
        "The \"uncertain\" mark renamed to \"Approximate\" with an explanation.",
        "Removed the period \"Type\" dropdown; the period name is free text.",
        "Fixed the online-status contrast in the header bar.",
      ],
    },
  },
  {
    version: "0.2.0",
    date: "2026-12-27",
    items: {
      lv: [
        "Supabase konti un lomas: administrators, intervētājs (redz un rediģē visus respondentus), pētnieks (tikai skatīšana).",
        "Sinhronizācija ar centrālo datubāzi Frankfurtē; bezsaistē darbs turpinās lokāli un sinhronizējas, kad internets atgriežas.",
        "Konfliktu risināšana, ja vienu respondentu maina divās vietās: mana versija / servera versija / periodu apvienošana, nekas netiek klusi pārrakstīts.",
        "Ikdienas datubāzes veselības pārbaude un nedēļas dublējums GitHub Actions.",
      ],
      en: [
        "Supabase accounts and roles: admin, interviewer (sees and edits all respondents), researcher (view only).",
        "Sync with the central database in Frankfurt; offline work continues locally and syncs when the internet returns.",
        "Conflict resolution when one respondent is edited in two places: my version / server version / merge periods, nothing is silently overwritten.",
        "Daily database health check and weekly backup in GitHub Actions.",
      ],
    },
  },
  {
    version: "0.1.0",
    date: "2026-12-27",
    items: {
      lv: [
        "Pirmais prototips: respondentu saraksts, periodi, dienas tipi, aktivitāšu ievade ar MET vērtībām, automātiskā saglabāšana pārlūkā.",
        "Aprēķinu modulis ar testiem: perioda dienas no datumiem, pareizs pielāgoto dienas tipu apjoms, Mifflin-St Jeor pēc noklusējuma un Harris-Benedict ar izlabotu konstanti, 24 h noslēguma indikators, brīdinājumu panelis.",
        "Veco Excel failu imports ar priekšskatījumu un validācijas ziņojumu.",
        "Latviešu un angļu valoda ar pārslēgšanu; 7 kategorijas un 121 apakškategorija ar MET vērtībām no vecā rīka.",
      ],
      en: [
        "First prototype: respondent list, periods, day types, activity entry with MET values, autosave in the browser.",
        "Tested calculation module: period days from dates, correct custom day-type volumes, Mifflin-St Jeor by default and Harris-Benedict with the corrected constant, 24 h closure indicator, warnings panel.",
        "Legacy Excel import with preview and validation report.",
        "Latvian and English with switching; 7 categories and 121 subcategories with MET values from the old tool.",
      ],
    },
  },
];
