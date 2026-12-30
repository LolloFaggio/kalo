import type {
  FodmapProfile,
  LoggedFoodEntry,
  MealType,
  Recipe,
  RecipeIngredient,
} from '../types/kalo';
import {
  evaluateFodmapProfile,
  scaleFodmapProfile,
  sumFodmapProfiles,
  type FodmapEvaluation,
} from '../lib/fodmapEngine';
import { ITALIAN_FOODS } from './italianFoods';

const FOOD_MAP = new Map(ITALIAN_FOODS.map((f) => [f.id, f]));

function ing(foodId: string, grams: number, displayName?: string): RecipeIngredient {
  const food = FOOD_MAP.get(foodId);
  if (!food) {
    throw new Error(`Missing foodId in ITALIAN_FOODS: ${foodId}`);
  }
  const factor = grams / 100;
  return {
    foodId,
    name: displayName ?? food.name,
    grams,
    kcal: Math.round(food.kcalPer100g * factor),
    protein: Math.round(food.proteinPer100g * factor * 10) / 10,
    carbs: Math.round(food.carbsPer100g * factor * 10) / 10,
    fat: Math.round(food.fatPer100g * factor * 10) / 10,
    fodmap: scaleFodmapProfile(food.fodmapPer100g, grams),
  };
}

export const VEGETARIAN_RECIPES: Recipe[] = [
  // === COLAZIONE (7) ===
  {
    id: 'porridge-mirtilli-chia',
    title: 'Porridge caldo d’avena, mirtilli e chia',
    subtitle: 'Cremoso, saziante e delicatissimo per il risveglio',
    mealTypes: ['colazione'],
    prepMinutes: 8,
    vegan: true,
    strictLowFodmap: true,
    ingredients: [
      ing('fiocchi-avena', 42, 'Fiocchi d’avena'),
      ing('bevanda-mandorla-senza-zuccheri', 180, 'Bevanda di mandorla senza zuccheri'),
      ing('mirtilli', 80, 'Mirtilli freschi'),
      ing('semi-chia', 12, 'Semi di chia'),
      ing('sciroppo-acero', 12, 'Sciroppo d’acero puro'),
    ],
    steps: [
      'Scalda in un pentolino i fiocchi d’avena con la bevanda di mandorla e i semi di chia per 5 minuti mescolando piano.',
      'Versa in ciotola quando diventa cremoso e completa con i mirtilli freschi e un filo di sciroppo d’acero.',
    ],
    fodmapNote: 'Porzione di avena calibrata (42g) e dolcificata con acero al posto del miele: 100% Low-FODMAP.',
    tags: ['Colazione calda', 'Vegana', 'Senza lattosio'],
  },
  {
    id: 'pancake-banana-ferma-noci',
    title: 'Pancake soffici alla banana ferma e noci',
    subtitle: 'Senza farine di frumento, pronti in una ciotola',
    mealTypes: ['colazione'],
    prepMinutes: 12,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('banana-poco-matura', 85, 'Banana ferma (senza macchie brune)'),
      ing('uovo-intero', 120, '2 uova medie'),
      ing('fiocchi-avena', 35, 'Fiocchi d’avena frullati'),
      ing('noci-sgusciate', 15, 'Noci tritate'),
      ing('sciroppo-acero', 10, 'Sciroppo d’acero'),
    ],
    steps: [
      'Schiaccia la banana ferma con una forchetta e unisci le uova e i fiocchi d’avena fino a ottenere una pastella liscia.',
      'Cuoci 2–3 piccoli pancake su padella antiaderente calda per 2 minuti per lato e servi con noci e acero.',
    ],
    fodmapNote: 'Usa una banana gialla ancora soda senza puntini marroni per mantenere bassi i fruttani.',
    tags: ['Proteica', 'Senza glutine'],
  },
  {
    id: 'coppa-yogurt-fragole-noci',
    title: 'Coppa di yogurt greco, fragole e noci',
    subtitle: 'Fresca, ricca di proteine e pronta in 5 minuti',
    mealTypes: ['colazione', 'spuntini'],
    prepMinutes: 5,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('yogurt-greco-0-senza-lattosio', 170, 'Yogurt greco 0% senza lattosio'),
      ing('fragole', 90, 'Fragole fresche a fettine'),
      ing('noci-sgusciate', 20, 'Noci sgusciate'),
      ing('semi-zucca', 10, 'Semi di zucca'),
    ],
    steps: [
      'Versa lo yogurt greco senza lattosio in una ciotola ampia.',
      'Aggiungi le fragole tagliate al momento, le noci spezzettate e i semi di zucca croccanti.',
    ],
    fodmapNote: 'Zero lattosio e frutta a basso contenuto di fruttosio libero.',
    tags: ['5 minuti', 'Alta in proteine'],
  },
  {
    id: 'toast-farro-uova-spinaci',
    title: 'Toast di farro a lievito madre, uova e spinacini',
    subtitle: 'Colazione salata equilibrata che evita picchi di fame',
    mealTypes: ['colazione', 'pranzo'],
    prepMinutes: 10,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('pane-tostato-lievito-madre-farro', 50, 'Pane di farro a lievito madre'),
      ing('uovo-intero', 120, '2 uova strapazzate morbide'),
      ing('spinaci-baby', 50, 'Spinacini freschi'),
      ing('olio-evo', 5, 'Olio EVO a crudo'),
    ],
    steps: [
      'Tosta la fetta di pane di farro a lievitazione naturale.',
      'Appassisci gli spinacini per 1 minuto in padella, cuoci le uova morbide e adagia tutto sul pane con un filo d’olio.',
    ],
    fodmapNote: 'La lunga fermentazione a lievito madre sul farro mantiene il carico di fruttani ben sotto soglia.',
    tags: ['Colazione salata', 'Saziante'],
  },
  {
    id: 'chia-pudding-cacao-kiwi',
    title: 'Chia pudding al cacao amaro e kiwi',
    subtitle: 'Fibre solubili gentili, perfetto anche preparato la sera prima',
    mealTypes: ['colazione', 'spuntini'],
    prepMinutes: 6,
    vegan: true,
    strictLowFodmap: true,
    ingredients: [
      ing('semi-chia', 25, 'Semi di chia'),
      ing('bevanda-mandorla-senza-zuccheri', 200, 'Bevanda di mandorla'),
      ing('cacao-amaro-polvere', 8, 'Cacao amaro'),
      ing('kiwi-verde-gold', 120, 'Kiwi a cubetti'),
      ing('sciroppo-acero', 15, 'Sciroppo d’acero'),
    ],
    steps: [
      'Mescola semi di chia, cacao, sciroppo d’acero e bevanda di mandorla; lascia addensare 15 minuti (o in frigo la notte).',
      'Guarnisci con il kiwi fresco tagliato a dadini prima di gustare.',
    ],
    fodmapNote: 'Kiwi e semi di chia favoriscono la regolarità intestinale senza fermentazione FODMAP.',
    tags: ['Vegana', 'Meal prep'],
  },
  {
    id: 'ricotta-gallette-fragole',
    title: 'Gallette di mais con ricotta leggera e fragole',
    subtitle: 'Colazione italiana veloce, croccante e leggera',
    mealTypes: ['colazione', 'spuntini'],
    prepMinutes: 4,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('ricotta-senza-lattosio', 100, 'Ricotta fresca senza lattosio'),
      ing('gallette-mais', 28, '4 gallette sottili di mais'),
      ing('marmellata-fragole', 20, 'Confettura di fragole'),
      ing('semi-zucca', 10, 'Semi di zucca'),
    ],
    steps: [
      'Spalma sulle gallette di mais uno strato generoso di ricotta senza lattosio.',
      'Completa con un velo di confettura di fragole e semi di zucca.',
    ],
    fodmapNote: 'Senza glutine e senza lattosio, digeribilissima prima del lavoro o dell’allenamento.',
    tags: ['Lampo', 'Senza glutine'],
  },
  {
    id: 'yogurt-granola-miele-mela',
    title: 'Ciotola classica yogurt, granola al miele e mela',
    subtitle: 'Grande classico vegetariano per chi non segue restrizione FODMAP',
    mealTypes: ['colazione'],
    prepMinutes: 5,
    vegan: false,
    strictLowFodmap: false,
    ingredients: [
      ing('yogurt-bianco-intero', 150, 'Yogurt bianco intero'),
      ing('granola-classica-miele', 40, 'Granola croccante al miele'),
      ing('mela', 130, 'Mela fresca a dadini'),
    ],
    steps: [
      'Versa lo yogurt in tazza e aggiungi la mela tagliata con la buccia e la granola croccante.',
    ],
    fodmapNote: 'Contiene mela, miele e lattosio: ottima fuori dalla fase Low-FODMAP.',
    tags: ['Classica', '5 minuti'],
  },

  // === PRANZO (10) ===
  {
    id: 'pasta-sg-pesto-senza-aglio',
    title: 'Pasta mais e riso al pesto senza aglio e datterini',
    subtitle: 'Tutto il profumo ligure in versione gentile per la pancia',
    mealTypes: ['pranzo', 'cena'],
    prepMinutes: 14,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('pasta-senza-glutine-mais-riso', 80, 'Fusilli o penne mais e riso'),
      ing('pesto-senza-aglio', 30, 'Pesto fresco senza aglio'),
      ing('pomodorini-ciliegino', 55, 'Pomodorini tagliati a metà'),
      ing('pinoli', 10, 'Pinoli tostati'),
    ],
    steps: [
      'Cuoci la pasta in acqua bollente salata rispettando il tempo al dente.',
      'Manteca fuori dal fuoco con il pesto senza aglio, un cucchiaio di acqua di cottura, i pomodorini freschi e i pinoli.',
    ],
    fodmapNote: 'Il pesto senza aglio e 55g di pomodorini mantengono bassi sia fruttani che fruttosio.',
    tags: ['Primo italiano', '15 minuti'],
  },
  {
    id: 'risotto-zafferano-parmigiano',
    title: 'Risotto dorato allo zafferano e Parmigiano 30 mesi',
    subtitle: 'Avvolgente, confortevole e naturalmente privo di glutine e lattosio',
    mealTypes: ['pranzo', 'cena'],
    prepMinutes: 22,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('riso-carnaroli', 80, 'Riso Carnaroli'),
      ing('porro-parte-verde', 35, 'Foglie verdi di porro finissime'),
      ing('parmigiano-reggiano', 25, 'Parmigiano Reggiano 30+ mesi'),
      ing('burro-classico', 10, 'Burro per mantecare'),
      ing('olio-evo', 5, 'Olio EVO'),
    ],
    steps: [
      'Appassisci la sola parte verde del porro nell’olio EVO, tosta il riso Carnaroli e porta a cottura con acqua calda salata e una bustina di zafferano.',
      'Spegni il fuoco e manteca con burro freddo e Parmigiano Reggiano stagionato.',
    ],
    fodmapNote: 'La parte verde del porro regala l’aroma del soffritto senza i fruttani della cipolla.',
    tags: ['Comfort food', 'Senza glutine'],
  },
  {
    id: 'buddha-bowl-quinoa-tofu',
    title: 'Bowl di quinoa, tofu dorato, carote e zucchine',
    subtitle: 'Piatto unico vegetale completo, colorato e bilanciato',
    mealTypes: ['pranzo', 'cena'],
    prepMinutes: 18,
    vegan: true,
    strictLowFodmap: true,
    ingredients: [
      ing('quinoa-secca', 70, 'Quinoa bianca o tricolore'),
      ing('tofu-naturale-sodo', 130, 'Tofu sodo a cubetti'),
      ing('carote', 110, 'Carote a julienne'),
      ing('zucchine', 50, 'Zucchine saltate'),
      ing('salsa-soia-tamari', 15, 'Salsa Tamari'),
      ing('olio-evo', 10, 'Olio EVO'),
    ],
    steps: [
      'Sciacqua bene la quinoa e lessala per 12 minuti in acqua leggermente salata.',
      'Rosola i cubetti di tofu in padella con olio EVO e zucchine finché dorati, sfuma con salsa Tamari e componi la bowl con le carote.',
    ],
    fodmapNote: 'Tofu sodo pressato (130g) e zucchine calibrate (50g) evitano accumulo di fruttani con la quinoa.',
    tags: ['Vegana', 'Piatto unico', 'Alta in proteine'],
  },
  {
    id: 'riso-venere-feta-cetrioli-olive',
    title: 'Insalata di riso Venere, feta greca, cetrioli e olive',
    subtitle: 'Fresca, profumata e ideale anche da portare fuori casa',
    mealTypes: ['pranzo'],
    prepMinutes: 20,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('riso-venere', 75, 'Riso Venere integrale'),
      ing('feta-greca', 60, 'Feta greca a cubetti'),
      ing('cetrioli', 100, 'Cetrioli croccanti'),
      ing('olive-verdi-nere', 35, 'Olive taggiasche o verdi'),
      ing('rucola', 50, 'Rucola fresca'),
      ing('olio-evo', 10, 'Olio EVO e limone'),
    ],
    steps: [
      'Lessa il riso Venere (o usa riso Venere precotto al vapore per dimezzare i tempi) e lascialo intiepidire.',
      'Unisci cetrioli a dadini, olive, rucola, feta sbriciolata e condisci con olio EVO e succo di limone.',
    ],
    fodmapNote: 'La feta greca ha pochissimo lattosio residuo ed è Low-FODMAP in porzioni da 60g.',
    tags: ['Schiscetta', 'Mediterranea'],
  },
  {
    id: 'gnocchi-sg-zucchine-zenzero',
    title: 'Gnocchi senza glutine, zucchine, olio all’aglio e Grana',
    subtitle: 'Pronti in 10 minuti quando hai poca voglia di cucinare',
    mealTypes: ['pranzo', 'cena'],
    prepMinutes: 12,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('gnocchi-patate-senza-glutine', 200, 'Gnocchi di patate senza glutine'),
      ing('zucchine', 60, 'Zucchine a rondelle sottili'),
      ing('olio-infuso-aglio', 10, 'Olio EVO infuso all’aglio'),
      ing('parmigiano-reggiano', 25, 'Parmigiano Reggiano a scaglie'),
    ],
    steps: [
      'Salta le rondelle sottili di zucchina per 5 minuti nell’olio aromatizzato all’aglio.',
      'Tuffa gli gnocchi in acqua bollente, scolali appena salgono a galla direttamente in padella e completa con scaglie di Parmigiano.',
    ],
    fodmapNote: 'L’olio infuso all’aglio dona profumo intenso con 0% fruttani.',
    tags: ['12 minuti', 'Comfort'],
  },
  {
    id: 'saraceno-spinaci-ricotta-noci',
    title: 'Pasta di grano saraceno con spinaci, ricotta e noci',
    subtitle: 'Rustica di montagna ma leggera e digeribile',
    mealTypes: ['pranzo', 'cena'],
    prepMinutes: 15,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('pasta-grano-saraceno', 80, 'Pasta 100% grano saraceno'),
      ing('spinaci-baby', 90, 'Spinaci freschi'),
      ing('ricotta-senza-lattosio', 75, 'Ricotta senza lattosio'),
      ing('noci-sgusciate', 18, 'Noci tostate'),
      ing('olio-evo', 6, 'Olio EVO'),
    ],
    steps: [
      'Cuoci la pasta di grano saraceno in acqua salata aggiungendo gli spinaci negli ultimi 2 minuti.',
      'Scola e condisci con la ricotta senza lattosio stemperata con poca acqua calda, olio EVO e noci.',
    ],
    fodmapNote: 'Grano saraceno, spinaci, noci e ricotta delattosata mantengono tutti i 6 sottogruppi in verde.',
    tags: ['15 minuti', 'Ricca di fibre'],
  },
  {
    id: 'insalata-patate-uova-fagiolini',
    title: 'Insalata tiepida di patate, uova sode e fagiolini',
    subtitle: 'Semplice, casalinga e naturalmente senza glutine',
    mealTypes: ['pranzo', 'cena'],
    prepMinutes: 20,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('patate-gialle', 200, 'Patate a cubetti'),
      ing('uovo-intero', 120, '2 uova sode'),
      ing('fagiolini-verdi', 70, 'Fagiolini verdi teneri'),
      ing('olive-verdi-nere', 30, 'Olive nere'),
      ing('olio-evo', 10, 'Olio EVO e origano'),
    ],
    steps: [
      'Lessa patate e fagiolini in acqua salata finché teneri e rassoda le uova per 8 minuti.',
      'Unisci tutto in insalatiera con le olive, origano secco e olio extravergine a crudo.',
    ],
    fodmapNote: '70g di fagiolini restano ben al di sotto della soglia di sorbitolo.',
    tags: ['Senza glutine', 'Saziante'],
  },
  {
    id: 'pasta-e-ceci-rosmarino',
    title: 'Pasta e ceci cremosa al rosmarino',
    subtitle: 'Ricetta tradizionale italiana ricca di proteine vegetali',
    mealTypes: ['pranzo', 'cena'],
    prepMinutes: 20,
    vegan: true,
    strictLowFodmap: false,
    ingredients: [
      ing('pasta-semola-grano', 65, 'Ditalini di semola'),
      ing('ceci-lessati-classici', 140, 'Ceci lessati'),
      ing('passata-pomodoro-semplice', 80, 'Passata di pomodoro'),
      ing('olio-evo', 10, 'Olio EVO al rosmarino'),
    ],
    steps: [
      'Frulla metà dei ceci con poca acqua calda e passata per creare una base vellutata.',
      'Cuoci la pasta insieme ai ceci interi e alla crema, completando con olio EVO e rosmarino fresco.',
    ],
    fodmapNote: 'Ricetta tradizionale ricca di GOS e fruttani (adatta a fase libera o reintroduzione legumi).',
    tags: ['Tradizione', 'Vegana'],
  },
  {
    id: 'farro-mozzarella-pomodorini',
    title: 'Insalata di farro, mozzarella fior di latte e datterini',
    subtitle: 'Fresca, estiva e velocissima con farro già pronto',
    mealTypes: ['pranzo'],
    prepMinutes: 18,
    vegan: false,
    strictLowFodmap: false,
    ingredients: [
      ing('farro-perlato', 75, 'Farro perlato'),
      ing('mozzarella-fior-di-latte', 100, 'Mozzarella fior di latte'),
      ing('pomodorini-ciliegino', 100, 'Pomodorini datterini'),
      ing('olio-evo', 10, 'Olio EVO e basilico'),
    ],
    steps: [
      'Lessa il farro perlato in acqua salata, scolalo e raffreddalo sotto un filo d’acqua.',
      'Condisci con mozzarella a dadini, datterini, basilico spezzettato a mano e olio EVO.',
    ],
    fodmapNote: 'Contiene fruttani del farro e lattosio della mozzarella tradizionale.',
    tags: ['Classica', 'Fresca'],
  },
  {
    id: 'risotto-funghi-porcini',
    title: 'Risotto ai funghi porcini e prezzemolo',
    subtitle: 'Profumo di bosco per i giorni senza restrizione di mannitolo',
    mealTypes: ['pranzo', 'cena'],
    prepMinutes: 25,
    vegan: false,
    strictLowFodmap: false,
    ingredients: [
      ing('riso-carnaroli', 80, 'Riso Carnaroli'),
      ing('funghi-champignon-porcini', 120, 'Funghi porcini o misti'),
      ing('cipolla-bulbo', 25, 'Cipolla dorata tritata'),
      ing('parmigiano-reggiano', 20, 'Parmigiano Reggiano'),
      ing('olio-evo', 10, 'Olio EVO'),
    ],
    steps: [
      'Rosola cipolla e funghi con olio EVO, tosta il riso e porta a cottura con brodo vegetale caldo.',
      'Manteca con Parmigiano Reggiano e prezzemolo fresco tritato.',
    ],
    fodmapNote: 'Ricca di mannitolo (funghi) e fruttani (cipolla): riservata a chi tollera bene i polioli.',
    tags: ['Classica', 'Domenica'],
  },

  // === CENA (10) ===
  {
    id: 'frittata-forno-spinaci-feta',
    title: 'Frittata soffice al forno con spinaci e feta',
    subtitle: 'Leggera, proteica e senza frittura, con pane senza glutine',
    mealTypes: ['cena', 'pranzo'],
    prepMinutes: 18,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('uovo-intero', 120, '2 uova intere'),
      ing('albume-uovo', 60, 'Albume d’uovo'),
      ing('spinaci-baby', 100, 'Spinaci saltati'),
      ing('feta-greca', 50, 'Feta sbriciolata'),
      ing('pane-senza-glutine', 40, 'Pane tostato senza glutine'),
      ing('olio-evo', 8, 'Olio EVO'),
    ],
    steps: [
      'Sbatti uova e albume con un pizzico di pepe, unisci gli spinaci strizzati e la feta sbriciolata.',
      'Cuoci in forno o padella coperta a fuoco dolce per 10–12 minuti e accompagna con il pane tostato.',
    ],
    fodmapNote: 'Pasto serale ad alta digeribilità con tutti i sottogruppi FODMAP quasi a zero.',
    tags: ['Cena leggera', 'Proteica', '18 minuti'],
  },
  {
    id: 'vellutata-zucca-carote-zenzero',
    title: 'Vellutata calda di zucca Delica, carote e zenzero',
    subtitle: 'Coccola serale cremosa con semi di zucca tostati',
    mealTypes: ['cena'],
    prepMinutes: 22,
    vegan: true,
    strictLowFodmap: true,
    ingredients: [
      ing('zucca-delica-gialla', 75, 'Polpa di zucca Delica'),
      ing('carote', 180, 'Carote a rondelle'),
      ing('patate-gialle', 120, 'Patata gialla per cremosità'),
      ing('erba-cipollina-zenzero', 12, 'Zenzero fresco ed erba cipollina'),
      ing('semi-zucca', 18, 'Semi di zucca tostati'),
      ing('olio-evo', 10, 'Olio EVO a crudo'),
    ],
    steps: [
      'Cuoci zucca, carote e patate coperte a filo d’acqua con zenzero fresco grattugiato per 16–18 minuti.',
      'Frulla fino a ottenere una crema setosa e servi con olio EVO a crudo, erba cipollina e semi tostati.',
    ],
    fodmapNote: 'Bilanciando 75g di zucca con carote e patate (0% FODMAP) ottieni una ciotola grande e sicura.',
    tags: ['Vegana', 'Cozy', 'Senza glutine'],
  },
  {
    id: 'tempeh-tamari-basmati-broccoli',
    title: 'Tempeh glassato al tamari con Basmati e cimette di broccolo',
    subtitle: 'Croccante fuori, ricco di proteine fermentate e gentilissimo',
    mealTypes: ['cena', 'pranzo'],
    prepMinutes: 18,
    vegan: true,
    strictLowFodmap: true,
    ingredients: [
      ing('tempeh-naturale', 100, 'Tempeh a fettine'),
      ing('riso-basmati', 65, 'Riso Basmati'),
      ing('broccoli-cimette', 70, 'Cimette di broccolo al vapore'),
      ing('salsa-soia-tamari', 18, 'Salsa Tamari'),
      ing('olio-infuso-aglio', 10, 'Olio infuso all’aglio'),
    ],
    steps: [
      'Cuoci il riso Basmati per assorbimento e le sole cimette di broccolo al vapore per 6 minuti.',
      'Dora il tempeh nell’olio all’aglio e caramellalo negli ultimi 30 secondi con la salsa Tamari.',
    ],
    fodmapNote: 'Usando solo le cimette di broccolo (70g) e tempeh fermentato, il carico FODMAP resta bassissimo.',
    tags: ['Vegana', '18 minuti', 'Proteica'],
  },
  {
    id: 'parmigiana-leggera-low-fodmap',
    title: 'Parmigiana leggera di melanzane grigliate Low-FODMAP',
    subtitle: 'Tutto il sapore di casa senza cipolla, frittura né lattosio',
    mealTypes: ['cena', 'pranzo'],
    prepMinutes: 25,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('melanzane', 80, 'Melanzane grigliate'),
      ing('passata-pomodoro-semplice', 90, 'Passata 100% pomodoro e basilico'),
      ing('mozzarella-senza-lattosio', 95, 'Mozzarella senza lattosio ben scolata'),
      ing('parmigiano-reggiano', 20, 'Parmigiano Reggiano'),
      ing('olio-evo', 8, 'Olio EVO'),
    ],
    steps: [
      'Alterna in una pirofila monoporzione le fette di melanzana grigliata, passata semplice col basilico, mozzarella senza lattosio e Parmigiano.',
      'Gratina in forno caldo o friggitrice ad aria a 195 °C per 12–14 minuti.',
    ],
    fodmapNote: '80g di melanzane e 90g di passata pura mantengono sorbitolo e fruttosio entro la soglia verde.',
    tags: ['Forno', 'Senza glutine'],
  },
  {
    id: 'polenta-tofu-affumicato-peperone',
    title: 'Polenta morbida con tofu affumicato e peperone verde',
    subtitle: 'Piatto serale rustico e saporito pronto in un quarto d’ora',
    mealTypes: ['cena'],
    prepMinutes: 16,
    vegan: true,
    strictLowFodmap: true,
    ingredients: [
      ing('polenta-pronta-cotta', 220, 'Polenta di mais calda'),
      ing('tofu-affumicato', 125, 'Tofu affumicato a listarelle'),
      ing('peperone-verde', 70, 'Peperone verde a falde'),
      ing('olive-verdi-nere', 30, 'Olive nere'),
      ing('olio-infuso-aglio', 10, 'Olio EVO infuso all’aglio'),
    ],
    steps: [
      'Salta in padella il peperone verde a listarelle sottili e il tofu affumicato con olio all’aglio e olive per 8 minuti.',
      'Servi ben caldo sopra la polenta morbida o grigliata.',
    ],
    fodmapNote: 'Il peperone verde ha meno fruttosio libero rispetto a quello rosso ed è Low-FODMAP a 70g.',
    tags: ['Vegana', '16 minuti'],
  },
  {
    id: 'piadina-sg-mozzarella-rucola',
    title: 'Piadina senza glutine con mozzarella leggera e rucola',
    subtitle: 'La cena salvatempo pronta in 8 minuti',
    mealTypes: ['cena', 'pranzo'],
    prepMinutes: 8,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('piadina-senza-glutine', 90, '1 piadina senza glutine'),
      ing('mozzarella-senza-lattosio', 90, 'Mozzarella senza lattosio'),
      ing('rucola', 50, 'Rucola fresca'),
      ing('pomodori-comuni', 60, 'Pomodoro a fette sottili'),
    ],
    steps: [
      'Scalda la piadina senza glutine su testo o padella calda 2 minuti per lato facendo sciogliere la mozzarella.',
      'Aggiungi fuori dal fuoco rucola fresca e fette di pomodoro, piega a metà e gusta subito.',
    ],
    fodmapNote: '8 minuti totali, zero lattosio e fruttani minimi.',
    tags: ['8 minuti', 'Salvacena'],
  },
  {
    id: 'tofu-limone-patate-arrosto',
    title: 'Tofu dorato al limone con patate al rosmarino e misticanza',
    subtitle: 'Secondo vegetale completo, croccante e super digeribile',
    mealTypes: ['cena'],
    prepMinutes: 25,
    vegan: true,
    strictLowFodmap: true,
    ingredients: [
      ing('tofu-naturale-sodo', 150, 'Tofu sodo tamponato'),
      ing('patate-gialle', 180, 'Patate a spicchi al rosmarino'),
      ing('lattuga-insalata-verde', 80, 'Insalata verde tenera'),
      ing('olio-evo', 12, 'Olio EVO, limone e rosmarino'),
    ],
    steps: [
      'Cuoci gli spicchi di patata con rosmarino in forno o friggitrice ad aria finché dorati.',
      'Rosola il tofu a fettine in padella antiaderente, sfuma con succo di limone e servi con l’insalata fresca.',
    ],
    fodmapNote: 'Patate, insalata verde e tofu sodo sono tra gli alimenti più sicuri dell’intero protocollo Low-FODMAP.',
    tags: ['Vegana', 'Senza glutine'],
  },
  {
    id: 'zuppa-lenticchie-pane',
    title: 'Zuppa rustica di lenticchie verdi e carote',
    subtitle: 'Classica zuppa italiana per le sere fresche',
    mealTypes: ['cena'],
    prepMinutes: 25,
    vegan: true,
    strictLowFodmap: false,
    ingredients: [
      ing('lenticchie-verdi-lessate', 160, 'Lenticchie cotte'),
      ing('carote', 100, 'Carote a dadini'),
      ing('passata-pomodoro-semplice', 80, 'Passata di pomodoro'),
      ing('pane-casereccio-frumento', 45, '1 fetta di pane tostato'),
      ing('olio-evo', 10, 'Olio EVO'),
    ],
    steps: [
      'Fai sobbollire lenticchie, carote e passata con alloro per 15 minuti.',
      'Servi con un filo d’olio a crudo e la fetta di pane casereccio abbrustolito.',
    ],
    fodmapNote: 'Alta in GOS (lenticchie 160g) e fruttani (pane di grano): per chi non è in fase di esclusione.',
    tags: ['Classica', 'Vegana'],
  },
  {
    id: 'seitan-funghi-cavolfiore',
    title: 'Scaloppine di seitan ai funghi con cavolfiore al vapore',
    subtitle: 'Cena proteica vegetale veloce per dieta vegetariana libera',
    mealTypes: ['cena'],
    prepMinutes: 18,
    vegan: true,
    strictLowFodmap: false,
    ingredients: [
      ing('seitan-naturale', 130, 'Seitan a fettine'),
      ing('funghi-champignon-porcini', 100, 'Funghi affettati'),
      ing('cavolfiore', 120, 'Cavolfiore al vapore'),
      ing('olio-evo', 10, 'Olio EVO e prezzemolo'),
    ],
    steps: [
      'Salta i funghi in padella con olio EVO, unisci le fettine di seitan per 4 minuti e servi con il cavolfiore.',
    ],
    fodmapNote: 'Contiene mannitolo elevato da funghi e cavolfiore.',
    tags: ['Alta in proteine', 'Vegana'],
  },
  {
    id: 'pizza-margherita-rucola-sera',
    title: 'Pizza Margherita classica con rucola fresca',
    subtitle: 'Il piacere del sabato sera inserito con serenità nel bilancio',
    mealTypes: ['cena'],
    prepMinutes: 15,
    vegan: false,
    strictLowFodmap: false,
    ingredients: [
      ing('pizza-margherita-classica', 310, '1 pizza Margherita'),
      ing('rucola', 60, 'Rucola fresca sopra'),
    ],
    steps: [
      'Aggiungi una manciata di rucola fresca sulla pizza calda appena sfornata.',
    ],
    fodmapNote: 'Impasto di frumento ricco di fruttani: in fase Low-FODMAP scegli base senza glutine e mozzarella delattosata.',
    tags: ['Weekend', 'Classica'],
  },

  // === SPUNTINI (5) ===
  {
    id: 'gallette-arachidi-banana',
    title: 'Gallette di riso, burro d’arachidi e banana ferma',
    subtitle: 'Energia pulita pre-camminata o merenda pomeridiana',
    mealTypes: ['spuntini', 'colazione'],
    prepMinutes: 3,
    vegan: true,
    strictLowFodmap: true,
    ingredients: [
      ing('gallette-riso', 24, '3 gallette di riso'),
      ing('burro-arachidi-100', 18, 'Burro di arachidi 100%'),
      ing('banana-poco-matura', 70, 'Mezza banana ferma a rondelle'),
    ],
    steps: [
      'Spalma il burro di arachidi sulle gallette di riso e disponi sopra le rondelle di banana ferma.',
    ],
    fodmapNote: 'Arachidi, riso e banana poco matura: combinazione energetica 100% Low-FODMAP.',
    tags: ['3 minuti', 'Vegana', 'Energia'],
  },
  {
    id: 'parmigiano-noci-clementine',
    title: 'Scaglie di Parmigiano 30 mesi, noci e clementine',
    subtitle: 'Spuntino saziante dolce-salato pronto in 2 minuti',
    mealTypes: ['spuntini'],
    prepMinutes: 2,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('parmigiano-reggiano', 30, 'Scaglie di Parmigiano 30+ mesi'),
      ing('noci-sgusciate', 15, '3–4 noci'),
      ing('mandarini-clementine', 125, '2 clementine fresche'),
    ],
    steps: [
      'Abbina le scaglie di Parmigiano e le noci agli spicchi freschi di clementina.',
    ],
    fodmapNote: 'Zero lattosio e agrumi liberi da FODMAP.',
    tags: ['2 minuti', 'Senza glutine'],
  },
  {
    id: 'merenda-fondente-kiwi-mandorle',
    title: 'Quadretti di fondente 75%, kiwi e 10 mandorle',
    subtitle: 'Piccola pausa golosa con dose calibrata di frutta secca',
    mealTypes: ['spuntini'],
    prepMinutes: 3,
    vegan: true,
    strictLowFodmap: true,
    ingredients: [
      ing('cioccolato-fondente-75', 20, 'Cioccolato fondente 75%'),
      ing('kiwi-verde-gold', 150, '2 kiwi maturi'),
      ing('mandorle', 10, '8–10 mandorle (10g)'),
    ],
    steps: [
      'Taglia i kiwi a spicchi e gustali con il cioccolato fondente e le 10 mandorle.',
    ],
    fodmapNote: '10g di mandorle restano ben sotto il limite GOS (0.40 su 1.0) senza rinunciare alla croccantezza.',
    tags: ['3 minuti', 'Vegana'],
  },
  {
    id: 'fiocchi-latte-cetrioli-gallette',
    title: 'Fiocchi di latte senza lattosio, cetrioli ed erba cipollina',
    subtitle: 'Spuntino salato fresco e ad alto contenuto proteico',
    mealTypes: ['spuntini'],
    prepMinutes: 4,
    vegan: false,
    strictLowFodmap: true,
    ingredients: [
      ing('fiocchi-latte-senza-lattosio', 150, 'Fiocchi di latte senza lattosio'),
      ing('cetrioli', 100, 'Cetriolo a rondelle'),
      ing('gallette-riso', 16, '2 gallette di riso'),
      ing('olio-evo', 5, 'Filo d’olio EVO ed erba cipollina'),
    ],
    steps: [
      'Condisci i fiocchi di latte con erba cipollina e un filo d’olio, accompagnando con cetrioli e gallette.',
    ],
    fodmapNote: '21g di proteine con carico FODMAP pressoché nullo.',
    tags: ['Salato', 'Proteico'],
  },
  {
    id: 'pinzimonio-hummus-pane-integrale',
    title: 'Pinzimonio di carote con hummus di ceci e pane integrale',
    subtitle: 'Merenda vegetale ricca di fibre per giornate senza restrizioni',
    mealTypes: ['spuntini'],
    prepMinutes: 5,
    vegan: true,
    strictLowFodmap: false,
    ingredients: [
      ing('carote', 140, 'Bastoncini di carota cruda'),
      ing('hummus-classico', 60, 'Hummus di ceci'),
      ing('pane-integrale-frumento', 40, '1 fetta di pane integrale tostato'),
    ],
    steps: [
      'Taglia le carote a bastoncino e servile con l’hummus e il pane integrale caldo.',
    ],
    fodmapNote: 'Contiene GOS e fruttani da hummus con aglio e pane integrale.',
    tags: ['Classica', 'Vegana'],
  },
];

export interface ScaledRecipeSummary {
  multiplier: number;
  totalGrams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fodmap: FodmapProfile;
  fodmapEval: FodmapEvaluation;
  ingredients: RecipeIngredient[];
}

export function computeScaledRecipe(
  recipe: Recipe,
  multiplier = 1
): ScaledRecipeSummary {
  const safeMult = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;

  const ingredients: RecipeIngredient[] = recipe.ingredients.map((item) => ({
    ...item,
    grams: Math.round(item.grams * safeMult),
    kcal: Math.round(item.kcal * safeMult),
    protein: Math.round(item.protein * safeMult * 10) / 10,
    carbs: Math.round(item.carbs * safeMult * 10) / 10,
    fat: Math.round(item.fat * safeMult * 10) / 10,
    fodmap: {
      fructans: Math.round(item.fodmap.fructans * safeMult * 1000) / 1000,
      gos: Math.round(item.fodmap.gos * safeMult * 1000) / 1000,
      lactose: Math.round(item.fodmap.lactose * safeMult * 1000) / 1000,
      fructose: Math.round(item.fodmap.fructose * safeMult * 1000) / 1000,
      sorbitol: Math.round(item.fodmap.sorbitol * safeMult * 1000) / 1000,
      mannitol: Math.round(item.fodmap.mannitol * safeMult * 1000) / 1000,
    },
  }));

  const totalGrams = ingredients.reduce((acc, i) => acc + i.grams, 0);
  const kcal = ingredients.reduce((acc, i) => acc + i.kcal, 0);
  const protein =
    Math.round(ingredients.reduce((acc, i) => acc + i.protein, 0) * 10) / 10;
  const carbs =
    Math.round(ingredients.reduce((acc, i) => acc + i.carbs, 0) * 10) / 10;
  const fat =
    Math.round(ingredients.reduce((acc, i) => acc + i.fat, 0) * 10) / 10;
  const fodmap = sumFodmapProfiles(ingredients.map((i) => i.fodmap));
  const fodmapEval = evaluateFodmapProfile(fodmap);

  return {
    multiplier: safeMult,
    totalGrams,
    kcal,
    protein,
    carbs,
    fat,
    fodmap,
    fodmapEval,
    ingredients,
  };
}

export function recipeToLoggedEntry(
  recipe: Recipe,
  meal: MealType,
  multiplier = 1
): LoggedFoodEntry {
  const scaled = computeScaledRecipe(recipe, multiplier);
  const portionLabel =
    multiplier === 1
      ? `1 porzione ricetta (${scaled.totalGrams}g)`
      : `${multiplier.toLocaleString('it-IT')}× ricetta (${scaled.totalGrams}g)`;

  return {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    meal,
    name: recipe.title,
    grams: scaled.totalGrams,
    portionCount: multiplier,
    portionLabel,
    kcal: scaled.kcal,
    protein: scaled.protein,
    carbs: scaled.carbs,
    fat: scaled.fat,
    recipeId: recipe.id,
    fodmap: scaled.fodmap,
    createdAt: new Date().toISOString(),
  };
}
