import { useEffect, useId, useRef } from 'react';
import type React from 'react';
import {
  ROUND_TIME_SECONDS,
  TIER_META,
  type DiveHudProps,
  type PackThemeConfig,
  type RoundResult,
} from '../types/game';
import { SpriteCanvas } from './SceneCanvas';
import { PixelIcon, formatDistance, isLowPowerDocument } from './Modals';

const VERTICAL_PACKS = new Set<PackThemeConfig['id']>(['ocean']);

function gerund(verb: string): string {
  const v = verb.trim().toUpperCase();
  if (/[^E]E$/.test(v)) return `${v.slice(0, -1)}ING`;
  return `${v}ING`;
}

/* ------------------------------------------------------------ sonar timer -- */
const SONAR_R = 27;
const SONAR_C = 2 * Math.PI * SONAR_R;

const SonarTimer: React.FC<{ timeRemaining: number; total: number }> = ({ timeRemaining, total }) => {
  const t = Math.max(0, Math.min(total, timeRemaining));
  const frac = total > 0 ? t / total : 0;
  const secs = Math.ceil(t);
  const level = t <= 5 ? 'is-danger' : t <= 10 ? 'is-warn' : '';
  return (
    <div className={`sonar-timer ${level}`} role="timer" aria-label={`${secs} seconds left`}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle className="sonar-ring-bg" cx="32" cy="32" r="30" />
        <g className="sonar-ticks">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <line
                key={i}
                x1={32 + Math.sin(a) * 30}
                y1={32 - Math.cos(a) * 30}
                x2={32 + Math.sin(a) * (i % 3 === 0 ? 25 : 27.5)}
                y2={32 - Math.cos(a) * (i % 3 === 0 ? 25 : 27.5)}
              />
            );
          })}
        </g>
        <circle className="sonar-grid" cx="32" cy="32" r="11" />
        <circle className="sonar-grid" cx="32" cy="32" r="19" />
        <g className="sonar-sweep">
          <path d="M32 32 L32 8 A24 24 0 0 1 49 15 Z" />
          <line x1="32" y1="32" x2="32" y2="8" />
        </g>
        <circle
          className="sonar-arc"
          cx="32"
          cy="32"
          r={SONAR_R}
          strokeDasharray={SONAR_C}
          strokeDashoffset={SONAR_C * (1 - frac)}
          transform="rotate(-90 32 32)"
        />
      </svg>
      <span className="sonar-value" aria-hidden="true">
        {secs}
      </span>
    </div>
  );
};

/* ------------------------------------------------------------ depth ruler -- */
const PX_PER_METER = 0.28;
const MINOR_STEP = 50;

const DepthRuler: React.FC<{ meters: number; theme: PackThemeConfig }> = ({ meters, theme }) => {
  const span = 900; // meters visible above/below
  const start = Math.max(0, Math.floor((meters - span) / MINOR_STEP) * MINOR_STEP);
  const end = meters + span;
  const ticks: number[] = [];
  for (let m = start; m <= end; m += MINOR_STEP) ticks.push(m);
  return (
    <div className="depth-ruler" aria-hidden="true">
      <div className="depth-ruler-spine" />
      {ticks.map((m) => {
        const y = (m - meters) * PX_PER_METER;
        const milestone = m > 0 && m % 1000 === 0;
        const major = m % 250 === 0;
        return (
          <div
            key={m}
            className={`depth-tick${major ? ' is-major' : ''}${milestone ? ' is-milestone' : ''}`}
            style={{ transform: `translateY(calc(${y}px + min(28vh, 230px)))` }}
          >
            {major && <span className="depth-tick-label">{formatDistance(m, theme, false)}</span>}
          </div>
        );
      })}
      <div className="depth-you">
        <span className="depth-you-tri" />
        <span className="depth-you-label">YOU</span>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------ result card -- */
const ResultCard: React.FC<{
  result: RoundResult;
  theme: PackThemeConfig;
  isLastRound: boolean;
  onNext: () => void;
  animate: boolean;
}> = ({ result, theme, isLastRound, onNext, animate }) => {
  const titleId = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const meta = TIER_META[result.tier];
  const isMiss = result.tier === 'miss';
  const answer = result.canonicalText || result.rawInput;

  useEffect(() => {
    btnRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section className="result-card" data-tier={result.tier} aria-labelledby={titleId} aria-live="polite">
      <div className={`result-sprite${result.tier === 'krillion' ? ' supernova' : ''}`}>
        <SpriteCanvas kind="tier" tier={result.tier} size={76} animate={animate} label={meta.label} />
      </div>
      <h2 id={titleId} className="result-tier">
        {meta.label}
      </h2>
      {answer ? (
        <p className="result-answer">“{answer}”</p>
      ) : (
        <p className="result-answer text-dim">time ran out</p>
      )}
      {result.wasCorrected && result.rawInput && result.rawInput !== answer && (
        <p className="result-correction">matched from “{result.rawInput}”</p>
      )}
      <p className="result-stats">
        +{result.points} PTS · {theme.moveVerb} {formatDistance(result.depthMeters, theme, false)}
      </p>
      <p className="result-flavor">{meta.flavor}</p>
      {result.lore && (
        <div className="lore-box">
          <span className="lore-box-label">{isMiss ? 'DID YOU KNOW' : '✦ LORE FROM THE DEEP'}</span>
          {result.lore}
        </div>
      )}
      <button
        ref={btnRef}
        type="button"
        className="pixel-btn pixel-btn-primary pixel-btn-lg result-cta"
        onClick={onNext}
      >
        {isLastRound ? `${theme.finishLabel} ▲` : `${theme.nextLabel} ▼`}
      </button>
    </section>
  );
};

/* ================================================================ DiveHud == */
export const DiveHud: React.FC<DiveHudProps> = ({
  session,
  packTheme,
  soundEnabled,
  inputValue,
  displayDepthMeters,
  onInputChange,
  onSubmitAnswer,
  onNextRound,
  onOpenMenu,
  onToggleSound,
  onExitToHome,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const promptTitleId = useId();
  const { phase, prompts, currentRound, results } = session;
  const totalRounds = prompts.length || 7;
  const prompt = prompts[currentRound];
  const isLastRound = currentRound >= totalRounds - 1;
  const result: RoundResult | null =
    session.activeRoundResult ?? (phase === 'reveal' ? results[results.length - 1] ?? null : null);
  const showRuler = VERTICAL_PACKS.has(packTheme.id);
  const animate = !isLowPowerDocument();

  // Focus the answer field as soon as the round goes live.
  useEffect(() => {
    if (phase === 'active') inputRef.current?.focus({ preventScroll: true });
  }, [phase, currentRound]);

  // Enter advances from the reveal card (when focus isn't already on a control).
  useEffect(() => {
    if (phase !== 'reveal') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.isComposing) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, input, textarea, select, a, dialog')) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      onNextRound();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onNextRound]);

  const timeFrac = Math.max(0, Math.min(1, session.timeRemaining / ROUND_TIME_SECONDS));
  const timerColor =
    session.timeRemaining <= 5 ? 'var(--timer-danger)' : session.timeRemaining <= 10 ? 'var(--timer-warn)' : 'var(--timer-ok)';

  const promptVisible = phase === 'countdown' || phase === 'active' || phase === 'intro';

  return (
    <div className={`hud${showRuler ? ' has-ruler' : ''}`} data-phase={phase} data-pack={packTheme.id}>
      {/* --------------------------------------------------------- top bar */}
      <header className="hud-top">
        <div className="hud-corner">
          <div className="hud-badge hud-badge-depth">
            <span className="hud-badge-label">{packTheme.depthLabel}</span>
            <span className="hud-badge-value">{formatDistance(displayDepthMeters, packTheme)}</span>
          </div>
          <div className="hud-corner-buttons">
            <button type="button" className="topbar-btn" aria-label="Open menu" onClick={onOpenMenu}>
              <PixelIcon name="menu" />
            </button>
            <button type="button" className="topbar-btn" aria-label="Exit to home" onClick={onExitToHome}>
              <PixelIcon name="home" />
            </button>
          </div>
        </div>

        <div className="hud-progress">
          <ol className="progress-squares" aria-label="Round progress">
            {Array.from({ length: totalRounds }, (_, i) => {
              const r = results.find((x) => x.roundIndex === i);
              const active = !r && i === currentRound && phase !== 'summary';
              const state = r ? `${TIER_META[r.tier].label}` : active ? 'current' : 'upcoming';
              return (
                <li
                  key={i}
                  className={`progress-square${r ? ' is-done' : ''}${active ? ' is-active' : ''}`}
                  data-tier={r?.tier}
                  aria-label={`${packTheme.promptLabel} ${i + 1}: ${state}`}
                />
              );
            })}
          </ol>
          <span className="hud-progress-label">
            {packTheme.promptLabel} {Math.min(currentRound + 1, totalRounds)} OF {totalRounds}
          </span>
        </div>

        <div className="hud-corner hud-corner-right">
          <div className="hud-badge hud-badge-score">
            <span className="hud-badge-label">SCORE</span>
            <span key={session.totalScore} className="hud-badge-value score-bump" aria-live="polite">
              {session.totalScore}
            </span>
          </div>
          <div className="hud-corner-buttons">
            <button
              type="button"
              className="topbar-btn"
              aria-label="Sound effects"
              aria-pressed={soundEnabled}
              onClick={onToggleSound}
            >
              <PixelIcon name={soundEnabled ? 'sound-on' : 'sound-off'} />
            </button>
          </div>
        </div>
      </header>

      {/* ----------------------------------------------------- center stage */}
      <div className="hud-center">
        {phase === 'reveal' && result ? (
          <ResultCard
            key={result.roundIndex}
            result={result}
            theme={packTheme}
            isLastRound={isLastRound}
            onNext={onNextRound}
            animate={animate}
          />
        ) : (
          prompt && (
            <section
              key={prompt.id}
              className={`prompt-card${promptVisible ? '' : ' is-hidden'}`}
              aria-labelledby={promptTitleId}
              aria-hidden={!promptVisible}
            >
              <p className="prompt-eyebrow">
                {packTheme.promptLabel} {currentRound + 1} OF {totalRounds}
              </p>
              {prompt.category && <p className="prompt-category">{prompt.category}</p>}
              <h1 id={promptTitleId} className="prompt-text">
                {prompt.prompt}
              </h1>
              <p className="prompt-hint">
                <span className="chevron" aria-hidden="true">
                  ▼
                </span>{' '}
                rarer answers {packTheme.moveVerb} deeper{' '}
                <span className="chevron chevron-late" aria-hidden="true">
                  ▼
                </span>
              </p>
            </section>
          )
        )}
      </div>

      {/* ----------------------------------------------------- bottom zone */}
      <div className="hud-bottom">
        {phase === 'countdown' && (
          <div className="countdown-callout" role="status">
            <span className="countdown-label">{packTheme.countdownLabel}</span>
            <span key={session.countdownValue} className="countdown-value">
              {session.countdownValue}
            </span>
          </div>
        )}

        {phase === 'active' && (
          <>
            {session.lastRejection !== null && (
              <p
                key={`${session.lastRejection}-${session.rejectedGuesses.length}`}
                className="reject-pill"
                role="alert"
              >
                “{session.lastRejection}”: no echo. try again
              </p>
            )}
            <form
              className="input-bar pixel-panel"
              onSubmit={(e) => {
                e.preventDefault();
                if (inputValue.trim()) onSubmitAnswer();
              }}
            >
              <SonarTimer timeRemaining={session.timeRemaining} total={ROUND_TIME_SECONDS} />
              <div className="input-stack">
                <label htmlFor={`${promptTitleId}-answer`} className="sr-only">
                  Your answer
                </label>
                <input
                  id={`${promptTitleId}-answer`}
                  ref={inputRef}
                  className="answer-input"
                  type="text"
                  inputMode="text"
                  enterKeyHint="go"
                  placeholder="type one answer…"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  maxLength={80}
                  value={inputValue}
                  onChange={(e) => onInputChange(e.currentTarget.value)}
                />
                <div className="time-bar" aria-hidden="true">
                  <div
                    className="time-bar-fill"
                    style={
                      {
                        transform: `scaleX(${timeFrac})`,
                        '--timer-color': timerColor,
                      } as React.CSSProperties
                    }
                  />
                </div>
              </div>
              <span className="glow-wrap submit-wrap">
                <button type="submit" className="pixel-btn pixel-btn-primary submit-btn">
                  {packTheme.submitLabel}
                </button>
              </span>
            </form>
          </>
        )}

        {phase === 'sinking' && (
          <p className="status-pill sinking-pill" role="status">
            ▼ {gerund(packTheme.moveVerb)}…
          </p>
        )}
      </div>

      {showRuler && <DepthRuler meters={displayDepthMeters} theme={packTheme} />}
    </div>
  );
};

export default DiveHud;
