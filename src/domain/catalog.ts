// Subcategory/MET catalogue transcribed as data from the previous tool (CalcReloaded v4.3).
// Values are content, not code; keep MET_TABLE_VERSION bumped when values change.
import type { CategoryCode, Subcategory } from "./types";

export const MET_TABLE_VERSION = "legacy-4.3";
export const MET_TABLE_SOURCE = "Transcribed from CalcReloaded v4.3 defaults/language data; original MET sources were not documented there.";

export const CATEGORIES: { code: CategoryCode; names: { lv: string; en: string } }[] = [
  { code: "work", names: { lv: "Nodarbinātība", en: "Employment" } },
  { code: "sleep", names: { lv: "Miegs", en: "Sleep" } },
  { code: "walk", names: { lv: "Pārvietošanās", en: "Movement" } },
  { code: "sport", names: { lv: "Sports", en: "Sports" } },
  { code: "home", names: { lv: "Sadzīves aktivitātes", en: "Household activities" } },
  { code: "self", names: { lv: "Pašaprūpe", en: "Self-care" } },
  { code: "free", names: { lv: "Brīvais laiks", en: "Free time" } },
];

export const SUBCATEGORIES: Subcategory[] = [
  { code: "sub_free_000", categoryCode: "free", met: 1.5, names: { lv: "Tekstilizstrādājumu šūšana, labošana un apkope", en: "Sewing, repairing, and maintaining textiles" } },
  { code: "sub_free_001", categoryCode: "free", met: 4.25, names: { lv: "Mēbeļu izgatavošana, atjaunošana un remonts", en: "Building and repairing furniture" } },
  { code: "sub_free_002", categoryCode: "free", met: 3.66, names: { lv: "Dārzkopība un telpaugu kopšana", en: "Lawn, Garden, and Houseplants" } },
  { code: "sub_free_003", categoryCode: "free", met: 2.93, names: { lv: "Pašrocīgi veikts automašīnu remonts un apkope", en: "Vehicle repair and maintenance (by self)" } },
  { code: "sub_free_004", categoryCode: "free", met: 2.21, names: { lv: "Laiks ar bērniem", en: "Caring for and helping household children" } },
  { code: "sub_free_005", categoryCode: "free", met: 2.02, names: { lv: "Mācīšanās", en: "Education" } },
  { code: "sub_free_006", categoryCode: "free", met: 2.15, names: { lv: "Iepirkšanās", en: "Consumer purchases" } },
  { code: "sub_free_007", categoryCode: "free", met: 1.53, names: { lv: "Medicīnas pakalpojumu izmantošana", en: "Using medical services" } },
  { code: "sub_free_008", categoryCode: "free", met: 1.55, names: { lv: "Dzīvesvietas labiekārtošana", en: "Using home maintenance, repair, decoration, construction svcs" } },
  { code: "sub_free_009", categoryCode: "free", met: 1.65, names: { lv: "Pilsoniskā līdzdalība un pilsoniskā atbildība (vēlēšanas u.c. pasākumi)", en: "Civic obligations and participation" } },
  { code: "sub_free_010", categoryCode: "free", met: 1.5, names: { lv: "Socializēšanās un komunikācija ar citiem", en: "Socializing and communicating with others" } },
  { code: "sub_free_011", categoryCode: "free", met: 1.21, names: { lv: "Atpūta, relaksācija", en: "Relaxing, thinking" } },
  { code: "sub_free_012", categoryCode: "free", met: 1.13, names: { lv: "Tabakas un narkotisko vielu lietošana", en: "Tobacco and drug use" } },
  { code: "sub_free_013", categoryCode: "free", met: 1.33, names: { lv: "Televīzijas un kino skatīšanās", en: "Television and movies (not religious)" } },
  { code: "sub_free_014", categoryCode: "free", met: 1.15, names: { lv: "Radio klausīšanās", en: "Listening to the radio" } },
  { code: "sub_free_015", categoryCode: "free", met: 1.38, names: { lv: "Mūzikas klausīšanās (izņemot radio)", en: "Listening to/playing music (not radio)" } },
  { code: "sub_free_016", categoryCode: "free", met: 1.5, names: { lv: "Galda spēļu spēlēšana", en: "Playing games" } },
  { code: "sub_free_017", categoryCode: "free", met: 1.9, names: { lv: "Datora izmantošana atpūtai un izklaidei (izņemt datorspēļu spēlēšanu)", en: "Computer use for leisure (except games)" } },
  { code: "sub_free_018", categoryCode: "free", met: 2.18, names: { lv: "Rokdarbi un māksla", en: "Arts and crafts as a hobby" } },
  { code: "sub_free_019", categoryCode: "free", met: 1.7, names: { lv: "Kolekcionēšana", en: "Collecting as a hobby" } },
  { code: "sub_free_020", categoryCode: "free", met: 2.15, names: { lv: "Citi hobiji, izņemot mākslu, rokdarbus un kolekcionēšanu", en: "Hobbies, except arts and crafts and collecting" } },
  { code: "sub_free_021", categoryCode: "free", met: 1.6, names: { lv: "Lasīšana", en: "Reading for personal interest" } },
  { code: "sub_free_022", categoryCode: "free", met: 1.8, names: { lv: "Rakstīšana", en: "Writing for personal interest" } },
  { code: "sub_free_023", categoryCode: "free", met: 1.54, names: { lv: "Citur neminēti atpūtas veidi 1", en: "Relaxing and leisure, n.e.c., 1" } },
  { code: "sub_free_024", categoryCode: "free", met: 1.5, names: { lv: "Skatuves mākslas pasākumu apmeklēšana", en: "Attending performing arts" } },
  { code: "sub_free_025", categoryCode: "free", met: 2.1, names: { lv: "Muzeju apmeklēšana", en: "Attending museums" } },
  { code: "sub_free_026", categoryCode: "free", met: 2.1, names: { lv: "Kino apmeklēšana", en: "Attending movies/film" } },
  { code: "sub_free_027", categoryCode: "free", met: 2.3, names: { lv: "Azartspēļu zāļu apmeklēšana", en: "Attending gambling establishments" } },
  { code: "sub_free_028", categoryCode: "free", met: 1.62, names: { lv: "Citur neminēta socializēšanās, atpūta un brīvā laika pavadīšana", en: "Socializing, relaxing, and leisure, n.e.c." } },
  { code: "sub_free_029", categoryCode: "free", met: 4.5, names: { lv: "Dejošana", en: "Dancing" } },
  { code: "sub_free_030", categoryCode: "free", met: 4.5, names: { lv: "Makšķerēšana", en: "Fishing" } },
  { code: "sub_free_031", categoryCode: "free", met: 6.0, names: { lv: "Pārgājieni", en: "Hiking" } },
  { code: "sub_free_032", categoryCode: "free", met: 4.5, names: { lv: "Medības", en: "Hunting" } },
  { code: "sub_free_033", categoryCode: "free", met: 6.0, names: { lv: "Skrituļslidošana", en: "Rollerblading" } },
  { code: "sub_free_034", categoryCode: "free", met: 1.5, names: { lv: "Citur neminētu sporta pasākumu apmeklēšana", en: "Attending sporting events, n.e.c." } },
  { code: "sub_free_035", categoryCode: "free", met: 1.42, names: { lv: "Dievkalpojumu, reliģisku pasākumu apmeklēšana", en: "Attending religious services" } },
  { code: "sub_free_036", categoryCode: "free", met: 1.75, names: { lv: "Citur neminētas reliģiskās un garīgās aktivitātes", en: "Religious and spiritual activities, n.e.c." } },
  { code: "sub_free_037", categoryCode: "free", met: 2.29, names: { lv: "Brīvprātīgā darba aktivitātes", en: "Volunteer activities" } },
  { code: "sub_free_038", categoryCode: "free", met: 2.0, names: { lv: "Staigāšana/iešana, pārvietošanās pa dzīvesvietu", en: "Walking, household walking" } },
  { code: "sub_free_039", categoryCode: "free", met: 2.5, names: { lv: "Lēna iešana, 3.2km/h, līdzens, lēns temps, stingra virsma", en: "Walking, 3.2km/h, level, slow pace, firm surface" } },
  { code: "sub_free_040", categoryCode: "free", met: 1.54, names: { lv: "Citur neminēti atpūtas veidi 2", en: "Relaxing and leisure, n.e.c., 2" } },
  { code: "sub_free_041", categoryCode: "free", met: 1.54, names: { lv: "Citur neminēti atpūtas veidi 3", en: "Relaxing and leisure, n.e.c., 3" } },
  { code: "sub_sleep_000", categoryCode: "sleep", met: 0.92, names: { lv: "Miegs", en: "Sleeping" } },
  { code: "sub_work_000", categoryCode: "work", met: 1.73, names: { lv: "Vadība un pārvaldība (direktori, vadītāji, priekšnieki)", en: "Management (directors, managers, supervisors)" } },
  { code: "sub_work_001", categoryCode: "work", met: 1.67, names: { lv: "Uzņēmējdarbība un finanses (grāmatveži, biznesa analītiķi, finanšu speciālisti)", en: "Business and Financial (accountants, business analysts, financial specialists)" } },
  { code: "sub_work_002", categoryCode: "work", met: 1.58, names: { lv: "Datorzinības un matemātika (programmētāji, web dizaineri, datorprogrammu analītiķi)", en: "Computer and Mathematical (programmers, web designers, software analysts)" } },
  { code: "sub_work_003", categoryCode: "work", met: 1.64, names: { lv: "Arhitektūra un inženierzinātnes (arhitekti, inženieri)", en: "Architecture and Engineering (architects, engineers)" } },
  { code: "sub_work_004", categoryCode: "work", met: 2.02, names: { lv: "Zinātne (vēsturnieki, ģeologi, psihologi, antropologi)", en: "Life, Physical, and Social Science (historians, geologists, psychologists, anthropologists)" } },
  { code: "sub_work_005", categoryCode: "work", met: 2.08, names: { lv: "Sociālie pakalpojumi un sociālā palīdzība (sociālie darbinieki, sabiedrības veselības aprūpes darbinieki)", en: "Community and Social Services (social workers, public health workers)" } },
  { code: "sub_work_006", categoryCode: "work", met: 1.5, names: { lv: "Tieslietas un jurisprudence (juristi, tiesneši)", en: "Legal (lawyers, judges)" } },
  { code: "sub_work_007", categoryCode: "work", met: 2.5, names: { lv: "Izglītība, pedagoģija un bibliotēkzinātne (pedagogi, bibliotekāri)", en: "Education, Training, and Library (educators, librarians)" } },
  { code: "sub_work_008", categoryCode: "work", met: 2.13, names: { lv: "Māksla, dizains, izklaide, sports un plašsaziņas līdzekļi (interjera dizaineri, floristi, modes dizaineri, aktieri, mūziķi, producenti, treneri, fotogrāfi, sabiedrisko attiecību speciālisti)", en: "Arts, Design, Entertainment, Sports, Media (interior designers, florists, fashion designers, actors, musicians, producers, coaches, photographers, public relations specialists)" } },
  { code: "sub_work_009", categoryCode: "work", met: 2.22, names: { lv: "Ārstniecības persona (ārsti, zobārsti, audiologopēdi, ķirurgi)", en: "Healthcare Practitioner and Technical (doctors, dentists, speech therapists, surgeons)" } },
  { code: "sub_work_010", categoryCode: "work", met: 2.83, names: { lv: "Ārstniecības atbalsta personāls", en: "Healthcare Support" } },
  { code: "sub_work_011", categoryCode: "work", met: 2.56, names: { lv: "Sabiedrības aizsardzība un drošība (ugunsdzēsēji, policisti)", en: "Protective Service (firefighters, police officers)" } },
  { code: "sub_work_012", categoryCode: "work", met: 2.58, names: { lv: "Viesmīlība un ēdināšana (pavāri, bārmeņi, viesmīļi)", en: "Food Preparation and Serving Related (chefs, bartenders, waiters)" } },
  { code: "sub_work_013", categoryCode: "work", met: 3.58, names: { lv: "Teritoriju uzkopšana, ēku un būvju uzturēšana (sētnieki un ēku uzturētāji, kaitēkļu kontroles darbinieki)", en: "Bldg & Grounds Cleaning, Maintenance (custodians and building maintenance workers, pest control workers)" } },
  { code: "sub_work_014", categoryCode: "work", met: 2.53, names: { lv: "Skaistumkopšana (frizieri, kosmetologi)", en: "Personal Care and Service (hairdressers, beauticians)" } },
  { code: "sub_work_015", categoryCode: "work", met: 2.0, names: { lv: "Tirdzniecība un ar to saistītās profesijas (kasieri, modeles, apdrošināšanas aģenti)", en: "Sales and Related Occupations (cashiers, models, insurance agents)" } },
  { code: "sub_work_016", categoryCode: "work", met: 1.83, names: { lv: "Biroja darbs u.c. administratīvais darbs (sekretāri, klientu apkalpošanas pārstāvji)", en: "Office and Administrative Support (secretaries, customer service representatives)" } },
  { code: "sub_work_017", categoryCode: "work", met: 3.67, names: { lv: "Lauksaimniecība, mežsaimniecība un zivsaimniecība (meža un dabas aizsardzības darbinieki, zvejnieki, lauksaimniecības strādnieki)", en: "Farming, Fishing, and Forestry (forest and nature conservation workers, fishermen, agricultural workers)" } },
  { code: "sub_work_018", categoryCode: "work", met: 4.29, names: { lv: "Būvniecība un dabas resursu izguve (galdnieki, būvinspektori, siltināšanas strādnieki, griestu, sienu, grīdas uzstādītāji)", en: "Construction and Extraction (carpenters, building inspectors, insulation workers, ceiling, wall, floor installers)" } },
  { code: "sub_work_019", categoryCode: "work", met: 3.19, names: { lv: "Tehniķi un mehāniķi, iekārtu uzstādīšana, apkope un remonts (automobiļu servisa tehniķi un mehāniķi, elektrības un elektronikas uzstādītāji un remontētāji, vispārējie apkopes un remonta darbinieki)", en: "Installation, Maintenance, and Repair (auto service technicians and mechanics, electrical and electronic installers and repairers, general maintenance and repair workers)" } },
  { code: "sub_work_020", categoryCode: "work", met: 2.67, names: { lv: "Ražošana (pārtikas apstrādes strādnieki, metāla un plastmasas iekārtu strādnieki)", en: "Production (food processing workers, metal and plastic equipment workers)" } },
  { code: "sub_work_021", categoryCode: "work", met: 2.51, names: { lv: "Transports un pārvadājumi (autobusa vadītāji, stujarti, taksometru vadītāji)", en: "Transportation and Material Moving (bus drivers, conductors, taxi drivers)" } },
  { code: "sub_self_000", categoryCode: "self", met: 2.1, names: { lv: "Personīgā higiēna (mazgāšanās, ģērbšanās, sevis apkopšana)", en: "Washing, dressing and grooming oneself" } },
  { code: "sub_self_001", categoryCode: "self", met: 1.5, names: { lv: "Ēšana un dzeršana", en: "Eating and drinking" } },
  { code: "sub_walk_000", categoryCode: "walk", met: 3.3, names: { lv: "Pārvietošanās/staigāšana darba laikā mērenā tempā", en: "Walking on job, 4.8 km/h, in office, moderate speed, not carrying anything" } },
  { code: "sub_walk_001", categoryCode: "walk", met: 2.5, names: { lv: "Iešana no mājam uz automašīnu vai autobusu; iešana no automašīnas vai autobusa līdz galamērķim, iešana no automašīnas vai autobusa uz un no darba vietas", en: "Walking from house, to car or bus, from car or bus to go places, from car or bus to and from the worksite" } },
  { code: "sub_walk_002", categoryCode: "walk", met: 2.0, names: { lv: "Vieglā auto transporta vadīšana (B kategorijas tiesības)", en: "Automobile or light truck (not a semi) driving" } },
  { code: "sub_walk_003", categoryCode: "walk", met: 1.0, names: { lv: "Pārvietošanās kā pasažierim vieglajā vai smagajā auto transportā", en: "Riding in a car or truck" } },
  { code: "sub_walk_004", categoryCode: "walk", met: 4.0, names: { lv: "Pārvietošanās ar velosipēdu (nepiedaloties sacensībās)", en: "Bicycling, <16 km/h, leisure, to work or for pleasure" } },
  { code: "sub_home_000", categoryCode: "home", met: 3.01, names: { lv: "Iekštelpu uzkopšana", en: "Interior Cleaning" } },
  { code: "sub_home_001", categoryCode: "home", met: 2.51, names: { lv: "Citur neminēti mājsaimniecības darbi 1", en: "Housework, n.e.c., 1" } },
  { code: "sub_home_002", categoryCode: "home", met: 2.16, names: { lv: "Maltītes pagatavošana (tai skaitā dzērienu)", en: "Food and drink preparation" } },
  { code: "sub_home_003", categoryCode: "home", met: 2.54, names: { lv: "Virtuves uzkopšana", en: "Kitchen and Food Clean-Up" } },
  { code: "sub_home_004", categoryCode: "home", met: 3.85, names: { lv: "Citur neminēta dzīvesvietas iekštelpu atjaunošana, remonts, apdare", en: "Interior maintenance, repair and decoration, n.e.c." } },
  { code: "sub_home_005", categoryCode: "home", met: 4.49, names: { lv: "Dzīvesvietas ārtelpu atjaunošana (fasāde, jumts u.c.) remonts, apdare", en: "Exterior maintenance, repair and decoration" } },
  { code: "sub_home_006", categoryCode: "home", met: 2.72, names: { lv: "Mājdzīvnieku aprūpe", en: "Pet and animal care, n.e.c." } },
  { code: "sub_home_007", categoryCode: "home", met: 2.67, names: { lv: "Mājsaimniecībā esošu bērnu aprūpe", en: "Physical care for HH children" } },
  { code: "sub_home_008", categoryCode: "home", met: 2.89, names: { lv: "Mājsaimniecībā esošu pieaugušo aprūpe", en: "Physical care for HH adults" } },
  { code: "sub_home_009", categoryCode: "home", met: 2.18, names: { lv: "Ārpus mājsaimniecības esošu cilvēku aprūpe", en: "Caring for and helping nonHH members, n.e.c." } },
  { code: "sub_home_010", categoryCode: "home", met: 1.84, names: { lv: "Veterināro pakalpojumu izmantošana", en: "Using veterinary services" } },
  { code: "sub_home_011", categoryCode: "home", met: 2.51, names: { lv: "Citur neminēti mājsaimniecības darbi 2", en: "Housework, n.e.c., 2" } },
  { code: "sub_home_012", categoryCode: "home", met: 2.51, names: { lv: "Citur neminēti mājsaimniecības darbi 3", en: "Housework, n.e.c., 3" } },
  { code: "sub_sport_000", categoryCode: "sport", met: 6.83, names: { lv: "Aerobikas vingrinājumi", en: "Doing Aerobics" } },
  { code: "sub_sport_001", categoryCode: "sport", met: 5.0, names: { lv: "Beisbols", en: "Playing baseball" } },
  { code: "sub_sport_002", categoryCode: "sport", met: 8.0, names: { lv: "Basketbols", en: "Playing basketball" } },
  { code: "sub_sport_003", categoryCode: "sport", met: 8.0, names: { lv: "Riteņbraukšana", en: "Biking" } },
  { code: "sub_sport_004", categoryCode: "sport", met: 2.5, names: { lv: "Biljards", en: "Playing billiards" } },
  { code: "sub_sport_005", categoryCode: "sport", met: 4.64, names: { lv: "Laivošana", en: "Boating" } },
  { code: "sub_sport_006", categoryCode: "sport", met: 3.0, names: { lv: "Boulings", en: "Bowling" } },
  { code: "sub_sport_007", categoryCode: "sport", met: 9.5, names: { lv: "Klinšu kāpšana, alu tūrisms", en: "Climbing, spelunking, caving" } },
  { code: "sub_sport_008", categoryCode: "sport", met: 5.33, names: { lv: "Jāšanas sports", en: "Participating in equestrian sports" } },
  { code: "sub_sport_009", categoryCode: "sport", met: 6.0, names: { lv: "Paukošanās", en: "Fencing" } },
  { code: "sub_sport_010", categoryCode: "sport", met: 8.0, names: { lv: "Amerikāņu futbols", en: "Playing football" } },
  { code: "sub_sport_011", categoryCode: "sport", met: 3.75, names: { lv: "Golfs", en: "Golfing" } },
  { code: "sub_sport_012", categoryCode: "sport", met: 4.0, names: { lv: "Vingrošana", en: "Doing Gymnastics" } },
  { code: "sub_sport_013", categoryCode: "sport", met: 8.0, names: { lv: "Hokejs", en: "Playing hockey" } },
  { code: "sub_sport_014", categoryCode: "sport", met: 10.0, names: { lv: "Cīņas māksla", en: "Participating in martial arts" } },
  { code: "sub_sport_015", categoryCode: "sport", met: 8.5, names: { lv: "Rakešu sporta aktivitātes (teniss, badmintons, u.c.)", en: "Playing racquet sports" } },
  { code: "sub_sport_016", categoryCode: "sport", met: 6.0, names: { lv: "Rodeo", en: "Participating in rodeo competitions" } },
  { code: "sub_sport_017", categoryCode: "sport", met: 10.0, names: { lv: "Regbijs", en: "Playing rugby" } },
  { code: "sub_sport_018", categoryCode: "sport", met: 7.5, names: { lv: "Skriešana", en: "Running" } },
  { code: "sub_sport_019", categoryCode: "sport", met: 7.0, names: { lv: "Slēpošana, slidošana, snovbords", en: "Skiing, ice skating, snowboarding" } },
  { code: "sub_sport_020", categoryCode: "sport", met: 7.0, names: { lv: "Futbols", en: "Playing soccer" } },
  { code: "sub_sport_021", categoryCode: "sport", met: 5.0, names: { lv: "Softbols", en: "Softball" } },
  { code: "sub_sport_022", categoryCode: "sport", met: 3.3, names: { lv: "Auto tūrisms, ātrumsacīkstes", en: "Vehicle touring/racing" } },
  { code: "sub_sport_023", categoryCode: "sport", met: 5.5, names: { lv: "Volejbols", en: "Playing volleyball" } },
  { code: "sub_sport_024", categoryCode: "sport", met: 3.8, names: { lv: "Soļošana", en: "Walking" } },
  { code: "sub_sport_025", categoryCode: "sport", met: 5.22, names: { lv: "Ūdens sports", en: "Participating in water sports" } },
  { code: "sub_sport_026", categoryCode: "sport", met: 3.0, names: { lv: "Svarcelšana/spēka treniņš", en: "Weightlifting/strength training" } },
  { code: "sub_sport_027", categoryCode: "sport", met: 2.5, names: { lv: "Treniņš (treniņnodarbība), neprecizēta", en: "Working out, unspecified" } },
  { code: "sub_sport_028", categoryCode: "sport", met: 6.0, names: { lv: "Cīkstēšanās", en: "Wrestling" } },
  { code: "sub_sport_029", categoryCode: "sport", met: 3.0, names: { lv: "Joga", en: "Doing yoga" } },
  { code: "sub_sport_030", categoryCode: "sport", met: 5.1, names: { lv: "Citur neminēts komandu sports 1", en: "Playing sports, n.e.c., 1" } },
  { code: "sub_sport_031", categoryCode: "sport", met: 4.78, names: { lv: "Citur neminēts individuālais sports 1", en: "Sports, exercise and recreation, n.e.c., 1" } },
  { code: "sub_sport_032", categoryCode: "sport", met: 4.78, names: { lv: "Citur neminēts individuālais sports 2", en: "Sports, exercise and recreation, n.e.c., 2" } },
  { code: "sub_sport_033", categoryCode: "sport", met: 4.78, names: { lv: "Citur neminēts individuālais sports 3", en: "Sports, exercise and recreation, n.e.c., 3" } },
  { code: "sub_sport_034", categoryCode: "sport", met: 5.1, names: { lv: "Citur neminēts komandu sports 2", en: "Playing sports, n.e.c., 2" } },
  { code: "sub_sport_035", categoryCode: "sport", met: 5.1, names: { lv: "Citur neminēts komandu sports 3", en: "Playing sports, n.e.c., 3" } },
];

export const subcategoryByCode = new Map(SUBCATEGORIES.map((s) => [s.code, s]));

export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

// Name lookup for legacy Excel import (Latvian and English names).
export const subcategoryByName = new Map<string, Subcategory>();
for (const s of SUBCATEGORIES) {
  subcategoryByName.set(normalizeName(s.names.lv), s);
  subcategoryByName.set(normalizeName(s.names.en), s);
}

// Legacy spelling variants found in old exports (typos in the old tool).
const legacyAliases: Record<string, string> = {
  "pārvientošanās ar velosipēdu (nepiedaloties sacensībās)": "sub_walk_004",
};
for (const [alias, code] of Object.entries(legacyAliases)) {
  const sub = subcategoryByCode.get(code);
  if (sub) subcategoryByName.set(normalizeName(alias), sub);
}
