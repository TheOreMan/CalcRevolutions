import type { Language } from "./types";

// Help/about page content. This is part of the product documentation:
// update it in the SAME release as any feature, workflow or formula
// change it describes (see README "Versioning and rollback").
export interface HelpSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  formulas?: string[];
}

export interface HelpContent {
  title: string;
  intro: string;
  sections: HelpSection[];
}

export const HELP: Record<Language, HelpContent> = {
  lv: {
    title: "Palīdzība — kā strādāt ar CalcRevolutions",
    intro:
      "Šī lapa apraksta rīka pašreizējo darbību un aprēķinus. Ja mainās kāda funkcija vai formula, šī lapa tiek atjaunināta tajā pašā laidienā.",
    sections: [
      {
        heading: "1. Kam rīks paredzēts",
        paragraphs: [
          "CalcRevolutions ir intervētāja vadīts dzīves laika aktivitāšu kalkulators. Intervijā kopā ar respondentu rekonstruē viņa dzīvi kopš 18 gadu vecuma: dzīvi sadala periodos (piemēram, studijas, darbs, dienests, dzīve ārzemēs, pensija), katram periodam apraksta tipiskās dienas un tajās pavadīto laiku pa aktivitātēm.",
          "No ievadītajiem laikiem rīks aprēķina stundas dienā, MET nedēļā un kcal nedēļā pa kategorijām — katram periodam, visiem periodiem kopā un izvēlētam datumu intervālam.",
          "Rīks ir vecā CalcReloaded pēctecis. Vecā rīka Excel eksportus var importēt šeit (skat. 7. sadaļu); vecais rīks turpina darboties nemainīts.",
        ],
      },
      {
        heading: "2. Darba gaita",
        bullets: [
          "Respondents: pētniecībā lietotais ID, dzimums, precīzs dzimšanas datums, aptaujas datums un statuss (melnraksts / pabeigts / pārbaudīts).",
          "Statuss ir darba kārtības atzīme, ko intervētājs vai pētnieks redaktorā iestata manuāli — lietotne to automātiski nemaina (jauns un importēts respondents sākas kā melnraksts). Melnraksts: intervija vēl notiek vai dati nav pilnīgi. Pabeigts: intervētājs ievadi pabeidzis un respondents gatavs pārbaudei. Pārbaudīts: cits cilvēks (pētnieks/vadītājs) pārskatījis brīdinājumus un skaitļus un pieņēmis rezultātu. Statuss nebloķē rediģēšanu, analīzi vai sinhronizāciju — tas tikai parāda, cik tālu darbs ticis. Komandai ieteicams vienoties, kurš drīkst likt statusu \"pārbaudīts\" (parasti ne tas pats, kurš intervēja).",
          "Periods: brīva teksta nosaukums (to raksta tā, kā respondents apraksta posmu), sākuma un beigu datums ieskaitot, dzīvesvieta, masa (kg), augums (cm), pašnovērtējums 1–10 un piezīmes. Periodu var dublēt un dzēst; periodi un dienas tipi ir kolapsējami.",
          "Dienas tipi: noklusēti ir Darba dienas (5 dienas nedēļā, 48,18 nedēļas gadā), Nedēļas nogales (2 × 48,18) un Atvaļinājums (7 × 4). Katram tipam var mainīt nosaukumu, dienas nedēļā un nedēļas gadā. Tipu var dublēt (piemēram, ja periodā bijuši divu veidu darba dienas) un pievienot pielāgotus tipus.",
          "Aktivitātes: laikus ievada tikai apakškategorijām — katrai apakškategorijai ir sava MET vērtība, kas redzama izvēlnē. Kategorijai (Nodarbinātība, Miegs, Pārvietošanās, Sports, Sadzīves aktivitātes, Pašaprūpe, Brīvais laiks) pašai MET nav; kategorijas kopsumma ir tās apakškategoriju summa. Katalogā ir 7 kategorijas un 121 apakškategorija.",
          "Mērvienības: min/dienā, h/dienā, h/nedēļā vai h/mēnesī. Skaitļos drīkst lietot decimālkomatu (piemēram, 1,5).",
          "Atzīme \"Aptuveni\": atzīmē vērtības, ko respondents atceras aptuveni; atzīme un komentārs saglabājas datos.",
          "Visas izmaiņas saglabājas automātiski lokāli pārlūkā; atsevišķa saglabāšanas poga nav vajadzīga.",
        ],
      },
      {
        heading: "3. 24 stundu noslēgums",
        paragraphs: [
          "Katram aktīvam dienas tipam (ar dienu skaitu nedēļā un nedēļu skaitu gadā lielāku par nulli) ierakstīto laiku summai jābūt 24 stundām — pilnai dienai. Indikators rāda faktisko summu, piemēram, 23,50 / 24 h.",
          "Brīdinājums parādās, ja summa atšķiras no 24 h vairāk nekā par 0,25 h. Neuzskaitītais laiks netiek paslēpts nevienā kategorijā: ja summa ir mazāka par 24 h, trūkstošais laiks analīzē vienkārši neparādās, tāpēc kopējā summa analīzē būs mazāka par 24 h/dienā. Ja summa ir lielāka, laiks ir dubulti uzskaitīts.",
        ],
      },
      {
        heading: "4. Kā rīks rēķina",
        paragraphs: [
          "Vispirms katra ieraksta laiks tiek pārrēķināts stundās vienā attiecīgā dienas tipa dienā. h/nedēļā un h/mēnesī dalīšanai lieto tieši šī dienas tipa apjomu (arī pielāgotiem tipiem). Mēnesī ir vidēji 365,26 / 12 / 7 ≈ 4,35 nedēļas.",
          "Pēc tam katra dienas tipa ieguldījumu vidējā dienā svēr ar tā īpatsvaru gadā. Kategorijas h/dienā ir visu tās apakškategoriju svērto laiku summa; MET stundas dienā ir laiks, reizināts ar apakškategorijas MET.",
          "BMR (pamata vielmaiņa, kcal/dienā) rēķina ar izvēlēto metodi un vecumu perioda viduspunktā. Vecums ir nepārtraukts (gadi ar daļu), kā vecajā rīkā, lai kcal būtu salīdzināmi ar vecajiem datiem. Perioda dienu skaits tiek skaitīts tieši no datumiem, ieskaitot abus galadatumus.",
          "Kopējā analīze (visi periodi) katra perioda dienas vidējos svēr ar perioda garumu dienās. Intervāla analīzē perioda ieguldījumu svēr ar to dienu skaitu, kas iekrīt intervālā, un vidējo dala ar visa intervāla garumu — caurumi starp periodiem vidējo samazina, tāpēc blakus redzams pārklājuma procents (periodu dienu apvienojums intervālā pret intervāla garumu; pārklājošās dienas skaita vienu reizi).",
          "Ja kādam periodam BMR nevar aprēķināt (trūkst masas, auguma, dzimšanas datuma vai dzimuma), kcal rādās kā \"—\", nevis kā nepareizs skaitlis.",
          "Galvenē un analīzē redzamais \"MET tabula: legacy-4.3\" ir apakškategoriju MET vērtību tabulas versija. \"legacy-4.3\" nozīmē: vērtības bez izmaiņām pārmantotas no vecā rīka CalcReloaded versijas 4.3, lai rezultāti būtu salīdzināmi ar vecajiem datiem un aprēķinu varētu atkārtot ar to pašu tabulu. Ja kāda MET vērtība nākotnē mainīsies, tabulas versija tiks pacelta un izmaiņa pierakstīta versiju vēsturē. Godīgi: sākotnējie MET vērtību avoti vecajā rīkā nebija dokumentēti, tāpēc tos šeit nevar norādīt.",
        ],
        formulas: [
          "min/dienā → h/dienā: vērtība / 60",
          "h/nedēļā → h attiecīgā tipa dienā: vērtība / dienas nedēļā",
          "h/mēnesī → h attiecīgā tipa dienā: vērtība / (dienas nedēļā × 4,35)",
          "dienas tipa īpatsvars vidējā dienā = dienas nedēļā × nedēļas gadā / 365,26",
          "MET/nedēļā = MET stundas dienā × 7",
          "kcal/nedēļā = MET stundas dienā / 24 × BMR × 7",
          "Mifflin-St Jeor (noklusētā), vīrietis: BMR = 10×masa + 6,25×augums − 5×vecums + 5",
          "Mifflin-St Jeor, sieviete: BMR = 10×masa + 6,25×augums − 5×vecums − 161",
          "Harris-Benedict, vīrietis: BMR = 88,362 + 13,397×masa + 4,799×augums − 5,677×vecums",
          "Harris-Benedict, sieviete: BMR = 447,593 + 9,247×masa + 3,098×augums − 4,33×vecums",
        ],
      },
      {
        heading: "5. Brīdinājumi — ko tie nozīmē",
        bullets: [
          "Nav ID / dzimuma / dzimšanas datuma / aptaujas datuma: aizpildi vispārīgos datus; bez dzimšanas datuma un dzimuma nevar aprēķināt BMR un kcal.",
          "Periodam nav datumu vai datumi apgriezti: ievadi sākuma un beigu datumu pareizā secībā.",
          "Periods beidzas pēc aptaujas datuma: pārbaudi, vai periods nav nākotnē vai aptaujas datums nav novecojis.",
          "Periods sākas pirms dzimšanas: datums noteikti ir kļūdains.",
          "Periodi pārklājas: hronoloģiski sakārtotiem periodiem datumi pārklājas; pārklāšanās dubulti uzskaita laiku intervāla analīzē (pārklājuma procentā dienas skaita vienu reizi). Izlabo datumus.",
          "Caurums starp periodiem: starp periodiem ir neaprakstītas dienas (skaits redzams brīdinājumā). Pievieno periodu vai izlabo datumus, ja caurums nav īsts.",
          "Periodi nav hronoloģiskā kārtībā: tikai secība sarakstā; pie brīdinājuma ir poga \"Sakārtot periodus pēc datumiem\".",
          "Nav masas / auguma: BMR un kcal šim periodam netiks aprēķināti.",
          "Augums izskatās metros, nevis cm: vērtība mazāka par 3; ievadi augumu centimetros.",
          "Dienas tipa apjoms ārpus diapazona: dienām nedēļā jābūt 0–7, nedēļām gadā 0–52,18.",
          "Dienas tips nav 24 h: skat. 3. sadaļu; iekavās redzama faktiskā summa.",
          "Kategorija bez apakškategorijas — 0 MET: laiks skaitās stundās, bet dod 0 MET un 0 kcal. Piešķir apakškategoriju.",
          "Nezināma apakškategorija — 0 MET: importēts nosaukums nav katalogā; laiks skaitās, MET ir 0, līdz piešķir apakškategoriju.",
          "Negatīva vērtība: laiks nevar būt negatīvs; aprēķinā tas tiek uzskatīts par 0.",
          "Nav pašnovērtējuma: periods nav novērtēts 1–10 skalā.",
        ],
      },
      {
        heading: "6. Bezsaiste un sinhronizācija",
        bullets: [
          "Pirmajai ielādei vajadzīgs internets. Pēc tam lietotne atveras un strādā arī bezsaistē (to var instalēt kā lietotni); dati glabājas pārlūka lokālajā datubāzē un katra izmaiņa saglabājas automātiski.",
          "Respondentu dati ir pieejami tikai pēc pieteikšanās. Izrakstoties dati pazūd no ekrāna un lokālā kopija šajā ierīcē paliek piesaistīta tavam kontam — bez pieteikšanās to nevar apskatīt, rediģēt vai papildināt, un cits lietotājs, piesakoties tajā pašā pārlūkā, tavus lokālos datus neredz un nesinhronizē ar savu kontu. Nesinhronizētas izmaiņas pēc izrakstīšanās nepazūd: tās būs redzamas, kad pieteiksies atkal ar to pašu kontu; izrakstoties lietotne par tām brīdina.",
          "Ja sesija beidzas, dati tāpat tiek bloķēti līdz nākamajai pieteikšanās reizei. Ja esi jau pieteicies šajā pārlūkā un internets pazūd, sesija saglabājas un darbs bezsaistē turpinās; pirmajai pieteikšanās reizei ierīcē vajadzīgs internets.",
          "Kad internets atgriežas, sinhronizācija ar centrālo datubāzi notiek automātiski; to var palaist arī ar pogu \"Sinhronizēt\". Galvenē redzams tiešsaistes/bezsaistes statuss un pēdējās veiksmīgās sinhronizācijas laiks. Savienojums tiek aktīvi pārbaudīts (ielādējot lapu un ik pēc 30 sekundēm), tāpēc statuss \"bezsaiste\" parādās arī tad, ja Wi-Fi ir ieslēgts, bet interneta nav; kamēr pārbaude vēl nav atbildējusi, rādās \"pārbauda savienojumu…\".",
          "Respondenta statuss sarakstā: \"sinhronizēts\", \"gaida sinhronizāciju\" (ir lokālas izmaiņas), \"konflikts\" vai \"tikai lokāli\" (vēl nav serverī vai nav pieteikšanās).",
          "Ja vienu respondentu pa to laiku mainījis kāds cits, nekas netiek klusi pārrakstīts: parādās konflikta ekrāns ar izvēli \"Paturēt manu\", \"Ņemt servera\" vai \"Apvienot periodus\" (periodu apvienojums; periods, kas mainīts abās kopijās, paliek tavā variantā un tiek uzskaitīts). Abas versijas paliek servera vēsturē.",
          "Dzēšana sinhronizējas uz serveri kā dzēšanas atzīme; vēsture serverī paliek.",
          "Uzmanību: nesinhronizētas izmaiņas pazūd, ja izdzēš pārlūka datus. Pēc intervijas, kad ir internets, pārliecinies, ka statuss ir \"sinhronizēts\".",
        ],
      },
      {
        heading: "7. Veco Excel failu imports",
        bullets: [
          "Izvēlies vienu vai vairākus vecā rīka eksporta failus. Pirms saglabāšanas katram failam redzams priekšskatījums: periods un ierakstu skaits, dienas tipu 24 h summas, validācijas brīdinājumi un neatpazītās apakškategorijas.",
          "Apakškategorijas tiek atpazītas pēc latviešu un angļu nosaukumiem un sasaistītas ar kataloga kodiem. Neatpazīts nosaukums netiek klusi pārvērsts par 0 MET bez ziņas — tas parādās priekšskatījumā un brīdinājumos, un pēc importa tam var piešķirt apakškategoriju redaktorā.",
          "Ja respondenta ID jau ir datubāzē, imports netiek veikts automātiski un poga ir atslēgta — vispirms noskaidro, vai tas nav tas pats cilvēks.",
          "Oriģinālie Excel faili netiek mainīti; importētais respondents saglabā avota faila nosaukumu.",
        ],
      },
      {
        heading: "8. Lomas un konti",
        bullets: [
          "Administrators: viss, ko intervētājs, plus lietotāju un lomu pārvaldība skatā \"Lietotāji\". Pēdējo administratoru pazemināt nevar.",
          "Intervētājs: redz un rediģē visus respondentus, importē Excel.",
          "Pētnieks: tikai skatīšana un analīze; izmaiņas serverī netiek saglabātas.",
          "Vienam cilvēkam pietiek ar vienu kontu — administrators ar to pašu kontu var arī veikt intervijas.",
          "Jaunu kontu izveido administrators: uzaicinājums pa e-pastu (cilvēks pats iestata paroli) vai konts ar pagaidu paroli, ko cilvēks pēc pieteikšanās nomaina sadaļā \"Mans konts\". Paroli sadaļā \"Mans konts\" var nomainīt jebkurā laikā, ne tikai sākumā. Publiskā reģistrācija ir izslēgta.",
          "Uzaicinājuma un paroles atjaunošanas e-pasti nāk no Supabase (datubāzes pakalpojuma) un tajos nav minēta CalcRevolutions programma — administrators pirms uzaicinājuma nosūtīšanas brīdina cilvēku, ka tāds e-pasts pienāks un saite ved uz CalcRevolutions.",
          "Aizmirstu paroli var atjaunot ar \"Aizmirsu paroli\" pieteikšanās formā — atjaunošanas saite pienāk e-pastā.",
          "Sadaļā \"Mans konts\" katrs var ievadīt savu vārdu un uzvārdu — tas rādās administratoram lietotāju sarakstā blakus e-pastam un galvenē. Ja vārds nav ievadīts, rādās tikai e-pasts.",
        ],
      },
      {
        heading: "9. Versiju vēsture un atgriešanās",
        paragraphs: [
          "Kājene rāda lietotnes versiju, un versiju vēsture ir pieejama visiem, arī bez pieteikšanās. Pašreizējā versija ir atzīmēta.",
          "Atgriešanās pie iepriekšējās versijas notiek, to atkārtoti publicējot — palūdz to administratoram, nosaucot versijas numuru. Mainās tikai lietotnes kods; respondentu dati datubāzē un pārlūkos netiek atgriezti.",
        ],
      },
      {
        heading: "10. Datu drošība",
        bullets: [
          "Respondentu datiem piekļūst tikai ar kontu; publiskā reģistrācija ir izslēgta. Piekļuvi datubāzes līmenī sargā rindas līmeņa drošības noteikumi (RLS) atbilstoši lomai — ne tikai lietotnes saskarne.",
          "Centrālā datubāze ir Supabase Frankfurtē (ES). Katra pieņemtā respondenta versija tiek saglabāta vēsturē.",
          "Katru dienu notiek automātiska datubāzes veselības pārbaude un reizi nedēļā — dublējums; par kļūmi administrators saņem paziņojumu.",
          "Tiek glabāts precīzs dzimšanas datums (tas vajadzīgs vecuma aprēķinam), tāpēc respondentus identificē tikai ar pētniecības ID un datus nedrīkst izplatīt ārpus projekta.",
          "Lokālā kopija pārlūkā pēc izrakstīšanās paliek piesaistīta tavam kontam un bez pieteikšanās nav pieejama; tomēr koplietojamā datorā pēc darba izraksties, un ņem vērā, ka nesinhronizēti dati ir tikai tajā pārlūkā un redzami tikai tev pēc atkārtotas pieteikšanās.",
        ],
      },
    ],
  },
  en: {
    title: "Help — working with CalcRevolutions",
    intro:
      "This page describes how the tool currently works and calculates. When a feature or formula changes, this page is updated in the same release.",
    sections: [
      {
        heading: "1. What the tool is for",
        paragraphs: [
          "CalcRevolutions is an interviewer-led lifetime activity calculator. In the interview, the respondent's life since age 18 is reconstructed together: life is divided into periods (for example studies, work, military service, living abroad, retirement), and for each period the typical days and the time spent on activities are described.",
          "From the entered times the tool calculates hours per day, MET per week and kcal per week by category — for each period, for all periods together, and for a chosen date interval.",
          "The tool succeeds the old CalcReloaded. Legacy Excel exports can be imported here (see section 7); the old tool keeps working unchanged.",
        ],
      },
      {
        heading: "2. Workflow",
        bullets: [
          "Respondent: research ID, gender, exact date of birth, survey date and status (draft / complete / checked).",
          "Status is a workflow marker the interviewer or researcher sets manually in the editor — the app never changes it automatically (a new or imported respondent starts as draft). Draft: the interview is still in progress or the data is incomplete. Complete: the interviewer has finished entering and the respondent is ready for review. Checked: another person (researcher/supervisor) has reviewed the warnings and numbers and accepted the result. Status does not block editing, analysis or sync — it only shows how far the work has got. The team should agree who may set \"checked\" (usually not the person who interviewed).",
          "Period: free-text name (written as the respondent describes the phase), start and end dates inclusive, place of residence, weight (kg), height (cm), self-evaluation 1–10 and notes. Periods can be duplicated and deleted; periods and day types are collapsible.",
          "Day types: defaults are Workdays (5 days per week, 48.18 weeks per year), Weekends (2 × 48.18) and Vacations (7 × 4). Every type can be renamed and its days per week and weeks per year changed. A type can be duplicated (for example two kinds of workdays in one period) and custom types can be added.",
          "Activities: times are entered only for subcategories — each subcategory has its own MET value, shown in the picker. A category itself (Employment, Sleep, Movement, Sports, Household activities, Self-care, Free time) has no MET; the category total is the sum of its subcategories. The catalogue has 7 categories and 121 subcategories.",
          "Units: min/day, h/day, h/week or h/month. Decimal comma is accepted (for example 1,5).",
          "The \"Approximate\" mark: tick values the respondent recalls approximately; the mark and comment are kept in the data.",
          "Every change is autosaved locally in the browser; there is no separate save button.",
        ],
      },
      {
        heading: "3. The 24-hour closure",
        paragraphs: [
          "For every active day type (days per week and weeks per year above zero), the entered times should add up to 24 hours — a full day. The indicator shows the actual total, for example 23.50 / 24 h.",
          "A warning appears when the total differs from 24 h by more than 0.25 h. Unaccounted time is not hidden in any category: if the total is below 24 h, the missing time simply does not appear in the analysis, so the overall total will be below 24 h/day. If the total is above, time has been counted twice.",
        ],
      },
      {
        heading: "4. How the tool calculates",
        paragraphs: [
          "First, each entry's time is converted to hours in one day of that day type. For h/week and h/month the division uses that day type's actual volume (custom types included). A month has on average 365.26 / 12 / 7 ≈ 4.35 weeks.",
          "Each day type's contribution to an average day is then weighted by its share of the year. A category's h/day is the sum of its subcategories' weighted times; MET-hours per day is time multiplied by the subcategory's MET.",
          "BMR (basal metabolic rate, kcal/day) uses the selected method and the age at the period midpoint. Age is continuous (years with a fraction), as in the old tool, so kcal stay comparable with legacy data. Period length is counted directly from the dates, inclusive of both ends.",
          "The overall analysis (all periods) weights each period's daily averages by its length in days. In the interval analysis a period's contribution is weighted by the number of its days inside the interval, and the average is divided by the whole interval length — gaps between periods dilute the average, which is why the coverage percentage is shown next to it (union of period days inside the interval over the interval length; overlapping days counted once).",
          "If BMR cannot be computed for a period (missing weight, height, birth date or gender), kcal shows as \"—\" rather than a wrong number.",
          "\"MET table: legacy-4.3\", shown in the header and analysis, is the version of the subcategory MET value table. \"legacy-4.3\" means the values are inherited unchanged from the old tool, CalcReloaded version 4.3, so results stay comparable with legacy data and calculations can be reproduced with the same table. If any MET value changes in future, the table version will be bumped and the change recorded in the version history. Honestly: the original MET sources were not documented in the old tool, so they cannot be cited here.",
        ],
        formulas: [
          "min/day → h/day: value / 60",
          "h/week → h per day of that type: value / days per week",
          "h/month → h per day of that type: value / (days per week × 4.35)",
          "day-type share of an average day = days per week × weeks per year / 365.26",
          "MET/week = MET-hours/day × 7",
          "kcal/week = MET-hours/day / 24 × BMR × 7",
          "Mifflin-St Jeor (default), male: BMR = 10×weight + 6.25×height − 5×age + 5",
          "Mifflin-St Jeor, female: BMR = 10×weight + 6.25×height − 5×age − 161",
          "Harris-Benedict, male: BMR = 88.362 + 13.397×weight + 4.799×height − 5.677×age",
          "Harris-Benedict, female: BMR = 447.593 + 9.247×weight + 3.098×height − 4.33×age",
        ],
      },
      {
        heading: "5. Warnings — what they mean",
        bullets: [
          "Missing ID / gender / birth date / survey date: fill in the general data; without birth date and gender, BMR and kcal cannot be computed.",
          "Period has no dates or dates reversed: enter start and end dates in the right order.",
          "Period ends after survey date: check whether the period is in the future or the survey date is outdated.",
          "Period starts before birth: the date is certainly wrong.",
          "Periods overlap: chronologically ordered periods overlap; overlap double-counts time in the interval analysis (coverage counts days once). Fix the dates.",
          "Gap between periods: undescribed days between periods (the count is shown). Add a period or fix dates if the gap is not real.",
          "Periods not in chronological order: only the list order; a \"Sort periods by date\" button appears next to the warning.",
          "Missing weight / height: BMR and kcal will not be computed for this period.",
          "Height looks like metres, not cm: the value is below 3; enter height in centimetres.",
          "Day-type volume out of range: days per week must be 0–7, weeks per year 0–52.18.",
          "Day type is not 24 h: see section 3; the actual total is shown.",
          "Category without subcategory — 0 MET: the time counts as hours but gives 0 MET and 0 kcal. Assign a subcategory.",
          "Unknown subcategory — 0 MET: an imported name is not in the catalogue; time counts, MET is 0 until a subcategory is assigned.",
          "Negative value: time cannot be negative; it is treated as 0 in calculations.",
          "Missing self-evaluation: the period is not rated on the 1–10 scale.",
        ],
      },
      {
        heading: "6. Offline work and sync",
        bullets: [
          "The first load needs internet. After that the app opens and works offline too (it can be installed as an app); data lives in the browser's local database and every change is autosaved.",
          "Respondent data is available only after signing in. Signing out removes the data from the screen and the local copy on this device stays bound to your account — without signing in it cannot be viewed, edited or added to, and another user signing in in the same browser does not see your local data or sync it under their account. Unsynced changes do not disappear on sign-out: they will be visible when you sign in again with the same account; the app warns about them when you sign out.",
          "If the session expires, the data is likewise locked until the next sign-in. If you are already signed in in this browser and the internet disappears, the session persists and offline work continues; the first sign-in on a device needs internet.",
          "When the internet returns, sync with the central database runs automatically; it can also be started with the \"Sync now\" button. The header shows online/offline status and the last successful sync time. The connection is actively checked (on page load and every 30 seconds), so \"offline\" appears even when Wi-Fi is on but there is no internet; until the first check answers, it shows \"checking connection…\".",
          "Respondent status in the list: \"synced\", \"waiting to sync\" (local changes exist), \"conflict\", or \"local only\" (not on the server yet, or not signed in).",
          "If someone else changed the same respondent meanwhile, nothing is silently overwritten: a conflict screen offers \"Keep mine\", \"Take server's\" or \"Merge periods\" (union of periods; a period changed in both copies keeps your variant and is listed). Both versions remain in the server history.",
          "Deletion syncs to the server as a deletion marker; the server history remains.",
          "Caution: unsynced changes are lost if browser data is cleared. After an interview, once online, check that the status is \"synced\".",
        ],
      },
      {
        heading: "7. Legacy Excel import",
        bullets: [
          "Choose one or more export files from the old tool. Before saving, each file shows a preview: period and entry counts, day-type 24 h totals, validation warnings and unrecognised subcategories.",
          "Subcategories are recognised by their Latvian and English names and linked to catalogue codes. An unrecognised name is not silently turned into 0 MET without notice — it appears in the preview and warnings, and a subcategory can be assigned in the editor after import.",
          "If the respondent ID already exists in the database, the import is not done automatically and the button is disabled — first check whether it is the same person.",
          "The original Excel files are not modified; the imported respondent keeps the source file name.",
        ],
      },
      {
        heading: "8. Roles and accounts",
        bullets: [
          "Admin: everything an interviewer can do, plus user and role management in the \"Users\" view. The last admin cannot be demoted.",
          "Interviewer: sees and edits all respondents, imports Excel.",
          "Researcher: viewing and analysis only; changes are not saved to the server.",
          "One account per person is enough — an admin can also conduct interviews with the same account.",
          "A new account is created by an administrator: an email invitation (the person sets their own password) or an account with a temporary password, which the person changes under \"My account\" after signing in. The password can be changed under \"My account\" at any time, not only at the start. Public sign-up is disabled.",
          "Invitation and password-reset emails come from Supabase (the database service) and do not mention CalcRevolutions — before sending an invitation, the administrator warns the person that such an email will arrive and that its link leads to CalcRevolutions.",
          "A forgotten password can be reset with \"Forgot password\" on the login form — the reset link arrives by email.",
          "Under \"My account\" each person can enter their first and last name — it is shown to the administrator in the user list next to the email, and in the header. If no name is entered, only the email is shown.",
        ],
      },
      {
        heading: "9. Version history and rollback",
        paragraphs: [
          "The footer shows the app version, and the version history is available to everyone, also without signing in. The current version is marked.",
          "Returning to a previous version is done by redeploying it — ask the administrator, naming the version number. Only the app code changes; respondent data in the database and browsers is not rolled back.",
        ],
      },
      {
        heading: "10. Data security",
        bullets: [
          "Respondent data requires an account; public sign-up is disabled. Access is enforced at the database level by row-level security (RLS) rules per role — not only by the app interface.",
          "The central database is Supabase in Frankfurt (EU). Every accepted respondent version is kept in history.",
          "A database health check runs daily and a backup weekly; the administrator is notified of failures.",
          "The exact date of birth is stored (needed for age calculation), so respondents are identified only by research ID and data must not be shared outside the project.",
          "The local copy in the browser stays bound to your account after signing out and is not accessible without signing in; still, sign out after work on a shared computer, and remember that unsynced data exists only in that browser and is visible only to you after signing in again.",
        ],
      },
    ],
  },
};
