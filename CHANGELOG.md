# CalcRevolutions — versiju vēsture

Šis fails ir versiju vēstures avots. Katra jauna versija tiek pierakstīta
šeit augšā, un vienlaikus tiek atjaunināta versija `package.json`,
`src/domain/version.ts` un `src/domain/changelog.ts` (testi pārbauda, ka
tie sakrīt). Versiju vēsture lietotnē redzama visiem lietotājiem kājenē.

## [0.4.6] — 2026-12-28

- Palīdzības lapā un redaktorā pie statusa lauka izskaidroti
  respondenta statusi: melnraksts (intervija vēl notiek), pabeigts
  (ievade pabeigta, gatavs pārbaudei) un pārbaudīts (cits cilvēks
  pārskatījis un pieņēmis). Statuss mainās tikai manuāli un neko
  nebloķē.

## [0.4.5] — 2026-12-28

- Privātuma labojums: pēc izrakstīšanās respondentu dati vairs nav
  redzami vai rediģējami — rādās pieteikšanās ekrāns, un jaunu
  respondentu izveidot vai importēt nevar. Palīdzība un versiju
  vēsture paliek pieejama visiem.
- Mobilais izkārtojums: lietotne pielāgota tālruņa ekrānam (arī
  instalētai kā lietotne) — lapa vairs neiziet ārpus ekrāna platuma,
  galvene un pogas aplaužas, tabulas ritinās savā rāmī, ievades lauki
  kārtojas viens zem otra.
- Lokālie dati ierīcē ir piesaistīti kontam: cits lietotājs tajā
  pašā pārlūkā tavus lokālos respondentus neredz un nesinhronizē ar
  savu kontu. Nesinhronizētas izmaiņas pēc izrakstīšanās saglabājas
  un ir redzamas, piesakoties atkal ar to pašu kontu; izrakstoties
  lietotne par tām brīdina.

## [0.4.4] — 2026-12-28

- Katrs lietotājs sadaļā "Mans konts" var ievadīt savu vārdu un
  uzvārdu; administrators to redz lietotāju sarakstā blakus e-pastam,
  un tas rādās arī galvenē. Ja vārds nav ievadīts, rādās tikai
  e-pasts.

## [0.4.3] — 2026-12-28

- Salabota tiešsaistes/bezsaistes statusa noteikšana: savienojums tagad
  tiek aktīvi pārbaudīts (ielādējot lapu, ik pēc 30 sekundēm un
  atgriežoties cilnē), tāpēc "bezsaiste" parādās uzreiz, arī ja Wi-Fi
  ir ieslēgts, bet interneta nav, un arī pēc lapas pārlādes. Kamēr
  pārbaude nav atbildējusi, rādās "pārbauda savienojumu…".
- Galvenes nosaukums "CalcRevolutions" ar ikonu ir klikšķināms un ved
  uz sākumlapu (respondentu sarakstu); tāpat kājenē.
- Sadaļā "Mans konts" neitrāls teksts: paroli var mainīt jebkurā laikā.
- Valodu pārslēdzējam pievienoti karodziņi (LV — Latvijas, EN —
  Lielbritānijas), aktīvā valoda izcelta.
- Palīdzības lapā un lietotāju pārvaldībā piebilde, ka uzaicinājuma un
  paroles atjaunošanas e-pasti nāk no Supabase un cilvēks par tiem
  iepriekš jābrīdina.

## [0.4.2] — 2026-12-28

- Pievienota palīdzības lapa "Palīdzība" visiem lietotājiem (arī bez
  pieteikšanās), latviski un angliski: darba gaita, 24 h noslēgums,
  precīzas aprēķinu formulas, brīdinājumu skaidrojumi, bezsaiste un
  sinhronizācija, Excel imports, lomas un konti, versiju vēsture,
  datu drošība.
- Galvenē un analīzē "MET legacy-4.3" tagad rakstīts pašsaprotami:
  "MET tabula: legacy-4.3" ar paskaidrojumu, ka tā ir apakškategoriju
  MET vērtību tabulas versija, mantota no CalcReloaded v4.3.

## [0.4.1] — 2026-12-28

- Administratora skats "Lietotāji": visi konti ar lomām, lomu maiņa
  ar izvēlni (pēdējo administratoru pazemināt nevar).
- Katrs lietotājs var nomainīt savu paroli sadaļā "Mans konts"
  (piemēram, pagaidu paroli, ko izveidoja administrators).
- "Aizmirsu paroli" pieteikšanās formā: atjaunošanas saite e-pastā,
  jaunas paroles iestatīšana lietotnē.

## [0.4.0] — 2026-12-28

- Pievienota kājene ar lietotnes nosaukumu un versijas numuru.
- Versiju vēsture pieejama visiem lietotājiem (arī bez pieteikšanās),
  ar pašreizējās versijas atzīmi.
- Atgriešanās pie iepriekšējās versijas notiek, to atkārtoti publicējot
  (jautāt administratoram); datubāzes dati netiek atgriezti.

## [0.3.1] — 2026-12-28

- Izlabota drukas kļūda statusā: "melnsraksts" → "melnraksts".
- Poga periodu pārkārtošanai hronoloģiskā secībā pie brīdinājuma par
  nepareizu periodu secību.
- Respondentu tabulā pievienota kolonna "Aptaujas datums".
- Visu dienas tipu nosaukumus var mainīt, arī dublētajam uzreiz pēc
  dublēšanas.
- Bezsaistes statusa labojumi: statuss vairs nerāda "tiešsaiste" bez
  interneta, pēdējās sinhronizācijas laiks saglabājas starp sesijām,
  bezsaistē nerādās sarkana sinhronizācijas kļūda.

## [0.3.0] — 2026-12-28

- Periodi un dienas tipi ir kolapsējami, ar kopsavilkuma rindu.
- Kategorijas rādās kā virsraksti ar starpsummām, apakškategorijas zem
  tām; ievada tikai apakškategoriju laikus.
- Dienas tipu var dublēt (piemēram, divu veidu darba dienām vienā
  periodā).
- Analīze pieejama tieši no respondentu saraksta; pievienota kopējā
  analīze pa visiem periodiem un intervāla analīze ar pārklājuma
  procentu.
- PWA bezsaistes režīms: pēc pirmās ielādes ar internetu lietotne
  atveras un strādā arī bezsaistē, to var instalēt kā lietotni.
- BMR aprēķinā vecums ir nepārtraukts kā vecajā rīkā, lai kcal būtu
  salīdzināmi ar vecajiem datiem.
- Validācijas labojumi: caurumi un pārklāšanās tiek pārbaudīti
  hronoloģiskā secībā, viltus brīdinājumu vairs nav.
- "Nenoteikti" atzīme pārsaukta par "Aptuveni" ar paskaidrojumu.
- Noņemta perioda "Tips" izvēlne; perioda nosaukums ir brīvs teksts.
- Salabots tiešsaistes statusa kontrasts galvenes joslā.

## [0.2.0] — 2026-12-27

- Supabase konti un lomas: administrators, intervētājs (redz un
  rediģē visus respondentus), pētnieks (tikai skatīšana).
- Sinhronizācija ar centrālo datubāzi Frankfurtē; bezsaistē darbs
  turpinās lokāli un sinhronizējas, kad internets atgriežas.
- Konfliktu risināšana, ja vienu respondentu maina divās vietās:
  mana versija / servera versija / periodu apvienošana, nekas netiek
  klusi pārrakstīts.
- Ikdienas datubāzes veselības pārbaude un nedēļas dublējums GitHub
  Actions.

## [0.1.0] — 2026-12-27

- Pirmais prototips: respondentu saraksts, periodi, dienas tipi,
  aktivitāšu ievade ar MET vērtībām, automātiskā saglabāšana pārlūkā.
- Aprēķinu modulis ar testiem: perioda dienas no datumiem, pareizs
  pielāgoto dienas tipu apjoms, Mifflin-St Jeor pēc noklusējuma un
  Harris-Benedict ar izlabotu konstanti, 24 h noslēguma indikators,
  brīdinājumu panelis.
- Veco Excel failu imports ar priekšskatījumu un validācijas
  ziņojumu.
- Latviešu un angļu valoda ar pārslēgšanu; 7 kategorijas un 121
  apakškategorija ar MET vērtībām no vecā rīka.
