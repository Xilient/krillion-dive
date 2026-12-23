import {
  BEARING_RANKS,
  MAX_SCORE,
  TIER_META,
  type AnswerEntry,
  type BearingRank,
  type MatchResult,
  type PromptData,
} from '../types/game';

const COMBINING_MARKS = /[̀-ͯ]/g;
const LEADING_ARTICLE = /^(the|a|an) /;

/** Canonical comparison form: lowercase, no diacritics, no punctuation, no leading article. */
export function normalizeAnswer(input: string): string {
  if (!input) return '';
  let s = input
    .toLowerCase()
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ø/g, 'o')
    .replace(/&/g, ' and ')
    .replace(/\+\+/g, ' plus plus ') // C++ stays distinct from C
    .replace(/([a-z])#/g, '$1 sharp') // C#, F#
    .replace(/['’‘`]/g, '') // apostrophes join words ("O'Brien" -> "obrien")
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Strip a leading article, but never reduce the string to nothing.
  const stripped = s.replace(LEADING_ARTICLE, '');
  if (stripped.length > 0) s = stripped;
  return s;
}

/** Iterative two-row DP Levenshtein distance. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

/** Light form used only to decide whether we "corrected" the player: case/whitespace-insensitive. */
function lightForm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Singular/plural stems of an already-normalized string. */
function stems(n: string): string[] {
  const out = [n];
  if (n.length >= 4) {
    if (n.endsWith('es')) out.push(n.slice(0, -2));
    if (n.endsWith('s')) out.push(n.slice(0, -1));
  }
  return out;
}

function maxDistanceFor(len: number): number {
  if (len <= 3) return 0;
  if (len <= 7) return 1;
  return 2;
}

interface Candidate {
  entry: AnswerEntry;
  norm: string;
  isAlias: boolean;
}

function candidatesFor(prompt: PromptData): Candidate[] {
  const out: Candidate[] = [];
  for (const entry of prompt.answers) {
    out.push({ entry, norm: normalizeAnswer(entry.text), isAlias: false });
    for (const alias of entry.aliases ?? []) {
      out.push({ entry, norm: normalizeAnswer(alias), isAlias: true });
    }
  }
  return out.filter((c) => c.norm.length > 0);
}

function miss(rawInput: string): MatchResult {
  return {
    matched: false,
    tier: 'miss',
    points: 0,
    depthMeters: 0,
    rawInput,
    canonicalText: '',
    wasCorrected: false,
  };
}

function hit(entry: AnswerEntry, rawInput: string, corrected: boolean): MatchResult {
  const meta = TIER_META[entry.tier];
  return {
    matched: true,
    entry,
    tier: entry.tier,
    points: meta.points,
    depthMeters: meta.depthMeters,
    rawInput,
    canonicalText: entry.text,
    wasCorrected: corrected || lightForm(rawInput) !== lightForm(entry.text),
  };
}

/** Rank candidates: lower distance, canonical over alias, then higher points. */
function better(
  a: { dist: number; cand: Candidate },
  b: { dist: number; cand: Candidate } | null,
): boolean {
  if (!b) return true;
  if (a.dist !== b.dist) return a.dist < b.dist;
  if (a.cand.isAlias !== b.cand.isAlias) return !a.cand.isAlias;
  return TIER_META[a.cand.entry.tier].points > TIER_META[b.cand.entry.tier].points;
}

export function evaluateAnswer(
  prompt: PromptData,
  rawInput: string,
  allowFuzzy = true,
): MatchResult {
  const input = normalizeAnswer(rawInput ?? '');
  if (!input) return miss(rawInput ?? '');

  const cands = candidatesFor(prompt);

  // 1. Exact normalized match (canonical first, then alias).
  let best: { dist: number; cand: Candidate } | null = null;
  for (const cand of cands) {
    if (cand.norm === input) {
      const scored = { dist: 0, cand };
      if (better(scored, best)) best = scored;
    }
  }
  if (best) return hit(best.cand.entry, rawInput, best.cand.isAlias);

  // 2. Singular/plural tolerant match.
  const inputStems = stems(input);
  for (const cand of cands) {
    const candStems = stems(cand.norm);
    if (inputStems.some((s) => candStems.includes(s))) {
      const scored = { dist: 0, cand };
      if (better(scored, best)) best = scored;
    }
  }
  if (best) return hit(best.cand.entry, rawInput, true);

  // 3. Fuzzy typo tolerance.
  if (!allowFuzzy) return miss(rawInput);
  const limit = maxDistanceFor(input.length);
  if (limit === 0) return miss(rawInput);
  for (const cand of cands) {
    if (cand.norm.length <= 3) continue;
    if (Math.abs(cand.norm.length - input.length) > limit) continue;
    const allowed = Math.min(limit, maxDistanceFor(cand.norm.length));
    let dist = levenshtein(input, cand.norm);
    for (const s of inputStems) dist = Math.min(dist, levenshtein(s, cand.norm));
    if (dist <= allowed) {
      const scored = { dist, cand };
      if (better(scored, best)) best = scored;
    }
  }
  if (best) return hit(best.cand.entry, rawInput, true);
  return miss(rawInput);
}

export function getBearingRank(score: number): BearingRank {
  const s = Math.max(0, Math.min(MAX_SCORE, Math.round(Number.isFinite(score) ? score : 0)));
  const found = BEARING_RANKS.find((r) => s >= r.minScore && s <= r.maxScore);
  if (found) return found;
  let fallback = BEARING_RANKS[0];
  for (const r of BEARING_RANKS) if (s >= r.minScore) fallback = r;
  return fallback;
}

/** Abramowitz–Stegun 7.1.26 erf approximation (|err| < 1.5e-7). */
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-ax * ax);
  return sign * y;
}

function normalCdf(x: number, mean: number, sd: number): number {
  return 0.5 * (1 + erf((x - mean) / (sd * Math.SQRT2)));
}

/** Estimated percentile of divers beaten (1..99). */
export function computePercentile(score: number, maxScore = MAX_SCORE): number {
  const scale = maxScore > 0 ? maxScore / MAX_SCORE : 1;
  const mean = 205 * scale;
  const sd = 105 * scale;
  const s = Number.isFinite(score) ? score : 0;
  const pct = Math.round(normalCdf(s, mean, sd) * 100);
  return Math.max(1, Math.min(99, pct));
}
