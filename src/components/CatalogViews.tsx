import { useId, useMemo, useState } from 'react';
import type React from 'react';
import {
  MAX_SCORE,
  TIER_META,
  TIER_ORDER,
  type ArchiveViewProps,
  type DiveDefinition,
  type LogbookViewProps,
  type PackId,
  type PackThemeConfig,
  type PlayerProfile,
  type ThemedPacksViewProps,
} from '../types/game';
import { SpriteCanvas } from './SceneCanvas';
import { getBuddyInfo } from '../graphics/sprites';
import { PixelIcon, TIER_GLYPH, formatDistance, isLowPowerDocument } from './Modals';

type BestMap = PlayerProfile['bestByDiveId'];

/* ------------------------------------------------------------ shared bits -- */
const CatalogTopbar: React.FC<{
  title: string;
  titleId: string;
  sub?: string;
  onBack: () => void;
  onOpenMenu: () => void;
}> = ({ title, titleId, sub, onBack, onOpenMenu }) => (
  <header className="catalog-topbar">
    <button type="button" className="topbar-btn" aria-label="Back to home" onClick={onBack}>
      <PixelIcon name="back" />
    </button>
    <div className="catalog-title">
      <h1 id={titleId}>{title}</h1>
      {sub && <p className="catalog-sub">{sub}</p>}
    </div>
    <button type="button" className="topbar-btn" aria-label="Open menu" onClick={onOpenMenu}>
      <PixelIcon name="menu" />
    </button>
  </header>
);

const DiveCard: React.FC<{
  dive: DiveDefinition;
  best?: BestMap[string];
  accent?: string;
  theme?: PackThemeConfig;
  onPlay: (dive: DiveDefinition) => void;
}> = ({ dive, best, accent, theme, onPlay }) => {
  const color = dive.accentColor ?? accent ?? '#38bdf8';
  return (
    <li style={{ display: 'grid' }}>
      <article className="dive-card" style={{ '--accent': color } as React.CSSProperties}>
        <div className="dive-card-top">
          <span className="dive-card-num">#{dive.number}</span>
          {best ? (
            <span className="badge-pill badge-pill-gold">
              BEST: {best.score}/{MAX_SCORE} ({formatDistance(best.depthMeters, theme)})
            </span>
          ) : (
            <span className="badge-pill free-badge">100% FREE</span>
          )}
        </div>
        <h3 className="dive-card-title">{dive.title}</h3>
        <p className="dive-card-sub">{dive.subtitle ?? '7 prompts · 25 seconds each'}</p>
        <button
          type="button"
          className={`pixel-btn pixel-btn-sm pixel-btn-block ${best ? 'pixel-btn-ghost' : 'pixel-btn-cyan'}`}
          aria-label={`${best ? 'Replay' : 'Play'} dive #${dive.number}: ${dive.title}`}
          onClick={() => onPlay(dive)}
        >
          {best ? 'REPLAY ↺' : 'PLAY DIVE →'}
        </button>
      </article>
    </li>
  );
};

/* ============================================================ ArchiveView == */
type ArchiveFilter = 'all' | 'played' | 'unplayed';

export const ArchiveView: React.FC<ArchiveViewProps> = ({ dives, bestByDiveId, onPlayDive, onBack, onOpenMenu }) => {
  const titleId = useId();
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ArchiveFilter>('all');

  const sorted = useMemo(() => [...dives].sort((a, b) => b.number - a.number), [dives]);
  const playedCount = useMemo(() => sorted.filter((d) => bestByDiveId[d.id]).length, [sorted, bestByDiveId]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    return sorted.filter((d) => {
      const played = !!bestByDiveId[d.id];
      if (filter === 'played' && !played) return false;
      if (filter === 'unplayed' && played) return false;
      if (!q) return true;
      return (
        String(d.number).includes(q) ||
        d.title.toLowerCase().includes(q) ||
        (d.subtitle ?? '').toLowerCase().includes(q)
      );
    });
  }, [sorted, bestByDiveId, filter, query]);

  const counts: Record<ArchiveFilter, number> = {
    all: sorted.length,
    played: playedCount,
    unplayed: sorted.length - playedCount,
  };

  const range =
    sorted.length > 0 ? `#${sorted[sorted.length - 1].number}–#${sorted[0].number}` : 'no dives yet';

  return (
    <main className="catalog-view" aria-labelledby={titleId}>
      <div className="catalog-inner">
        <CatalogTopbar
          title="ARCHIVE"
          titleId={titleId}
          sub={`${sorted.length} past dives · ${range} · all free, zero locks`}
          onBack={onBack}
          onOpenMenu={onOpenMenu}
        />

        <div className="catalog-controls">
          <label className="search-field" htmlFor={searchId}>
            <PixelIcon name="search" size={18} />
            <span className="sr-only">Search dives</span>
            <input
              id={searchId}
              type="search"
              placeholder="search by #, title or theme…"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
            />
          </label>
          <div className="filter-pills" role="group" aria-label="Filter dives">
            {(['all', 'played', 'unplayed'] as ArchiveFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                className="filter-pill"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f.toUpperCase()}
                <span className="count">{counts[f]}</span>
              </button>
            ))}
          </div>
        </div>

        <p className="sr-only" aria-live="polite">
          {visible.length} dives shown
        </p>

        {visible.length > 0 ? (
          <ul className="dive-grid">
            {visible.map((d) => (
              <DiveCard key={d.id} dive={d} best={bestByDiveId[d.id]} onPlay={onPlayDive} />
            ))}
          </ul>
        ) : (
          <div className="pixel-panel empty-state">
            <h2>No echo.</h2>
            <p>No dives match that search. Try another number or theme.</p>
            <button
              type="button"
              className="pixel-btn pixel-btn-ghost"
              onClick={() => {
                setQuery('');
                setFilter('all');
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
    </main>
  );
};

/* ======================================================= ThemedPacksView == */
export const ThemedPacksView: React.FC<ThemedPacksViewProps> = ({
  packs,
  divesByPack,
  bestByDiveId,
  onPlayDive,
  onBack,
  onOpenMenu,
}) => {
  const titleId = useId();
  const ordered = useMemo(
    () => [...packs.filter((p) => p.id !== 'ocean'), ...packs.filter((p) => p.id === 'ocean')],
    [packs],
  );
  const sectionId = (id: PackId) => `${titleId}-pack-${id}`;

  return (
    <main className="catalog-view" aria-labelledby={titleId}>
      <div className="catalog-inner">
        <CatalogTopbar
          title="THEMED PACKS"
          titleId={titleId}
          sub="Every pack, every dive — unlocked & free"
          onBack={onBack}
          onOpenMenu={onOpenMenu}
        />

        <nav className="pack-jump" aria-label="Jump to pack">
          {ordered.map((p) => (
            <a
              key={p.id}
              className="mode-pill"
              href={`#${sectionId(p.id)}`}
              style={{ '--pb': p.accentColor } as React.CSSProperties}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(sectionId(p.id))?.scrollIntoView({
                  behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                  block: 'start',
                });
              }}
            >
              {p.id === 'ocean' ? '🌊 ' : ''}
              {p.name}
            </a>
          ))}
        </nav>

        {ordered.map((pack) => {
          const dives = [...(divesByPack[pack.id] ?? [])].sort((a, b) => a.number - b.number);
          const played = dives.filter((d) => bestByDiveId[d.id]).length;
          const headingId = `${sectionId(pack.id)}-h`;
          return (
            <section key={pack.id} id={sectionId(pack.id)} className="pack-section" aria-labelledby={headingId}>
              <div
                className="pack-banner"
                style={
                  {
                    '--accent': pack.accentColor,
                    '--bg-a': pack.bgGradient[0],
                    '--bg-b': pack.bgGradient[1],
                  } as React.CSSProperties
                }
              >
                <div>
                  <p className="pack-tagline">
                    {pack.id === 'ocean' ? 'BONUS COLLECTION · ' : ''}
                    {pack.tagline}
                  </p>
                  <h2 id={headingId}>{pack.name}</h2>
                  <p className="pack-desc">{pack.description}</p>
                  <div className="pack-meta">
                    <span className="badge-pill free-badge">ALL UNLOCKED · FREE</span>
                    <span className="badge-pill badge-pill-slate">
                      {dives.length} dives · {played} played
                    </span>
                    {pack.badgeText && <span className="badge-pill badge-pill-cyan">{pack.badgeText}</span>}
                  </div>
                </div>
                <div className="pack-unit-badge" aria-label={`Measured in ${pack.depthLabel}`}>
                  {pack.depthLabel}
                  <small>{pack.startCta}</small>
                </div>
              </div>

              {dives.length > 0 ? (
                <ul className="dive-grid">
                  {dives.map((d) => (
                    <DiveCard
                      key={d.id}
                      dive={d}
                      best={bestByDiveId[d.id]}
                      accent={pack.accentColor}
                      theme={pack}
                      onPlay={onPlayDive}
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-dim" style={{ fontSize: 13 }}>
                  Dives for this pack are surfacing soon.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
};

/* =========================================================== LogbookView == */
const LOG_TIERS = [...TIER_ORDER].reverse();

export const LogbookView: React.FC<LogbookViewProps> = ({
  profile,
  buddyId,
  onReplayDiveId,
  onStartDaily,
  onBack,
  onOpenMenu,
}) => {
  const titleId = useId();
  const animate = !isLowPowerDocument();
  const buddy = getBuddyInfo(buddyId);

  const history = useMemo(
    () =>
      [...profile.history]
        .sort((a, b) => (a.completedAt < b.completedAt ? 1 : a.completedAt > b.completedAt ? -1 : 0))
        .slice(0, 50),
    [profile.history],
  );

  const avg = profile.totalDives > 0 ? Math.round(profile.totalScore / profile.totalDives) : 0;
  const maxTierCount = Math.max(1, ...LOG_TIERS.map((t) => profile.tierCounts[t] ?? 0));
  const isEmpty = profile.totalDives === 0 && history.length === 0;

  const stats: { label: string; value: string; color?: string }[] = [
    { label: 'CURRENT STREAK', value: `🔥 ${profile.currentStreak}`, color: '#fdba74' },
    { label: 'BEST STREAK', value: String(profile.bestStreak) },
    { label: 'TOTAL DIVES', value: String(profile.totalDives) },
    { label: 'AVERAGE SCORE', value: String(avg) },
    { label: 'BEST DEPTH', value: formatDistance(profile.bestDepthMeters), color: '#7dd3fc' },
    { label: 'BEST SCORE', value: `${profile.bestScore}/${MAX_SCORE}`, color: 'var(--gold)' },
  ];

  const fmtDate = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? iso
      : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <main className="catalog-view" aria-labelledby={titleId}>
      <div className="catalog-inner">
        <CatalogTopbar
          title="LOGBOOK"
          titleId={titleId}
          sub="Your career, saved locally on this device"
          onBack={onBack}
          onOpenMenu={onOpenMenu}
        />

        <section aria-label="Career stats" className="stat-grid">
          {stats.map((s) => (
            <div key={s.label} className="stat-tile">
              <span className="stat-label">{s.label}</span>
              <span className="stat-value" style={s.color ? { color: s.color } : undefined}>
                {s.value}
              </span>
            </div>
          ))}
        </section>

        <div className="logbook-split">
          <section className="pixel-panel" aria-labelledby={`${titleId}-tiers`}>
            <h2 id={`${titleId}-tiers`} className="section-label" style={{ marginBottom: 12 }}>
              Tier breakdown
            </h2>
            <ul className="tier-bars">
              {LOG_TIERS.map((tier, i) => {
                const count = profile.tierCounts[tier] ?? 0;
                return (
                  <li key={tier} className="tier-bar-row" data-tier={tier}>
                    <SpriteCanvas kind="tier" tier={tier} size={30} animate={animate} />
                    <span className="tier-bar-name">
                      <span aria-hidden="true">{TIER_GLYPH[tier]} </span>
                      {TIER_META[tier].shortLabel}
                    </span>
                    <span className="tier-bar-track" aria-hidden="true">
                      <span
                        className="tier-fill"
                        data-tier={tier}
                        style={
                          {
                            transform: `scaleX(${count / maxTierCount})`,
                            '--i': i,
                          } as React.CSSProperties
                        }
                      />
                    </span>
                    <span className="tier-bar-count">{count}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="pixel-panel buddy-showcase" aria-labelledby={`${titleId}-buddy`}>
            <h2 id={`${titleId}-buddy`} className="section-label">
              Active dive buddy
            </h2>
            <SpriteCanvas kind="buddy" buddyId={buddyId} size={96} animate={animate} label={buddy.name} />
            <strong className="font-display" style={{ color: buddy.primaryColor }}>
              {buddy.name}
            </strong>
            <p>{buddy.flavor}</p>
          </section>
        </div>

        <section className="pixel-panel" aria-labelledby={`${titleId}-history`}>
          <h2 id={`${titleId}-history`} className="section-label" style={{ marginBottom: 12 }}>
            Recent dives
          </h2>
          {isEmpty || history.length === 0 ? (
            <div className="empty-state">
              <SpriteCanvas kind="buddy" buddyId={buddyId} size={72} animate={animate} />
              <h2>Your logbook is empty</h2>
              <p>Every dive you finish is charted here — scores, depths and the creatures you caught.</p>
              <span className="glow-wrap">
                <button type="button" className="pixel-btn pixel-btn-primary" onClick={onStartDaily}>
                  ▼ START DAILY DIVE
                </button>
              </span>
            </div>
          ) : (
            <ul className="history-list">
              {history.map((h, idx) => (
                <li
                  key={`${h.diveId}-${h.completedAt}-${idx}`}
                  className="history-row"
                  style={
                    {
                      '--accent': h.score >= 450 ? 'var(--gold)' : h.score >= 251 ? 'var(--pink)' : 'var(--cyan)',
                    } as React.CSSProperties
                  }
                >
                  <div style={{ minWidth: 0 }}>
                    <p className="history-title">
                      #{h.diveNumber} · {h.diveTitle}
                    </p>
                    <p className="history-meta">
                      {fmtDate(h.completedAt)} · {h.mode} · {h.pack} · top {Math.max(1, 100 - Math.round(h.percentile))}%
                    </p>
                    <div className="mini-tiers" aria-label={`Tiers: ${h.tiers.map((t) => TIER_META[t].shortLabel).join(', ')}`}>
                      {h.tiers.map((t, i) => (
                        <span key={i} data-tier={t} />
                      ))}
                    </div>
                  </div>
                  <span className="history-score">
                    {h.score}/{h.maxScore}
                    <span className="history-meta" style={{ display: 'block' }}>
                      {formatDistance(h.depthMeters)}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-ghost pixel-btn-sm"
                    aria-label={`Replay dive #${h.diveNumber}: ${h.diveTitle}`}
                    onClick={() => onReplayDiveId(h.diveId)}
                  >
                    REPLAY ↺
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
};
