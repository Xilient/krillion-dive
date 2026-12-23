import { useEffect, useId, useRef, useState } from 'react';
import type React from 'react';
import {
  METERS_PER_POINT,
  SCORING_TIERS,
  TIER_META,
  type AppView,
  type BuddyId,
  type HowToPlayModalProps,
  type MenuModalProps,
  type PackThemeConfig,
  type PlayerSettings,
  type RarityTier,
  type SettingsModalProps,
  type WardrobeModalProps,
} from '../types/game';
import { SpriteCanvas } from './SceneCanvas';
import { BUDDY_LIST } from '../graphics/sprites';
import { soundEngine } from '../graphics/audio';

/* ============================================================================
   Shared UI helpers (re-used by LandingView, DiveHud, CatalogViews)
   ========================================================================== */

/** Fire an optional sound-engine method without hard-coupling to its API. */
export function playSfx(method: string): void {
  try {
    const engine = soundEngine as unknown as Record<string, unknown> | undefined;
    const fn = engine?.[method];
    if (typeof fn === 'function') (fn as () => void).call(engine);
  } catch {
    /* audio is decorative — never break UI */
  }
}

/** CSS custom property for a tier accent (respects colorblind mode). */
export function tierVar(tier: RarityTier): string {
  return `var(--tier-${tier.replace('_', '-')}, ${TIER_META[tier].color})`;
}

/** Short glyph used as a non-color pattern cue in colorblind mode. */
export const TIER_GLYPH: Record<RarityTier, string> = {
  miss: '×',
  plankton: '·',
  too_clever: '◇',
  schooler: '■',
  rare: '▲',
  deep_cut: '◆',
  krillion: '★',
};

type UnitTheme = Pick<PackThemeConfig, 'unitMultiplier' | 'unitSuffix' | 'unitPrefix'>;
const OCEAN_UNITS: UnitTheme = { unitMultiplier: 10, unitSuffix: 'm', unitPrefix: '-' };

/** Converts meters (points × METERS_PER_POINT) into the pack's diegetic unit. */
export function formatDistance(meters: number, theme: UnitTheme = OCEAN_UNITS, withPrefix = true): string {
  const value = (meters / METERS_PER_POINT) * theme.unitMultiplier;
  const decimals = theme.unitMultiplier < 1 && !Number.isInteger(Math.round(value * 10) / 10) ? 1 : 0;
  const rounded = decimals ? Math.round(value * 10) / 10 : Math.round(value);
  const num = rounded.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const sep = theme.unitSuffix.length >= 3 ? ' ' : '';
  const prefix = withPrefix && rounded > 0 ? theme.unitPrefix : '';
  return `${prefix}${num}${sep}${theme.unitSuffix}`;
}

export function isLowPowerDocument(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.lowPower === 'true';
}

/* -------------------------------------------------------------- icons -- */
export type PixelIconName =
  | 'menu'
  | 'sound-on'
  | 'sound-off'
  | 'gear'
  | 'home'
  | 'shirt'
  | 'back'
  | 'search'
  | 'close'
  | 'play'
  | 'help';

type Rect = [number, number, number, number];

const ICONS: Record<PixelIconName, Rect[]> = {
  menu: [
    [2, 3, 12, 2],
    [2, 7, 12, 2],
    [2, 11, 12, 2],
  ],
  'sound-on': [
    [1, 6, 3, 4],
    [4, 5, 1, 6],
    [5, 4, 1, 8],
    [6, 3, 2, 10],
    [10, 6, 1, 4],
    [12, 4, 1, 8],
    [14, 2, 1, 12],
  ],
  'sound-off': [
    [1, 6, 3, 4],
    [4, 5, 1, 6],
    [5, 4, 1, 8],
    [6, 3, 2, 10],
    [10, 5, 2, 2],
    [14, 5, 2, 2],
    [12, 7, 2, 2],
    [10, 9, 2, 2],
    [14, 9, 2, 2],
  ],
  gear: [
    [6, 3, 4, 3],
    [6, 10, 4, 3],
    [3, 6, 3, 4],
    [10, 6, 3, 4],
    [4, 4, 2, 2],
    [10, 4, 2, 2],
    [4, 10, 2, 2],
    [10, 10, 2, 2],
    [7, 1, 2, 2],
    [7, 13, 2, 2],
    [1, 7, 2, 2],
    [13, 7, 2, 2],
  ],
  home: [
    [7, 1, 2, 1],
    [6, 2, 4, 1],
    [5, 3, 6, 1],
    [4, 4, 8, 1],
    [3, 5, 10, 1],
    [2, 6, 12, 1],
    [3, 7, 4, 7],
    [9, 7, 4, 7],
    [7, 7, 2, 3],
  ],
  shirt: [
    [3, 2, 3, 2],
    [10, 2, 3, 2],
    [6, 3, 4, 1],
    [1, 4, 4, 4],
    [11, 4, 4, 4],
    [4, 4, 8, 10],
  ],
  back: [
    [2, 7, 2, 2],
    [4, 5, 2, 6],
    [6, 3, 2, 10],
    [8, 7, 6, 2],
  ],
  search: [
    [4, 1, 5, 2],
    [4, 10, 5, 2],
    [1, 4, 2, 5],
    [10, 4, 2, 5],
    [2, 2, 2, 2],
    [9, 2, 2, 2],
    [2, 9, 2, 2],
    [9, 9, 2, 2],
    [11, 11, 2, 2],
    [13, 13, 2, 2],
  ],
  close: [
    [2, 2, 3, 3],
    [11, 2, 3, 3],
    [5, 5, 2, 2],
    [9, 5, 2, 2],
    [7, 7, 2, 2],
    [5, 9, 2, 2],
    [9, 9, 2, 2],
    [2, 11, 3, 3],
    [11, 11, 3, 3],
  ],
  play: [
    [4, 2, 2, 12],
    [6, 4, 2, 8],
    [8, 5, 2, 6],
    [10, 7, 2, 2],
  ],
  help: [
    [5, 1, 6, 2],
    [3, 3, 2, 3],
    [11, 3, 2, 4],
    [8, 7, 3, 2],
    [7, 9, 2, 2],
    [7, 12, 2, 2],
  ],
};

export const PixelIcon: React.FC<{ name: PixelIconName; size?: number }> = ({ name, size = 20 }) => (
  <svg
    className="pixel-icon"
    viewBox="0 0 16 16"
    width={size}
    height={size}
    aria-hidden="true"
    focusable="false"
  >
    {ICONS[name].map(([x, y, w, h], i) => (
      <rect key={i} x={x} y={y} width={w} height={h} />
    ))}
  </svg>
);

/* ============================================================================
   useNativeDialog — native <dialog> lifecycle with Safari light-dismiss fallback
   ========================================================================== */
export function useNativeDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onCloseRef.current();
    };
    dialog.addEventListener('close', handleClose);

    // Safari (no `closedby` support): emulate light dismiss on backdrop clicks.
    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      if (e.target !== dialog) return false;
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const handleDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handleUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) dialog.close();
      pressedOutside = false;
    };
    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', handleDown);
      dialog.addEventListener('pointerup', handleUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', handleDown);
        dialog.removeEventListener('pointerup', handleUp);
      }
    };
  }, []);

  const close = () => {
    const dialog = ref.current;
    if (dialog?.open) dialog.close();
    else onCloseRef.current();
  };

  return { ref, close };
}

const DialogHead: React.FC<{ titleId: string; title: string; onClose: () => void }> = ({
  titleId,
  title,
  onClose,
}) => (
  <header className="dialog-head">
    <h1 id={titleId} className="dialog-title">
      {title}
    </h1>
    <button type="button" className="modal-close-btn" aria-label="Close" onClick={onClose}>
      <PixelIcon name="close" size={16} />
    </button>
  </header>
);

/* ============================================================================
   MenuModal
   ========================================================================== */
type MenuTarget = AppView | 'daily' | 'unlimited' | 'wardrobe' | 'settings' | 'howto';

interface MenuTileDef {
  key: MenuTarget;
  label: string;
  icon: React.ReactNode;
  accent: string;
}

export const MenuModal: React.FC<MenuModalProps> = ({
  open,
  currentView,
  streak,
  totalDives,
  onClose,
  onNavigate,
  onOpenSettings,
  onOpenWardrobe,
  onOpenHowToPlay,
}) => {
  const titleId = useId();
  const { ref, close } = useNativeDialog(open, onClose);

  const tiles: MenuTileDef[] = [
    { key: 'daily', label: 'Daily Dive', icon: '🌊', accent: '#38bdf8' },
    { key: 'unlimited', label: 'Unlimited', icon: '∞', accent: '#34d399' },
    {
      key: 'party',
      label: 'Puffer Party',
      icon: <SpriteCanvas kind="puffer" size={34} animate={open} label="Puffer" />,
      accent: '#fbbf24',
    },
    { key: 'archive', label: 'Archive', icon: '⟲', accent: '#94a3b8' },
    { key: 'packs', label: 'Themed Packs', icon: '🎬', accent: '#a855f7' },
    { key: 'logbook', label: 'Logbook', icon: '📓', accent: '#f59e0b' },
    { key: 'wardrobe', label: 'Wardrobe', icon: <PixelIcon name="shirt" size={26} />, accent: '#ff4d6d' },
    { key: 'settings', label: 'Settings', icon: <PixelIcon name="gear" size={26} />, accent: '#60a5fa' },
    { key: 'howto', label: 'How to Play', icon: <PixelIcon name="help" size={26} />, accent: '#fde68a' },
  ];

  const isCurrent = (key: MenuTarget) =>
    (key === 'daily' && currentView === 'playing') || key === currentView;

  const handleTile = (key: MenuTarget) => {
    playSfx('playClick');
    switch (key) {
      case 'wardrobe':
        onOpenWardrobe();
        break;
      case 'settings':
        onOpenSettings();
        break;
      case 'howto':
        onOpenHowToPlay();
        break;
      default:
        onNavigate(key);
    }
    close();
  };

  return (
    <dialog ref={ref} className="krillion-dialog" closedby="any" aria-labelledby={titleId}>
      <DialogHead titleId={titleId} title="MENU" onClose={close} />
      <div className="dialog-body">
        <nav aria-label="Game modes and tools">
          <ul className="menu-grid" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {tiles.map((t) => (
              <li key={t.key} style={{ display: 'grid' }}>
                <button
                  type="button"
                  className="menu-tile"
                  style={{ '--tile-accent': t.accent } as React.CSSProperties}
                  aria-current={isCurrent(t.key) ? 'page' : undefined}
                  onClick={() => handleTile(t.key)}
                >
                  <span className="menu-tile-icon" aria-hidden="true">
                    {t.icon}
                  </span>
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <footer className="dialog-foot">
        <span>🔥 {streak}-day streak</span>
        <span>🤿 {totalDives} dives logged</span>
        <span className="text-emerald">100% Free &amp; Open · No Ads</span>
      </footer>
    </dialog>
  );
};

/* ============================================================================
   SettingsModal
   ========================================================================== */
type BoolSettingKey = {
  [K in keyof PlayerSettings]: PlayerSettings[K] extends boolean ? K : never;
}[keyof PlayerSettings];

const TOGGLES: { key: BoolSettingKey; name: string; desc: string }[] = [
  { key: 'soundEnabled', name: 'Sound Effects', desc: 'Sonar pings, splashes & reveal chimes.' },
  {
    key: 'lowPowerMode',
    name: 'Low-Power / Pause Motion',
    desc: 'Pauses looping background animation and saves battery.',
  },
  {
    key: 'colorblindMode',
    name: 'Colorblind High-Contrast',
    desc: 'Okabe-Ito tier colors plus pattern & glyph cues.',
  },
  {
    key: 'answerCorrections',
    name: 'Answer Auto-Corrections',
    desc: 'Fuzzy-match small typos to the closest answer.',
  },
  { key: 'scanlinesEnabled', name: 'CRT Scanlines Overlay', desc: 'An ultra-subtle retro monitor sheen.' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  rejectedCount,
  onClose,
  onUpdate,
  onClearRejected,
  onResetStats,
}) => {
  const titleId = useId();
  const volumeId = useId();
  const { ref, close } = useNativeDialog(open, onClose);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      setResetDone(false);
    }
  }, [open]);

  return (
    <dialog ref={ref} className="krillion-dialog" closedby="any" aria-labelledby={titleId}>
      <DialogHead titleId={titleId} title="SETTINGS" onClose={close} />
      <div className="dialog-body">
        <ul className="settings-list">
          {TOGGLES.map((t) => (
            <li key={t.key}>
              <label className="setting-row">
                <span className="setting-text">
                  <span className="setting-name">{t.name}</span>
                  <span className="setting-desc">{t.desc}</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className="toggle-switch"
                  checked={settings[t.key]}
                  onChange={(e) => {
                    onUpdate({ [t.key]: e.currentTarget.checked } as Partial<PlayerSettings>);
                    playSfx('playClick');
                  }}
                />
              </label>
              {t.key === 'soundEnabled' && (
                <div className="setting-row setting-row-static">
                  <span className="setting-text">
                    <label className="setting-name" htmlFor={volumeId}>
                      Volume
                    </label>
                    <span className="setting-desc">{Math.round(settings.soundVolume * 100)}%</span>
                  </span>
                  <input
                    id={volumeId}
                    type="range"
                    className="range-input"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.soundVolume}
                    disabled={!settings.soundEnabled}
                    aria-valuetext={`${Math.round(settings.soundVolume * 100)} percent`}
                    onChange={(e) => onUpdate({ soundVolume: Number(e.currentTarget.value) })}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>

        <section className="danger-zone" aria-label="Local data">
          <h2 className="section-label">Local Data</h2>
          <button
            type="button"
            className="pixel-btn pixel-btn-ghost pixel-btn-block"
            disabled={rejectedCount === 0}
            onClick={() => {
              onClearRejected();
              playSfx('playClick');
            }}
          >
            Clear Rejected Log ({rejectedCount})
          </button>

          {!confirmReset ? (
            <button
              type="button"
              className="pixel-btn pixel-btn-ghost pixel-btn-block"
              onClick={() => {
                setConfirmReset(true);
                setResetDone(false);
              }}
            >
              {resetDone ? 'Stats Reset ✓' : 'Reset Local Stats'}
            </button>
          ) : (
            <div className="confirm-row" role="group" aria-label="Confirm reset">
              <span>Erase streaks, history &amp; bests on this device?</span>
              <button
                type="button"
                className="pixel-btn pixel-btn-danger pixel-btn-sm"
                onClick={() => {
                  onResetStats();
                  setConfirmReset(false);
                  setResetDone(true);
                }}
              >
                Yes, reset
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-ghost pixel-btn-sm"
                autoFocus
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </section>
      </div>
      <footer className="dialog-foot">
        <span>Saved locally on this device · 100% free · no accounts · no ads</span>
      </footer>
    </dialog>
  );
};

/* ============================================================================
   WardrobeModal
   ========================================================================== */
export const WardrobeModal: React.FC<WardrobeModalProps> = ({
  open,
  selectedBuddy,
  bestStreak,
  lowPowerMode,
  onClose,
  onSelectBuddy,
}) => {
  const titleId = useId();
  const { ref, close } = useNativeDialog(open, onClose);
  const selected = BUDDY_LIST.find((b) => b.id === selectedBuddy) ?? BUDDY_LIST[0];
  const animate = open && !lowPowerMode;

  const select = (id: BuddyId) => {
    onSelectBuddy(id);
    playSfx('playClick');
  };

  return (
    <dialog
      ref={ref}
      className="krillion-dialog krillion-dialog-wide"
      closedby="any"
      aria-labelledby={titleId}
    >
      <DialogHead titleId={titleId} title="WARDROBE" onClose={close} />
      <div className="dialog-body">
        <p className="text-dim" style={{ fontSize: 13 }}>
          Pick your dive buddy. <strong className="text-emerald">All 9 are free and unlocked</strong> —
          streak milestones are just bragging rights.
        </p>
        <div className="buddy-grid" role="group" aria-label="Dive buddies">
          {BUDDY_LIST.map((b) => {
            const equipped = b.id === selectedBuddy;
            const earned = bestStreak >= b.requiredStreak;
            return (
              <button
                key={b.id}
                type="button"
                className="buddy-tile"
                aria-pressed={equipped}
                title={b.flavor}
                style={{ '--buddy-accent': b.primaryColor } as React.CSSProperties}
                onClick={() => select(b.id)}
              >
                {equipped && <span className="buddy-equipped">EQUIPPED</span>}
                <SpriteCanvas kind="buddy" buddyId={b.id} size={64} animate={animate} label={b.name} />
                <span className="buddy-name">{b.name}</span>
                {b.requiredStreak <= 0 ? (
                  <span className="badge-pill badge-pill-cyan">Starter</span>
                ) : earned ? (
                  <span className="badge-pill">Unlocked!</span>
                ) : (
                  <span className="badge-pill badge-pill-slate">{b.milestoneLabel}</span>
                )}
              </button>
            );
          })}
        </div>
        {selected && (
          <div className="buddy-detail pixel-panel" aria-live="polite">
            <SpriteCanvas
              kind="buddy"
              buddyId={selected.id}
              size={72}
              animate={animate}
              label={selected.name}
            />
            <div>
              <h2 className="section-label" style={{ color: selected.primaryColor }}>
                {selected.name} · equipped
              </h2>
              <p>{selected.flavor}</p>
            </div>
          </div>
        )}
      </div>
      <footer className="dialog-foot">
        <span>Best streak: {bestStreak} days</span>
        <span className="text-emerald">Every buddy free · forever</span>
      </footer>
    </dialog>
  );
};

/* ============================================================================
   HowToPlayModal
   ========================================================================== */
const GUIDE_TIERS: RarityTier[] = [...SCORING_TIERS, 'miss'];

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ open, onClose }) => {
  const titleId = useId();
  const { ref, close } = useNativeDialog(open, onClose);
  const animate = open && !isLowPowerDocument();

  return (
    <dialog ref={ref} className="krillion-dialog" closedby="any" aria-labelledby={titleId}>
      <DialogHead titleId={titleId} title="HOW TO PLAY" onClose={close} />
      <div className="dialog-body">
        <ol className="howto-steps">
          <li>
            <span>
              Each dive has <strong>7 prompts</strong>. You get <strong>25 seconds</strong> to type{' '}
              <strong>one</strong> answer for each.
            </span>
          </li>
          <li>
            <span>
              The <strong>rarer</strong> your valid answer, the <strong>deeper</strong> you sink and the
              more points you earn.
            </span>
          </li>
          <li>
            <span>
              Max <strong>700 points</strong> per dive. Every point is <strong>10 meters</strong> of
              depth — a perfect dive reaches <strong>-7,000m</strong>.
            </span>
          </li>
        </ol>

        <section aria-labelledby={`${titleId}-tiers`}>
          <h2 id={`${titleId}-tiers`} className="section-label" style={{ marginBottom: 8 }}>
            Rarity tiers
          </h2>
          <ul className="tier-guide">
            {GUIDE_TIERS.map((tier) => {
              const meta = TIER_META[tier];
              return (
                <li key={tier} className="tier-guide-row" data-tier={tier}>
                  <SpriteCanvas kind="tier" tier={tier} size={40} animate={animate} label={meta.label} />
                  <span>
                    <span className="tier-guide-name">{meta.label}</span>
                    <span className="tier-guide-flavor" style={{ display: 'block' }}>
                      {meta.flavor}
                    </span>
                  </span>
                  <span className="tier-guide-pts">
                    +{meta.points}
                    <small>{formatDistance(meta.depthMeters)}</small>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="pixel-panel rule-card" aria-label="Answer rules">
          <h2 className="section-label">Answer rules</h2>
          <p>
            <strong>Fuzzy corrections:</strong> small typos snap to the nearest real answer (
            <code>carmenere</code> → <code>Carménère</code>). Turn it off in Settings for hardcore mode.
          </p>
          <p>
            <strong>No echo:</strong> if the sonar doesn’t recognise a guess you’ll see{' '}
            <code>"xyz": no echo. try again</code> — keep typing until the clock runs out. Only valid
            answers lock in.
          </p>
          <p>
            <strong>Themed packs</strong> swap depth for blocks, pages, yards or kilometers — same math,
            different journey.
          </p>
        </section>

        <button type="button" className="pixel-btn pixel-btn-primary pixel-btn-block" onClick={close}>
          GOT IT ▼
        </button>
      </div>
    </dialog>
  );
};
