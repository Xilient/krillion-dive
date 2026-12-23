import { MAX_ROUNDS, type DiveDefinition, type PackId, type PackThemeConfig, type PromptData } from '../types/game';
import { OCEAN_PROMPTS } from './promptsOcean';
import {
  GEOGRAPHY_PROMPTS,
  MOVIES_PROMPTS,
  PACK_PROMPTS,
  SPORTS_PROMPTS,
  WORDS_PROMPTS,
} from './promptsPacks';

// -------------------- Prompt registry --------------------

export const ALL_PROMPTS: PromptData[] = [...OCEAN_PROMPTS, ...PACK_PROMPTS];

export const PROMPT_MAP: Record<string, PromptData> = Object.fromEntries(
  ALL_PROMPTS.map((p) => [p.id, p]),
);

const PROMPTS_BY_PACK: Record<PackId, PromptData[]> = {
  ocean: OCEAN_PROMPTS,
  movies: MOVIES_PROMPTS,
  words: WORDS_PROMPTS,
  sports: SPORTS_PROMPTS,
  geography: GEOGRAPHY_PROMPTS,
};

// -------------------- Pack themes --------------------

export const ALL_PACK_METAS: PackThemeConfig[] = [
  {
    id: 'ocean',
    name: 'CLASSIC OCEAN',
    tagline: 'The original descent.',
    description: 'Seven prompts. Twenty-five seconds each. The rarer your answer, the deeper you sink.',
    accentColor: '#38bdf8',
    secondaryColor: '#fbbf24',
    bgGradient: ['#020b1a', '#06223f'],
    badgeText: 'CLASSIC',
    depthLabel: 'DEPTH',
    unitSuffix: 'm',
    unitMultiplier: 10,
    unitPrefix: '-',
    promptLabel: 'PROMPT',
    submitLabel: 'DIVE',
    nextLabel: 'DESCEND',
    finishLabel: 'SURFACE',
    countdownLabel: 'descending · the clock starts in',
    moveVerb: 'sink',
    startCta: 'BEGIN DESCENT',
  },
  {
    id: 'movies',
    name: 'AT THE MOVIES',
    tagline: 'Lights, camera, obscurity.',
    description: 'Film, TV, and pop-culture prompts. Every rare pick drives you further down the boulevard.',
    accentColor: '#fbbf24',
    secondaryColor: '#ff4d6d',
    bgGradient: ['#140b29', '#2b1240'],
    badgeText: 'FILM',
    depthLabel: 'BLOCK',
    unitSuffix: ' blk',
    unitMultiplier: 0.1,
    unitPrefix: '',
    promptLabel: 'SCENE',
    submitLabel: 'ACTION',
    nextLabel: 'DRIVE ON',
    finishLabel: 'WRAP IT',
    countdownLabel: 'quiet on set · rolling in',
    moveVerb: 'drive',
    startCta: 'TAKE THE DRIVE',
  },
  {
    id: 'words',
    name: 'WORDS & LANGUAGE',
    tagline: 'Turn the page on the obvious.',
    description: 'Wordplay, vocabulary, and linguistics. Obscure words fill more pages of your notebook.',
    accentColor: '#f59e0b',
    secondaryColor: '#60a5fa',
    bgGradient: ['#16120c', '#261e14'],
    badgeText: 'WORDS',
    depthLabel: 'PAGE',
    unitSuffix: ' pg',
    unitMultiplier: 0.1,
    unitPrefix: '',
    promptLabel: 'CHAPTER',
    submitLabel: 'INSCRIBE',
    nextLabel: 'TURN PAGE',
    finishLabel: 'CLOSE BOOK',
    countdownLabel: 'turning the page · ready in',
    moveVerb: 'turn',
    startCta: 'OPEN NOTEBOOK',
  },
  {
    id: 'sports',
    name: 'SPORTS',
    tagline: 'Every deep cut gains yardage.',
    description: 'Athletes, teams, and games from every field. Rare answers march you downfield.',
    accentColor: '#34d399',
    secondaryColor: '#38bdf8',
    bgGradient: ['#061a16', '#0c2b22'],
    badgeText: 'SPORTS',
    depthLabel: 'YARD',
    unitSuffix: ' yd',
    unitMultiplier: 1,
    unitPrefix: '',
    promptLabel: 'PLAY',
    submitLabel: 'SNAP',
    nextLabel: 'NEXT PLAY',
    finishLabel: 'FINAL',
    countdownLabel: 'on the whistle · kickoff in',
    moveVerb: 'gain',
    startCta: 'KICK OFF',
  },
  {
    id: 'geography',
    name: 'GEOGRAPHY',
    tagline: 'Chart a course off the map.',
    description: 'Places, peoples, and landmarks. The more remote your answer, the farther you sail.',
    accentColor: '#2dd4bf',
    secondaryColor: '#818cf8',
    bgGradient: ['#071525', '#10293d'],
    badgeText: 'GEO',
    depthLabel: 'KM',
    unitSuffix: ' km',
    unitMultiplier: 1,
    unitPrefix: '',
    promptLabel: 'STAGE',
    submitLabel: 'LAUNCH',
    nextLabel: 'CHART ON',
    finishLabel: 'ARRIVE',
    countdownLabel: 'setting course · depart in',
    moveVerb: 'chart',
    startCta: 'SET SAIL',
  },
];

export function getPackMeta(pack: PackId): PackThemeConfig {
  return ALL_PACK_METAS.find((m) => m.id === pack) ?? ALL_PACK_METAS[0];
}

// -------------------- Seeded randomness --------------------

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickIds(pool: readonly PromptData[], count: number, rand: () => number): string[] {
  return shuffled(pool, rand)
    .slice(0, Math.min(count, pool.length))
    .map((p) => p.id);
}

// -------------------- Dates --------------------

const DAILY_ANCHOR_NUMBER = 161;
const DAILY_ANCHOR_UTC = Date.UTC(2026, 11, 23); // 2026-12-23
const DAY_MS = 86_400_000;

function localDayUtc(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function dateKeyForNumber(n: number): string {
  return new Date(DAILY_ANCHOR_UTC + (n - DAILY_ANCHOR_NUMBER) * DAY_MS).toISOString().slice(0, 10);
}

export function getDailyDiveNumber(date: Date = new Date()): number {
  return DAILY_ANCHOR_NUMBER + Math.round((localDayUtc(date) - DAILY_ANCHOR_UTC) / DAY_MS);
}

// -------------------- Archive (#131..#160) --------------------

const ARCHIVE_SUBTITLES = [
  'Sunlit Shallows', 'Kelp Cathedral', 'The Thermocline', 'Coral Labyrinth', 'Twilight Zone',
  'Whale Fall', 'Brine Pool', 'The Midnight Shelf', 'Siphonophore Drift', 'Hydrothermal Garden',
  'Lantern Reef', 'Abyssal Plain', 'Black Smoker', 'Squid Ink Canyon', 'The Hadal Gate',
  'Mariana Whisper', 'Seamount Spiral', 'Gulper’s Gullet', 'The Cold Seep', 'Bioluminous Bloom',
  'Anglerfish Alley', 'Sponge Grounds', 'Leviathan Trench', 'Marine Snowfall', 'The Abyss Stares Back',
  'Pressure Point', 'Isopod Lounge', 'Vent Chimney', 'Deep Scattering Layer', 'Challenger Deep',
];

const ARCHIVE_FIRST = 131;
const ARCHIVE_COUNT = 30;

function buildArchiveDives(): DiveDefinition[] {
  // Concatenate seeded shuffles of the full ocean pool so every prompt is used
  // evenly. When the pool size is a multiple of 7, chunks never straddle shuffles.
  const sequence: string[] = [];
  let pass = 0;
  while (sequence.length < ARCHIVE_COUNT * MAX_ROUNDS) {
    sequence.push(...pickIds(OCEAN_PROMPTS, OCEAN_PROMPTS.length, mulberry32(hashString(`archive-pass-${pass++}`))));
  }
  const dives: DiveDefinition[] = [];
  let cursor = 0;
  for (let i = 0; i < ARCHIVE_COUNT; i++) {
    const ids: string[] = [];
    while (ids.length < MAX_ROUNDS && cursor < sequence.length) {
      const id = sequence[cursor++];
      if (!ids.includes(id)) ids.push(id);
    }
    const number = ARCHIVE_FIRST + i;
    dives.push({
      id: `archive-${number}`,
      number,
      title: 'Archive Dive',
      subtitle: ARCHIVE_SUBTITLES[i % ARCHIVE_SUBTITLES.length],
      pack: 'ocean',
      mode: 'archive',
      date: dateKeyForNumber(number),
      promptIds: ids,
    });
  }
  return dives.reverse(); // newest first
}

export const ARCHIVE_DIVES: DiveDefinition[] = buildArchiveDives();

// -------------------- Themed packs --------------------

const PACK_DIVE_SUBTITLES: Record<Exclude<PackId, 'ocean'>, string[]> = {
  movies: ['Opening Night', 'Director’s Cut', 'Midnight Matinee'],
  words: ['First Draft', 'Marginalia', 'The Lost Lexicon'],
  sports: ['Season Opener', 'Overtime', 'Championship Drive'],
  geography: ['Coastal Route', 'Uncharted Interior', 'Edge of the Map'],
};

function buildPackDives(pack: Exclude<PackId, 'ocean'>): DiveDefinition[] {
  const pool = PROMPTS_BY_PACK[pack];
  const meta = getPackMeta(pack);
  const order = shuffled(pool, mulberry32(hashString(`pack-${pack}`)));
  return PACK_DIVE_SUBTITLES[pack].map((subtitle, i) => {
    const ids: string[] = [];
    for (let k = 0; ids.length < MAX_ROUNDS && k < order.length; k++) {
      const id = order[(i * MAX_ROUNDS + k) % order.length].id;
      if (!ids.includes(id)) ids.push(id);
    }
    return {
      id: `pack-${pack}-${i + 1}`,
      number: i + 1,
      title: meta.name,
      subtitle,
      pack,
      mode: 'pack',
      promptIds: ids,
      accentColor: meta.accentColor,
    };
  });
}

export const PACK_DIVES: Record<PackId, DiveDefinition[]> = {
  ocean: ARCHIVE_DIVES.slice(0, 10),
  movies: buildPackDives('movies'),
  words: buildPackDives('words'),
  sports: buildPackDives('sports'),
  geography: buildPackDives('geography'),
};

// -------------------- Daily / Unlimited / Party --------------------

function buildDailyDive(number: number): DiveDefinition {
  return {
    id: `daily-${number}`,
    number,
    title: 'Daily Dive',
    pack: 'ocean',
    mode: 'daily',
    date: dateKeyForNumber(number),
    promptIds: pickIds(OCEAN_PROMPTS, MAX_ROUNDS, mulberry32(hashString(`daily-${number}`))),
  };
}

export function getDailyDive(date: Date = new Date()): DiveDefinition {
  return buildDailyDive(getDailyDiveNumber(date));
}

const unlimitedCache = new Map<string, DiveDefinition>();
let unlimitedCounter = 0;

export function getUnlimitedDive(excludeIds: string[] = []): DiveDefinition {
  const exclude = new Set(excludeIds);
  const fresh = OCEAN_PROMPTS.filter((p) => !exclude.has(p.id));
  const pool = fresh.length >= MAX_ROUNDS ? fresh : OCEAN_PROMPTS;
  unlimitedCounter += 1;
  const dive: DiveDefinition = {
    id: `unlimited-${Date.now().toString(36)}-${unlimitedCounter}`,
    number: unlimitedCounter,
    title: 'Unlimited Dive',
    pack: 'ocean',
    mode: 'unlimited',
    promptIds: pickIds(pool, MAX_ROUNDS, Math.random),
  };
  unlimitedCache.set(dive.id, dive);
  return dive;
}

export function getPufferPrompts(): PromptData[] {
  return shuffled(ALL_PROMPTS, Math.random);
}

export function getDiveById(id: string): DiveDefinition | undefined {
  const archived = ARCHIVE_DIVES.find((d) => d.id === id);
  if (archived) return archived;
  for (const dives of Object.values(PACK_DIVES)) {
    const found = dives.find((d) => d.id === id);
    if (found) return found;
  }
  const daily = /^daily-(\d+)$/.exec(id);
  if (daily) return buildDailyDive(Number(daily[1]));
  return unlimitedCache.get(id);
}
