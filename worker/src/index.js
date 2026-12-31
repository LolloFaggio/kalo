/**
 * Kalo private API (Cloudflare Worker)
 *
 * - POST /unlock   { pin, label? }           -> { token }
 * - POST /analyze  { image (base64 jpeg) }    -> { items: [...] }   (Bearer token)
 * - POST /recipe   { ingredients, meal, ... } -> { recipe: {...} }  (Bearer token)
 * - GET  /session                             -> { ok: true }       (Bearer token)
 *
 * Secrets (never committed): KALO_PIN, TOKEN_SECRET
 * Bindings: DB (D1), AI (Workers AI)
 */

const ALLOWED_ORIGINS = new Set([
  'https://lollofaggio.github.io',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const MAX_FAILED_PER_WINDOW = 5;
const FAILED_WINDOW_MS = 15 * 60 * 1000;
const MAX_ANALYSES_PER_DAY = 30;
const MAX_IMAGE_B64_CHARS = 2_800_000; // ~2 MB jpeg
const MAX_RECIPES_PER_DAY = 40;
const MAX_PANTRY_ITEMS = 40;

const TEXT_MODELS = [
  '@cf/qwen/qwen3.8-27b',
  '@cf/meta/llama-4-scout-17b-16e-instruct',
  '@cf/mistralai/mistral-small-3.1-24b-instruct',
];

const MEAL_NAMES = { colazione: 'colazione', pranzo: 'pranzo', cena: 'cena', spuntini: 'spuntino' };

const VISION_MODELS = [
  '@cf/qwen/qwen3.8-27b',
  '@cf/meta/llama-4-scout-17b-16e-instruct',
  '@cf/mistralai/mistral-small-3.1-24b-instruct',
];

const SUBGROUPS = ['fructans', 'gos', 'lactose', 'fructose', 'sorbitol', 'mannitol'];
const SUBGROUP_ALIASES = {
  fructans: 'fructans', fruttani: 'fructans', fructani: 'fructans', fructan: 'fructans', fos: 'fructans',
  gos: 'gos', galattani: 'gos', galattooligosaccaridi: 'gos', galactans: 'gos', 'galatto-oligosaccaridi': 'gos',
  lactose: 'lactose', lattosio: 'lactose',
  fructose: 'fructose', fruttosio: 'fructose', 'fruttosio in eccesso': 'fructose', 'excess fructose': 'fructose',
  sorbitol: 'sorbitol', sorbitolo: 'sorbitol',
  mannitol: 'mannitol', mannitolo: 'mannitol',
};

const PROMPT = `Sei un nutrizionista italiano esperto di cucina mediterranea, vegetariana e protocollo Low-FODMAP (Monash).
Analizza la foto del piatto e rispondi SOLO con un oggetto JSON valido, senza testo extra né markdown:
{"items":[{"name":"Nome in italiano","grams":150,"kcal":240,"protein":8.5,"carbs":35.0,"fat":7.0,"fodmapLevel":"low","fodmapSubgroups":[],"fodmapNote":"Nota breve e gentile"}]}
Regole:
- Scomponi il piatto in 1-5 componenti principali visibili (condimenti evidenti inclusi, es. olio).
- Stima grammi realistici della porzione fotografata e valori nutrizionali coerenti con quei grammi.
- fodmapLevel: solo "low", "moderate" o "high" per quella porzione.
- fodmapSubgroups: usa SOLO queste chiavi inglesi: "fructans","gos","lactose","fructose","sorbitol","mannitol". Array vuoto se low.
- fodmapNote: max 140 caratteri, tono caldo e mai colpevolizzante.
- Se la foto non contiene cibo rispondi {"items":[]}.`;

function corsHeaders(origin) {
  const allowed = origin && ALLOWED_ORIGINS.has(origin) ? origin : 'https://lollofaggio.github.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(origin),
    },
  });
}

const enc = new TextEncoder();

function b64url(bytes) {
  let bin = '';
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 1) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hmacKey(env) {
  // PIN is part of the key: changing the PIN instantly logs out every device.
  return crypto.subtle.importKey(
    'raw',
    enc.encode(`${env.TOKEN_SECRET}::${env.KALO_PIN}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

async function sign(env, payload) {
  const key = await hmacKey(env);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return b64url(sig);
}

function timingSafeEqual(a, b) {
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  let diff = ab.length ^ bb.length;
  const len = Math.max(ab.length, bb.length);
  for (let i = 0; i < len; i += 1) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

async function issueToken(env, deviceId) {
  const payload = `${deviceId}.${Date.now()}`;
  return `${payload}.${await sign(env, payload)}`;
}

async function verifyRawToken(env, rawToken) {
  const token = typeof rawToken === 'string' ? rawToken.trim() : '';
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [deviceId, iat, sig] = parts;
  if (!/^[a-zA-Z0-9-]{8,64}$/.test(deviceId) || !/^\d{10,16}$/.test(iat)) return null;
  const expected = await sign(env, `${deviceId}.${iat}`);
  return timingSafeEqual(sig, expected) ? deviceId : null;
}

async function verifyToken(env, request) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  return verifyRawToken(env, token);
}

function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}

async function handleUnlock(request, env, origin) {
  const ip = clientIp(request);
  const now = Date.now();
  const since = now - FAILED_WINDOW_MS;

  const row = await env.DB.prepare('SELECT COUNT(*) AS n, MIN(ts) AS first FROM attempts WHERE ip = ?1 AND ts > ?2')
    .bind(ip, since)
    .first();
  const failed = Number(row?.n || 0);
  if (failed >= MAX_FAILED_PER_WINDOW) {
    const retryMs = Math.max(0, Number(row.first) + FAILED_WINDOW_MS - now);
    return json({ error: 'too_many', retryAfterMin: Math.max(1, Math.ceil(retryMs / 60000)) }, 429, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400, origin);
  }
  const pin = typeof body?.pin === 'string' ? body.pin.trim() : '';
  const label = typeof body?.label === 'string' ? body.label.slice(0, 80) : '';

  if (!pin || !timingSafeEqual(pin, String(env.KALO_PIN).trim())) {
    await env.DB.prepare('INSERT INTO attempts (ip, ts) VALUES (?1, ?2)').bind(ip, now).run();
    // Opportunistic cleanup of old attempts
    await env.DB.prepare('DELETE FROM attempts WHERE ts < ?1').bind(now - 24 * 60 * 60 * 1000).run();
    const left = Math.max(0, MAX_FAILED_PER_WINDOW - failed - 1);
    return json({ error: 'wrong_pin', attemptsLeft: left }, 401, origin);
  }

  await env.DB.prepare('DELETE FROM attempts WHERE ip = ?1').bind(ip).run();
  const deviceId = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO devices (id, label, created_at, last_seen) VALUES (?1, ?2, ?3, ?3)')
    .bind(deviceId, label, now)
    .run();
  return json({ token: await issueToken(env, deviceId) }, 200, origin);
}

function normalizeSubgroups(raw) {
  if (!Array.isArray(raw)) return [];
  const out = new Set();
  for (const s of raw) {
    if (typeof s !== 'string') continue;
    const key = SUBGROUP_ALIASES[s.trim().toLowerCase()];
    if (key && SUBGROUPS.includes(key)) out.add(key);
  }
  return [...out];
}

function extractJson(text) {
  if (typeof text !== 'string') return null;
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function readModelText(result) {
  if (!result) return '';
  if (typeof result === 'string') return result;
  if (typeof result.response === 'string') return result.response;
  if (result.response && typeof result.response === 'object') return JSON.stringify(result.response);
  const content = result.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  return '';
}

function num(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeItems(parsed) {
  const raw = Array.isArray(parsed?.items) ? parsed.items : [];
  return raw.slice(0, 6).map((it, idx) => {
    const level = it?.fodmapLevel === 'high' || it?.fodmapLevel === 'moderate' ? it.fodmapLevel : 'low';
    return {
      name: typeof it?.name === 'string' && it.name.trim() ? it.name.trim().slice(0, 80) : `Pietanza ${idx + 1}`,
      grams: Math.round(num(it?.grams, 5, 1500, 100)),
      kcal: Math.round(num(it?.kcal, 0, 4000, 120)),
      protein: Math.round(num(it?.protein, 0, 300, 0) * 10) / 10,
      carbs: Math.round(num(it?.carbs, 0, 500, 0) * 10) / 10,
      fat: Math.round(num(it?.fat, 0, 300, 0) * 10) / 10,
      fodmapLevel: level,
      fodmapSubgroups: normalizeSubgroups(it?.fodmapSubgroups),
      fodmapNote: typeof it?.fodmapNote === 'string' ? it.fodmapNote.trim().slice(0, 200) : '',
    };
  });
}

async function handleAnalyze(request, env, origin) {
  const deviceId = await verifyToken(env, request);
  if (!deviceId) return json({ error: 'locked' }, 401, origin);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400, origin);
  }
  const image = typeof body?.image === 'string' ? body.image.replace(/^data:image\/\w+;base64,/, '') : '';
  if (!image || image.length > MAX_IMAGE_B64_CHARS || !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200))) {
    return json({ error: 'bad_image' }, 400, origin);
  }

  const day = new Date().toISOString().slice(0, 10);
  const usage = await env.DB.prepare('SELECT count FROM usage WHERE device = ?1 AND day = ?2')
    .bind(deviceId, day)
    .first();
  if (Number(usage?.count || 0) >= MAX_ANALYSES_PER_DAY) {
    return json({ error: 'daily_limit' }, 429, origin);
  }

  const messages = [
    {
      role: 'user',
      content: [
        { type: 'text', text: PROMPT },
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}` } },
      ],
    },
  ];

  let items = null;
  let lastError = '';
  for (const model of VISION_MODELS) {
    try {
      const input = { messages, max_tokens: 1200, temperature: 0.2 };
      // Qwen: skip the hidden "thinking" phase -> ~2x faster and cheaper, same JSON quality.
      if (model.includes('qwen')) input.chat_template_kwargs = { enable_thinking: false };
      const result = await env.AI.run(model, input);
      const parsed = extractJson(readModelText(result));
      if (parsed) {
        items = sanitizeItems(parsed);
        break;
      }
      lastError = 'unreadable';
    } catch (err) {
      lastError = String(err?.message || err);
    }
  }

  if (items === null) {
    const quota = /quota|limit|exceed|neurons|429/i.test(lastError);
    return json({ error: quota ? 'ai_quota' : 'ai_failed' }, quota ? 429 : 502, origin);
  }

  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO usage (device, day, count) VALUES (?1, ?2, 1) ON CONFLICT(device, day) DO UPDATE SET count = count + 1'
    ).bind(deviceId, day),
    env.DB.prepare('UPDATE devices SET last_seen = ?1 WHERE id = ?2').bind(now, deviceId),
  ]);

  return json({ items }, 200, origin);
}

function cleanText(v, max) {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function buildRecipePrompt({ ingredients, meal, diet, lowFodmap, targetKcal, avoidTitles }) {
  const list = ingredients
    .map((i) => {
      const parts = [`- id "${i.id}": ${i.name} (${i.kcal100} kcal/100g)`];
      if (lowFodmap && typeof i.lfMax === 'number') {
        parts.push(i.lfMax < 5 ? ' — NON usarlo (alto FODMAP)' : ` — max ${i.lfMax}g per restare Low-FODMAP`);
      }
      return parts.join('');
    })
    .join('\n');
  const dietRule =
    diet === 'vegan'
      ? 'La ricetta deve essere VEGANA.'
      : diet === 'vegetarian'
        ? 'La ricetta deve essere VEGETARIANA (niente carne né pesce).'
        : 'Va bene qualsiasi dieta.';
  const fodmapRule = lowFodmap
    ? 'La ricetta deve essere LOW-FODMAP (protocollo Monash): rispetta i grammi massimi indicati e non usare ingredienti segnati come da evitare.'
    : 'Nessun vincolo FODMAP.';
  const avoid = avoidTitles.length ? `Proponi qualcosa di DIVERSO da: ${avoidTitles.join('; ')}.` : '';
  return `Sei uno chef italiano di cucina casalinga, sano e concreto. Crea UNA ricetta per 1 persona per ${MEAL_NAMES[meal] || 'pranzo'} usando SOLO ingredienti di questa dispensa (oltre ad acqua e sale, sempre disponibili):
${list}

Regole:
- ${dietRule}
- ${fodmapRule}
- Obiettivo circa ${targetKcal} kcal per la porzione (tolleranza ±20%): scegli i grammi di conseguenza.
- Usa da 2 a 8 ingredienti che stiano bene insieme: non serve usarli tutti.
- Piatto reale e gustoso, nome italiano invitante. Passi brevi e chiari (2-6), tono caldo.
- ${avoid}
Rispondi SOLO con JSON valido, senza markdown:
{"title":"...","subtitle":"frase breve","prepMinutes":20,"ingredients":[{"id":"id-esatto-dalla-lista","grams":80}],"steps":["..."],"tip":"consiglio breve opzionale"}`;
}

function sanitizeRecipe(parsed, allowedIds) {
  if (!parsed || typeof parsed !== 'object') return null;
  const seen = new Set();
  const ingredients = [];
  for (const it of Array.isArray(parsed.ingredients) ? parsed.ingredients : []) {
    const id = typeof it?.id === 'string' ? it.id.trim() : '';
    if (!allowedIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    ingredients.push({ id, grams: Math.round(num(it?.grams, 1, 600, 50)) });
    if (ingredients.length >= 10) break;
  }
  const steps = (Array.isArray(parsed.steps) ? parsed.steps : [])
    .map((s) => cleanText(s, 320))
    .filter(Boolean)
    .slice(0, 8);
  const title = cleanText(parsed.title, 70);
  if (ingredients.length < 2 || steps.length < 1 || !title) return null;
  return {
    title,
    subtitle: cleanText(parsed.subtitle, 110),
    prepMinutes: Math.round(num(parsed.prepMinutes, 3, 180, 20)),
    ingredients,
    steps,
    tip: cleanText(parsed.tip, 200),
  };
}

async function handleRecipe(request, env, origin) {
  const deviceId = await verifyToken(env, request);
  if (!deviceId) return json({ error: 'locked' }, 401, origin);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400, origin);
  }

  const ingredients = [];
  const allowedIds = new Set();
  for (const it of Array.isArray(body?.ingredients) ? body.ingredients.slice(0, MAX_PANTRY_ITEMS) : []) {
    const id = typeof it?.id === 'string' ? it.id.trim() : '';
    const name = cleanText(it?.name, 90);
    if (!/^[a-z0-9-]{2,64}$/.test(id) || !name || allowedIds.has(id)) continue;
    allowedIds.add(id);
    const lfMax = Number(it?.lfMax);
    ingredients.push({
      id,
      name,
      kcal100: Math.round(num(it?.kcal100, 0, 950, 100)),
      lfMax: Number.isFinite(lfMax) ? Math.round(Math.max(0, Math.min(600, lfMax))) : undefined,
    });
  }
  if (ingredients.length < 2) return json({ error: 'too_few' }, 400, origin);

  const meal = MEAL_NAMES[body?.meal] ? body.meal : 'pranzo';
  const diet = body?.diet === 'vegan' || body?.diet === 'vegetarian' ? body.diet : 'omnivore';
  const lowFodmap = body?.lowFodmap === true;
  const targetKcal = Math.round(num(body?.targetKcal, 120, 1200, 550));
  const avoidTitles = (Array.isArray(body?.avoidTitles) ? body.avoidTitles : [])
    .map((t) => cleanText(t, 70))
    .filter(Boolean)
    .slice(0, 6);

  const day = `recipe:${new Date().toISOString().slice(0, 10)}`;
  const usage = await env.DB.prepare('SELECT count FROM usage WHERE device = ?1 AND day = ?2')
    .bind(deviceId, day)
    .first();
  if (Number(usage?.count || 0) >= MAX_RECIPES_PER_DAY) {
    return json({ error: 'daily_limit' }, 429, origin);
  }

  const prompt = buildRecipePrompt({ ingredients, meal, diet, lowFodmap, targetKcal, avoidTitles });
  let recipe = null;
  let lastError = '';
  for (const model of TEXT_MODELS) {
    try {
      const input = {
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 1400,
        temperature: avoidTitles.length ? 0.9 : 0.7,
      };
      if (model.includes('qwen')) input.chat_template_kwargs = { enable_thinking: false };
      const result = await env.AI.run(model, input);
      recipe = sanitizeRecipe(extractJson(readModelText(result)), allowedIds);
      if (recipe) break;
      lastError = 'unreadable';
    } catch (err) {
      lastError = String(err?.message || err);
    }
  }

  if (!recipe) {
    const quota = /quota|limit|exceed|neurons|429/i.test(lastError);
    return json({ error: quota ? 'ai_quota' : 'ai_failed' }, quota ? 429 : 502, origin);
  }

  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO usage (device, day, count) VALUES (?1, ?2, 1) ON CONFLICT(device, day) DO UPDATE SET count = count + 1'
    ).bind(deviceId, day),
    env.DB.prepare('UPDATE devices SET last_seen = ?1 WHERE id = ?2').bind(Date.now(), deviceId),
  ]);

  return json({ recipe }, 200, origin);
}

function romeTodayKey() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function parseHealthNum(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 ? raw : null;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u00A0\u202F\u2009\u2007]/g, ' ').trim();
  if (!cleaned || /^[-−]/.test(cleaned)) return null;
  const match = cleaned.match(/^([+]?\d[\d., ]*?)(?:\s*[a-zA-ZàèéìòùÀÈÉÌÒÙ%°/]+(?:\s*[a-zA-Z]+)*)?$/);
  if (!match) return null;
  const numToken = match[1].replace(/^\+/, '').replace(/\s+/g, '');
  if (!numToken || !/\d/.test(numToken)) return null;

  let normalized = numToken;
  const hasDot = numToken.includes('.');
  const hasComma = numToken.includes(',');
  if (hasDot && hasComma) {
    normalized =
      numToken.lastIndexOf(',') > numToken.lastIndexOf('.')
        ? numToken.replace(/\./g, '').replace(',', '.')
        : numToken.replace(/,/g, '');
  } else if (hasComma) {
    const parts = numToken.split(',');
    if (parts.length > 2) {
      if (!parts.slice(1).every((p) => p.length === 3)) return null;
      normalized = parts.join('');
    } else {
      normalized = numToken.replace(',', '.');
    }
  } else if (hasDot) {
    const parts = numToken.split('.');
    if (parts.length > 2) {
      if (!parts.slice(1).every((p) => p.length === 3)) return null;
      normalized = parts.join('');
    } else {
      const [intPart, fracPart] = parts;
      normalized = /^[1-9]\d{0,2}$/.test(intPart) && fracPart.length === 3 ? `${intPart}${fracPart}` : numToken;
    }
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

async function handleSaveSteps(request, url, env, origin) {
  let body = {};
  if (request.method === 'POST') {
    try {
      body = await request.json();
    } catch {
      body = {};
    }
  }

  const queryToken = url.searchParams.get('t') || url.searchParams.get('token') || body.token || '';
  const deviceId = (await verifyToken(env, request)) || (await verifyRawToken(env, queryToken));
  if (!deviceId) return json({ error: 'locked' }, 401, origin);

  const hasStepsParam = url.searchParams.has('steps') || Object.prototype.hasOwnProperty.call(body, 'steps');
  if (!hasStepsParam) return json({ error: 'missing_steps' }, 400, origin);

  const rawSteps = url.searchParams.has('steps') ? url.searchParams.get('steps') : body.steps;
  // When iOS Shortcuts "Calcola statistiche -> Somma" runs with 0 samples early in the morning, it outputs ""
  const parsedSteps = typeof rawSteps === 'string' && rawSteps.trim() === '' ? 0 : parseHealthNum(rawSteps);
  if (parsedSteps === null) return json({ error: 'invalid_steps' }, 400, origin);

  const rawKm = url.searchParams.has('km') ? url.searchParams.get('km') : body.km;
  const rawKcal = url.searchParams.has('kcal') ? url.searchParams.get('kcal') : body.kcal;
  const rawDate = String(url.searchParams.get('date') || body.date || '').trim();

  const parsedKm = rawKm !== undefined && rawKm !== null ? parseHealthNum(rawKm) : null;
  const parsedKcal = rawKcal !== undefined && rawKcal !== null ? parseHealthNum(rawKcal) : null;

  const day = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : romeTodayKey();
  const steps = Math.min(200000, Math.round(parsedSteps));
  const km = parsedKm !== null ? Math.min(300, Math.round(parsedKm * 100) / 100) : null;
  const kcal = parsedKcal !== null ? Math.min(15000, Math.round(parsedKcal)) : null;
  const updatedAt = Date.now();

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO steps_sync (device, day, steps, km, kcal, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT(device) DO UPDATE SET
         day = excluded.day,
         steps = excluded.steps,
         km = excluded.km,
         kcal = excluded.kcal,
         updated_at = excluded.updated_at`
    ).bind(deviceId, day, steps, km, kcal, updatedAt),
    env.DB.prepare('UPDATE devices SET last_seen = ?1 WHERE id = ?2').bind(updatedAt, deviceId),
  ]);

  return json({ ok: true, date: day, steps, km, kcal, updatedAt }, 200, origin);
}

async function handleLatestSteps(request, env, origin) {
  const deviceId = await verifyToken(env, request);
  if (!deviceId) return json({ error: 'locked' }, 401, origin);

  const row = await env.DB.prepare(
    'SELECT day, steps, km, kcal, updated_at FROM steps_sync WHERE device = ?1'
  )
    .bind(deviceId)
    .first();

  if (!row) return json({ sync: null }, 200, origin);
  return json(
    {
      sync: {
        date: row.day,
        steps: Number(row.steps) || 0,
        km: row.km !== null && row.km !== undefined ? Number(row.km) : undefined,
        activeKcal: row.kcal !== null && row.kcal !== undefined ? Number(row.kcal) : undefined,
        updatedAt: Number(row.updated_at) || 0,
      },
    },
    200,
    origin
  );
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    try {
      if (url.pathname === '/unlock' && request.method === 'POST') {
        return await handleUnlock(request, env, origin);
      }
      if (url.pathname === '/analyze' && request.method === 'POST') {
        return await handleAnalyze(request, env, origin);
      }
      if (url.pathname === '/recipe' && request.method === 'POST') {
        return await handleRecipe(request, env, origin);
      }
      if (url.pathname === '/steps' && (request.method === 'GET' || request.method === 'POST')) {
        return await handleSaveSteps(request, url, env, origin);
      }
      if (url.pathname === '/steps/latest' && request.method === 'GET') {
        return await handleLatestSteps(request, env, origin);
      }
      if (url.pathname === '/session' && request.method === 'GET') {
        const deviceId = await verifyToken(env, request);
        return deviceId ? json({ ok: true }, 200, origin) : json({ error: 'locked' }, 401, origin);
      }
      return json({ error: 'not_found' }, 404, origin);
    } catch {
      return json({ error: 'server_error' }, 500, origin);
    }
  },
};

