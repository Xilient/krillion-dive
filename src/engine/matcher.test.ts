import { describe, expect, it } from 'vitest';
import { BEARING_RANKS, TIER_META, type PromptData, type RoundResult } from '../types/game';
import { computePercentile, evaluateAnswer, getBearingRank, levenshtein, normalizeAnswer } from './matcher';
import { buildShareText, loadProfile, loadSettings, DEFAULT_SETTINGS, recordDiveCompletion } from './storage';
import { OCEAN_PROMPTS } from '../data/promptsOcean';

const byId = (id: string): PromptData => {
  const p = OCEAN_PROMPTS.find((x) => x.id === id);
  if (!p) throw new Error(`missing ${id}`);
  return p;
};

// The themed-pack data is authored by a sibling worker; load lazily so the
// matcher/ocean suites still run if those files are not present yet.
const divesModule = await import('../data/dives').catch(() => null);

describe('normalizeAnswer', () => {
  it('lowercases, strips diacritics, punctuation and articles', () => {
    expect(normalizeAnswer('  The Café  ')).toBe('cafe');
    expect(normalizeAnswer('Carménère')).toBe('carmenere');
    expect(normalizeAnswer('Rock & Roll')).toBe('rock and roll');
    expect(normalizeAnswer('Spider-Man!')).toBe('spider man');
    expect(normalizeAnswer('A Midsummer Night’s Dream')).toBe('midsummer nights dream');
    expect(normalizeAnswer('an apple')).toBe('apple');
    expect(normalizeAnswer('')).toBe('');
  });
  it('keeps C, C++ and C# distinct', () => {
    const set = new Set(['C', 'C++', 'C#'].map(normalizeAnswer));
    expect(set.size).toBe(3);
  });
});

describe('levenshtein', () => {
  it('computes edit distance', () => {
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('same', 'same')).toBe(0);
  });
});

describe('evaluateAnswer', () => {
  const noodles = byId('ocean-01');
  const wine = byId('ocean-03');

  it('matches exact answers without marking a correction', () => {
    const r = evaluateAnswer(noodles, 'ramen');
    expect(r.matched).toBe(true);
    expect(r.canonicalText).toBe('Ramen');
    expect(r.tier).toBe('plankton');
    expect(r.points).toBe(TIER_META.plankton.points);
    expect(r.depthMeters).toBe(TIER_META.plankton.depthMeters);
    expect(r.wasCorrected).toBe(false);
    expect(evaluateAnswer(noodles, 'PAD THAI').wasCorrected).toBe(false);
  });

  it('matches diacritic-free alias and flags the correction', () => {
    const r = evaluateAnswer(wine, 'carmenere');
    expect(r.matched).toBe(true);
    expect(r.canonicalText).toBe('Carménère');
    expect(r.wasCorrected).toBe(true);
  });

  it('matches aliases', () => {
    const r = evaluateAnswer(byId('ocean-02'), 'salep');
    expect(r.canonicalText).toBe('Sahlab');
    expect(r.tier).toBe('krillion');
    expect(r.entry?.lore).toBeTruthy();
    expect(r.wasCorrected).toBe(true);
  });

  it('tolerates simple plurals', () => {
    const r = evaluateAnswer(byId('ocean-14'), 'beagles');
    expect(r.canonicalText).toBe('Beagle');
    expect(r.wasCorrected).toBe(true);
  });

  it('fuzzy-matches typos within the allowed distance', () => {
    const r = evaluateAnswer(wine, 'chardonay');
    expect(r.canonicalText).toBe('Chardonnay');
    expect(r.wasCorrected).toBe(true);
    expect(evaluateAnswer(noodles, 'rammen').canonicalText).toBe('Ramen');
    expect(evaluateAnswer(wine, 'chardonay', false).matched).toBe(false);
  });

  it('never fuzzy-matches strings of 3 chars or fewer', () => {
    expect(evaluateAnswer(noodles, 'phi').matched).toBe(false);
    expect(evaluateAnswer(noodles, 'pho').matched).toBe(true);
  });

  it('rejects wrong and empty answers', () => {
    const r = evaluateAnswer(noodles, 'banjo');
    expect(r.matched).toBe(false);
    expect(r.tier).toBe('miss');
    expect(r.points).toBe(0);
    const e = evaluateAnswer(noodles, '   ');
    expect(e.matched).toBe(false);
    expect(e.canonicalText).toBe('');
  });
});

describe('ranks and percentile', () => {
  it('computePercentile follows the curve', () => {
    expect(computePercentile(0)).toBeLessThanOrEqual(5);
    expect(computePercentile(205)).toBe(50);
    expect(computePercentile(335)).toBeGreaterThanOrEqual(88);
    expect(computePercentile(335)).toBeLessThanOrEqual(90);
    expect(computePercentile(450)).toBe(99);
    expect(computePercentile(700)).toBe(99);
    expect(computePercentile(-50)).toBe(1);
  });
  it('getBearingRank maps every score to a rank', () => {
    expect(getBearingRank(0).id).toBe('plankton');
    expect(getBearingRank(150).id).toBe('plankton');
    expect(getBearingRank(151).id).toBe('schooler');
    expect(getBearingRank(300).id).toBe('rare');
    expect(getBearingRank(400).id).toBe('deep_cut');
    expect(getBearingRank(450).id).toBe('krillion');
    expect(getBearingRank(9999).id).toBe('krillion');
    for (let s = 0; s <= 700; s++) expect(BEARING_RANKS).toContain(getBearingRank(s));
  });
});

function checkPromptQuality(prompts: PromptData[]) {
  for (const p of prompts) {
    expect(p.answers.length, p.id).toBeGreaterThanOrEqual(20);
    expect(new Set(p.answers.map((a) => a.tier)).size, p.id).toBeGreaterThanOrEqual(5);
    const krill = p.answers.filter((a) => a.tier === 'krillion');
    expect(krill.length, p.id).toBeGreaterThanOrEqual(1);
    for (const k of krill) expect(k.lore, `${p.id} ${k.text}`).toBeTruthy();
  }
}

describe('ocean dataset', () => {
  it('has at least 70 prompts with unique ids', () => {
    expect(OCEAN_PROMPTS.length).toBeGreaterThanOrEqual(70);
    expect(new Set(OCEAN_PROMPTS.map((p) => p.id)).size).toBe(OCEAN_PROMPTS.length);
    for (const p of OCEAN_PROMPTS) expect(p.pack).toBe('ocean');
  });
  it('every prompt is rich and well-formed', () => checkPromptQuality(OCEAN_PROMPTS));
  it('has no colliding answer forms inside a prompt', () => {
    for (const p of OCEAN_PROMPTS) {
      const owner = new Map<string, string>();
      for (const a of p.answers) {
        for (const form of [a.text, ...(a.aliases ?? [])]) {
          const n = normalizeAnswer(form);
          const prev = owner.get(n);
          expect(prev === undefined || prev === a.text, `${p.id}: ${form}`).toBe(true);
          owner.set(n, a.text);
        }
      }
    }
  });
  it('every canonical answer matches itself', () => {
    for (const p of OCEAN_PROMPTS) {
      for (const a of p.answers) expect(evaluateAnswer(p, a.text).canonicalText, `${p.id}: ${a.text}`).toBe(a.text);
    }
  });
});

describe.skipIf(!divesModule)('dives registry', () => {
  const d = divesModule!;

  it('pack datasets are large enough and ids unique', () => {
    expect(new Set(d.ALL_PROMPTS.map((p) => p.id)).size).toBe(d.ALL_PROMPTS.length);
    for (const meta of d.ALL_PACK_METAS) {
      const count = d.ALL_PROMPTS.filter((p) => p.pack === meta.id).length;
      expect(count, meta.id).toBeGreaterThanOrEqual(21);
    }
    checkPromptQuality(d.ALL_PROMPTS);
  });

  it('pack metas use the expected diegetic labels', () => {
    expect(d.getPackMeta('ocean').submitLabel).toBe('DIVE');
    expect(d.getPackMeta('movies').unitSuffix).toBe(' blk');
    expect(d.getPackMeta('geography').startCta).toBe('SET SAIL');
    expect(d.ALL_PACK_METAS).toHaveLength(5);
  });

  it('archive has 30 valid dives #131..#160', () => {
    expect(d.ARCHIVE_DIVES.length).toBeGreaterThanOrEqual(30);
    const numbers = d.ARCHIVE_DIVES.map((x) => x.number).sort((a, b) => a - b);
    expect(numbers[0]).toBe(131);
    expect(numbers[numbers.length - 1]).toBe(160);
    for (const dive of d.ARCHIVE_DIVES) {
      expect(dive.promptIds).toHaveLength(7);
      expect(new Set(dive.promptIds).size).toBe(7);
      for (const id of dive.promptIds) expect(OCEAN_PROMPTS.some((p) => p.id === id)).toBe(true);
      expect(d.getDiveById(dive.id)).toBe(dive);
    }
  });

  it('pack dives reference prompts of their own pack', () => {
    for (const [pack, dives] of Object.entries(d.PACK_DIVES)) {
      expect(dives.length, pack).toBeGreaterThanOrEqual(3);
      for (const dive of dives) {
        expect(new Set(dive.promptIds).size).toBe(7);
        for (const id of dive.promptIds) expect(d.PROMPT_MAP[id]?.pack).toBe(pack);
      }
    }
  });

  it('daily dive is anchored and deterministic', () => {
    const day = new Date(2026, 11, 23, 15, 30);
    expect(d.getDailyDiveNumber(day)).toBe(161);
    expect(d.getDailyDiveNumber(new Date(2026, 11, 24, 1))).toBe(162);
    const a = d.getDailyDive(day);
    const b = d.getDailyDive(new Date(2026, 11, 23, 8));
    expect(a).toEqual(b);
    expect(a.number).toBe(161);
    expect(a.date).toBe('2026-12-23');
    expect(a.mode).toBe('daily');
    expect(new Set(a.promptIds).size).toBe(7);
    expect(d.getDiveById(a.id)).toEqual(a);
    expect(d.getDailyDive(new Date(2026, 11, 24)).promptIds).not.toEqual(a.promptIds);
  });

  it('unlimited dive avoids excluded prompts', () => {
    const exclude = OCEAN_PROMPTS.slice(0, 60).map((p) => p.id);
    const dive = d.getUnlimitedDive(exclude);
    expect(dive.mode).toBe('unlimited');
    expect(new Set(dive.promptIds).size).toBe(7);
    for (const id of dive.promptIds) expect(exclude).not.toContain(id);
    expect(d.getDiveById(dive.id)).toBe(dive);
    expect(d.getPufferPrompts().length).toBe(d.ALL_PROMPTS.length);
  });
});

describe('storage', () => {
  const dive = {
    id: 'daily-161',
    number: 161,
    title: 'Daily Dive',
    pack: 'ocean' as const,
    mode: 'daily' as const,
    date: '2026-12-23',
    promptIds: OCEAN_PROMPTS.slice(0, 7).map((p) => p.id),
  };
  const tiers = ['krillion', 'rare', 'miss', 'plankton', 'schooler', 'deep_cut', 'too_clever'] as const;
  const results: RoundResult[] = tiers.map((tier, i) => ({
    roundIndex: i,
    prompt: OCEAN_PROMPTS[i],
    rawInput: 'x',
    canonicalText: 'x',
    wasCorrected: false,
    tier,
    points: TIER_META[tier].points,
    depthMeters: TIER_META[tier].depthMeters,
    timeUsedSeconds: 5,
  }));
  const total = results.reduce((s, r) => s + r.points, 0);
  const ocean = {
    id: 'ocean' as const, name: 'CLASSIC OCEAN', tagline: '', description: '', accentColor: '#000',
    secondaryColor: '#000', bgGradient: ['#000', '#000'] as [string, string], badgeText: '',
    depthLabel: 'DEPTH', unitSuffix: 'm', unitMultiplier: 10, unitPrefix: '-', promptLabel: 'PROMPT',
    submitLabel: 'DIVE', nextLabel: 'DESCEND', finishLabel: 'SURFACE', countdownLabel: '', moveVerb: 'sink',
    startCta: 'BEGIN DESCENT',
  };

  it('loads defaults safely without localStorage', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(loadProfile().totalDives).toBe(0);
  });

  it('recordDiveCompletion updates stats and streaks', () => {
    const base = { ...loadProfile(), currentStreak: 4, bestStreak: 4, lastDailyDate: '2026-12-22' };
    const { profile, isNewBest } = recordDiveCompletion(base, dive, results, 80);
    expect(isNewBest).toBe(true);
    expect(profile.totalDives).toBe(1);
    expect(profile.totalScore).toBe(total);
    expect(profile.bestScore).toBe(total);
    expect(profile.bestDepthMeters).toBe(total * 10);
    expect(profile.tierCounts.krillion).toBe(1);
    expect(profile.tierCounts.miss).toBe(1);
    expect(profile.history[0].diveId).toBe('daily-161');
    expect(profile.history[0].tiers).toEqual([...tiers]);
    expect(profile.bestByDiveId['daily-161'].score).toBe(total);
    expect(profile.currentStreak).toBe(5);
    expect(profile.bestStreak).toBe(5);
    expect(profile.completedDailyDates).toContain('2026-12-23');

    const again = recordDiveCompletion(profile, dive, results.slice(0, 2), 40);
    expect(again.isNewBest).toBe(false);
    expect(again.profile.currentStreak).toBe(5);
    expect(again.profile.history).toHaveLength(2);

    const broken = recordDiveCompletion({ ...base, lastDailyDate: '2026-12-01' }, dive, results, 80);
    expect(broken.profile.currentStreak).toBe(1);
  });

  it('caps history at 50 entries', () => {
    let p = loadProfile();
    for (let i = 0; i < 55; i++) p = recordDiveCompletion(p, { ...dive, mode: 'archive' }, results, 50).profile;
    expect(p.history).toHaveLength(50);
    expect(p.totalDives).toBe(55);
  });

  it('buildShareText produces a clean share block', () => {
    const text = buildShareText(dive, results, ocean, 87);
    expect(text).toContain('KRILLION · Daily Dive #161');
    expect(text).toContain(`${total}/700`);
    expect(text).toContain(`-${(total * 10).toLocaleString('en-US')}m`);
    expect(text).toContain(results.map((r) => TIER_META[r.tier].emoji).join(''));
    expect(text).toContain('87%');
    expect(text).toContain('100% free · no ads');
  });
});
