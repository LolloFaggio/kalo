import type {
  DietPreference,
  FodmapProfile,
  FoodCategory,
  FoodItem,
} from '../types/kalo';
import { createFodmapProfile } from '../lib/fodmapEngine';

export const FOOD_CATEGORY_LABELS: Record<FoodCategory | 'tutti', string> = {
  tutti: 'Tutti',
  colazione: 'Colazione',
  cereali_primi: 'Cereali & Primi',
  proteine_veg: 'Legumi, Tofu & Veg',
  latticini_uova: 'Uova & Latticini',
  verdura: 'Verdure',
  frutta: 'Frutta',
  condimenti_semi: 'Oli, Frutta secca & Semi',
  dolci_bevande: 'Dolci & Bevande',
  onnivoro: 'Carne & Pesce',
};

const f = (p: Partial<FodmapProfile> = {}): FodmapProfile =>
  createFodmapProfile(p);

type CompactFood = [
  id: string,
  name: string,
  category: FoodCategory,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  portionLabel: string,
  portionGrams: number,
  vegMode: 'vegan' | 'vegetarian' | 'omnivore',
  fodmapPer100g: FodmapProfile,
  keywords?: string[],
  fodmapTip?: string,
];

const RAW_FOODS: CompactFood[] = [
  // === 1. COLAZIONE (24) ===
  ['caffe-espresso', 'Caffè espresso (amaro)', 'colazione', 6, 0.3, 1.0, 0.1, '1 tazzina (35ml)', 35, 'vegan', f(), ['bar']],
  ['cappuccino-senza-lattosio', 'Cappuccino senza lattosio', 'colazione', 46, 2.7, 4.3, 1.9, '1 tazza (150ml)', 150, 'vegetarian', f({ lactose: 0.04 }), ['bar', 'delattosato'], 'Ottimo a colazione in fase Low-FODMAP'],
  ['cappuccino-classico', 'Cappuccino (latte vaccino intero)', 'colazione', 49, 2.6, 4.1, 2.5, '1 tazza (150ml)', 150, 'vegetarian', f({ lactose: 0.52 }), ['bar']],
  ['cappuccino-soia-mandorla', 'Cappuccino con bevanda di mandorla', 'colazione', 29, 0.7, 3.2, 1.4, '1 tazza (150ml)', 150, 'vegan', f({ gos: 0.08 }), ['vegetale', 'bar']],
  ['cappuccino-avena', 'Cappuccino d’avena', 'colazione', 43, 0.9, 6.5, 1.4, '1 tazza (150ml)', 150, 'vegan', f({ fructans: 0.42, gos: 0.25 }), ['vegetale', 'bar']],
  ['fiocchi-avena', 'Fiocchi d’avena integrali', 'colazione', 372, 13.2, 59.5, 7.0, '1 porzione porridge (45g)', 45, 'vegan', f({ fructans: 0.92, gos: 0.82 }), ['porridge', 'cereali'], 'Low-FODMAP fino a ~52g a pasto'],
  ['fiocchi-riso', 'Fiocchi di riso per porridge', 'colazione', 354, 7.1, 78.5, 1.1, '1 porzione (45g)', 45, 'vegan', f(), ['senza glutine']],
  ['cornflakes-senza-glutine', 'Cornflakes di mais senza glutine', 'colazione', 378, 7.2, 83.0, 1.2, '1 ciotola (35g)', 35, 'vegan', f({ fructans: 0.18 }), ['cereali']],
  ['riso-soffiato', 'Riso soffiato naturale', 'colazione', 382, 6.8, 85.0, 1.0, '1 ciotola (30g)', 30, 'vegan', f(), ['cereali']],
  ['quinoa-soffiata', 'Quinoa soffiata', 'colazione', 374, 13.8, 63.0, 5.9, '3 cucchiai (25g)', 25, 'vegan', f({ fructans: 0.15 })],
  ['granola-classica-miele', 'Granola croccante con miele', 'colazione', 448, 9.8, 62.0, 17.0, '1 porzione (40g)', 40, 'vegetarian', f({ fructans: 0.95, fructose: 1.15 }), ['muesli']],
  ['fette-biscottate-frumento', 'Fette biscottate classiche', 'colazione', 408, 11.5, 74.0, 6.5, '2 fette (18g)', 18, 'vegan', f({ fructans: 1.65 }), ['colazione']],
  ['fette-biscottate-senza-glutine', 'Fette biscottate senza glutine (riso/mais)', 'colazione', 392, 5.4, 80.0, 5.2, '3 fette (27g)', 27, 'vegan', f({ fructans: 0.12 }), ['low fodmap']],
  ['cornetto-vuoto', 'Cornetto vuoto da bar', 'colazione', 412, 7.6, 48.0, 21.0, '1 cornetto (60g)', 60, 'vegetarian', f({ fructans: 1.35, lactose: 0.35 }), ['brioche', 'croissant']],
  ['cornetto-marmellata', 'Cornetto alla marmellata', 'colazione', 378, 6.8, 53.0, 15.0, '1 cornetto (70g)', 70, 'vegetarian', f({ fructans: 1.3, fructose: 0.45 }), ['brioche']],
  ['biscotti-frollini-grano', 'Biscotti frollini classici', 'colazione', 456, 7.4, 68.5, 16.8, '4 biscotti (32g)', 32, 'vegetarian', f({ fructans: 1.45, lactose: 0.25 })],
  ['biscotti-riso-mais', 'Biscotti di riso e mais senza lattosio', 'colazione', 442, 5.2, 71.0, 14.8, '4 biscotti (32g)', 32, 'vegetarian', f({ fructans: 0.14 }), ['senza glutine']],
  ['marmellata-fragole', 'Confettura di fragole o mirtilli', 'colazione', 232, 0.5, 57.0, 0.2, '1 cucchiaio (20g)', 20, 'vegan', f({ fructose: 0.18 }), ['marmellata'], 'Sicura Low-FODMAP se senza sciroppo di fruttosio'],
  ['marmellata-albicocche', 'Confettura di albicocche o pesche', 'colazione', 228, 0.6, 56.0, 0.2, '1 cucchiaio (20g)', 20, 'vegan', f({ sorbitol: 1.35 })],
  ['sciroppo-acero', 'Sciroppo d’acero puro 100%', 'colazione', 260, 0.0, 67.0, 0.1, '1 cucchiaio (20g)', 20, 'vegan', f(), ['dolcificante', 'pancake'], 'Dolcificante liquido ideale Low-FODMAP'],
  ['miele-millefiori', 'Miele millefiori o acacia', 'colazione', 304, 0.4, 80.0, 0.0, '1 cucchiaino (10g)', 10, 'vegetarian', f({ fructose: 4.8 }), ['dolcificante'], 'Ricco di fruttosio in eccesso (>7g moderato/alto)'],
  ['crema-nocciole-cacao', 'Crema spalmabile nocciole e cacao', 'colazione', 539, 6.3, 57.5, 30.9, '1 cucchiaino colmo (15g)', 15, 'vegetarian', f({ lactose: 0.65, fructans: 0.45 }), ['nutella']],
  ['pancake-senza-glutine', 'Pancake fatti in casa (avena/riso e uovo)', 'colazione', 208, 7.8, 28.5, 6.8, '2 pancake (110g)', 110, 'vegetarian', f({ fructans: 0.24, gos: 0.18 })],
  ['pane-tostato-lievito-madre-farro', 'Pane di farro a lievitazione naturale', 'colazione', 252, 9.4, 47.5, 2.2, '1 fetta (45g)', 45, 'vegan', f({ fructans: 0.56 }), ['lievito madre'], 'La lunga fermentazione riduce i fruttani del farro'],

  // === 2. CEREALI, PASTE & PANE (28) ===
  ['riso-carnaroli', 'Riso Carnaroli o Arborio (peso a crudo)', 'cereali_primi', 352, 7.2, 78.8, 0.7, '1 porzione (80g)', 80, 'vegan', f(), ['risotto', 'senza glutine']],
  ['riso-basmati', 'Riso Basmati (peso a crudo)', 'cereali_primi', 350, 8.1, 77.5, 0.8, '1 porzione (80g)', 80, 'vegan', f(), ['senza glutine']],
  ['riso-integrale', 'Riso integrale (peso a crudo)', 'cereali_primi', 348, 8.0, 73.5, 2.6, '1 porzione (80g)', 80, 'vegan', f({ fructans: 0.08 }), ['senza glutine']],
  ['riso-venere', 'Riso Venere nero integrale (a crudo)', 'cereali_primi', 356, 8.8, 72.0, 2.8, '1 porzione (80g)', 80, 'vegan', f({ fructans: 0.1 })],
  ['pasta-senza-glutine-mais-riso', 'Pasta senza glutine di mais e riso (a crudo)', 'cereali_primi', 355, 7.0, 78.2, 1.5, '1 piatto (80g)', 80, 'vegan', f({ fructans: 0.12 }), ['spaghetti', 'penne', 'fusilli'], 'Scelta perfetta Low-FODMAP'],
  ['pasta-grano-saraceno', 'Pasta 100% grano saraceno / Pizzoccheri (a crudo)', 'cereali_primi', 342, 12.6, 68.0, 2.9, '1 piatto (80g)', 80, 'vegan', f({ fructans: 0.18, gos: 0.16 }), ['senza glutine']],
  ['pasta-semola-grano', 'Pasta di semola di grano duro (a crudo)', 'cereali_primi', 356, 12.5, 72.2, 1.5, '1 piatto (80g)', 80, 'vegan', f({ fructans: 1.45 }), ['spaghetti', 'penne'], 'Low-FODMAP solo in piccola porzione (~35g a crudo)'],
  ['pasta-integrale-grano', 'Pasta integrale di frumento (a crudo)', 'cereali_primi', 344, 13.4, 66.0, 2.4, '1 piatto (80g)', 80, 'vegan', f({ fructans: 1.68 })],
  ['pasta-lenticchie-rosse', 'Pasta di lenticchie rosse (a crudo)', 'cereali_primi', 338, 25.0, 51.0, 2.1, '1 porzione (70g)', 70, 'vegan', f({ gos: 1.55 }), ['proteica']],
  ['quinoa-secca', 'Quinoa bianca o tricolore (peso a crudo)', 'cereali_primi', 368, 14.1, 64.2, 6.1, '1 porzione (75g)', 75, 'vegan', f({ fructans: 0.12 }), ['senza glutine', 'proteica']],
  ['grano-saraceno-chicchi', 'Grano saraceno in chicchi (peso a crudo)', 'cereali_primi', 343, 13.2, 71.5, 3.4, '1 porzione (75g)', 75, 'vegan', f({ fructans: 0.15 }), ['senza glutine']],
  ['miglio-decorticato', 'Miglio decorticato (peso a crudo)', 'cereali_primi', 360, 11.0, 72.8, 3.9, '1 porzione (75g)', 75, 'vegan', f({ fructans: 0.1 }), ['senza glutine']],
  ['polenta-farina-mais', 'Farina di mais per polenta (a crudo)', 'cereali_primi', 358, 7.6, 77.5, 1.9, '1 porzione (75g)', 75, 'vegan', f()],
  ['polenta-pronta-cotta', 'Polenta di mais cotta', 'cereali_primi', 84, 2.0, 18.0, 0.4, '1 piatto (220g)', 220, 'vegan', f()],
  ['gnocchi-patate-senza-glutine', 'Gnocchi di patate senza glutine', 'cereali_primi', 154, 2.9, 34.0, 0.5, '1 piatto (200g)', 200, 'vegan', f({ fructans: 0.08 })],
  ['gnocchi-patate-classici', 'Gnocchi di patate (con farina di grano)', 'cereali_primi', 156, 4.2, 33.0, 0.7, '1 piatto (200g)', 200, 'vegan', f({ fructans: 0.72 })],
  ['farro-perlato', 'Farro perlato (peso a crudo)', 'cereali_primi', 338, 12.2, 67.5, 2.2, '1 porzione (75g)', 75, 'vegan', f({ fructans: 1.05 })],
  ['orzo-perlato', 'Orzo perlato (peso a crudo)', 'cereali_primi', 332, 10.4, 69.0, 1.6, '1 porzione (75g)', 75, 'vegan', f({ fructans: 1.4, gos: 0.55 })],
  ['couscous-frumento', 'Couscous di grano duro (a crudo)', 'cereali_primi', 356, 12.6, 72.0, 1.6, '1 porzione (75g)', 75, 'vegan', f({ fructans: 1.55 })],
  ['couscous-mais-riso', 'Couscous di mais e riso senza glutine', 'cereali_primi', 358, 7.2, 78.0, 1.4, '1 porzione (75g)', 75, 'vegan', f({ fructans: 0.1 })],
  ['pane-senza-glutine', 'Pane morbido senza glutine', 'cereali_primi', 256, 4.8, 47.0, 5.2, '2 fette (50g)', 50, 'vegan', f({ fructans: 0.18 }), ['low fodmap']],
  ['pane-casereccio-frumento', 'Pane comune / casereccio di frumento', 'cereali_primi', 268, 8.6, 54.5, 1.4, '1 fetta media (40g)', 40, 'vegan', f({ fructans: 1.45 }), ['ciabatta']],
  ['pane-integrale-frumento', 'Pane integrale di frumento', 'cereali_primi', 248, 9.2, 46.5, 2.6, '1 fetta media (40g)', 40, 'vegan', f({ fructans: 1.65 })],
  ['gallette-riso', 'Gallette di riso integrale', 'cereali_primi', 382, 7.8, 81.5, 2.4, '3 gallette (24g)', 24, 'vegan', f(), ['snack', 'senza glutine']],
  ['gallette-mais', 'Gallette di mais sottili', 'cereali_primi', 384, 7.4, 83.0, 1.8, '3 gallette (21g)', 21, 'vegan', f(), ['senza glutine']],
  ['piadina-senza-glutine', 'Piadina senza glutine all’olio EVO', 'cereali_primi', 298, 3.8, 52.0, 8.2, '1 piadina (90g)', 90, 'vegan', f({ fructans: 0.16 })],
  ['pizza-margherita-classica', 'Pizza Margherita da pizzeria', 'cereali_primi', 266, 11.2, 34.5, 9.0, '1 pizza (310g)', 310, 'vegetarian', f({ fructans: 0.95, lactose: 0.18 })],
  ['pizza-senza-glutine-senza-lattosio', 'Pizza Margherita senza glutine e senza lattosio', 'cereali_primi', 258, 9.8, 35.5, 8.4, '1 pizza (300g)', 300, 'vegetarian', f({ fructans: 0.14, fructose: 0.12 }), ['low fodmap']],

  // === 3. PROTEINE VEGETALI: TOFU, TEMPEH, SEITAN & LEGUMI (20) ===
  ['tofu-naturale-sodo', 'Tofu al naturale (panetto sodo)', 'proteine_veg', 124, 13.8, 1.2, 7.0, '1 porzione (150g)', 150, 'vegan', f({ gos: 0.18, fructans: 0.1 }), ['soia', 'proteine'], 'Il tofu sodo pressato è Low-FODMAP fino a 170g'],
  ['tofu-affumicato', 'Tofu affumicato sodo', 'proteine_veg', 142, 15.6, 1.6, 8.1, '1 porzione (125g)', 125, 'vegan', f({ gos: 0.2, fructans: 0.14 }), ['soia']],
  ['tofu-vellutato-silken', 'Tofu vellutato (Silken tofu)', 'proteine_veg', 62, 5.3, 2.2, 3.4, '1 porzione (150g)', 150, 'vegan', f({ gos: 0.88, fructans: 0.35 }), ['soia'], 'Trattiene il siero di soia: ricco di GOS oltre 40g'],
  ['tempeh-naturale', 'Tempeh di soia fermentato', 'proteine_veg', 193, 20.3, 7.6, 10.8, '1 porzione (100g)', 100, 'vegan', f({ gos: 0.22, fructans: 0.15 }), ['fermentato', 'proteine'], 'La fermentazione riduce drasticamente i GOS (Low-FODMAP fino a 100g)'],
  ['seitan-naturale', 'Seitan alla piastra', 'proteine_veg', 138, 24.5, 5.8, 1.8, '1 porzione (120g)', 120, 'vegan', f({ fructans: 0.36 }), ['proteine']],
  ['edamame-sgusciati', 'Edamame sgusciati cotti', 'proteine_veg', 122, 11.9, 8.6, 5.2, '1 ciotolina (90g)', 90, 'vegan', f({ fructans: 0.32, gos: 0.28 }), ['soia'], 'Low-FODMAP fino a 90g sgusciati'],
  ['proteine-pisello-isolate', 'Proteine isolate di pisello in polvere', 'proteine_veg', 382, 80.0, 3.5, 5.5, '1 misurino (30g)', 30, 'vegan', f({ gos: 0.35 }), ['shake']],
  ['lenticchie-scatola-sciacquate', 'Lenticchie in scatola ben sciacquate', 'proteine_veg', 105, 7.9, 16.5, 0.6, 'Mezza porzione Low-FODMAP (46g)', 46, 'vegan', f({ gos: 1.32, fructans: 0.38 }), ['legumi'], 'I GOS passano nell’acqua di governo: 46g sciacquate sono Low-FODMAP'],
  ['lenticchie-rosse-decorticate-cotte', 'Lenticchie rosse decorticate cotte', 'proteine_veg', 114, 8.6, 18.4, 0.6, '1 porzione (120g)', 120, 'vegan', f({ gos: 1.48, fructans: 0.42 }), ['legumi']],
  ['lenticchie-verdi-lessate', 'Lenticchie comuni lessate (da secco)', 'proteine_veg', 118, 9.0, 18.8, 0.7, '1 porzione (150g)', 150, 'vegan', f({ gos: 1.75, fructans: 0.55 }), ['legumi']],
  ['ceci-scatola-sciacquati', 'Ceci in scatola ben sciacquati', 'proteine_veg', 128, 7.1, 19.2, 2.4, 'Porzione Low-FODMAP (42g)', 42, 'vegan', f({ gos: 1.42, fructans: 0.35 }), ['legumi'], 'Low-FODMAP intorno a 42g ben sciacquati'],
  ['ceci-lessati-classici', 'Ceci lessati tradizionali', 'proteine_veg', 138, 7.6, 20.8, 2.6, '1 porzione (150g)', 150, 'vegan', f({ gos: 1.95, fructans: 0.55 }), ['legumi']],
  ['hummus-classico', 'Hummus di ceci (con tahina e aglio)', 'proteine_veg', 235, 7.4, 15.0, 15.8, '2 cucchiai colmi (50g)', 50, 'vegan', f({ gos: 1.35, fructans: 1.25 })],
  ['fagioli-borlotti-cotti', 'Fagioli borlotti cotti', 'proteine_veg', 114, 7.8, 17.5, 0.8, '1 porzione (140g)', 140, 'vegan', f({ gos: 2.15, fructans: 0.75 }), ['legumi']],
  ['fagioli-cannellini-cotti', 'Fagioli cannellini cotti', 'proteine_veg', 112, 8.1, 17.2, 0.7, '1 porzione (140g)', 140, 'vegan', f({ gos: 2.05, fructans: 0.7 }), ['legumi']],
  ['fagioli-neri-scatola', 'Fagioli neri in scatola sciacquati', 'proteine_veg', 116, 7.9, 18.0, 0.8, 'Porzione piccola (40g)', 40, 'vegan', f({ gos: 1.55, fructans: 0.65 }), ['legumi']],
  ['piselli-cotti', 'Piselli verdi teneri cotti', 'proteine_veg', 81, 5.5, 12.6, 0.6, '1 contorno (120g)', 120, 'vegan', f({ gos: 1.65, fructans: 0.85 }), ['legumi']],
  ['lupini-salamoia', 'Lupini sgusciati (sciacquati)', 'proteine_veg', 119, 15.6, 4.8, 2.9, '1 manciata (50g)', 50, 'vegan', f({ gos: 1.25 }), ['snack', 'proteine']],
  ['farinata-ceci', 'Farinata di ceci al forno', 'proteine_veg', 186, 6.8, 19.5, 8.8, '1 trancio (120g)', 120, 'vegan', f({ gos: 1.35 }), ['cecina']],
  ['burger-soia-verdure', 'Burger vegetale (con cipolla/legumi)', 'proteine_veg', 198, 15.6, 10.5, 10.2, '1 burger (100g)', 100, 'vegan', f({ fructans: 1.15, gos: 0.95 }), ['vegano']],

  // === 4. UOVA, LATTICINI & BEVANDE VEGETALI (26) ===
  ['uovo-intero', 'Uovo di gallina intero', 'latticini_uova', 143, 12.6, 0.7, 9.9, '1 uovo medio (60g)', 60, 'vegetarian', f(), ['frittata', 'strapazzate', 'sodo'], '0% FODMAP naturali'],
  ['albume-uovo', 'Albume d’uovo pastorizzato', 'latticini_uova', 48, 10.8, 0.7, 0.1, '1 bicchiere (150g)', 150, 'vegetarian', f(), ['proteine']],
  ['yogurt-greco-0-senza-lattosio', 'Yogurt greco 0% senza lattosio', 'latticini_uova', 57, 10.3, 3.8, 0.1, '1 vasetto (150g)', 150, 'vegetarian', f({ lactose: 0.03 }), ['proteico', 'low fodmap']],
  ['yogurt-greco-2-senza-lattosio', 'Yogurt greco 2% senza lattosio', 'latticini_uova', 71, 9.8, 3.8, 2.0, '1 vasetto (150g)', 150, 'vegetarian', f({ lactose: 0.03 }), ['low fodmap']],
  ['yogurt-greco-classico', 'Yogurt greco 0% tradizionale', 'latticini_uova', 57, 10.3, 3.8, 0.1, '1 vasetto (150g)', 150, 'vegetarian', f({ lactose: 0.56 }), ['fage']],
  ['yogurt-bianco-senza-lattosio', 'Yogurt bianco naturale senza lattosio', 'latticini_uova', 64, 4.0, 4.6, 3.4, '1 vasetto (125g)', 125, 'vegetarian', f({ lactose: 0.03 })],
  ['yogurt-bianco-intero', 'Yogurt bianco intero classico', 'latticini_uova', 66, 3.8, 4.5, 3.8, '1 vasetto (125g)', 125, 'vegetarian', f({ lactose: 0.78 })],
  ['yogurt-cocco-soia', 'Yogurt vegetale di cocco o mandorla (senza inulina)', 'latticini_uova', 78, 1.4, 5.2, 5.6, '1 vasetto (125g)', 125, 'vegan', f({ fructans: 0.1 })],
  ['kefir-senza-lattosio', 'Kefir bianco senza lattosio', 'latticini_uova', 52, 3.4, 4.1, 2.2, '1 bicchiere (150g)', 150, 'vegetarian', f({ lactose: 0.05 })],
  ['latte-senza-lattosio', 'Latte parz. scremato senza lattosio (delattosato)', 'latticini_uova', 47, 3.3, 4.9, 1.6, '1 tazza (200ml)', 200, 'vegetarian', f({ lactose: 0.03 }), ['low fodmap']],
  ['latte-vaccino-parz-scremato', 'Latte vaccino parzialmente scremato', 'latticini_uova', 47, 3.3, 4.9, 1.6, '1 tazza (200ml)', 200, 'vegetarian', f({ lactose: 0.52 })],
  ['bevanda-mandorla-senza-zuccheri', 'Bevanda di mandorla senza zuccheri', 'latticini_uova', 15, 0.5, 0.2, 1.2, '1 tazza (200ml)', 200, 'vegan', f({ gos: 0.08 }), ['latte mandorla', 'low fodmap']],
  ['bevanda-riso', 'Bevanda di riso', 'latticini_uova', 48, 0.3, 9.8, 1.0, '1 tazza (200ml)', 200, 'vegan', f({ fructans: 0.12 }), ['latte riso']],
  ['bevanda-avena', 'Bevanda d’avena', 'latticini_uova', 46, 1.0, 6.8, 1.5, '1 bicchiere (140ml)', 140, 'vegan', f({ fructans: 0.52, gos: 0.32 }), ['latte avena'], 'Low-FODMAP fino a ~120-140ml'],
  ['bevanda-soia', 'Bevanda di soia (da semi interi)', 'latticini_uova', 42, 3.3, 2.2, 1.9, '1 tazza (200ml)', 200, 'vegan', f({ gos: 0.62, fructans: 0.22 }), ['latte soia']],
  ['parmigiano-reggiano', 'Parmigiano Reggiano DOP (30+ mesi)', 'latticini_uova', 402, 32.4, 0.0, 29.7, '1 porzione / scaglie (30g)', 30, 'vegetarian', f(), ['grana', 'formaggio'], 'Naturalmente privo di lattosio (<0,01g)'],
  ['pecorino-stagionato', 'Pecorino stagionato', 'latticini_uova', 392, 28.5, 0.2, 31.0, '1 porzione (30g)', 30, 'vegetarian', f({ lactose: 0.04 })],
  ['cheddar-emmentaler-stagionato', 'Emmentaler / Cheddar stagionato', 'latticini_uova', 385, 27.0, 0.3, 30.2, '1 porzione (40g)', 40, 'vegetarian', f({ lactose: 0.04 }), ['low fodmap']],
  ['brie-camembert', 'Brie o Camembert', 'latticini_uova', 334, 20.8, 0.5, 27.7, '1 porzione (40g)', 40, 'vegetarian', f({ lactose: 0.08 }), ['low fodmap']],
  ['gorgonzola', 'Gorgonzola DOP', 'latticini_uova', 324, 19.4, 0.6, 27.1, '1 porzione (40g)', 40, 'vegetarian', f({ lactose: 0.06 }), ['naturalmente senza lattosio']],
  ['feta-greca', 'Feta greca DOP', 'latticini_uova', 264, 14.2, 1.5, 21.5, '1 porzione (60g)', 60, 'vegetarian', f({ lactose: 0.16 }), ['insalata', 'low fodmap'], 'Basso contenuto di lattosio: ben tollerata fino a 60-80g'],
  ['mozzarella-senza-lattosio', 'Mozzarella senza lattosio', 'latticini_uova', 242, 18.5, 0.8, 18.4, '1 mozzarella (125g)', 125, 'vegetarian', f({ lactose: 0.04 }), ['low fodmap']],
  ['mozzarella-fior-di-latte', 'Mozzarella fior di latte classica', 'latticini_uova', 253, 18.7, 0.7, 19.5, '1 mozzarella (125g)', 125, 'vegetarian', f({ lactose: 0.42 }), ['caprese']],
  ['ricotta-senza-lattosio', 'Ricotta fresca senza lattosio', 'latticini_uova', 144, 8.8, 3.5, 10.6, '1 porzione (100g)', 100, 'vegetarian', f({ lactose: 0.05 }), ['low fodmap']],
  ['ricotta-vaccina-classica', 'Ricotta vaccina tradizionale', 'latticini_uova', 146, 8.8, 3.5, 10.9, '1 porzione (100g)', 100, 'vegetarian', f({ lactose: 0.92 })],
  ['fiocchi-latte-senza-lattosio', 'Fiocchi di latte senza lattosio', 'latticini_uova', 95, 12.8, 2.4, 3.9, '1 vasetto (150g)', 150, 'vegetarian', f({ lactose: 0.04 }), ['cottage', 'proteico']],

  // === 5. VERDURE & ORTAGGI (28) ===
  ['carote', 'Carote fresche (crude o al vapore)', 'verdura', 35, 0.9, 7.6, 0.2, '1 porzione (150g)', 150, 'vegan', f(), ['low fodmap'], 'Verdura libera Low-FODMAP'],
  ['zucchine', 'Zucchine verdi (grigliate o in padella)', 'verdura', 21, 1.3, 3.1, 0.3, '1 porzione sicura (65g)', 65, 'vegan', f({ fructans: 0.82 }), ['ortaggi'], 'Low-FODMAP a 65g; moderata in fruttani oltre 100g'],
  ['spinaci-baby', 'Spinaci freschi o cotti', 'verdura', 24, 2.9, 2.8, 0.4, '1 porzione (100g)', 100, 'vegan', f({ fructans: 0.22 }), ['low fodmap']],
  ['bietole-erbette', 'Bietole / Erbette al vapore', 'verdura', 22, 1.8, 3.2, 0.2, '1 contorno (150g)', 150, 'vegan', f({ fructans: 0.14 }), ['low fodmap']],
  ['lattuga-insalata-verde', 'Lattuga / Songino / Valeriana', 'verdura', 16, 1.3, 2.4, 0.2, '1 ciotola grande (100g)', 100, 'vegan', f(), ['insalata', 'low fodmap']],
  ['rucola', 'Rucola fresca', 'verdura', 25, 2.6, 3.7, 0.7, '1 ciotola (60g)', 60, 'vegan', f(), ['insalata', 'low fodmap']],
  ['radicchio-rosso', 'Radicchio rosso', 'verdura', 23, 1.4, 4.5, 0.3, '1 porzione (80g)', 80, 'vegan', f({ gos: 0.25 }), ['low fodmap']],
  ['cetrioli', 'Cetrioli freschi', 'verdura', 15, 0.7, 3.1, 0.1, '1 cetriolo (120g)', 120, 'vegan', f({ fructose: 0.18 }), ['insalata', 'low fodmap']],
  ['patate-gialle', 'Patate lesse o al forno (senza condimento)', 'verdura', 86, 2.0, 19.5, 0.1, '1 porzione (180g)', 180, 'vegan', f(), ['low fodmap'], '0% FODMAP anche in porzioni abbondanti'],
  ['patata-dolce-americana', 'Patata dolce / Americana al forno', 'verdura', 90, 2.0, 20.7, 0.2, 'Porzione Low-FODMAP (75g)', 75, 'vegan', f({ mannitol: 0.88 }), ['batata'], 'Low-FODMAP fino a 75g; contiene mannitolo oltre 110g'],
  ['zucca-delica-gialla', 'Zucca Delica / Gialla giapponese', 'verdura', 28, 1.1, 6.2, 0.1, 'Porzione Low-FODMAP (75g)', 75, 'vegan', f({ fructans: 0.38, gos: 0.32 }), ['vellutata']],
  ['pomodori-comuni', 'Pomodori da insalata maturi', 'verdura', 19, 0.9, 3.8, 0.2, '1 pomodoro medio (75g)', 75, 'vegan', f({ fructose: 0.68 }), ['caprese'], 'Low-FODMAP a 65-75g; fruttosio moderato oltre 120g'],
  ['pomodorini-ciliegino', 'Pomodorini ciliegino / datterini', 'verdura', 22, 1.0, 4.3, 0.2, '5–6 pomodorini (65g)', 65, 'vegan', f({ fructose: 0.82 })],
  ['melanzane', 'Melanzane alla griglia o al forno', 'verdura', 25, 1.1, 5.2, 0.2, '1 porzione (80g)', 80, 'vegan', f({ sorbitol: 0.65 }), ['low fodmap'], 'Low-FODMAP intorno a 75-80g'],
  ['peperone-verde', 'Peperone verde', 'verdura', 20, 0.9, 4.2, 0.2, '1 porzione (75g)', 75, 'vegan', f({ fructans: 0.58 })],
  ['peperone-rosso', 'Peperone rosso dolce', 'verdura', 31, 1.0, 6.0, 0.3, 'Porzione piccola (45g)', 45, 'vegan', f({ fructose: 1.18 }), [], 'Contiene fruttosio libero oltre 45-55g'],
  ['fagiolini-verdi', 'Fagiolini verdi lessati', 'verdura', 31, 1.9, 5.6, 0.2, '1 porzione (75g)', 75, 'vegan', f({ sorbitol: 0.52 }), ['low fodmap']],
  ['broccoli-cimette', 'Broccoli (solo cimette al vapore)', 'verdura', 34, 2.8, 6.2, 0.4, '1 porzione (75g)', 75, 'vegan', f({ fructose: 0.62 }), ['low fodmap'], 'Le cimette sono Low-FODMAP fino a 75g (i gambi hanno più fruttosio)'],
  ['finocchi', 'Finocchio fresco (bulbo)', 'verdura', 31, 1.2, 6.5, 0.2, 'Porzione Low-FODMAP (50g)', 50, 'vegan', f({ fructans: 0.85, mannitol: 0.55 })],
  ['porro-parte-verde', 'Porro o Cipollotto (SOLO foglie verdi)', 'verdura', 28, 1.5, 5.0, 0.3, '1 manciata per soffritto (40g)', 40, 'vegan', f({ fructans: 0.12 }), ['soffritto', 'low fodmap'], 'La parte verde dà profumo di cipolla senza i fruttani del bulbo bianco!'],
  ['erba-cipollina-zenzero', 'Erba cipollina o Zenzero fresco', 'verdura', 34, 1.8, 6.2, 0.4, '1 cucchiaio tritato (15g)', 15, 'vegan', f(), ['aromi', 'low fodmap']],
  ['cipolla-bulbo', 'Cipolla bianca, dorata o rossa', 'verdura', 40, 1.1, 9.3, 0.1, 'Mezza cipolla (50g)', 50, 'vegan', f({ fructans: 4.5, gos: 0.8 }), ['soffritto'], 'Ricchissima di fruttani anche in piccole quantità'],
  ['aglio-fresco', 'Aglio fresco (spicchio)', 'verdura', 149, 6.4, 33.1, 0.5, '1 spicchio (5g)', 5, 'vegan', f({ fructans: 19.0 }), ['soffritto'], 'Tra gli alimenti più concentrati in fruttani: usa olio infuso all’aglio!'],
  ['funghi-champignon-porcini', 'Funghi Champignon o Porcini', 'verdura', 24, 3.1, 2.8, 0.3, '1 contorno (100g)', 100, 'vegan', f({ mannitol: 2.8, fructans: 0.4 }), [], 'Molto ricchi di mannitolo'],
  ['cavolfiore', 'Cavolfiore al vapore o arrosto', 'verdura', 25, 1.9, 4.9, 0.3, '1 contorno (120g)', 120, 'vegan', f({ mannitol: 2.15 }), [], 'Alto contenuto di mannitolo'],
  ['asparagi', 'Asparagi verdi', 'verdura', 22, 2.2, 3.8, 0.2, '5–6 asparagi (90g)', 90, 'vegan', f({ fructose: 1.65, fructans: 1.2 })],
  ['carciofi', 'Cuori di carciofo cotti', 'verdura', 47, 3.3, 8.5, 0.2, '1 porzione (100g)', 100, 'vegan', f({ fructans: 2.35 })],
  ['sedano-coste', 'Sedano a coste', 'verdura', 16, 0.7, 3.0, 0.2, '1 costa grande (50g)', 50, 'vegan', f({ mannitol: 1.65 })],

  // === 6. FRUTTA FRESCA (20) ===
  ['fragole', 'Fragole fresche', 'frutta', 33, 0.7, 7.7, 0.3, '1 ciotolina (100g)', 100, 'vegan', f({ fructose: 0.38 }), ['low fodmap'], 'Low-FODMAP fino a ~65-100g'],
  ['mirtilli', 'Mirtilli freschi', 'frutta', 57, 0.7, 14.5, 0.3, '1 ciotolina (100g)', 100, 'vegan', f({ fructans: 0.16 }), ['frutti di bosco', 'low fodmap']],
  ['lamponi', 'Lamponi freschi', 'frutta', 52, 1.2, 11.9, 0.7, '1 manciata (60g)', 60, 'vegan', f({ fructose: 0.72 }), ['frutti di bosco']],
  ['arancia', 'Arancia bionda o rossa', 'frutta', 47, 0.9, 11.8, 0.1, '1 arancia media (130g)', 130, 'vegan', f(), ['agrumi', 'low fodmap'], 'Frutto libero Low-FODMAP'],
  ['mandarini-clementine', 'Mandarini o Clementine', 'frutta', 47, 0.8, 12.0, 0.2, '2 mandarini (125g)', 125, 'vegan', f(), ['agrumi', 'low fodmap']],
  ['kiwi-verde-gold', 'Kiwi verde o giallo', 'frutta', 61, 1.1, 14.7, 0.5, '2 kiwi (150g)', 150, 'vegan', f({ fructans: 0.18 }), ['low fodmap'], 'Ottimo per fibre gentili e Low-FODMAP (2 frutti)'],
  ['banana-poco-matura', 'Banana ferma / poco matura (senza macchie)', 'frutta', 89, 1.1, 22.8, 0.3, '1 banana media (100g)', 100, 'vegan', f({ fructans: 0.28 }), ['low fodmap'], 'Finché la buccia è gialla-verde senza puntini bruni è Low-FODMAP'],
  ['banana-molto-matura', 'Banana molto matura (con macchie brune)', 'frutta', 92, 1.1, 23.4, 0.3, '1 banana (110g)', 110, 'vegan', f({ fructans: 1.22 }), [], 'Maturando aumenta i fruttani: dimezza la porzione se sei sensibile'],
  ['ananas-fresco', 'Ananas fresco a fette', 'frutta', 50, 0.5, 13.1, 0.1, '1 porzione (140g)', 140, 'vegan', f({ fructans: 0.28 }), ['low fodmap']],
  ['melone-cantalupo', 'Melone giallo o cantalupo', 'frutta', 34, 0.8, 8.2, 0.2, '1 porzione (120g)', 120, 'vegan', f({ fructans: 0.36 }), ['low fodmap']],
  ['papaya', 'Papaya fresca', 'frutta', 43, 0.5, 10.8, 0.3, '1 porzione (140g)', 140, 'vegan', f(), ['low fodmap']],
  ['uva-fresca', 'Uva bianca o nera', 'frutta', 69, 0.7, 18.0, 0.2, '6–8 acini (45g)', 45, 'vegan', f({ fructose: 0.95 })],
  ['mela', 'Mela (Golden, Fuji, Granny)', 'frutta', 52, 0.3, 13.8, 0.2, '1 mela media (170g)', 170, 'vegan', f({ fructose: 1.55, sorbitol: 1.4 }), [], 'Alta in fruttosio in eccesso e sorbitolo'],
  ['pera', 'Pera matura', 'frutta', 57, 0.4, 15.0, 0.1, '1 pera media (170g)', 170, 'vegan', f({ fructose: 1.85, sorbitol: 1.9 }), [], 'Molto ricca di fruttosio e sorbitolo'],
  ['pesca-gialla', 'Pesca gialla o nocepesca', 'frutta', 39, 0.9, 9.5, 0.3, '1 pesca (140g)', 140, 'vegan', f({ sorbitol: 1.45, fructans: 0.55 })],
  ['albicocche', 'Albicocche fresche', 'frutta', 48, 1.4, 11.1, 0.4, '3 albicocche (110g)', 110, 'vegan', f({ sorbitol: 1.65 })],
  ['ciliegie', 'Ciliegie fresche', 'frutta', 63, 1.1, 16.0, 0.2, '1 manciata (100g)', 100, 'vegan', f({ fructose: 1.35, sorbitol: 1.45 })],
  ['prugne-susine', 'Prugne / Susine fresche', 'frutta', 46, 0.7, 11.4, 0.3, '2 prugne (120g)', 120, 'vegan', f({ sorbitol: 1.85, fructans: 0.6 })],
  ['anguria', 'Anguria / Cocomero', 'frutta', 30, 0.6, 7.6, 0.2, '1 fetta (220g)', 220, 'vegan', f({ fructose: 1.35, mannitol: 0.95, fructans: 0.75 })],
  ['mango', 'Mango fresco', 'frutta', 60, 0.8, 15.0, 0.4, '1 porzione (140g)', 140, 'vegan', f({ fructose: 1.55 })],

  // === 7. OLI, FRUTTA SECCA, SEMI & CONDIMENTI (23) ===
  ['olio-evo', 'Olio extravergine d’oliva (EVO)', 'condimenti_semi', 899, 0.0, 0.0, 99.9, '1 cucchiaio (10g)', 10, 'vegan', f(), ['condimento', 'low fodmap'], '0% carboidrati e 0% FODMAP'],
  ['olio-infuso-aglio', 'Olio EVO aromatizzato / infuso all’aglio', 'condimenti_semi', 899, 0.0, 0.0, 99.9, '1 cucchiaio (10g)', 10, 'vegan', f(), ['soffritto', 'low fodmap'], 'I fruttani dell’aglio NON si sciolgono nell’olio: gusto pieno e 0% FODMAP!'],
  ['burro-classico', 'Burro tradizionale', 'condimenti_semi', 758, 0.8, 0.6, 83.4, '1 noce (10g)', 10, 'vegetarian', f({ lactose: 0.04 }), ['low fodmap']],
  ['noci-sgusciate', 'Noci sgusciate', 'condimenti_semi', 654, 15.2, 13.7, 65.2, '6 mezze noci (30g)', 30, 'vegan', f({ fructans: 0.35 }), ['omega 3', 'low fodmap'], 'Low-FODMAP fino a 30g'],
  ['noci-macadamia-pecan', 'Noci Pecan o Macadamia', 'condimenti_semi', 704, 8.8, 13.8, 73.5, '1 manciata (30g)', 30, 'vegan', f({ fructans: 0.2 })],
  ['arachidi-tostate', 'Arachidi tostate non salate', 'condimenti_semi', 585, 25.5, 16.5, 49.6, '1 manciata (30g)', 30, 'vegan', f({ gos: 0.22 }), ['low fodmap']],
  ['burro-arachidi-100', 'Burro di arachidi 100%', 'condimenti_semi', 588, 25.8, 18.0, 50.0, '1 cucchiaio (20g)', 20, 'vegan', f({ gos: 0.25, fructans: 0.2 }), ['low fodmap']],
  ['pinoli', 'Pinoli italiani', 'condimenti_semi', 673, 13.7, 13.1, 68.4, '1 cucchiaio (15g)', 15, 'vegan', f({ fructans: 0.3 }), ['pesto', 'low fodmap']],
  ['mandorle', 'Mandorle sgusciate', 'condimenti_semi', 579, 21.2, 19.5, 49.9, '10 mandorle Low-FODMAP (12g)', 12, 'vegan', f({ gos: 4.0 }), [], 'Sicure a 12g (10 mandorle); oltre 24g superano la soglia GOS'],
  ['nocciole', 'Nocciole tostate', 'condimenti_semi', 628, 15.0, 16.7, 60.8, '10 nocciole Low-FODMAP (15g)', 15, 'vegan', f({ gos: 3.1, fructans: 1.4 }), [], 'Low-FODMAP a 15g'],
  ['anacardi', 'Anacardi tostati', 'condimenti_semi', 574, 18.2, 30.2, 43.9, '1 manciata (25g)', 25, 'vegan', f({ gos: 4.8, fructans: 3.4 }), [], 'Molto ricchi di GOS e fruttani'],
  ['pistacchi', 'Pistacchi sgusciati', 'condimenti_semi', 562, 20.2, 27.5, 45.3, '1 manciata (25g)', 25, 'vegan', f({ fructans: 4.2, gos: 3.6 }), [], 'Ricchi di fruttani e GOS'],
  ['semi-chia', 'Semi di chia', 'condimenti_semi', 486, 16.5, 42.1, 30.7, '2 cucchiai (20g)', 20, 'vegan', f({ fructans: 0.25 }), ['omega 3', 'pudding', 'low fodmap']],
  ['semi-zucca', 'Semi di zucca decorticati', 'condimenti_semi', 559, 30.2, 10.7, 49.1, '2 cucchiai (20g)', 20, 'vegan', f({ fructans: 0.22 }), ['proteici', 'low fodmap']],
  ['semi-girasole', 'Semi di girasole', 'condimenti_semi', 584, 20.8, 20.0, 51.5, '2 cucchiai (15g)', 15, 'vegan', f({ fructans: 0.35 }), ['low fodmap']],
  ['semi-lino-sesamo', 'Semi di lino o di sesamo', 'condimenti_semi', 534, 18.3, 28.9, 42.2, '1 cucchiaio (12g)', 12, 'vegan', f({ gos: 0.35 }), ['low fodmap']],
  ['tahina-crema-sesamo', 'Tahina (crema 100% sesamo)', 'condimenti_semi', 595, 17.0, 21.2, 53.8, '1 cucchiaio (20g)', 20, 'vegan', f({ gos: 1.45, fructans: 0.8 }), [], 'Low-FODMAP fino a 20-25g'],
  ['avocado', 'Avocado maturo', 'condimenti_semi', 160, 2.0, 8.5, 14.7, 'Porzione Low-FODMAP (30g)', 30, 'vegan', f({ sorbitol: 1.82 }), ['toast'], 'Low-FODMAP a 30g (~1/8 di frutto); oltre 60g sale in polioli/sorbitolo'],
  ['olive-verdi-nere', 'Olive verdi o nere denocciolate', 'condimenti_semi', 155, 1.1, 3.8, 15.2, '10 olive (40g)', 40, 'vegan', f(), ['aperitivo', 'low fodmap']],
  ['capperi-aceto-balsamico', 'Aceto balsamico di Modena (1 cucchiaio)', 'condimenti_semi', 88, 0.5, 17.0, 0.0, '1 cucchiaio (15g)', 15, 'vegan', f({ fructose: 1.35 }), [], 'Low-FODMAP a 1 cucchiaio (15g)'],
  ['salsa-soia-tamari', 'Salsa Tamari / Salsa di soia', 'condimenti_semi', 53, 8.1, 4.9, 0.1, '2 cucchiai (20g)', 20, 'vegan', f(), ['low fodmap']],
  ['passata-pomodoro-semplice', 'Passata di pomodoro 100% (senza cipolla)', 'condimenti_semi', 34, 1.4, 6.0, 0.3, '1 mestolo (90g)', 90, 'vegan', f({ fructose: 0.48, fructans: 0.22 }), ['sugo', 'low fodmap']],
  ['pesto-senza-aglio', 'Pesto fresco di basilico, pinoli, Parmigiano (senza aglio)', 'condimenti_semi', 462, 5.4, 5.8, 46.2, '1 cucchiaio abbondante (35g)', 35, 'vegetarian', f({ fructans: 0.12 }), ['low fodmap']],

  // === 8. DOLCI, SNACK & BEVANDE (14) ===
  ['cioccolato-fondente-75', 'Cioccolato fondente 70–85%', 'dolci_bevande', 575, 8.5, 34.0, 44.5, '3 quadretti (25g)', 25, 'vegan', f({ lactose: 0.08, fructans: 0.18 }), ['low fodmap'], 'Low-FODMAP fino a 30g'],
  ['cioccolato-latte', 'Cioccolato al latte', 'dolci_bevande', 535, 7.6, 58.0, 30.0, '2 quadretti (20g)', 20, 'vegetarian', f({ lactose: 1.35 })],
  ['cacao-amaro-polvere', 'Cacao amaro in polvere', 'dolci_bevande', 352, 20.4, 14.5, 21.0, '2 cucchiaini (10g)', 10, 'vegan', f({ fructans: 0.45, gos: 0.3 }), ['low fodmap']],
  ['popcorn-sale', 'Popcorn scoppiati leggeri al sale', 'dolci_bevande', 412, 10.8, 66.0, 11.5, '1 ciotola (35g)', 35, 'vegan', f(), ['snack', 'cinema', 'low fodmap']],
  ['patatine-classiche-sale', 'Patatine classiche (solo patate, olio e sale)', 'dolci_bevande', 526, 6.2, 52.0, 32.0, '1 sacchettino (30g)', 30, 'vegan', f(), ['chips', 'low fodmap']],
  ['sorbetto-limone-fragola', 'Sorbetto artigianale al limone o fragola', 'dolci_bevande', 128, 0.5, 31.0, 0.2, '1 coppetta piccola (110g)', 110, 'vegan', f({ fructose: 0.28 }), ['gelato', 'low fodmap']],
  ['gelato-creme-classico', 'Gelato artigianale alle creme', 'dolci_bevande', 218, 4.2, 26.5, 10.6, '1 coppetta (120g)', 120, 'vegetarian', f({ lactose: 0.92 })],
  ['torta-grano-saraceno', 'Torta soffice di grano saraceno e mirtilli', 'dolci_bevande', 324, 5.8, 46.0, 12.8, '1 fetta (75g)', 75, 'vegetarian', f({ fructans: 0.16 }), ['senza glutine']],
  ['tiramisu-classico', 'Tiramisù classico', 'dolci_bevande', 295, 5.8, 27.5, 18.0, '1 porzione (130g)', 130, 'vegetarian', f({ lactose: 0.78, fructans: 0.65 })],
  ['te-verde-tisana-zenzero', 'Tè verde o Tisana zenzero/menta (non zuccherata)', 'dolci_bevande', 2, 0.0, 0.4, 0.0, '1 tazza (250ml)', 250, 'vegan', f(), ['bevanda', 'low fodmap']],
  ['camomilla-infuso', 'Infuso di camomilla', 'dolci_bevande', 2, 0.0, 0.4, 0.0, '1 tazza (200ml)', 200, 'vegan', f({ fructans: 0.55 }), [], 'La camomilla forte contiene fruttani: preferisci menta o zenzero in fase stretta'],
  ['vino-rosso-bianco-secco', 'Vino rosso o bianco secco / Prosecco brut', 'dolci_bevande', 82, 0.1, 2.2, 0.0, '1 calice (150ml)', 150, 'vegan', f({ fructose: 0.15 }), ['aperitivo'], '1 calice secco è povero di FODMAP'],
  ['spritz-aperol', 'Spritz classico', 'dolci_bevande', 88, 0.1, 8.2, 0.0, '1 calice (180ml)', 180, 'vegan', f({ fructose: 0.35 }), ['aperitivo']],
  ['birra-chiara', 'Birra chiara', 'dolci_bevande', 43, 0.5, 3.6, 0.0, '1 birra piccola (330ml)', 330, 'vegan', f({ fructans: 0.2 })],

  // === 9. OPZIONI ONNIVORE (visibili solo se dieta = Onnivoro) (10) ===
  ['petto-pollo', 'Petto di pollo alla piastra', 'onnivoro', 110, 23.3, 0.0, 1.5, '1 porzione (150g)', 150, 'omnivore', f()],
  ['fesa-tacchino', 'Fesa di tacchino alla piastra', 'onnivoro', 107, 24.0, 0.0, 1.2, '1 porzione (150g)', 150, 'omnivore', f()],
  ['tagliata-manzo', 'Tagliata di manzo magro', 'onnivoro', 138, 21.8, 0.0, 5.5, '1 porzione (160g)', 160, 'omnivore', f()],
  ['bresaola', 'Bresaola della Valtellina', 'onnivoro', 151, 32.0, 0.0, 2.6, '1 porzione (70g)', 70, 'omnivore', f()],
  ['prosciutto-crudo', 'Prosciutto crudo DOP (solo carne e sale)', 'onnivoro', 238, 26.8, 0.2, 14.5, '4 fette (60g)', 60, 'omnivore', f()],
  ['salmone-fresco', 'Filetto di salmone al forno', 'onnivoro', 206, 20.4, 0.0, 13.6, '1 trancio (150g)', 150, 'omnivore', f()],
  ['tonno-naturale', 'Tonno al naturale sgocciolato', 'onnivoro', 108, 25.0, 0.0, 0.9, '1 scatoletta (56g)', 56, 'omnivore', f()],
  ['merluzzo-nasello', 'Filetto di merluzzo al vapore', 'onnivoro', 82, 17.8, 0.0, 0.8, '1 porzione (180g)', 180, 'omnivore', f()],
  ['orata-branzino', 'Filetto di orata o branzino', 'onnivoro', 121, 20.5, 0.0, 4.2, '1 filetto (160g)', 160, 'omnivore', f()],
  ['sgombro-filetti', 'Filetti di sgombro al naturale', 'onnivoro', 186, 21.5, 0.0, 11.0, '1 porzione (90g)', 90, 'omnivore', f()],
];

export const ITALIAN_FOODS: FoodItem[] = RAW_FOODS.map(
  ([
    id,
    name,
    category,
    kcalPer100g,
    proteinPer100g,
    carbsPer100g,
    fatPer100g,
    portionLabel,
    portionGrams,
    vegMode,
    fodmapPer100g,
    keywords,
    fodmapTip,
  ]) => ({
    id,
    name,
    category,
    kcalPer100g,
    proteinPer100g,
    carbsPer100g,
    fatPer100g,
    portionLabel,
    portionGrams,
    vegetarian: vegMode === 'vegan' || vegMode === 'vegetarian',
    vegan: vegMode === 'vegan',
    fodmapPer100g,
    keywords,
    fodmapTip,
  })
);

function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .trim();
}

export function searchItalianFoods(
  query: string,
  options: {
    category?: FoodCategory | 'tutti';
    dietPreference?: DietPreference;
    onlyLowFodmapAtPortion?: boolean;
  } = {}
): FoodItem[] {
  const {
    category = 'tutti',
    dietPreference = 'omnivore',
    onlyLowFodmapAtPortion = false,
  } = options;

  let base = ITALIAN_FOODS;

  if (dietPreference === 'vegan') {
    base = base.filter((item) => item.vegan);
  } else if (dietPreference === 'vegetarian') {
    base = base.filter((item) => item.vegetarian);
  }

  if (category !== 'tutti') {
    base = base.filter((item) => item.category === category);
  }

  if (onlyLowFodmapAtPortion) {
    base = base.filter((item) => {
      const factor = item.portionGrams / 100;
      const p = item.fodmapPer100g;
      const maxLoad =
        Math.max(
          p.fructans,
          p.gos,
          p.lactose,
          p.fructose,
          p.sorbitol,
          p.mannitol
        ) * factor;
      return maxLoad < 0.7;
    });
  }

  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return base;

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);

  return base
    .map((item) => {
      const normName = normalizeSearchText(item.name);
      const normKeywords = normalizeSearchText((item.keywords ?? []).join(' '));
      const fullHaystack = `${normName} ${normKeywords}`;

      const matchesAll = tokens.every((tok) => fullHaystack.includes(tok));
      if (!matchesAll) return null;

      let score = 0;
      if (normName.startsWith(normalizedQuery)) score += 35;
      else if (normName.includes(normalizedQuery)) score += 18;
      if (
        tokens.some((tok) =>
          normName.split(/\s+/).some((w) => w.startsWith(tok))
        )
      ) {
        score += 12;
      }

      return { item, score };
    })
    .filter((entry): entry is { item: FoodItem; score: number } => entry !== null)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}
