import {
  MAX_SCORE,
  TIER_META,
  TIER_ORDER,
  type DiveDefinition,
  type DiveHistoryEntry,
  type PackThemeConfig,
  type PlayerProfile,
  type PlayerSettings,
  type RarityTier,
  type RoundResult,
} from '../types/game';

const SETTINGS_KEY = 'krillion.settings.v1';
const PROFILE_KEY = 'krillion.profile.v1';
const HISTORY_LIMIT = 50;
const REJECTED_LIMIT = 200;

export const DEFAULT_SETTINGS: PlayerSettings = {
  soundEnabled: true,
  soundVolume: 0.7,
  lowPowerMode: false,
  colorblindMode: false,
  answerCorrections: true,
  scanlinesEnabled: true,
  selectedBuddy: 'krill',
};

function emptyTierCounts(): Record<RarityTier, number> {
  const counts = {} as Record<RarityTier, number>;
  for (const t of TIER_ORDER) counts[t] = 0;
  return counts;
}

function createEmptyProfile(): PlayerProfile {
  return {
    currentStreak: 0,
    bestStreak: 0,
    lastDailyDate: null,
    completedDailyDates: [],
    bestScore: 0,
    bestDepthMeters: 0,
    totalDives: 0,
    totalScore: 0,
    tierCounts: emptyTierCounts(),
    history: [],
    bestByDiveId: {},
    rejectedLog: [],
  };
}

// -------------------- Safe localStorage --------------------

function getStore(): Storage | null {
  try {
    if (typeof globalThis === 'undefined') return null;
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    return ls ?? null;
  } catch {
    return null;
  }
}

function readJson(key: string): unknown {
  try {
    const raw = getStore()?.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    getStore()?.setItem(key, JSON.stringify(value));
  } catch {
    /* quota / private mode / SSR — ignore */
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

// -------------------- Settings --------------------

export function loadSettings(): PlayerSettings {
  const raw = readJson(SETTINGS_KEY);
  if (!isObject(raw)) return { ...DEFAULT_SETTINGS };
  const merged = { ...DEFAULT_SETTINGS, ...(raw as Partial<PlayerSettings>) };
  const vol = Number(merged.soundVolume);
  merged.soundVolume = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : DEFAULT_SETTINGS.soundVolume;
  return merged;
}

export function saveSettings(settings: PlayerSettings): void {
  writeJson(SETTINGS_KEY, settings);
}

// -------------------- Profile --------------------

export function loadProfile(): PlayerProfile {
  const raw = readJson(PROFILE_KEY);
  const base = createEmptyProfile();
  if (!isObject(raw)) return base;
  const p = raw as Partial<PlayerProfile>;
  return {
    ...base,
    ...p,
    completedDailyDates: Array.isArray(p.completedDailyDates) ? p.completedDailyDates : [],
    tierCounts: { ...base.tierCounts, ...(isObject(p.tierCounts) ? p.tierCounts : {}) },
    history: Array.isArray(p.history) ? p.history.slice(0, HISTORY_LIMIT) : [],
    bestByDiveId: isObject(p.bestByDiveId) ? (p.bestByDiveId as PlayerProfile['bestByDiveId']) : {},
    rejectedLog: Array.isArray(p.rejectedLog) ? p.rejectedLog.slice(-REJECTED_LIMIT) : [],
  };
}

export function saveProfile(profile: PlayerProfile): void {
  writeJson(PROFILE_KEY, profile);
}

export function resetProfile(): PlayerProfile {
  const fresh = createEmptyProfile();
  saveProfile(fresh);
  return fresh;
}

// -------------------- Dive completion --------------------

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function previousDateKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, (m ?? 1) - 1, d ?? 1);
  date.setDate(date.getDate() - 1);
  return toDateKey(date);
}

export function recordDiveCompletion(
  profile: PlayerProfile,
  dive: DiveDefinition,
  results: RoundResult[],
  percentile: number,
): { profile: PlayerProfile; isNewBest: boolean } {
  const now = new Date();
  const score = results.reduce((sum, r) => sum + r.points, 0);
  const depthMeters = results.reduce((sum, r) => sum + r.depthMeters, 0);

  const tierCounts = { ...emptyTierCounts(), ...profile.tierCounts };
  for (const r of results) tierCounts[r.tier] = (tierCounts[r.tier] ?? 0) + 1;

  const prevBest = profile.bestByDiveId[dive.id];
  const isNewBest = !prevBest || score > prevBest.score;
  const bestByDiveId = { ...profile.bestByDiveId };
  if (isNewBest) {
    bestByDiveId[dive.id] = { score, depthMeters, completedAt: now.toISOString() };
  }

  const entry: DiveHistoryEntry = {
    diveId: dive.id,
    diveTitle: dive.title,
    diveNumber: dive.number,
    pack: dive.pack,
    mode: dive.mode,
    score,
    depthMeters,
    maxScore: MAX_SCORE,
    percentile,
    completedAt: now.toISOString(),
    tiers: results.map((r) => r.tier),
  };

  let { currentStreak, bestStreak, lastDailyDate } = profile;
  let completedDailyDates = profile.completedDailyDates;
  if (dive.mode === 'daily') {
    const dateKey = dive.date ?? toDateKey(now);
    if (!completedDailyDates.includes(dateKey)) {
      completedDailyDates = [...completedDailyDates, dateKey];
      if (lastDailyDate === dateKey) {
        // already counted
      } else if (lastDailyDate && lastDailyDate === previousDateKey(dateKey)) {
        currentStreak += 1;
      } else {
        currentStreak = 1;
      }
      lastDailyDate = dateKey;
      bestStreak = Math.max(bestStreak, currentStreak);
    }
  }

  const next: PlayerProfile = {
    ...profile,
    currentStreak,
    bestStreak,
    lastDailyDate,
    completedDailyDates,
    bestScore: Math.max(profile.bestScore, score),
    bestDepthMeters: Math.max(profile.bestDepthMeters, depthMeters),
    totalDives: profile.totalDives + 1,
    totalScore: profile.totalScore + score,
    tierCounts,
    history: [entry, ...profile.history].slice(0, HISTORY_LIMIT),
    bestByDiveId,
  };
  return { profile: next, isNewBest };
}

// -------------------- Share text --------------------

export function formatPackDistance(points: number, packTheme: PackThemeConfig): string {
  const value = points * packTheme.unitMultiplier;
  const text = value.toLocaleString('en-US', { maximumFractionDigits: 1 });
  return `${value > 0 ? packTheme.unitPrefix : ''}${text}${packTheme.unitSuffix}`;
}

export function buildShareText(
  dive: DiveDefinition,
  results: RoundResult[],
  packTheme: PackThemeConfig,
  percentile: number,
): string {
  const score = results.reduce((sum, r) => sum + r.points, 0);
  const tierRow = results.map((r) => TIER_META[r.tier].emoji).join('');
  const krillions = results.filter((r) => r.tier === 'krillion').length;
  const lines = [
    `KRILLION · ${dive.title} #${dive.number}`,
    `${score}/${MAX_SCORE} pts · ${packTheme.depthLabel} ${formatPackDistance(score, packTheme)}`,
    tierRow,
    `Deeper than ${percentile}% of divers${krillions > 0 ? ` · ${krillions}× one in a krillion` : ''}`,
    '100% free · no ads',
  ];
  return lines.join('\n');
}
