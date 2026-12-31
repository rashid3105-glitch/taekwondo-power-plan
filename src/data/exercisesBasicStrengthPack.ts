import type { ExerciseCategory, MuscleGroup } from "./exercises";
import type { Locale } from "@/i18n/translations";
import { exercisesStrengthTemplatePack } from "./exercisesStrengthTemplatePack";

type Text = { name: string; notes: string; whyItMatters: string };
type Entry = { id: string; category: ExerciseCategory; muscleGroups: MuscleGroup[]; sets: number; reps: string; tempo: string; rest: string; videoId: string } & Record<Locale, Text>;

export const exercisesBasicStrengthPack = {
  normalSquat: {
    id: "normal-squat", category: "strength", muscleGroups: ["quads", "glutes", "core"],
    sets: 3, reps: "10-15", tempo: "2-0-1-1", rest: "60 sec", videoId: "",
    en: { name: "Squat (bodyweight)", notes: "Stand with feet about shoulder-width apart. Bend hips and knees, keeping heels down and knees in line with toes. Lower as far as you can with control, then stand up.", whyItMatters: "Builds leg strength and control for stable stances and changes of direction." },
    da: { name: "Normal squat (kropsvægt)", notes: "Stå med fødderne cirka i skulderbredde. Bøj hofter og knæ, hold hælene i gulvet og knæene i tæernes retning. Sænk dig så langt, du kan med kontrol, og rejs dig igen.", whyItMatters: "Opbygger benstyrke og kontrol til stabile stande og retningsskift." },
    sv: { name: "Knäböj (kroppsvikt)", notes: "Stå med fötterna ungefär axelbrett. Böj höfter och knän, håll hälarna i golvet och knäna i tårnas riktning. Sänk dig så långt du kan med kontroll och res dig igen.", whyItMatters: "Bygger benstyrka och kontroll för stabila ställningar och riktningsbyten." },
    de: { name: "Kniebeuge (Körpergewicht)", notes: "Stehe etwa schulterbreit. Beuge Hüfte und Knie, halte die Fersen am Boden und die Knie in Richtung der Zehen. Gehe kontrolliert so tief wie möglich und stehe wieder auf.", whyItMatters: "Stärkt die Beine und die Kontrolle für stabile Stellungen und Richtungswechsel." },
    ar: { name: "القرفصاء بوزن الجسم", notes: "قف والقدمان بعرض الكتفين تقريباً. اثنِ الوركين والركبتين مع إبقاء الكعبين على الأرض والركبتين باتجاه أصابع القدم. انزل بقدر ما تستطيع بتحكم ثم قف.", whyItMatters: "يقوي الساقين والتحكم للحفاظ على وضعيات ثابتة وتغيير الاتجاه." },
    no: { name: "Knebøy (kroppsvekt)", notes: "Stå med føttene omtrent i skulderbredde. Bøy hofter og knær, hold hælene i gulvet og knærne i tærnes retning. Senk deg så langt du kan med kontroll, og reis deg igjen.", whyItMatters: "Bygger beinstyrke og kontroll for stabile stillinger og retningsendringer." },
    es: { name: "Sentadilla (peso corporal)", notes: "Coloca los pies aproximadamente al ancho de los hombros. Flexiona caderas y rodillas, mantén los talones en el suelo y las rodillas alineadas con los dedos. Baja hasta donde puedas con control y vuelve a levantarte.", whyItMatters: "Desarrolla fuerza y control en las piernas para posiciones estables y cambios de dirección." },
  },
  dbLateralRaise: {
    ...exercisesStrengthTemplatePack.dbLateralRaise,
    id: "db-lateral-raise", category: "strength", muscleGroups: ["shoulders"],
    sets: 3, reps: "10-15", tempo: "2-0-1-1", rest: "60 sec", videoId: "",
    en: { name: "Lateral Raise (dumbbells)", notes: "Use light dumbbells with elbows slightly bent. Raise the arms out to the sides to shoulder height without swinging or shrugging. Lower slowly.", whyItMatters: "Strengthens the side of the shoulders to help keep the arms up in guard." },
    da: { name: "Lateral raise (sideløft med håndvægte)", notes: "Brug lette håndvægte med let bøjede albuer. Løft armene ud til siderne til skulderhøjde uden at svinge eller trække skuldrene op. Sænk langsomt.", whyItMatters: "Styrker siden af skuldrene, så du bedre kan holde armene oppe i garden." },
    sv: { name: "Lateral raise (sidolyft med hantlar)", notes: "Använd lätta hantlar med lätt böjda armbågar. Lyft armarna åt sidorna till axelhöjd utan att svinga eller dra upp axlarna. Sänk långsamt.", whyItMatters: "Stärker axlarnas sidor så att du lättare kan hålla armarna uppe i garden." },
    de: { name: "Seitheben (Kurzhanteln)", notes: "Nutze leichte Kurzhanteln mit leicht gebeugten Ellbogen. Hebe die Arme seitlich bis auf Schulterhöhe, ohne Schwung oder die Schultern hochzuziehen. Senke langsam ab.", whyItMatters: "Stärkt die seitlichen Schultern, damit du die Arme leichter in der Deckung halten kannst." },
    ar: { name: "الرفع الجانبي بالدمبل", notes: "استخدم دمبل خفيفاً مع ثني المرفقين قليلاً. ارفع الذراعين جانبياً إلى مستوى الكتفين دون تأرجح أو رفع الكتفين. اخفض ببطء.", whyItMatters: "يقوي جانب الكتفين ليساعدك على إبقاء الذراعين مرفوعتين في وضع الحماية." },
    no: { name: "Lateral raise (sidehev med manualer)", notes: "Bruk lette manualer med lett bøyde albuer. Løft armene ut til sidene til skulderhøyde uten å svinge eller trekke skuldrene opp. Senk sakte.", whyItMatters: "Styrker siden av skuldrene så du lettere kan holde armene oppe i garden." },
    es: { name: "Elevaciones laterales (mancuernas)", notes: "Usa mancuernas ligeras con los codos ligeramente flexionados. Eleva los brazos hacia los lados hasta la altura de los hombros sin balancearte ni encoger los hombros. Baja despacio.", whyItMatters: "Fortalece los lados de los hombros para mantener los brazos en guardia." },
  },
  dbFrontRaise: {
    id: "db-front-raise", category: "strength", muscleGroups: ["shoulders"],
    sets: 3, reps: "10-15", tempo: "2-0-1-1", rest: "60 sec", videoId: "",
    en: { name: "Front Raise (dumbbells)", notes: "Hold light dumbbells in front of the thighs with elbows slightly bent. Raise the arms forward to shoulder height without leaning back or swinging. Lower slowly.", whyItMatters: "Strengthens the front of the shoulders and improves control when lifting the arms." },
    da: { name: "Front raise (frontløft med håndvægte)", notes: "Hold lette håndvægte foran lårene med let bøjede albuer. Løft armene frem til skulderhøjde uden at læne dig bagud eller svinge. Sænk langsomt.", whyItMatters: "Styrker forsiden af skuldrene og forbedrer kontrollen, når du løfter armene." },
    sv: { name: "Front raise (frontlyft med hantlar)", notes: "Håll lätta hantlar framför låren med lätt böjda armbågar. Lyft armarna framåt till axelhöjd utan att luta bakåt eller svinga. Sänk långsamt.", whyItMatters: "Stärker axlarnas framsida och förbättrar kontrollen när du lyfter armarna." },
    de: { name: "Frontheben (Kurzhanteln)", notes: "Halte leichte Kurzhanteln vor den Oberschenkeln mit leicht gebeugten Ellbogen. Hebe die Arme nach vorne bis auf Schulterhöhe, ohne dich zurückzulehnen oder Schwung zu holen. Senke langsam ab.", whyItMatters: "Stärkt die vorderen Schultern und verbessert die Kontrolle beim Heben der Arme." },
    ar: { name: "الرفع الأمامي بالدمبل", notes: "امسك دمبل خفيفاً أمام الفخذين مع ثني المرفقين قليلاً. ارفع الذراعين للأمام إلى مستوى الكتفين دون ميل للخلف أو تأرجح. اخفض ببطء.", whyItMatters: "يقوي مقدمة الكتفين ويحسن التحكم عند رفع الذراعين." },
    no: { name: "Front raise (fronthev med manualer)", notes: "Hold lette manualer foran lårene med lett bøyde albuer. Løft armene frem til skulderhøyde uten å lene deg bakover eller svinge. Senk sakte.", whyItMatters: "Styrker forsiden av skuldrene og forbedrer kontrollen når du løfter armene." },
    es: { name: "Elevaciones frontales (mancuernas)", notes: "Sujeta mancuernas ligeras delante de los muslos con los codos ligeramente flexionados. Eleva los brazos hacia delante hasta la altura de los hombros sin inclinarte hacia atrás ni balancearte. Baja despacio.", whyItMatters: "Fortalece la parte delantera de los hombros y mejora el control al levantar los brazos." },
  },
} satisfies Record<string, Entry>;
