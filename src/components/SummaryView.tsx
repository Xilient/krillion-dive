import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import {
  BEARING_RANKS,
  MAX_ROUNDS,
  MAX_SCORE,
  METERS_PER_POINT,
  SCORING_TIERS,
  TIER_META,
} from '../types/game';
import type {
  AnswerEntry,
  PackThemeConfig,
  RarityTier,
  RoundResult,
  SummaryViewProps,
} from '../types/game';
import { SpriteCanvas } from './SceneCanvas';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

/** Converts meters (10 per point) to the pack's diegetic unit string. */
export function formatPackDistance(meters: number, theme: PackThemeConfig): string {
  const points = meters / METERS_PER_POINT;
  const value = points * theme.unitMultiplier;
  const rounded = Math.round(value * 10) / 10;
  const num = rounded.toLocaleString('en-US', {
    maximumFractionDigits: Number.isInteger(rounded) ? 0 : 1,
  });
  const prefix = rounded === 0 ? '' : theme.unitPrefix;
  const sep = theme.unitSuffix.length <= 1 ? '' : ' ';
  return `${prefix}${num}${sep}${theme.unitSuffix}`;
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isPlayerAnswer(entry: AnswerEntry, result: RoundResult): boolean {
  if (result.tier === 'miss') return false;
  const target = norm(result.canonicalText);
  if (!target) return false;
  if (norm(entry.text) === target) return true;
  return (entry.aliases ?? []).some((a) => norm(a) === target);
}

function useCountUp(target: number, durationMs: number, reduced: boolean, delayMs = 0): number {
  const [value, setValue] = useState(reduced ? target : 0);
  useEffect(() => {
    if (reduced) {
      setValue(target);
      return;
    }
    let raf = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now + delayMs;
      const t = Math.min(1, Math.max(0, (now - start) / durationMs));
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(target * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs, reduced, delayMs]);
  return value;
}

// ---------------------------------------------------------------------------
// Bell curve
// ---------------------------------------------------------------------------

const CURVE_MEAN = 205;
const CURVE_SD = 105;
const CURVE_W = 700;
const CURVE_H = 170;
const CURVE_TOP = 22;
const CURVE_BASE = 150;

function gaussian(x: number): number {
  const z = (x - CURVE_MEAN) / CURVE_SD;
  return Math.exp(-0.5 * z * z);
}

function buildCurvePath(): { line: string; area: string } {
  const pts: string[] = [];
  for (let x = 0; x <= CURVE_W; x += 5) {
    const y = CURVE_BASE - gaussian(x) * (CURVE_BASE - CURVE_TOP);
    pts.push(`${x},${y.toFixed(2)}`);
  }
  const line = `M${pts.join(' L')}`;
  const area = `M0,${CURVE_BASE} L${pts.join(' L')} L${CURVE_W},${CURVE_BASE} Z`;
  return { line, area };
}

interface BellCurveProps {
  score: number;
  percentile: number;
  reduced: boolean;
}

const BellCurve: React.FC<BellCurveProps> = ({ score, percentile, reduced }) => {
  const { line, area } = useMemo(buildCurvePath, []);
  const clamped = Math.max(0, Math.min(MAX_SCORE, score));
  const animX = useCountUp(clamped, 1600, reduced, 250);
  const pinY = CURVE_BASE - gaussian(animX) * (CURVE_BASE - CURVE_TOP);
  const animPct = useCountUp(percentile, 1600, reduced, 250);

  return (
    <section className="sv-card sv-curve" aria-labelledby="sv-curve-title">
      <h2 id="sv-curve-title" className="sv-section-title">
        the school
      </h2>
      <svg
        viewBox={`0 0 ${CURVE_W} ${CURVE_H + 16}`}
        className="sv-curve-svg"
        role="img"
        aria-label={`Score distribution. Your score ${score} of ${MAX_SCORE} is better than ${percentile}% of divers.`}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="svCurveFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#0e7490" stopOpacity="0.12" />
          </linearGradient>
          <filter id="svGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id="svCurveClip">
            <rect x="0" y="0" width={animX} height={CURVE_H} />
          </clipPath>
        </defs>
        {[0, 100, 200, 300, 400, 500, 600, 700].map((x) => (
          <g key={x}>
            <line
              x1={x}
              x2={x}
              y1={CURVE_TOP - 8}
              y2={CURVE_BASE}
              stroke="rgba(148,163,184,0.12)"
              strokeDasharray="3 5"
            />
            <text
              x={Math.min(CURVE_W - 14, Math.max(10, x))}
              y={CURVE_BASE + 18}
              fill="rgba(148,163,184,0.7)"
              fontSize="12"
              textAnchor="middle"
              fontFamily="'Space Mono', monospace"
            >
              {x}
            </text>
          </g>
        ))}
        <path d={area} fill="rgba(34,211,238,0.06)" />
        <path d={area} fill="url(#svCurveFill)" clipPath="url(#svCurveClip)" />
        <path
          d={line}
          fill="none"
          stroke="#67e8f9"
          strokeWidth="2.5"
          filter="url(#svGlow)"
          opacity="0.9"
        />
        <line x1="0" x2={CURVE_W} y1={CURVE_BASE} y2={CURVE_BASE} stroke="rgba(148,163,184,0.4)" />
        <g transform={`translate(${animX.toFixed(2)}, 0)`}>
          <g className="sv-pin">
          <line
            x1={0}
            x2={0}
            y1={pinY}
            y2={CURVE_BASE}
            stroke="#ff4d8d"
            strokeWidth="2.5"
            filter="url(#svGlow)"
          />
          <circle cx={0} cy={pinY} r={7} fill="#ff4d8d" filter="url(#svGlow)" />
          <circle cx={0} cy={pinY} r={3} fill="#fff" />
          <g transform={`translate(${animX > CURVE_W - 40 ? -28 : animX < 40 ? 28 : 0}, ${Math.max(14, pinY - 20)})`}>
            <rect x={-22} y={-13} width={44} height={20} rx={4} fill="#ff4d8d" />
            <text
              x={0}
              y={2}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill="#fff"
              fontFamily="'Silkscreen', monospace"
            >
              YOU
            </text>
          </g>
          </g>
        </g>
      </svg>
      <p className="sv-curve-caption">
        BETTER THAN <strong>{Math.round(animPct)}%</strong> OF DIVERS ON THIS DIVE
      </p>
    </section>
  );
};

// ---------------------------------------------------------------------------
// Dive log (hanging-line chart)
// ---------------------------------------------------------------------------

interface DiveLogProps {
  results: RoundResult[];
  theme: PackThemeConfig;
  reduced: boolean;
  openRound: number | null;
  onSelect: (idx: number) => void;
}

const DiveLog: React.FC<DiveLogProps> = ({ results, theme, reduced, openRound, onSelect }) => {
  const lanes = Array.from({ length: MAX_ROUNDS }, (_, i) => results.find((r) => r.roundIndex === i) ?? results[i]);
  const grid = [0, 25, 50, 75, 100];
  return (
    <section className="sv-card sv-log" aria-labelledby="sv-log-title">
      <h2 id="sv-log-title" className="sv-section-title">
        dive log
      </h2>
      <div className="sv-log-chart">
        <div className="sv-log-grid" aria-hidden="true">
          {grid.map((g) => (
            <div key={g} className="sv-log-gridline" style={{ top: `${g}%` }}>
              <span>{formatPackDistance(g * METERS_PER_POINT, theme)}</span>
            </div>
          ))}
        </div>
        <div className="sv-log-lanes">
          {lanes.map((r, i) => {
            const pts = r?.points ?? 0;
            const tier: RarityTier = r?.tier ?? 'miss';
            const meta = TIER_META[tier];
            const label = r
              ? `Round ${i + 1}: ${r.tier === 'miss' ? 'no answer' : r.canonicalText}, ${meta.label}, +${pts} points`
              : `Round ${i + 1}: not played`;
            return (
              <button
                key={i}
                type="button"
                className={`sv-lane ${openRound === i ? 'is-open' : ''}`}
                onClick={() => onSelect(i)}
                aria-label={label}
                aria-expanded={openRound === i}
                aria-controls={`sv-round-${i}`}
                disabled={!r}
              >
                <span className="sv-lane-track" aria-hidden="true">
                  <span
                    className="sv-lane-line"
                    style={{
                      height: `${pts}%`,
                      background: `linear-gradient(${meta.color}33, ${meta.color})`,
                      boxShadow: pts ? `0 0 10px ${meta.glowColor}` : undefined,
                      animationDelay: reduced ? '0ms' : `${300 + i * 140}ms`,
                    }}
                  />
                  <span
                    className="sv-lane-sprite"
                    style={{
                      top: `${pts}%`,
                      animationDelay: reduced ? '0ms' : `${300 + i * 140}ms, ${i * 230}ms`,
                    }}
                  >
                    <SpriteCanvas kind="tier" tier={tier} size={28} animate={!reduced} label={meta.label} />
                  </span>
                </span>
                <span className="sv-lane-num">{i + 1}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="sv-hint">tap a line to open that round in the catch ↓</p>
    </section>
  );
};

// ---------------------------------------------------------------------------
// The catch (accordion)
// ---------------------------------------------------------------------------

interface CatchRoundProps {
  result: RoundResult;
  index: number;
  open: boolean;
  onToggle: () => void;
  registerRef: (el: HTMLElement | null) => void;
  reduced: boolean;
}

const CatchRound: React.FC<CatchRoundProps> = ({ result, index, open, onToggle, registerRef, reduced }) => {
  const [filter, setFilter] = useState('');
  const meta = TIER_META[result.tier];
  const answers = result.prompt.answers;
  const nf = norm(filter);
  const grouped = useMemo(
    () =>
      SCORING_TIERS.map((tier) => ({
        tier,
        entries: answers
          .filter((a) => a.tier === tier)
          .filter((a) => !nf || norm(a.text).includes(nf) || (a.aliases ?? []).some((al) => norm(al).includes(nf)))
          .sort((a, b) => a.text.localeCompare(b.text)),
      })).filter((g) => g.entries.length > 0),
    [answers, nf],
  );

  return (
    <li className={`sv-catch-item ${open ? 'is-open' : ''}`} ref={registerRef} id={`sv-round-${index}`}>
      <h3 className="sv-catch-heading">
        <button
          type="button"
          className="sv-catch-toggle"
          aria-expanded={open}
          aria-controls={`sv-round-panel-${index}`}
          onClick={onToggle}
          style={{ borderLeftColor: meta.color }}
        >
          <span className="sv-catch-num">{index + 1}</span>
          <span className="sv-catch-sprite" aria-hidden="true">
            <SpriteCanvas kind="tier" tier={result.tier} size={30} animate={!reduced && open} />
          </span>
          <span className="sv-catch-main">
            <span className="sv-catch-prompt">{result.prompt.prompt}</span>
            <span className="sv-catch-answer">
              {result.tier === 'miss' ? (
                <em>no answer — the sonar returned silence</em>
              ) : (
                <>
                  <strong>{result.canonicalText}</strong>
                  {result.wasCorrected && result.rawInput && (
                    <span className="sv-catch-raw"> (you typed “{result.rawInput}”)</span>
                  )}
                </>
              )}
            </span>
          </span>
          <span className="sv-catch-points" style={{ color: meta.color }}>
            <span className="sv-catch-tier">{meta.shortLabel}</span>
            <span>+{result.points}</span>
          </span>
          <span className="sv-catch-chevron" aria-hidden="true">
            {open ? '▴' : '▾'}
          </span>
        </button>
      </h3>
      {open && (
        <div className="sv-catch-panel" id={`sv-round-panel-${index}`} role="region" aria-label={`All answers for round ${index + 1}`}>
          {answers.length > 12 && (
            <label className="sv-catch-filter">
              <span className="sv-visually-hidden">Filter answers</span>
              <input
                type="search"
                value={filter}
                placeholder={`filter ${answers.length} answers…`}
                onChange={(e) => setFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && filter) {
                    e.stopPropagation();
                    setFilter('');
                  }
                }}
              />
            </label>
          )}
          <div className="sv-catch-groups">
            {grouped.length === 0 && <p className="sv-hint">no answers match “{filter}”</p>}
            {grouped.map(({ tier, entries }) => {
              const tm = TIER_META[tier];
              return (
                <div key={tier} className="sv-tier-group">
                  <div className="sv-tier-head" style={{ color: tm.color }}>
                    <span className="sv-tier-pts">+{tm.points}</span>
                    <span>{tm.label}</span>
                    <span className="sv-tier-count">{entries.length}</span>
                  </div>
                  <ul className="sv-answer-list">
                    {entries.map((entry) => {
                      const mine = isPlayerAnswer(entry, result);
                      return (
                        <li
                          key={entry.text}
                          className={`sv-answer ${mine ? 'is-mine' : ''} ${entry.lore && tier === 'krillion' ? 'has-lore' : ''}`}
                          style={
                            mine
                              ? { borderColor: tm.color, boxShadow: `0 0 0 1px ${tm.color}, 0 0 14px ${tm.glowColor}` }
                              : undefined
                          }
                        >
                          <span className="sv-answer-text">
                            {entry.text}
                            {mine && <span className="sv-you-badge">YOU</span>}
                          </span>
                          {tier === 'krillion' && entry.lore && <span className="sv-answer-lore">{entry.lore}</span>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </li>
  );
};

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export const SummaryView: React.FC<SummaryViewProps> = ({
  session,
  packTheme,
  buddyId,
  percentile,
  rank,
  isNewBest,
  onPlayAgain,
  onNextDive,
  onBackHome,
  onOpenPacks,
  onCopyShare,
}) => {
  const reduced = usePrefersReducedMotion();
  const score = session.totalScore;
  const animScore = useCountUp(score, 1500, reduced);
  const animDepth = useCountUp(session.totalDepthMeters, 1500, reduced);
  const results = useMemo(
    () => [...session.results].sort((a, b) => a.roundIndex - b.roundIndex),
    [session.results],
  );

  const [openRound, setOpenRound] = useState<number | null>(null);
  const roundRefs = useRef<(HTMLElement | null)[]>([]);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    return () => window.clearTimeout(toastTimer.current);
  }, []);

  const toggleRound = useCallback((idx: number) => {
    setOpenRound((cur) => (cur === idx ? null : idx));
  }, []);

  const selectFromLog = useCallback(
    (idx: number) => {
      setOpenRound((cur) => (cur === idx ? null : idx));
      window.requestAnimationFrame(() => {
        roundRefs.current[idx]?.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'start',
        });
      });
    },
    [reduced],
  );

  const handleCopy = useCallback(async () => {
    let ok = false;
    try {
      ok = await onCopyShare();
    } catch {
      ok = false;
    }
    setToast({ text: ok ? 'Copied to clipboard!' : 'Copy failed — try again', ok });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, [onCopyShare]);

  const diveLabel =
    session.dive.mode === 'daily' || session.dive.mode === 'archive'
      ? `DIVE #${session.dive.number} COMPLETE`
      : `${packTheme.badgeText || packTheme.name.toUpperCase()} #${session.dive.number} COMPLETE`;

  return (
    <main className="sv-root" aria-labelledby="sv-title">
      <style>{SUMMARY_CSS}</style>
      <header className="sv-topbar">
        <span className="sv-logo" aria-hidden="true">
          KRILLION
        </span>
        <span className="sv-dive-label">{diveLabel}</span>
        {isNewBest && <span className="sv-newbest">★ NEW BEST</span>}
      </header>

      <section className="sv-card sv-hero" style={{ ['--rank-color' as string]: rank.color }}>
        <div className="sv-hero-text">
          <h1 id="sv-title" className="sv-dive-title" ref={headingRef} tabIndex={-1}>
            {session.dive.title}
          </h1>
          {session.dive.subtitle && <p className="sv-dive-sub">{session.dive.subtitle}</p>}
          <p className="sv-score" aria-label={`Score ${score} out of ${MAX_SCORE}`}>
            <span className="sv-score-num">{Math.round(animScore)}</span>
            <span className="sv-score-max">/ {MAX_SCORE}</span>
          </p>
          <p className="sv-depth">
            <span className="sv-depth-label">{packTheme.depthLabel}</span>{' '}
            <span className="sv-depth-val">{formatPackDistance(Math.round(animDepth), packTheme)}</span>
          </p>
          <p className="sv-rank" style={{ color: rank.color }}>
            {rank.title}
          </p>
        </div>
        <div className="sv-hero-buddy" aria-hidden="true">
          <SpriteCanvas kind="buddy" buddyId={buddyId} size={64} animate={!reduced} />
        </div>
      </section>

      <div className="sv-actions" role="group" aria-label="What next">
        <button type="button" className="sv-btn sv-btn-primary" onClick={onNextDive}>
          NEXT DIVE ∞
        </button>
        <button type="button" className="sv-btn" onClick={onPlayAgain}>
          PLAY THIS ONE AGAIN ↺
        </button>
        <button type="button" className="sv-btn" onClick={handleCopy}>
          COPY RESULT
        </button>
        <button type="button" className="sv-btn" onClick={onOpenPacks}>
          THEMED PACKS
        </button>
        <button type="button" className="sv-btn sv-btn-ghost" onClick={onBackHome}>
          HOME
        </button>
        <span className="sv-toast-slot" role="status" aria-live="polite">
          {toast && <span className={`sv-toast ${toast.ok ? '' : 'is-error'}`}>{toast.text}</span>}
        </span>
      </div>

      <BellCurve score={score} percentile={percentile} reduced={reduced} />

      <DiveLog results={results} theme={packTheme} reduced={reduced} openRound={openRound} onSelect={selectFromLog} />

      <section className="sv-card sv-bearing" aria-labelledby="sv-bearing-title">
        <h2 id="sv-bearing-title" className="sv-section-title">
          the bearing
        </h2>
        <ol className="sv-bearing-list">
          {BEARING_RANKS.map((b) => {
            const mine = b.id === rank.id;
            return (
              <li
                key={b.id}
                className={`sv-bearing-row ${mine ? 'is-mine' : ''}`}
                style={mine ? { borderColor: b.color, boxShadow: `0 0 18px ${b.color}55` } : undefined}
                aria-current={mine ? 'true' : undefined}
              >
                <span className="sv-bearing-icon" aria-hidden="true">
                  <SpriteCanvas kind="tier" tier={b.iconTier} size={28} animate={!reduced && mine} />
                </span>
                <span className="sv-bearing-range">
                  {b.minScore}–{b.maxScore}
                </span>
                <span className="sv-bearing-desc">
                  <strong style={{ color: b.color }}>{b.title}</strong>
                  <span>{b.description}</span>
                </span>
                {mine && <span className="sv-you-badge">YOU</span>}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="sv-card sv-catch" aria-labelledby="sv-catch-title">
        <h2 id="sv-catch-title" className="sv-section-title">
          the catch
        </h2>
        <ol className="sv-catch-list">
          {results.map((r, i) => (
            <CatchRound
              key={`${r.prompt.id}-${i}`}
              result={r}
              index={i}
              open={openRound === i}
              onToggle={() => toggleRound(i)}
              registerRef={(el) => {
                roundRefs.current[i] = el;
              }}
              reduced={reduced}
            />
          ))}
        </ol>
      </section>

      <div className="sv-actions sv-actions-bottom">
        <button type="button" className="sv-btn sv-btn-primary" onClick={onNextDive}>
          NEXT DIVE ∞
        </button>
        <button type="button" className="sv-btn" onClick={onOpenPacks}>
          EXPLORE PACKS
        </button>
        <button type="button" className="sv-btn sv-btn-ghost" onClick={onBackHome}>
          HOME
        </button>
      </div>
    </main>
  );
};

export default SummaryView;

// ---------------------------------------------------------------------------
// Scoped styles (self-contained so the view renders richly regardless of theme)
// ---------------------------------------------------------------------------

const SUMMARY_CSS = `
.sv-root{position:relative;z-index:2;max-width:880px;margin:0 auto;padding:16px 16px 64px;display:flex;flex-direction:column;gap:16px;color:#e2e8f0;font-family:'Space Mono','JetBrains Mono',monospace}
.sv-topbar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:6px 2px}
.sv-logo{font-family:'Silkscreen',monospace;font-size:14px;letter-spacing:.2em;color:#ff4d6d;opacity:.85;text-shadow:0 0 10px rgba(255,77,109,.5)}
.sv-dive-label{font-family:'Silkscreen',monospace;font-size:13px;letter-spacing:.12em;color:#94a3b8}
.sv-newbest{margin-left:auto;font-family:'Silkscreen',monospace;font-size:12px;padding:4px 10px;border-radius:999px;background:linear-gradient(90deg,#fbbf24,#f59e0b);color:#1c1300;box-shadow:0 0 16px rgba(251,191,36,.6);animation:svPop .6s cubic-bezier(.2,1.6,.4,1) both}
.sv-card{background:rgba(8,16,32,.72);border:1px solid rgba(56,189,248,.18);border-radius:14px;padding:16px;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 10px 30px rgba(0,0,0,.35);animation:svRise .6s ease both}
.sv-section-title{margin:0 0 10px;font-family:'Silkscreen',monospace;font-size:13px;letter-spacing:.18em;text-transform:uppercase;color:#7dd3fc;font-weight:400}
.sv-hero{display:flex;align-items:center;justify-content:space-between;gap:16px;border-color:color-mix(in srgb,var(--rank-color) 40%,transparent)}
.sv-dive-title{margin:0;font-family:'Silkscreen',monospace;font-size:clamp(16px,3.4vw,22px);font-weight:400;color:#f1f5f9;outline:none}
.sv-dive-sub{margin:2px 0 0;color:#94a3b8;font-size:13px}
.sv-score{margin:10px 0 0;display:flex;align-items:baseline;gap:8px}
.sv-score-num{font-family:'Silkscreen',monospace;font-size:clamp(48px,11vw,84px);line-height:1;color:#fff;text-shadow:0 0 18px rgba(103,232,249,.55),0 0 2px #fff;font-variant-numeric:tabular-nums}
.sv-score-max{font-family:'Silkscreen',monospace;font-size:18px;color:#64748b}
.sv-depth{margin:6px 0 0;font-size:15px}
.sv-depth-label{color:#64748b;letter-spacing:.14em;font-size:12px}
.sv-depth-val{color:#67e8f9;font-weight:700;font-variant-numeric:tabular-nums}
.sv-rank{margin:8px 0 0;font-family:'Silkscreen',monospace;font-size:clamp(18px,4vw,26px);text-shadow:0 0 14px currentColor;animation:svPop .7s .9s cubic-bezier(.2,1.6,.4,1) both}
.sv-hero-buddy{flex:0 0 auto;padding:12px;animation:svSwim 3.2s ease-in-out infinite}
.sv-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.sv-btn{font-family:'Silkscreen',monospace;font-size:13px;letter-spacing:.06em;padding:11px 16px;border-radius:10px;border:1px solid rgba(125,211,252,.35);background:rgba(15,23,42,.8);color:#e0f2fe;cursor:pointer;transition:transform .15s ease,background .15s ease,box-shadow .15s ease}
.sv-btn:hover{background:rgba(30,41,59,.95);transform:translateY(-1px)}
.sv-btn:focus-visible,.sv-lane:focus-visible,.sv-catch-toggle:focus-visible{outline:2px solid #fbbf24;outline-offset:2px}
.sv-btn-primary{background:linear-gradient(90deg,#ff4d6d,#f43f5e);border-color:#ff85a2;color:#fff;box-shadow:0 0 18px rgba(255,77,109,.45)}
.sv-btn-primary:hover{background:linear-gradient(90deg,#ff5c7a,#fb5070)}
.sv-btn-ghost{background:transparent}
.sv-toast-slot{min-height:1em}
.sv-toast{display:inline-block;padding:6px 12px;border-radius:8px;background:rgba(16,185,129,.18);border:1px solid #34d399;color:#a7f3d0;font-size:12px;animation:svPop .35s ease both}
.sv-toast.is-error{background:rgba(244,63,94,.18);border-color:#fb7185;color:#fecdd3}
.sv-curve-svg{width:100%;height:auto;display:block;overflow:visible}
.sv-pin{animation:svDrop .7s .1s cubic-bezier(.2,1.5,.4,1) both}
.sv-curve-caption{margin:8px 0 0;text-align:center;font-family:'Silkscreen',monospace;font-size:13px;letter-spacing:.08em;color:#cbd5e1}
.sv-curve-caption strong{color:#ff4d8d;font-size:16px;text-shadow:0 0 10px rgba(255,77,141,.6)}
.sv-log-chart{position:relative;height:230px;margin:6px 0 0 56px}
.sv-log-grid{position:absolute;inset:0 0 28px 0;pointer-events:none}
.sv-log-gridline{position:absolute;left:0;right:0;border-top:1px dashed rgba(148,163,184,.2)}
.sv-log-gridline span{position:absolute;right:calc(100% + 6px);top:-8px;font-size:11px;color:#64748b;white-space:nowrap}
.sv-log-lanes{position:absolute;inset:0;display:grid;grid-template-columns:repeat(${MAX_ROUNDS},1fr)}
.sv-lane{position:relative;display:flex;flex-direction:column;align-items:center;background:transparent;border:none;border-radius:8px;color:inherit;cursor:pointer;padding:0;font:inherit;transition:background .2s ease}
.sv-lane:hover,.sv-lane.is-open{background:rgba(56,189,248,.07)}
.sv-lane:disabled{cursor:default;opacity:.4}
.sv-lane-track{position:relative;flex:1;width:100%;margin-bottom:28px}
.sv-lane-line{position:absolute;top:0;left:50%;width:2px;transform:translateX(-50%) scaleY(0);transform-origin:top;border-radius:2px;animation:svDescend 1s cubic-bezier(.3,.8,.3,1) forwards}
.sv-lane-sprite{position:absolute;left:50%;transform:translate(-50%,-50%);opacity:0;animation:svAppear .5s ease forwards,svSway 3s ease-in-out infinite}
.sv-lane-num{position:absolute;bottom:4px;font-family:'Silkscreen',monospace;font-size:13px;color:#94a3b8}
.sv-lane.is-open .sv-lane-num{color:#fbbf24}
.sv-hint{margin:6px 0 0;font-size:11px;color:#64748b;text-align:center}
.sv-bearing-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.sv-bearing-row{display:grid;grid-template-columns:36px 76px 1fr auto;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;border:1px solid rgba(148,163,184,.12);background:rgba(15,23,42,.45);opacity:.72;transition:opacity .2s}
.sv-bearing-row.is-mine{opacity:1;background:rgba(15,23,42,.9);transform:scale(1.015)}
.sv-bearing-range{font-family:'Silkscreen',monospace;font-size:12px;color:#94a3b8}
.sv-bearing-desc{display:flex;flex-direction:column;font-size:12px;color:#cbd5e1}
.sv-bearing-desc strong{font-family:'Silkscreen',monospace;font-weight:400;font-size:13px}
.sv-you-badge{display:inline-block;margin-left:8px;padding:1px 7px;border-radius:5px;background:#ff4d8d;color:#fff;font-family:'Silkscreen',monospace;font-size:10px;letter-spacing:.08em;box-shadow:0 0 10px rgba(255,77,141,.7);vertical-align:middle}
.sv-catch-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.sv-catch-item{scroll-margin-top:16px;border-radius:10px;background:rgba(15,23,42,.55);border:1px solid rgba(148,163,184,.12);overflow:hidden}
.sv-catch-item.is-open{border-color:rgba(125,211,252,.35)}
.sv-catch-heading{margin:0;font:inherit}
.sv-catch-toggle{width:100%;display:grid;grid-template-columns:24px 34px 1fr auto 16px;align-items:center;gap:10px;padding:10px 12px;background:transparent;border:none;border-left:3px solid transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.sv-catch-toggle:hover{background:rgba(56,189,248,.06)}
.sv-catch-num{font-family:'Silkscreen',monospace;color:#64748b}
.sv-catch-main{display:flex;flex-direction:column;min-width:0}
.sv-catch-prompt{font-size:12px;color:#94a3b8}
.sv-catch-answer{font-size:14px;color:#f1f5f9;overflow-wrap:anywhere}
.sv-catch-answer em{color:#64748b}
.sv-catch-raw{font-size:11px;color:#64748b}
.sv-catch-points{display:flex;flex-direction:column;align-items:flex-end;font-family:'Silkscreen',monospace;font-size:14px}
.sv-catch-tier{font-size:10px;opacity:.85}
.sv-catch-chevron{color:#64748b}
.sv-catch-panel{padding:4px 12px 14px;animation:svOpen .3s ease both}
.sv-catch-filter input{width:100%;box-sizing:border-box;margin:4px 0 10px;padding:8px 10px;border-radius:8px;border:1px solid rgba(125,211,252,.3);background:rgba(2,6,23,.7);color:#e2e8f0;font:inherit;font-size:13px}
.sv-catch-groups{max-height:420px;overflow:auto;padding-right:4px;display:flex;flex-direction:column;gap:10px}
.sv-tier-head{display:flex;align-items:center;gap:8px;font-family:'Silkscreen',monospace;font-size:12px;margin-bottom:6px}
.sv-tier-pts{min-width:40px}
.sv-tier-count{margin-left:auto;color:#64748b;font-size:11px}
.sv-answer-list{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}
.sv-answer{display:flex;flex-direction:column;padding:5px 9px;border-radius:7px;border:1px solid rgba(148,163,184,.18);background:rgba(2,6,23,.5);font-size:13px}
.sv-answer.has-lore{flex-basis:100%}
.sv-answer.is-mine{background:rgba(255,77,141,.08)}
.sv-answer-lore{margin-top:3px;font-size:11px;color:#fcd34d;opacity:.85;font-style:italic}
.sv-visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sv-actions-bottom{justify-content:center}
@keyframes svRise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes svPop{0%{opacity:0;transform:scale(.6)}100%{opacity:1;transform:scale(1)}}
@keyframes svSwim{0%,100%{transform:translate(0,0) rotate(-2deg)}50%{transform:translate(6px,-6px) rotate(2deg)}}
@keyframes svDescend{to{transform:translateX(-50%) scaleY(1)}}
@keyframes svAppear{to{opacity:1}}
@keyframes svSway{0%,100%{margin-left:-3px}50%{margin-left:3px}}
@keyframes svDrop{0%{opacity:0;transform:translateY(-40px)}100%{opacity:1;transform:translateY(0)}}
@keyframes svOpen{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
@media (max-width:560px){
  .sv-hero{flex-direction:column-reverse;align-items:flex-start}
  .sv-bearing-row{grid-template-columns:32px 64px 1fr}
  .sv-bearing-row .sv-you-badge{grid-column:3;justify-self:start;margin-left:0}
  .sv-log-chart{margin-left:48px;height:200px}
  .sv-btn{flex:1 1 calc(50% - 10px)}
}
@media (prefers-reduced-motion:reduce){
  .sv-root *,.sv-root *::before,.sv-root *::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important}
  .sv-hero-buddy,.sv-lane-sprite{animation:none!important;opacity:1}
  .sv-lane-line{transform:translateX(-50%) scaleY(1)}
}
`;
