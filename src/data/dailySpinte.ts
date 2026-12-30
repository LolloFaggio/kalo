import type { DayCalorieSummary } from '../lib/calorieEngine';
import type { UserProfile } from '../types/kalo';

export interface SpintaMessage {
  id: string;
  category:
    | 'free_day'
    | 'empty_diary'
    | 'walk_bridge'
    | 'fodmap_stacking'
    | 'fodmap_calm'
    | 'balanced'
    | 'gentle_surplus'
    | 'active_steps'
    | 'mindful';
  title: string;
  body: string;
}

export const SPINTA_MESSAGES_POOL: SpintaMessage[] = [
  // Giorno libero (3)
  {
    id: 'free-1',
    category: 'free_day',
    title: 'Oggi è il tuo Giorno Libero',
    body: 'Il tuo budget si alza automaticamente al mantenimento: goditi la tavola e la compagnia senza fare conti al grammo.',
  },
  {
    id: 'free-2',
    category: 'free_day',
    title: 'Respiro e flessibilità',
    body: 'Un ritmo che dura mesi ha sempre spazio per le pause. Oggi ascolta fame e sazietà con totale serenità.',
  },
  {
    id: 'free-3',
    category: 'free_day',
    title: 'Nessun senso di colpa in agenda',
    body: 'Una giornata più libera non cancella i tuoi progressi: nutre la costanza della prossima settimana.',
  },

  // Diario ancora vuoto (3)
  {
    id: 'empty-1',
    category: 'empty_diary',
    title: 'Inizia con leggerezza',
    body: 'Bastano 10 secondi per annotare il primo pasto di oggi: anche una stima semplice vale più della perfezione.',
  },
  {
    id: 'empty-2',
    category: 'empty_diary',
    title: 'Pagina bianca, zero fretta',
    body: 'Quando ti siedi a mangiare, registra i tuoi piatti con calma o usa il Ricettario per scegliere qualcosa di buono.',
  },
  {
    id: 'empty-3',
    category: 'empty_diary',
    title: 'Piccoli gesti quotidiani',
    body: 'Non serve pesare ogni foglia d’insalata: usa le porzioni pratiche italiane o l’Aggiunta Lampo quando sei fuori.',
  },

  // Passeggiata ponte / compensazione gentile (4)
  {
    id: 'walk-1',
    category: 'walk_bridge',
    title: 'Una passeggiata rimette tutto in armonia',
    body: '20 minuti a passo comodo dopo cena aiutano la digestione, schiariscono i pensieri e bilanciano la giornata.',
  },
  {
    id: 'walk-2',
    category: 'walk_bridge',
    title: 'Pochi passi per chiudere il cerchio',
    body: 'Sei vicinissimo al tuo equilibrio di oggi: una breve camminata all’aria aperta ti porta dritto nel target.',
  },
  {
    id: 'walk-3',
    category: 'walk_bridge',
    title: 'Muoversi per stare bene, non per punirsi',
    body: 'Camminare non è una “penitenza” per aver mangiato con gusto: è un regalo alla tua energia e alla tua pancia.',
  },
  {
    id: 'walk-4',
    category: 'walk_bridge',
    title: 'Due fermate a piedi fanno la differenza',
    body: 'Anche 1.500 passi extra a ritmo rilassato stimolano la motilità intestinale e alleggeriscono il bilancio serale.',
  },

  // FODMAP stacking / attenzione gentile (3)
  {
    id: 'fodmap-stack-1',
    category: 'fodmap_stacking',
    title: 'Occhio gentile all’accumulo FODMAP',
    body: 'Oggi un pasto ha sommato più fonti dello stesso sottogruppo: per il prossimo scegli riso, uova, tofu sodo o zucchine.',
  },
  {
    id: 'fodmap-stack-2',
    category: 'fodmap_stacking',
    title: 'Distribuire aiuta la leggerezza',
    body: 'Anche due cibi sani possono sommarsi nello stesso piatto: distanziarli di 3–4 ore rende la digestione molto più serena.',
  },
  {
    id: 'fodmap-stack-3',
    category: 'fodmap_stacking',
    title: 'Tisana calda e passo lento',
    body: 'Se senti un po’ di gonfiore da accumulo FODMAP, un infuso di menta o zenzero caldo aiuta a distendere l’addome.',
  },

  // FODMAP calmo e ordinato (3)
  {
    id: 'fodmap-calm-1',
    category: 'fodmap_calm',
    title: 'Pancia serena, scelte ben dosate',
    body: 'I tuoi sottogruppi FODMAP di oggi sono ben distribuiti: ottima armonia tra gusto vegetariano e leggerezza.',
  },
  {
    id: 'fodmap-calm-2',
    category: 'fodmap_calm',
    title: 'La dose fa la tranquillità',
    body: 'Stai sfruttando al meglio le porzioni verdi Low-FODMAP: varietà nel piatto senza appesantire la digestione.',
  },
  {
    id: 'fodmap-calm-3',
    category: 'fodmap_calm',
    title: 'Equilibrio gentile a tavola',
    body: 'Combinare cereali senza fruttani in eccesso, proteine vegetali ben scelte e olio EVO ripaga in energia pulita.',
  },

  // Giornata in pieno equilibrio (4)
  {
    id: 'bal-1',
    category: 'balanced',
    title: 'Sei esattamente nel tuo ritmo',
    body: 'Calorie assunte e movimento di oggi dialogano benissimo. Continua così, senza togliere nulla al piacere dei pasti.',
  },
  {
    id: 'bal-2',
    category: 'balanced',
    title: 'La costanza batte la fretta',
    body: 'Giornate equilibrate come questa, ripetute con naturalezza, costruiscono risultati solidi senza mai stancarti.',
  },
  {
    id: 'bal-3',
    category: 'balanced',
    title: 'Energia ben nutrita',
    body: 'Hai ancora margine sereno nel tuo budget: ascolta il tuo appetito reale e ricorda un bicchiere d’acqua in più.',
  },
  {
    id: 'bal-4',
    category: 'balanced',
    title: 'Armonia tra tavola e passi',
    body: 'Nessun eccesso, nessuna privazione drastica: questo è il punto dolce in cui il corpo risponde meglio.',
  },

  // Piccolo surplus / sguardo settimanale (4)
  {
    id: 'surplus-1',
    category: 'gentle_surplus',
    title: 'Guarda la settimana, non il singolo giorno',
    body: 'Qualche caloria oltre il budget di oggi si assorbe con naturalezza nei 7 giorni: domani riparti dal tuo ritmo normale.',
  },
  {
    id: 'surplus-2',
    category: 'gentle_surplus',
    title: 'Zero tagli punitivi domani',
    body: 'Dopo un pasto più ricco non serve saltare la colazione: torna semplicemente ai tuoi piatti abituali e idratati bene.',
  },
  {
    id: 'surplus-3',
    category: 'gentle_surplus',
    title: 'La vita sociale fa parte del benessere',
    body: 'Una pizza o una cena condivisa hanno valore anche per l’umore. Il bilancio settimanale di Kalo è pensato proprio per questo.',
  },
  {
    id: 'surplus-4',
    category: 'gentle_surplus',
    title: 'Un numero è una bussola, non un voto',
    body: 'Registrare con onestà anche i giorni più abbondanti è già un segno di grande consapevolezza e serenità.',
  },

  // Ottimo movimento / passi raggiunti (4)
  {
    id: 'steps-1',
    category: 'active_steps',
    title: 'Ottimo passo oggi!',
    body: 'Hai superato il tuo traguardo di passi: il movimento attivo sostiene l’umore e allarga con merito il tuo budget energetico.',
  },
  {
    id: 'steps-2',
    category: 'active_steps',
    title: 'Gambe attive, mente leggera',
    body: 'I tuoi passi di oggi hanno acceso il consumo attivo: ricordati di reintegrare bene acqua e proteine ai pasti.',
  },
  {
    id: 'steps-3',
    category: 'active_steps',
    title: 'Movimento reale che conta davvero',
    body: 'Camminare con regolarità è il motore più sostenibile e gentile per il metabolismo quotidiano.',
  },
  {
    id: 'steps-4',
    category: 'active_steps',
    title: 'Energia in circolo',
    body: 'Bellissima giornata attiva! Concediti una cena nutriente e ben bilanciata per recuperare al meglio.',
  },
];

export function selectContextualSpinta(
  daySummary: DayCalorieSummary,
  profile: UserProfile,
  offsetIndex = 0
): SpintaMessage {
  let preferredCategories: SpintaMessage['category'][] = [];

  if (daySummary.isFreeDay) {
    preferredCategories = ['free_day'];
  } else if (!daySummary.hasFoodEntries) {
    preferredCategories = ['empty_diary'];
  } else if (profile.lowFodmapMode && daySummary.hasAnyStacking) {
    preferredCategories = ['fodmap_stacking', 'walk_bridge'];
  } else if (
    daySummary.remainingKcal < -80 &&
    daySummary.remainingKcal >= -360 &&
    daySummary.steps < profile.stepsGoal
  ) {
    preferredCategories = ['walk_bridge', 'gentle_surplus'];
  } else if (daySummary.remainingKcal < -360) {
    preferredCategories = ['gentle_surplus'];
  } else if (daySummary.steps >= profile.stepsGoal && daySummary.steps > 0) {
    preferredCategories = profile.lowFodmapMode
      ? ['active_steps', 'fodmap_calm']
      : ['active_steps', 'balanced'];
  } else if (profile.lowFodmapMode) {
    preferredCategories = ['fodmap_calm', 'balanced'];
  } else {
    preferredCategories = ['balanced'];
  }

  const candidates = SPINTA_MESSAGES_POOL.filter((m) =>
    preferredCategories.includes(m.category)
  );
  const pool = candidates.length > 0 ? candidates : SPINTA_MESSAGES_POOL;

  // Deterministic seed by date + offsetIndex
  const dateSeed = daySummary.date
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const idx = Math.abs(dateSeed + offsetIndex) % pool.length;
  return pool[idx];
}
