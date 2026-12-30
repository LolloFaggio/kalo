import type {
  FodmapLevel,
  FodmapProfile,
  FodmapSubgroup,
  LoggedFoodEntry,
} from '../types/kalo';

export const FODMAP_SUBGROUPS: FodmapSubgroup[] = [
  'fructans',
  'gos',
  'lactose',
  'fructose',
  'sorbitol',
  'mannitol',
];

export const FODMAP_SUBGROUP_META: Record<
  FodmapSubgroup,
  { label: string; shortLabel: string; examples: string }
> = {
  fructans: {
    label: 'Fruttani',
    shortLabel: 'Fruttani',
    examples: 'Grano, cipolla, aglio, porri, inulina',
  },
  gos: {
    label: 'GOS',
    shortLabel: 'GOS',
    examples: 'Legumi interi, anacardi, pistacchi',
  },
  lactose: {
    label: 'Lattosio',
    shortLabel: 'Lattosio',
    examples: 'Latte vaccino, yogurt classico, formaggi freschi',
  },
  fructose: {
    label: 'Fruttosio in eccesso',
    shortLabel: 'Fruttosio',
    examples: 'Miele, mele, pere, mango, sciroppi',
  },
  sorbitol: {
    label: 'Sorbitolo',
    shortLabel: 'Sorbitolo',
    examples: 'Avocado, pesche, prugne, mele, E420',
  },
  mannitol: {
    label: 'Mannitolo',
    shortLabel: 'Mannitolo',
    examples: 'Funghi, cavolfiore, sedano, patata dolce, E421',
  },
};

export const FODMAP_LEVEL_LABELS: Record<FodmapLevel, string> = {
  low: 'Low-FODMAP',
  moderate: 'Moderato',
  high: 'Alto FODMAP',
};

export const ZERO_FODMAP: FodmapProfile = {
  fructans: 0,
  gos: 0,
  lactose: 0,
  fructose: 0,
  sorbitol: 0,
  mannitol: 0,
};

export function createFodmapProfile(
  partial: Partial<FodmapProfile> = {}
): FodmapProfile {
  return {
    fructans: Math.max(0, partial.fructans ?? 0),
    gos: Math.max(0, partial.gos ?? 0),
    lactose: Math.max(0, partial.lactose ?? 0),
    fructose: Math.max(0, partial.fructose ?? 0),
    sorbitol: Math.max(0, partial.sorbitol ?? 0),
    mannitol: Math.max(0, partial.mannitol ?? 0),
  };
}

export function classifyFodmapLoad(load: number): FodmapLevel {
  if (!Number.isFinite(load) || load < 0.7) return 'low';
  if (load < 1.0) return 'moderate';
  return 'high';
}

/**
 * Scales a per-100g FODMAP profile linearly to the given gram weight.
 */
export function scaleFodmapProfile(
  per100g: FodmapProfile | undefined,
  grams: number
): FodmapProfile {
  if (!per100g || !Number.isFinite(grams) || grams <= 0) {
    return { ...ZERO_FODMAP };
  }
  const factor = grams / 100;
  return {
    fructans: Math.round(Math.max(0, per100g.fructans) * factor * 1000) / 1000,
    gos: Math.round(Math.max(0, per100g.gos) * factor * 1000) / 1000,
    lactose: Math.round(Math.max(0, per100g.lactose) * factor * 1000) / 1000,
    fructose: Math.round(Math.max(0, per100g.fructose) * factor * 1000) / 1000,
    sorbitol: Math.round(Math.max(0, per100g.sorbitol) * factor * 1000) / 1000,
    mannitol: Math.round(Math.max(0, per100g.mannitol) * factor * 1000) / 1000,
  };
}

export function sumFodmapProfiles(
  profiles: Array<FodmapProfile | undefined>
): FodmapProfile {
  const total: FodmapProfile = { ...ZERO_FODMAP };
  for (const p of profiles) {
    if (!p) continue;
    for (const key of FODMAP_SUBGROUPS) {
      const val = Number(p[key] ?? 0);
      if (Number.isFinite(val) && val > 0) {
        total[key] = Math.round((total[key] + val) * 1000) / 1000;
      }
    }
  }
  return total;
}

export interface SubgroupEvaluation {
  subgroup: FodmapSubgroup;
  label: string;
  load: number;
  percent: number;
  level: FodmapLevel;
}

export interface FodmapEvaluation {
  level: FodmapLevel;
  maxLoad: number;
  maxPercent: number;
  subgroups: SubgroupEvaluation[];
  elevatedSubgroups: SubgroupEvaluation[];
}

export function evaluateFodmapProfile(
  profile: FodmapProfile | undefined
): FodmapEvaluation {
  const safe = profile ?? ZERO_FODMAP;
  let maxLoad = 0;

  const subgroups: SubgroupEvaluation[] = FODMAP_SUBGROUPS.map((subgroup) => {
    const load = Math.max(0, Number(safe[subgroup] ?? 0));
    if (load > maxLoad) maxLoad = load;
    return {
      subgroup,
      label: FODMAP_SUBGROUP_META[subgroup].shortLabel,
      load,
      percent: Math.round(load * 100),
      level: classifyFodmapLoad(load),
    };
  });

  const elevatedSubgroups = subgroups
    .filter((s) => s.level !== 'low')
    .sort((a, b) => b.load - a.load);

  return {
    level: classifyFodmapLoad(maxLoad),
    maxLoad,
    maxPercent: Math.round(maxLoad * 100),
    subgroups,
    elevatedSubgroups,
  };
}

export interface StackingContributor {
  entryId: string;
  name: string;
  load: number;
  percent: number;
  individualLevel: FodmapLevel;
}

export interface StackingAlert {
  subgroup: FodmapSubgroup;
  subgroupLabel: string;
  totalLoad: number;
  totalPercent: number;
  isPureStacking: boolean; // True when every contributor alone was < 1.0 (green or yellow)
  contributors: StackingContributor[];
  message: string;
}

export interface MealFodmapReport {
  totals: FodmapProfile;
  evaluation: FodmapEvaluation;
  stackingAlerts: StackingAlert[];
  hasStacking: boolean;
}

/**
 * Evaluates a single meal (e.g. Pranzo) across all 6 FODMAP subgroups
 * and detects FODMAP stacking when 2+ items combine to reach >= 1.0 (100% threshold).
 */
export function evaluateMealFodmap(
  entries: LoggedFoodEntry[]
): MealFodmapReport {
  const resolvedEntries = entries.map((entry) => {
    const profile =
      entry.fodmap ??
      (entry.fodmapPer100g && entry.grams
        ? scaleFodmapProfile(entry.fodmapPer100g, entry.grams)
        : ZERO_FODMAP);
    return { entry, profile };
  });

  const totals = sumFodmapProfiles(resolvedEntries.map((r) => r.profile));
  const evaluation = evaluateFodmapProfile(totals);
  const stackingAlerts: StackingAlert[] = [];

  for (const subgroup of FODMAP_SUBGROUPS) {
    const totalLoad = totals[subgroup];
    if (totalLoad < 1.0) continue;

    const contributors: StackingContributor[] = resolvedEntries
      .filter((r) => r.profile[subgroup] >= 0.05)
      .map((r) => ({
        entryId: r.entry.id,
        name: r.entry.name,
        load: r.profile[subgroup],
        percent: Math.round(r.profile[subgroup] * 100),
        individualLevel: classifyFodmapLoad(r.profile[subgroup]),
      }))
      .sort((a, b) => b.load - a.load);

    if (contributors.length >= 2) {
      const isPureStacking = contributors.every((c) => c.load < 1.0);
      const topNames = contributors
        .slice(0, 3)
        .map((c) => `${c.name} (${c.percent}%)`)
        .join(' + ');
      const label = FODMAP_SUBGROUP_META[subgroup].shortLabel;
      const totalPercent = Math.round(totalLoad * 100);

      stackingAlerts.push({
        subgroup,
        subgroupLabel: label,
        totalLoad,
        totalPercent,
        isPureStacking,
        contributors,
        message: isPureStacking
          ? `Accumulo ${label} (${totalPercent}%): singolarmente ok, ma ${topNames} sommati nello stesso pasto superano la soglia.`
          : `Carico cumulativo ${label} (${totalPercent}%) dovuto alla somma di ${topNames}.`,
      });
    }
  }

  return {
    totals,
    evaluation,
    stackingAlerts,
    hasStacking: stackingAlerts.length > 0,
  };
}

interface IngredientTriggerRule {
  label: string;
  subgroup: FodmapSubgroup;
  severity: 'moderate' | 'high';
  loadPer100g: number;
  pattern: RegExp;
}

const INGREDIENT_TRIGGER_RULES: IngredientTriggerRule[] = [
  // FRUCTANS
  {
    label: 'Aglio',
    subgroup: 'fructans',
    severity: 'high',
    loadPer100g: 1.25,
    pattern: /\b(polvere\s+d['’]?aglio|aglio\s+in\s+polvere|aglio\s+disidratato|garlic\s+powder|aglio|garlic)\b/i,
  },
  {
    label: 'Cipolla',
    subgroup: 'fructans',
    severity: 'high',
    loadPer100g: 1.2,
    pattern: /\b(estratto\s+di\s+cipolla|cipolla\s+in\s+polvere|cipolla\s+disidratata|onion\s+powder|cipoll[ae]|scalogno|shallot|onion)\b/i,
  },
  {
    label: 'Porro',
    subgroup: 'fructans',
    severity: 'moderate',
    loadPer100g: 0.85,
    pattern: /\b(porro|porri|leek)\b/i,
  },
  {
    label: 'Inulina / Radice di cicoria',
    subgroup: 'fructans',
    severity: 'high',
    loadPer100g: 1.35,
    pattern: /\b(inulina|inulin|radice\s+di\s+cicoria|fibra\s+di\s+cicoria|estratt[oi]\s+di\s+cicoria|cicoria|chicory)\b/i,
  },
  {
    label: 'Fruttoligosaccaridi (FOS)',
    subgroup: 'fructans',
    severity: 'high',
    loadPer100g: 1.3,
    pattern: /\b(fruttoligosaccaridi|frutto-oligosaccaridi|oligofruttosio|oligofructose|fos)\b/i,
  },
  {
    label: 'Frumento / Grano',
    subgroup: 'fructans',
    severity: 'high',
    loadPer100g: 1.1,
    pattern: /\b(farina\s+di\s+grano|farina\s+di\s+frumento|semola\s+di\s+grano\s+duro|frumento|grano\s+tenero|grano\s+duro|wheat\s+flour|wheat|kamut)\b/i,
  },
  {
    label: 'Segale / Orzo',
    subgroup: 'fructans',
    severity: 'high',
    loadPer100g: 1.15,
    pattern: /\b(farina\s+di\s+segale|segale|rye|orzo|malto\s+d['’]?orzo\s+in\s+fiocchi|barley)\b/i,
  },
  {
    label: 'Farro',
    subgroup: 'fructans',
    severity: 'moderate',
    loadPer100g: 0.85,
    pattern: /\b(farina\s+di\s+farro|farro|spelt)\b/i,
  },
  {
    label: 'Carciofo',
    subgroup: 'fructans',
    severity: 'high',
    loadPer100g: 1.1,
    pattern: /\b(carciof[oi]|artichoke)\b/i,
  },

  // GOS
  {
    label: 'Ceci',
    subgroup: 'gos',
    severity: 'high',
    loadPer100g: 1.15,
    pattern: /\b(farina\s+di\s+ceci|ceci|chickpea[s]?)\b/i,
  },
  {
    label: 'Lenticchie',
    subgroup: 'gos',
    severity: 'high',
    loadPer100g: 1.1,
    pattern: /\b(farina\s+di\s+lenticchie|lenticchie|lentil[s]?)\b/i,
  },
  {
    label: 'Fagioli',
    subgroup: 'gos',
    severity: 'high',
    loadPer100g: 1.25,
    pattern: /\b(fagiol[oi]|borlotti|cannellini|kidney\s+beans|black\s+beans)\b/i,
  },
  {
    label: 'Piselli',
    subgroup: 'gos',
    severity: 'moderate',
    loadPer100g: 0.85,
    pattern: /\b(farina\s+di\s+piselli|piselli|green\s+peas)\b/i,
  },
  {
    label: 'Farina / Semi di soia',
    subgroup: 'gos',
    severity: 'high',
    loadPer100g: 1.15,
    pattern: /\b(farina\s+di\s+soia|semi\s+di\s+soia|fagioli\s+di\s+soia|soy\s+flour|soybeans)\b/i,
  },
  {
    label: 'Anacardi',
    subgroup: 'gos',
    severity: 'high',
    loadPer100g: 1.4,
    pattern: /\b(anacard[io]|cashew[s]?)\b/i,
  },
  {
    label: 'Pistacchi',
    subgroup: 'gos',
    severity: 'high',
    loadPer100g: 1.35,
    pattern: /\b(pistacch[io]|pistachio[s]?)\b/i,
  },

  // LACTOSE
  {
    label: 'Lattosio / Siero di latte',
    subgroup: 'lactose',
    severity: 'high',
    loadPer100g: 1.25,
    pattern: /\b(lattosio|lactose|siero\s+di\s+latte|latte\s+in\s+polvere|latte\s+scremato\s+in\s+polvere|milk\s+powder|whey\s+powder|whey)\b/i,
  },
  {
    label: 'Latte / Latticini freschi',
    subgroup: 'lactose',
    severity: 'moderate',
    loadPer100g: 0.88,
    pattern: /\b(latte\s+intero|latte\s+fresco|latte\s+parzialmente\s+scremato|latte\s+vaccino|latte|ricotta|mascarpone|panna|yogurt|buttermilk|latticello)\b/i,
  },

  // EXCESS FRUCTOSE
  {
    label: 'Miele',
    subgroup: 'fructose',
    severity: 'high',
    loadPer100g: 1.4,
    pattern: /\b(miele|honey)\b/i,
  },
  {
    label: 'Sciroppo di glucosio-fruttosio / Agave',
    subgroup: 'fructose',
    severity: 'high',
    loadPer100g: 1.35,
    pattern: /\b(sciroppo\s+di\s+glucosio[\s-/]*fruttosio|sciroppo\s+di\s+fruttosio|high\s+fructose\s+corn\s+syrup|hfcs|sciroppo\s+d['’]?agave|agave\s+syrup|agave|fruttosio\s+cristallino|fruttosio)\b/i,
  },
  {
    label: 'Mela / Succo di mela',
    subgroup: 'fructose',
    severity: 'high',
    loadPer100g: 1.1,
    pattern: /\b(succo\s+di\s+mela|concentrato\s+di\s+mela|purea\s+di\s+mela|mel[ae]|apple\s+juice|apple)\b/i,
  },
  {
    label: 'Pera / Mango',
    subgroup: 'fructose',
    severity: 'high',
    loadPer100g: 1.15,
    pattern: /\b(succo\s+di\s+pera|purea\s+di\s+pera|per[ae]|pear|mango|anguria)\b/i,
  },

  // SORBITOL & POLYOLS
  {
    label: 'Sorbitolo (E420)',
    subgroup: 'sorbitol',
    severity: 'high',
    loadPer100g: 1.5,
    pattern: /\b(sorbitolo|sorbitol|sciroppo\s+di\s+sorbitolo|e\s*420)\b/i,
  },
  {
    label: 'Polioli (Xilitolo / Maltitolo / Isomalto)',
    subgroup: 'sorbitol',
    severity: 'high',
    loadPer100g: 1.35,
    pattern: /\b(xilitolo|xylitol|e\s*967|maltitolo|maltitol|e\s*965|isomalto|isomalt|e\s*953)\b/i,
  },
  {
    label: 'Frutta a nocciolo / Prugne / Mela (Sorbitolo)',
    subgroup: 'sorbitol',
    severity: 'moderate',
    loadPer100g: 0.85,
    pattern: /\b(prugn[ae]|pesc[ahe]|albicocc[ahe]|ciliegi[ae]|more|avocado|succo\s+di\s+mela|purea\s+di\s+pera)\b/i,
  },

  // MANNITOL
  {
    label: 'Mannitolo (E421)',
    subgroup: 'mannitol',
    severity: 'high',
    loadPer100g: 1.5,
    pattern: /\b(mannitolo|mannitol|e\s*421)\b/i,
  },
  {
    label: 'Funghi / Cavolfiore / Sedano',
    subgroup: 'mannitol',
    severity: 'high',
    loadPer100g: 1.15,
    pattern: /\b(fungh[io]|champignon|porcin[io]|mushroom[s]?|cavolfior[ei]|cauliflower|sedano|celery)\b/i,
  },
];

export interface IngredientAnalysisTrigger {
  label: string;
  matchedTerm: string;
  subgroup: FodmapSubgroup;
  severity: 'moderate' | 'high';
}

export interface IngredientFodmapAnalysis {
  hasIngredientsText: boolean;
  level: FodmapLevel;
  triggers: IngredientAnalysisTrigger[];
  subgroups: FodmapSubgroup[];
  estimatedPer100g: FodmapProfile;
  exceptionsDetected: string[];
  summaryNote: string;
}

/**
 * Analyzes an Italian/English packaged product ingredient list for hidden FODMAP triggers,
 * properly respecting safe exceptions ("senza lattosio", "olio aromatizzato all'aglio",
 * "senza glutine", "acido lattico", "burro di cacao", etc.).
 */
export function analyzeIngredientsFodmap(
  ingredientsText: string | undefined | null,
  productName = ''
): IngredientFodmapAnalysis {
  const raw = (ingredientsText ?? '').trim();
  const contextText = `${productName} ${raw}`.trim();

  if (!raw) {
    return {
      hasIngredientsText: false,
      level: 'low',
      triggers: [],
      subgroups: [],
      estimatedPer100g: { ...ZERO_FODMAP },
      exceptionsDetected: [],
      summaryNote:
        'Lista ingredienti non disponibile su Open Food Facts: controlla l’etichetta se segui una fase stretta.',
    };
  }

  const exceptionsDetected: string[] = [];

  const isLactoseFree =
    /senza\s+lattosio|delattosat[oaie]|lactose[\s-]*free|0%\s*lattosio|<\s*0[.,]0?1\s*%?\s*lattosio/i.test(
      contextText
    );
  if (isLactoseFree) {
    exceptionsDetected.push('Senza lattosio rilevato');
  }

  const isGlutenFree = /senza\s+glutine|gluten[\s-]*free/i.test(contextText);
  if (isGlutenFree) {
    exceptionsDetected.push('Senza glutine rilevato');
  }

  // Mask out safe non-FODMAP compounds before running trigger patterns
  let sanitized = raw;

  const garlicOilRegex =
    /olio(?:\s+\w+){0,3}\s+(?:aromatizzato|infuso)\s+all['’]?aglio|garlic[\s-]*infused\s+oil|aroma\s+naturale\s+d['’]?aglio/gi;
  if (garlicOilRegex.test(sanitized)) {
    exceptionsDetected.push('Olio infuso all’aglio (privo di fruttani idrosolubili)');
    sanitized = sanitized.replace(garlicOilRegex, ' [olio_sicuro] ');
  }

  // Mask non-lactose / non-dairy lookalikes and plant milks
  sanitized = sanitized
    .replace(
      /\b(burro\s+di\s+cacao|cocoa\s+butter|acido\s+lattico|lactic\s+acid|lattato\s+di\s+calcio|lattato\s+di\s+sodio|fermenti\s+lattici|latte\s+di\s+cocco|latte\s+di\s+riso|latte\s+di\s+mandorla|latte\s+d['’]?avena|latte\s+di\s+soia|bevanda\s+di\s+soia|lecitina\s+di\s+soia|salsa\s+di\s+soia)\b/gi,
      ' [ingrediente_sicuro] '
    )
    .replace(
      /\b(amido\s+di\s+frumento\s+deglutinato|proteine\s+isolate\s+di\s+pisello|isolato\s+proteico\s+di\s+pisello)\b/gi,
      ' [ingrediente_sicuro] '
    );

  const triggers: IngredientAnalysisTrigger[] = [];
  const estimatedPer100g: FodmapProfile = { ...ZERO_FODMAP };

  for (const rule of INGREDIENT_TRIGGER_RULES) {
    if (isLactoseFree && rule.subgroup === 'lactose') continue;
    if (
      isGlutenFree &&
      rule.subgroup === 'fructans' &&
      (rule.label.includes('Frumento') || rule.label.includes('Segale') || rule.label.includes('Farro'))
    ) {
      continue;
    }

    const match = sanitized.match(rule.pattern);
    if (match) {
      // Position weighting: ingredients near the end of a long list carry slightly lower concentration
      const matchIndex = match.index ?? 0;
      const relativePos = sanitized.length > 40 ? matchIndex / sanitized.length : 0;
      const posFactor = relativePos > 0.7 ? 0.72 : relativePos > 0.4 ? 0.88 : 1.0;
      const loadContribution =
        Math.round(rule.loadPer100g * posFactor * 100) / 100;

      triggers.push({
        label: rule.label,
        matchedTerm: match[0],
        subgroup: rule.subgroup,
        severity: loadContribution >= 1.0 ? 'high' : rule.severity,
      });

      estimatedPer100g[rule.subgroup] = Math.max(
        estimatedPer100g[rule.subgroup],
        loadContribution
      );
    }
  }

  const subgroups = Array.from(new Set(triggers.map((t) => t.subgroup)));
  const evaluation = evaluateFodmapProfile(estimatedPer100g);

  let summaryNote: string;
  if (triggers.length === 0) {
    summaryNote =
      'Nessun ingrediente critico FODMAP rilevato nella lista ingredienti.';
  } else {
    const names = Array.from(new Set(triggers.map((t) => t.label))).join(', ');
    summaryNote = `Rilevati in etichetta: ${names} (stima basata sulla lista ingredienti).`;
  }

  return {
    hasIngredientsText: true,
    level: evaluation.level,
    triggers,
    subgroups,
    estimatedPer100g,
    exceptionsDetected,
    summaryNote,
  };
}
