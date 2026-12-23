import { useId, useState } from 'react';
import type React from 'react';
import { SCORING_TIERS, TIER_META, type LandingViewProps } from '../types/game';
import { SpriteCanvas } from './SceneCanvas';
import { HowToPlayModal, PixelIcon, TIER_GLYPH, isLowPowerDocument, playSfx } from './Modals';

export const LandingView: React.FC<LandingViewProps> = ({
  dailyDive,
  dailyCompleted,
  dailyBestScore,
  streak,
  soundEnabled,
  buddyId,
  onStartDaily,
  onStartUnlimited,
  onOpenArchive,
  onOpenPacks,
  onOpenParty,
  onOpenMenu,
  onOpenSettings,
  onOpenWardrobe,
  onToggleSound,
}) => {
  const rulesId = useId();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const animate = !isLowPowerDocument();

  return (
    <main className="landing" aria-label="KRILLION home">
      {/* ----------------------------------------------------------- top bar */}
      <header className="topbar">
        <button type="button" className="topbar-btn" aria-label="Open menu" onClick={onOpenMenu}>
          <PixelIcon name="menu" />
        </button>
        <div className="topbar-cluster">
          <button
            type="button"
            className="topbar-btn"
            aria-label="Sound effects"
            aria-pressed={soundEnabled}
            onClick={onToggleSound}
          >
            <PixelIcon name={soundEnabled ? 'sound-on' : 'sound-off'} />
          </button>
          <button type="button" className="topbar-btn" aria-label="Settings" onClick={onOpenSettings}>
            <PixelIcon name="gear" />
          </button>
          <button
            type="button"
            className="topbar-btn"
            aria-label="Wardrobe — choose your dive buddy"
            onClick={onOpenWardrobe}
          >
            <SpriteCanvas kind="buddy" buddyId={buddyId} size={30} animate={animate} />
          </button>
        </div>
      </header>

      {/* -------------------------------------------------------------- hero */}
      <section className="landing-hero" aria-labelledby="krillion-title">
        <h1 id="krillion-title" className="krillion-logo">
          KRILLION
        </h1>
        <p className="hero-subtitle badge-pill" style={{ fontSize: 'clamp(13px, 2.2vw, 18px)' }}>
          THE DAILY DIVE
        </p>
        <p className="hero-tagline">7 prompts · 25 seconds each · rarer answers sink deeper</p>
        <div className="hero-badges">
          <span className="badge-pill free-badge">100% FREE · NO ADS · ALL MODES UNLOCKED</span>
          {streak > 0 && (
            <span className="badge-pill streak-chip">
              🔥 {streak}-day streak
            </span>
          )}
        </div>
      </section>

      {/* -------------------------------------------------------- action deck */}
      <section className="landing-deck" aria-label="Start a dive">
        <div className="deck-row">
          <button
            type="button"
            className="mode-pill howto-toggle"
            aria-expanded={rulesOpen}
            aria-controls={rulesId}
            onClick={() => {
              setRulesOpen((v) => !v);
              playSfx('playClick');
            }}
          >
            {rulesOpen ? '▲' : '?'} how to play
          </button>
        </div>

        {rulesOpen && (
          <div id={rulesId} className="pixel-panel quick-rules">
            <ol>
              <li>
                Answer <strong>7 prompts</strong>, one guess each, <strong>25s</strong> on the clock.
              </li>
              <li>
                Common answers keep you shallow. <strong>Rare</strong> answers sink you deep.
              </li>
              <li>
                Unknown guesses get <strong>“no echo”</strong> — just try again before time runs out.
              </li>
            </ol>
            <div className="quick-rules-tiers" aria-label="Tier points">
              {SCORING_TIERS.map((t) => (
                <span key={t} className="tier-chip" data-tier={t} data-glyph={TIER_GLYPH[t]}>
                  {TIER_META[t].shortLabel} +{TIER_META[t].points}
                </span>
              ))}
            </div>
            <button
              type="button"
              className="pixel-btn pixel-btn-ghost pixel-btn-sm"
              onClick={() => setGuideOpen(true)}
            >
              Full guide →
            </button>
          </div>
        )}

        <button type="button" className="pixel-btn party-banner" onClick={onOpenParty}>
          <SpriteCanvas kind="puffer" size={46} animate={animate} label="Puffer" />
          <span className="party-banner-text">
            <span className="party-banner-title">PUFFER PARTY</span>
            <span className="party-banner-sub">FREE · SOLO VS BOTS &amp; LOCAL</span>
          </span>
          <span className="party-banner-arrow" aria-hidden="true">
            ▶
          </span>
        </button>

        <div className="cta-wrap glow-wrap">
          <button type="button" className="pixel-btn pixel-btn-primary pixel-btn-lg cta-begin" onClick={onStartDaily}>
            {dailyCompleted ? (
              <>
                <span>
                  <span className="chevron" aria-hidden="true">
                    ↺
                  </span>{' '}
                  REPLAY DIVE #{dailyDive.number}
                </span>
                <span className="cta-sub">
                  {typeof dailyBestScore === 'number' ? `BEST: ${dailyBestScore}` : 'completed today'} · always
                  playable
                </span>
              </>
            ) : (
              <>
                <span>
                  <span className="chevron" aria-hidden="true">
                    ▼
                  </span>{' '}
                  BEGIN DESCENT{' '}
                  <span className="chevron chevron-late" aria-hidden="true">
                    ▼
                  </span>
                </span>
                <span className="cta-sub">{dailyDive.title}</span>
              </>
            )}
          </button>
        </div>

        <div className="deck-row">
          <span className="dive-number">DIVE #{dailyDive.number}</span>
          <button type="button" className="mode-pill" onClick={onOpenArchive}>
            ARCHIVE ⟲
          </button>
          <button type="button" className="mode-pill" onClick={onOpenPacks}>
            THEMED PACKS
          </button>
          <button type="button" className="mode-pill" onClick={onStartUnlimited}>
            UNLIMITED ∞
          </button>
        </div>
      </section>

      <HowToPlayModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </main>
  );
};

export default LandingView;
