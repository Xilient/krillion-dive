import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { TIER_META } from '../types/game';
import type {
  AnswerEntry,
  BuddyId,
  PackId,
  PromptData,
  PufferDifficulty,
  PufferPartyConfig,
  PufferPartyViewProps,
  PufferPlayer,
  RarityTier,
} from '../types/game';
import { evaluateAnswer, normalizeAnswer } from '../engine/matcher';
import { soundEngine } from '../graphics/audio';
import { BUDDY_LIST } from '../graphics/sprites';
import { SpriteCanvas } from './SceneCanvas';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const FUSE_MIN_MS = 11_000;
const FUSE_MAX_MS = 24_000;
const FUSE_PASS_FLOOR_MS = 8_000;
const EXPLOSION_PAUSE_MS = 2_100;
const TICK_MS = 100;

const PLAYER_COLORS = ['#ff4d6d', '#38bdf8', '#fbbf24', '#a855f7', '#34d399', '#fb923c'];
const BOT_NAMES = ['Barnacle Bot', 'Kelpie', 'Squidge', 'Ripple', 'Coral-9', 'Gilly'];

const PACK_OPTIONS: { id: PackId | 'all'; label: string }[] = [
  { id: 'all', label: 'All Packs' },
  { id: 'ocean', label: 'Classic Ocean' },
  { id: 'movies', label: 'Movies' },
  { id: 'words', label: 'Words' },
  { id: 'sports', label: 'Sports' },
  { id: 'geography', label: 'Geography' },
];

const DIFFICULTY_OPTIONS: { id: PufferDifficulty; label: string; hint: string }[] = [
  { id: 'chill', label: 'Chill', hint: 'slow, stumbles, loves plankton' },
  { id: 'normal', label: 'Normal', hint: 'balanced reef regulars' },
  { id: 'shark', label: 'Shark', hint: 'fast, ruthless deep cuts' },
];

interface BotProfile {
  thinkMin: number;
  thinkMax: number;
  charMs: number;
  stumble: number;
  weights: Record<Exclude<RarityTier, 'miss'>, number>;
}

const BOT_PROFILES: Record<PufferDifficulty, BotProfile> = {
  chill: {
    thinkMin: 3200,
    thinkMax: 6800,
    charMs: 115,
    stumble: 0.3,
    weights: { plankton: 7, too_clever: 4, schooler: 3, rare: 1, deep_cut: 0.35, krillion: 0.15 },
  },
  normal: {
    thinkMin: 1800,
    thinkMax: 4200,
    charMs: 70,
    stumble: 0.12,
    weights: { plankton: 3, too_clever: 3, schooler: 4, rare: 3, deep_cut: 1.4, krillion: 0.7 },
  },
  shark: {
    thinkMin: 800,
    thinkMax: 2100,
    charMs: 38,
    stumble: 0.04,
    weights: { plankton: 0.4, too_clever: 1, schooler: 2, rare: 4, deep_cut: 4.5, krillion: 3.5 },
  },
};

const STUMBLE_LINES = ['uhh…', 'wait—', 'hmm', 'blub?', 'ummm'];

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

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function weightedPick<T>(items: T[], weight: (t: T) => number): T | undefined {
  const total = items.reduce((s, t) => s + Math.max(0, weight(t)), 0);
  if (total <= 0) return items[Math.floor(Math.random() * items.length)];
  let r = Math.random() * total;
  for (const t of items) {
    r -= Math.max(0, weight(t));
    if (r <= 0) return t;
  }
  return items[items.length - 1];
}

function nextAliveIndex(players: PufferPlayer[], from: number): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (from + step) % n;
    if (!players[idx].eliminated) return idx;
  }
  return from;
}

/** True once every human is out — remaining bots play on at fast-forward speed. */
function isSpectating(g: GameState | null): boolean {
  return !!g && g.players.every((p) => p.isBot || p.eliminated);
}

const SPECTATE_SPEED = 0.35;

function answerKey(text: string): string {
  return normalizeAnswer(text);
}

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------

type PartyPhase = 'lobby' | 'playing' | 'victory';

interface AcceptedAnswer {
  text: string;
  tier: RarityTier;
  by: string;
  color: string;
  key: number;
}

interface GameState {
  players: PufferPlayer[];
  turn: number;
  turnToken: number;
  prompt: PromptData;
  queue: PromptData[];
  pool: PromptData[];
  used: string[];
  round: number;
  exploding: boolean;
  splash: { name: string; eliminated: boolean; color: string } | null;
  lastAccepted: AcceptedAnswer | null;
  elimOrder: string[];
  winnerId: string | null;
}

function drawPrompt(queue: PromptData[], pool: PromptData[]): { prompt: PromptData; queue: PromptData[] } {
  let q = queue;
  if (q.length === 0) q = shuffle(pool);
  const [prompt, ...rest] = q;
  return { prompt, queue: rest };
}

// ---------------------------------------------------------------------------
// Small UI pieces
// ---------------------------------------------------------------------------

interface OptionGroupProps<T extends string | number> {
  label: string;
  value: T;
  options: { id: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
}

function OptionGroup<T extends string | number>({ label, value, options, onChange }: OptionGroupProps<T>) {
  return (
    <fieldset className="pp-option">
      <legend className="pp-option-label">{label}</legend>
      <div className="pp-option-row">
        {options.map((o) => (
          <button
            key={String(o.id)}
            type="button"
            className={`pp-chip ${o.id === value ? 'is-on' : ''}`}
            aria-pressed={o.id === value}
            onClick={() => onChange(o.id)}
            title={o.hint}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const Lives: React.FC<{ lives: number; max: number }> = ({ lives, max }) => (
  <span className="pp-lives" aria-label={`${lives} of ${max} lives`}>
    {Array.from({ length: max }, (_, i) => (
      <span key={i} className={`pp-life ${i < lives ? 'is-full' : ''}`} aria-hidden="true">
        {i < lives ? '●' : '○'}
      </span>
    ))}
  </span>
);

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export const PufferPartyView: React.FC<PufferPartyViewProps> = ({
  prompts,
  buddyId,
  soundEnabled,
  lowPowerMode,
  onExit,
  onOpenMenu,
  onToggleSound,
}) => {
  const reduced = usePrefersReducedMotion();
  const animate = !reduced && !lowPowerMode;

  const [phase, setPhase] = useState<PartyPhase>('lobby');
  const [config, setConfig] = useState<PufferPartyConfig>({
    mode: 'solo_bots',
    playerCount: 3,
    livesPerPlayer: 3,
    difficulty: 'normal',
    pack: 'all',
  });
  const [game, setGame] = useState<GameState | null>(null);
  const gameRef = useRef<GameState | null>(null);
  const configRef = useRef(config);
  configRef.current = config;

  const [urgency, setUrgency] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; key: number } | null>(null);
  const [botStatus, setBotStatus] = useState<{ token: number; typed: string; stumbling: boolean } | null>(null);

  const fuseEndRef = useRef(0);
  const fuseTotalRef = useRef(FUSE_MAX_MS);
  const lastTickSecRef = useRef(-1);
  const explodeTimerRef = useRef<number | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = useCallback((next: GameState | null) => {
    gameRef.current = next;
    setGame(next);
  }, []);

  const pool = useMemo(() => {
    const valid = prompts.filter((p) => p.answers.length > 0);
    const filtered = config.pack === 'all' ? valid : valid.filter((p) => p.pack === config.pack);
    return filtered.length > 0 ? filtered : valid;
  }, [prompts, config.pack]);

  const packCounts = useMemo(() => {
    const counts: Record<string, number> = { all: prompts.length };
    for (const p of prompts) counts[p.pack] = (counts[p.pack] ?? 0) + 1;
    return counts;
  }, [prompts]);

  const armFuse = useCallback(() => {
    const total = rand(FUSE_MIN_MS, FUSE_MAX_MS) * (isSpectating(gameRef.current) ? 0.5 : 1);
    fuseTotalRef.current = total;
    fuseEndRef.current = performance.now() + total;
    lastTickSecRef.current = -1;
    setUrgency(0);
  }, []);

  // ---- lifecycle helpers -------------------------------------------------

  const clearTimers = useCallback(() => {
    window.clearTimeout(explodeTimerRef.current);
    explodeTimerRef.current = undefined;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const startGame = useCallback(() => {
    clearTimers();
    const cfg = configRef.current;
    if (pool.length === 0) return;
    const otherBuddies = shuffle(BUDDY_LIST.map((b) => b.id).filter((id) => id !== buddyId));
    const players: PufferPlayer[] = Array.from({ length: cfg.playerCount }, (_, i) => {
      const isBot = cfg.mode === 'solo_bots' && i > 0;
      const bId: BuddyId = i === 0 ? buddyId : otherBuddies[(i - 1) % Math.max(1, otherBuddies.length)] ?? buddyId;
      return {
        id: `p${i}`,
        name: cfg.mode === 'solo_bots' ? (i === 0 ? 'You' : BOT_NAMES[(i - 1) % BOT_NAMES.length]) : `Player ${i + 1}`,
        isBot,
        buddyId: bId,
        lives: cfg.livesPerPlayer,
        maxLives: cfg.livesPerPlayer,
        eliminated: false,
        score: 0,
        answersGiven: 0,
        color: PLAYER_COLORS[i % PLAYER_COLORS.length],
      };
    });
    const { prompt, queue } = drawPrompt([], pool);
    const first = cfg.mode === 'solo_bots' ? 0 : Math.floor(Math.random() * players.length);
    commit({
      players,
      turn: first,
      turnToken: 1,
      prompt,
      queue,
      pool,
      used: [],
      round: 1,
      exploding: false,
      splash: null,
      lastAccepted: null,
      elimOrder: [],
      winnerId: null,
    });
    setInputValue('');
    setFeedback(null);
    setBotStatus(null);
    armFuse();
    setPhase('playing');
    soundEngine.playDiveLaunch();
  }, [armFuse, buddyId, clearTimers, commit, pool]);

  const backToLobby = useCallback(() => {
    clearTimers();
    commit(null);
    setBotStatus(null);
    setFeedback(null);
    setInputValue('');
    setUrgency(0);
    setPhase('lobby');
  }, [clearTimers, commit]);

  // ---- core actions --------------------------------------------------------

  const passBomb = useCallback(
    (text: string, tier: RarityTier, points: number) => {
      const g = gameRef.current;
      if (!g || g.exploding) return;
      const me = g.players[g.turn];
      const players = g.players.map((p, i) =>
        i === g.turn ? { ...p, score: p.score + points, answersGiven: p.answersGiven + 1 } : p,
      );
      const now = performance.now();
      const remaining = fuseEndRef.current - now;
      if (remaining < FUSE_PASS_FLOOR_MS) {
        fuseEndRef.current = now + FUSE_PASS_FLOOR_MS;
        fuseTotalRef.current = Math.max(fuseTotalRef.current, FUSE_PASS_FLOOR_MS + 2_000);
      }
      commit({
        ...g,
        players,
        turn: nextAliveIndex(players, g.turn),
        turnToken: g.turnToken + 1,
        used: [...g.used, answerKey(text)],
        lastAccepted: { text, tier, by: me.name, color: me.color, key: now },
      });
      setBotStatus(null);
      soundEngine.playTierReveal(tier);
    },
    [commit],
  );

  const explode = useCallback(() => {
    const g = gameRef.current;
    if (!g || g.exploding) return;
    const victim = g.players[g.turn];
    const lives = Math.max(0, victim.lives - 1);
    const eliminated = lives === 0;
    const players = g.players.map((p, i) => (i === g.turn ? { ...p, lives, eliminated } : p));
    commit({
      ...g,
      players,
      exploding: true,
      turnToken: g.turnToken + 1,
      splash: { name: victim.name, eliminated, color: victim.color },
      elimOrder: eliminated ? [...g.elimOrder, victim.id] : g.elimOrder,
    });
    setUrgency(1);
    setBotStatus(null);
    setInputValue('');
    soundEngine.playPufferExplode();

    window.clearTimeout(explodeTimerRef.current);
    explodeTimerRef.current = window.setTimeout(() => {
      const cur = gameRef.current;
      if (!cur) return;
      const alive = cur.players.filter((p) => !p.eliminated);
      if (alive.length <= 1) {
        commit({ ...cur, exploding: false, winnerId: alive[0]?.id ?? null });
        setPhase('victory');
        soundEngine.playVictory();
        return;
      }
      const startIdx = cur.players[cur.turn].eliminated ? nextAliveIndex(cur.players, cur.turn) : cur.turn;
      const { prompt, queue } = drawPrompt(cur.queue, cur.pool);
      commit({
        ...cur,
        prompt,
        queue,
        used: [],
        round: cur.round + 1,
        turn: startIdx,
        turnToken: cur.turnToken + 1,
        exploding: false,
        splash: null,
        lastAccepted: null,
      });
      armFuse();
    }, EXPLOSION_PAUSE_MS);
  }, [armFuse, commit]);

  const finishNow = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    clearTimers();
    const alive = g.players.filter((p) => !p.eliminated).sort((a, b) => b.lives - a.lives || b.score - a.score);
    commit({ ...g, exploding: false, splash: null, winnerId: alive[0]?.id ?? null, turnToken: g.turnToken + 1 });
    setBotStatus(null);
    setPhase('victory');
    soundEngine.playVictory();
  }, [clearTimers, commit]);

  // ---- fuse loop ------------------------------------------------------------

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      const g = gameRef.current;
      if (!g || g.exploding) return;
      const now = performance.now();
      const remaining = fuseEndRef.current - now;
      if (remaining <= 0) {
        explode();
        return;
      }
      const u = Math.min(1, Math.max(0, 1 - remaining / fuseTotalRef.current));
      setUrgency(u);
      const sec = Math.floor(now / 1000);
      if (u > 0.45 && sec !== lastTickSecRef.current) {
        lastTickSecRef.current = sec;
        soundEngine.playPufferTick(u);
      }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [phase, explode]);

  // ---- bot brain --------------------------------------------------------------

  const turnToken = game?.turnToken ?? 0;
  const currentPlayer = game ? game.players[game.turn] : null;
  const botTurn = phase === 'playing' && !!game && !game.exploding && !!currentPlayer?.isBot;

  useEffect(() => {
    if (!botTurn) return;
    const token = turnToken;
    const base = BOT_PROFILES[configRef.current.difficulty];
    const k = isSpectating(gameRef.current) ? SPECTATE_SPEED : 1;
    const profile: BotProfile = { ...base, thinkMin: base.thinkMin * k, thinkMax: base.thinkMax * k, charMs: base.charMs * k };
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };
    const stillMyTurn = () => {
      const g = gameRef.current;
      return !!g && !g.exploding && g.turnToken === token;
    };

    const typeOut = (text: string, stumbling: boolean, done: () => void) => {
      let i = 0;
      const step = () => {
        if (!stillMyTurn()) return;
        i += 1;
        setBotStatus({ token, typed: text.slice(0, i), stumbling });
        if (i < text.length) later(step, profile.charMs * rand(0.6, 1.4));
        else later(done, 260);
      };
      step();
    };

    const attempt = () => {
      if (!stillMyTurn()) return;
      const g = gameRef.current!;
      const usedSet = new Set(g.used);
      const available = g.prompt.answers.filter((a) => !usedSet.has(answerKey(a.text)));
      const stumble = available.length === 0 || Math.random() < profile.stumble;
      if (stumble) {
        const usedText = g.lastAccepted?.text;
        const bad =
          usedText && Math.random() < 0.5 ? usedText : STUMBLE_LINES[Math.floor(Math.random() * STUMBLE_LINES.length)];
        typeOut(bad, true, () => {
          if (!stillMyTurn()) return;
          soundEngine.playReject();
          setBotStatus({ token, typed: '', stumbling: false });
          later(() => attempt(), rand(profile.thinkMin, profile.thinkMax) * 0.6);
        });
        return;
      }
      const choice = weightedPick<AnswerEntry>(available, (a) => profile.weights[a.tier]);
      if (!choice) return;
      typeOut(choice.text, false, () => {
        if (!stillMyTurn()) return;
        passBomb(choice.text, choice.tier, TIER_META[choice.tier].points);
      });
    };

    setBotStatus({ token, typed: '', stumbling: false });
    later(() => attempt(), rand(profile.thinkMin, profile.thinkMax));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [botTurn, turnToken, passBomb]);

  // ---- human input ------------------------------------------------------------

  const humanTurn = phase === 'playing' && !!game && !game.exploding && !!currentPlayer && !currentPlayer.isBot;

  useEffect(() => {
    if (humanTurn) {
      setInputValue('');
      setFeedback(null);
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [humanTurn, turnToken]);

  const shakeInput = useCallback(() => {
    const el = inputRef.current;
    if (!el || reduced || typeof el.animate !== 'function') return;
    el.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-8px)' },
        { transform: 'translateX(7px)' },
        { transform: 'translateX(-5px)' },
        { transform: 'translateX(3px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 380, easing: 'ease-out' },
    );
  }, [reduced]);

  const submitHuman = useCallback(() => {
    const g = gameRef.current;
    if (!g || g.exploding) return;
    const cur = g.players[g.turn];
    if (cur.isBot) return;
    const raw = inputValue.trim();
    if (!raw) return;
    const match = evaluateAnswer(g.prompt, raw, true);
    if (!match.matched) {
      setFeedback({ text: 'no echo. try again', key: performance.now() });
      soundEngine.playReject();
      shakeInput();
      return;
    }
    const canonical = match.entry?.text ?? match.canonicalText;
    if (g.used.includes(answerKey(canonical))) {
      setFeedback({ text: 'already used!', key: performance.now() });
      soundEngine.playReject();
      shakeInput();
      return;
    }
    setFeedback(null);
    setInputValue('');
    passBomb(canonical, match.tier, match.points);
  }, [inputValue, passBomb, shakeInput]);

  // ---- derived view data --------------------------------------------------------

  const seats = useMemo(() => {
    if (!game) return [];
    const n = game.players.length;
    return game.players.map((p, i) => {
      const angle = Math.PI / 2 + (i * 2 * Math.PI) / n;
      return { player: p, x: 50 + 41 * Math.cos(angle), y: 50 + 39 * Math.sin(angle), index: i };
    });
  }, [game]);

  const standings = useMemo(() => {
    if (!game) return [];
    const alive = game.players.filter((p) => !p.eliminated).sort((a, b) => b.lives - a.lives || b.score - a.score);
    const out = [...game.elimOrder]
      .reverse()
      .map((id) => game.players.find((p) => p.id === id))
      .filter((p): p is PufferPlayer => !!p);
    return [...alive, ...out];
  }, [game]);

  const winner = game?.winnerId ? game.players.find((p) => p.id === game.winnerId) ?? null : null;

  // Escape key: clear input during play
  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setInputValue('');
      setFeedback(null);
    }
  };

  const shakeDur = `${(0.6 - urgency * 0.42).toFixed(2)}s`;
  const auraDur = `${(1.8 - urgency * 0.9).toFixed(2)}s`; // never faster than 0.9s

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <main className={`pp-root ${animate ? '' : 'pp-still'}`} aria-labelledby="pp-title">
      <style>{PARTY_CSS}</style>

      <header className="pp-topbar">
        <button type="button" className="pp-icon-btn" onClick={onOpenMenu} aria-label="Open menu">
          ☰
        </button>
        <h1 id="pp-title" className="pp-title">
          PUFFER PARTY
        </h1>
        {phase === 'playing' && game && <span className="pp-round">ROUND {game.round}</span>}
        <span className="pp-spacer" />
        <button
          type="button"
          className="pp-icon-btn"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          aria-pressed={!soundEnabled}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
            <path d="M2 6h3l4-3v10l-4-3H2z" />
            {soundEnabled ? (
              <path d="M11 5.5c1.1 1.1 1.1 3.9 0 5M12.8 3.6c2.2 2.2 2.2 6.6 0 8.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
            ) : (
              <path d="M11 6l4 4M15 6l-4 4" fill="none" stroke="#ff4d6d" strokeWidth="1.6" strokeLinecap="square" />
            )}
          </svg>
        </button>
        {phase === 'lobby' ? (
          <button type="button" className="pp-text-btn" onClick={onExit}>
            HOME
          </button>
        ) : (
          <button type="button" className="pp-text-btn" onClick={backToLobby}>
            EXIT TO LOBBY
          </button>
        )}
      </header>

      {/* ------------------------------ LOBBY ------------------------------ */}
      {phase === 'lobby' && (
        <section className="pp-lobby" aria-label="Puffer Party lobby">
          <div className="pp-hero">
            <div className="pp-hero-puffer">
              <SpriteCanvas kind="puffer" size={110} animate={animate} urgency={0.25} label="Puffer bomb" />
            </div>
            <p className="pp-tag">
              Hot-potato category chaos. Name an answer to pass the puffer — whoever's holding it when it pops gets
              splashed. Last diver floating wins!
            </p>
          </div>

          <div className="pp-config">
            <OptionGroup
              label="Mode"
              value={config.mode}
              options={[
                { id: 'solo_bots', label: 'Solo vs AI Bots' },
                { id: 'pass_play', label: 'Local Pass & Play' },
              ]}
              onChange={(mode) => setConfig((c) => ({ ...c, mode }))}
            />
            <OptionGroup
              label="Players"
              value={config.playerCount}
              options={[
                { id: 2, label: '2 · 1v1' },
                { id: 3, label: '3' },
                { id: 4, label: '4' },
                { id: 5, label: '5' },
                { id: 6, label: '6' },
              ]}
              onChange={(playerCount) => setConfig((c) => ({ ...c, playerCount }))}
            />
            <OptionGroup
              label="Lives"
              value={config.livesPerPlayer}
              options={[
                { id: 2, label: '2' },
                { id: 3, label: '3' },
                { id: 4, label: '4' },
              ]}
              onChange={(livesPerPlayer) => setConfig((c) => ({ ...c, livesPerPlayer }))}
            />
            {config.mode === 'solo_bots' && (
              <OptionGroup
                label="Bot Difficulty"
                value={config.difficulty}
                options={DIFFICULTY_OPTIONS}
                onChange={(difficulty) => setConfig((c) => ({ ...c, difficulty }))}
              />
            )}
            <OptionGroup
              label="Category Pack"
              value={config.pack}
              options={PACK_OPTIONS.map((p) => ({
                ...p,
                label: `${p.label}${packCounts[p.id] ? ` (${packCounts[p.id]})` : ''}`,
              }))}
              onChange={(pack) => setConfig((c) => ({ ...c, pack }))}
            />
            {config.mode === 'solo_bots' && (
              <p className="pp-diff-hint">
                {DIFFICULTY_OPTIONS.find((d) => d.id === config.difficulty)?.hint}
              </p>
            )}
          </div>

          <button type="button" className="pp-start" onClick={startGame} disabled={pool.length === 0}>
            START PUFFER PARTY
          </button>
          {pool.length === 0 && <p className="pp-diff-hint">No prompts loaded yet.</p>}
          <p className="pp-free">100% free · no ads · no unlocks</p>
        </section>
      )}

      {/* ------------------------------ PLAYING ------------------------------ */}
      {phase === 'playing' && game && (
        <section className="pp-play" aria-label="Puffer Party game">
          {isSpectating(game) && (
            <div className="pp-spectate" role="status">
              <span>You're out! Bots are finishing at ⏩ speed.</span>
              <button type="button" className="pp-text-btn" onClick={finishNow}>
                SKIP TO RESULTS
              </button>
            </div>
          )}
          <div className="pp-table">
            {seats.map(({ player, x, y, index }) => {
              const active = index === game.turn && !game.exploding;
              const splashed = game.exploding && index === game.turn;
              return (
                <div
                  key={player.id}
                  className={`pp-seat ${active ? 'is-active' : ''} ${player.eliminated ? 'is-out' : ''} ${splashed ? 'is-splashed' : ''}`}
                  style={{ left: `${x}%`, top: `${y}%`, ['--seat-color' as string]: player.color }}
                  aria-label={`${player.name}${player.isBot ? ' (bot)' : ''}: ${player.lives} lives, ${player.score} points${player.eliminated ? ', eliminated' : ''}${active ? ', holding the puffer' : ''}`}
                >
                  <div className="pp-seat-ring">
                    <SpriteCanvas kind="buddy" buddyId={player.buddyId} size={44} animate={animate && !player.eliminated} />
                  </div>
                  <div className="pp-seat-name">
                    {player.name}
                    {player.isBot && <span className="pp-bot-tag">BOT</span>}
                  </div>
                  <Lives lives={player.lives} max={player.maxLives} />
                  <div className="pp-seat-score">{player.score} pts</div>
                  {active && player.isBot && botStatus?.token === game.turnToken && (
                    <div className={`pp-bot-bubble ${botStatus.stumbling ? 'is-stumble' : ''}`} aria-live="polite">
                      {botStatus.typed ? (
                        botStatus.typed
                      ) : (
                        <span className="pp-thinking">
                          thinking<span>.</span>
                          <span>.</span>
                          <span>.</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="pp-arena">
              <div className="pp-category" key={game.prompt.id + game.round}>
                <span className="pp-category-tag">{game.prompt.category}</span>
                <span className="pp-category-text">{game.prompt.prompt}</span>
              </div>
              <div
                className={`pp-bomb ${game.exploding ? 'is-exploding' : ''}`}
                style={{ ['--shake-dur' as string]: shakeDur, ['--aura-dur' as string]: auraDur, ['--urg' as string]: urgency.toFixed(2) }}
              >
                <div className="pp-aura" aria-hidden="true" />
                <div className="pp-bomb-sprite">
                  <SpriteCanvas
                    kind="puffer"
                    size={120}
                    animate={animate}
                    urgency={urgency}
                    exploding={game.exploding}
                    label="Puffer bomb"
                  />
                </div>
                {game.exploding && <div className="pp-burst" aria-hidden="true" />}
              </div>
              <div className="pp-arena-msg" role="status" aria-live="polite">
                {game.exploding && game.splash ? (
                  <span className="pp-splash" style={{ color: game.splash.color }}>
                    💥 {game.splash.name} got splashed!{game.splash.eliminated ? ' ELIMINATED' : ''}
                  </span>
                ) : game.lastAccepted ? (
                  <span className="pp-accepted" key={game.lastAccepted.key}>
                    <span style={{ color: game.lastAccepted.color }}>{game.lastAccepted.by}</span>{' '}
                    <strong style={{ color: TIER_META[game.lastAccepted.tier].color }}>{game.lastAccepted.text}</strong>{' '}
                    <span
                      className="pp-pill"
                      style={{ background: TIER_META[game.lastAccepted.tier].color }}
                    >
                      +{TIER_META[game.lastAccepted.tier].points} passed!
                    </span>
                  </span>
                ) : (
                  <span className="pp-hint">
                    {currentPlayer?.isBot ? `${currentPlayer.name} holds the puffer…` : 'name one to pass the puffer!'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <form
            className={`pp-inputbar ${humanTurn ? '' : 'is-waiting'}`}
            onSubmit={(e) => {
              e.preventDefault();
              submitHuman();
            }}
          >
            <label htmlFor="pp-input" className="pp-input-label" style={{ color: currentPlayer?.color }}>
              {humanTurn
                ? config.mode === 'pass_play'
                  ? `${currentPlayer?.name}, your turn!`
                  : 'Your turn!'
                : game.exploding
                  ? 'POP!'
                  : `${currentPlayer?.name} is thinking…`}
            </label>
            <div className="pp-input-row">
              <input
                id="pp-input"
                ref={inputRef}
                className={`pp-input ${feedback ? 'is-bad' : ''}`}
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                onKeyDown={onInputKeyDown}
                disabled={!humanTurn}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={humanTurn ? 'type an answer + Enter' : ''}
                aria-describedby="pp-feedback"
                maxLength={80}
              />
              <button type="submit" className="pp-pass-btn" disabled={!humanTurn || !inputValue.trim()}>
                PASS ➜
              </button>
            </div>
            <div id="pp-feedback" className="pp-feedback" role="alert">
              {feedback?.text}
            </div>
          </form>
        </section>
      )}

      {/* ------------------------------ VICTORY ------------------------------ */}
      {phase === 'victory' && game && (
        <section className="pp-victory" aria-labelledby="pp-victory-title">
          <h2 id="pp-victory-title" className="pp-victory-title">
            {winner ? (winner.name === 'You' ? 'YOU WIN!' : `${winner.name.toUpperCase()} WINS!`) : 'EVERYONE GOT SPLASHED!'}
          </h2>
          <div className="pp-podium">
            {[standings[1], standings[0], standings[2]].map((p, slot) =>
              p ? (
                <div key={p.id} className={`pp-step pp-step-${slot === 1 ? 1 : slot === 0 ? 2 : 3}`}>
                  <div className="pp-step-buddy">
                    <SpriteCanvas kind="buddy" buddyId={p.buddyId} size={slot === 1 ? 72 : 52} animate={animate} />
                  </div>
                  <div className="pp-step-name" style={{ color: p.color }}>
                    {p.name}
                  </div>
                  <div className="pp-step-block" style={{ borderColor: p.color }}>
                    {slot === 1 ? '1' : slot === 0 ? '2' : '3'}
                  </div>
                </div>
              ) : (
                <div key={`empty-${slot}`} className="pp-step pp-step-empty" />
              ),
            )}
          </div>
          <table className="pp-standings">
            <caption className="pp-visually-hidden">Final standings</caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Diver</th>
                <th scope="col">Answers</th>
                <th scope="col">Score</th>
                <th scope="col">Lives</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((p, i) => (
                <tr key={p.id} className={p.id === game.winnerId ? 'is-winner' : ''}>
                  <td>{i + 1}</td>
                  <td style={{ color: p.color }}>
                    {p.name}
                    {p.isBot && <span className="pp-bot-tag">BOT</span>}
                  </td>
                  <td>{p.answersGiven}</td>
                  <td>{p.score}</td>
                  <td>
                    <Lives lives={p.lives} max={p.maxLives} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pp-victory-actions">
            <button type="button" className="pp-start" onClick={startGame}>
              PLAY AGAIN
            </button>
            <button type="button" className="pp-text-btn" onClick={backToLobby}>
              BACK TO LOBBY
            </button>
            <button type="button" className="pp-text-btn" onClick={onExit}>
              HOME
            </button>
          </div>
        </section>
      )}
    </main>
  );
};

export default PufferPartyView;

// ---------------------------------------------------------------------------
// Scoped styles
// ---------------------------------------------------------------------------

const PARTY_CSS = `
.pp-root{position:relative;z-index:2;max-width:980px;margin:0 auto;padding:12px 16px 40px;color:#e2e8f0;font-family:'Space Mono','JetBrains Mono',monospace;min-height:100vh;min-height:100dvh;box-sizing:border-box;display:flex;flex-direction:column;gap:14px}
.pp-topbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:6px 10px;border-radius:12px;background:rgba(5,10,20,.68);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);border:1px solid rgba(125,211,252,.18)}
.pp-title{margin:0;font-family:'Silkscreen',monospace;font-weight:400;font-size:18px;letter-spacing:.14em;color:#fb7185;text-shadow:0 0 12px rgba(251,113,133,.55)}
.pp-round{font-family:'Silkscreen',monospace;font-size:12px;color:#e2e8f0;padding:3px 8px;border:1px solid rgba(148,163,184,.4);border-radius:6px;background:rgba(15,23,42,.6)}
.pp-spacer{flex:1}
.pp-icon-btn,.pp-text-btn{display:inline-flex;align-items:center;justify-content:center;min-height:36px;min-width:36px;font-family:'Silkscreen',monospace;background:rgba(15,23,42,.88);color:#e0f2fe;border:1px solid rgba(125,211,252,.38);border-radius:9px;padding:7px 11px;cursor:pointer;font-size:13px}
.pp-icon-btn:hover,.pp-text-btn:hover{background:rgba(30,41,59,.95)}
.pp-root button:focus-visible,.pp-input:focus-visible{outline:2px solid #fbbf24;outline-offset:2px}
.pp-lobby{display:flex;flex-direction:column;align-items:center;gap:16px;animation:ppRise .5s ease both}
.pp-hero{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
.pp-hero-puffer{animation:ppFloat 3.4s ease-in-out infinite;filter:drop-shadow(0 0 22px rgba(251,191,36,.45))}
.pp-tag{max-width:520px;margin:0;padding:10px 16px;border-radius:12px;background:rgba(5,12,26,.8);border:1px solid rgba(125,211,252,.25);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#e2e8f0;font-size:13px;line-height:1.5}
.pp-config{width:100%;max-width:720px;display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px}
.pp-option{margin:0;border:1px solid rgba(56,189,248,.18);border-radius:12px;padding:10px 12px;background:rgba(8,16,32,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.pp-option-label{font-family:'Silkscreen',monospace;font-size:11px;letter-spacing:.16em;color:#7dd3fc;padding:0 4px;text-transform:uppercase}
.pp-option-row{display:flex;flex-wrap:wrap;gap:6px}
.pp-chip{font-family:'Space Mono',monospace;font-size:13px;padding:7px 11px;border-radius:8px;border:1px solid rgba(148,163,184,.25);background:rgba(2,6,23,.6);color:#cbd5e1;cursor:pointer;transition:all .15s ease}
.pp-chip:hover{border-color:rgba(125,211,252,.6)}
.pp-chip.is-on{background:linear-gradient(90deg,#0ea5e9,#22d3ee);border-color:#67e8f9;color:#03131c;font-weight:700;box-shadow:0 0 12px rgba(34,211,238,.45)}
.pp-diff-hint{grid-column:1/-1;margin:0;text-align:center;font-size:12px;color:#94a3b8}
.pp-start{font-family:'Silkscreen',monospace;font-size:17px;letter-spacing:.08em;padding:15px 28px;border-radius:14px;border:2px solid #fde68a;background:linear-gradient(90deg,#f59e0b,#ff4d6d);color:#fff;cursor:pointer;box-shadow:0 0 26px rgba(251,191,36,.5);animation:ppGlow 2.4s ease-in-out infinite;transition:transform .15s}
.pp-start:hover{transform:translateY(-2px) scale(1.02)}
.pp-start:disabled{opacity:.5;cursor:not-allowed;animation:none}
.pp-free{margin:0;font-size:11px;color:#64748b;letter-spacing:.1em}
.pp-play{display:flex;flex-direction:column;gap:12px;flex:1}
.pp-spectate{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:10px;padding:8px 12px;border-radius:12px;background:rgba(2,6,23,.8);border:1px solid rgba(251,191,36,.4);font-size:13px;color:#fde68a}
.pp-table{position:relative;width:100%;aspect-ratio:16/11;max-height:68vh;min-height:420px;border-radius:50%/44%;background:radial-gradient(ellipse at center,rgba(14,116,144,.25),rgba(8,16,32,.55) 60%,transparent 72%)}
.pp-seat{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;width:112px;text-align:center;transition:opacity .4s,filter .4s;z-index:2}
.pp-seat-ring{width:58px;height:58px;border-radius:50%;display:grid;place-items:center;background:rgba(2,6,23,.75);border:2px solid color-mix(in srgb,var(--seat-color) 55%,transparent);transition:box-shadow .25s,transform .25s}
.pp-seat.is-active .pp-seat-ring{border-color:var(--seat-color);box-shadow:0 0 0 3px color-mix(in srgb,var(--seat-color) 40%,transparent),0 0 22px var(--seat-color);transform:scale(1.12);animation:ppRing 1.4s ease-in-out infinite}
.pp-seat.is-out{opacity:.38;filter:grayscale(1)}
.pp-seat.is-splashed .pp-seat-ring{animation:ppSplash .6s ease both}
.pp-seat-name{font-family:'Silkscreen',monospace;font-size:12px;color:var(--seat-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.pp-bot-tag{margin-left:5px;font-size:9px;padding:0 4px;border-radius:4px;background:rgba(148,163,184,.2);color:#cbd5e1;vertical-align:middle}
.pp-lives{display:inline-flex;gap:2px;font-size:11px;color:#475569}
.pp-life.is-full{color:#38bdf8;text-shadow:0 0 6px rgba(56,189,248,.7)}
.pp-seat-score{font-size:11px;color:#94a3b8}
.pp-bot-bubble{position:absolute;bottom:calc(100% + 4px);left:50%;transform:translateX(-50%);white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis;padding:5px 10px;border-radius:10px;background:#f8fafc;color:#0f172a;font-size:12px;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.4);animation:ppPop .25s ease both}
.pp-bot-bubble::after{content:'';position:absolute;top:100%;left:50%;margin-left:-5px;border:5px solid transparent;border-top-color:#f8fafc}
.pp-bot-bubble.is-stumble{background:#fecdd3;color:#881337}
.pp-thinking span{animation:ppDot 1.2s infinite;opacity:.2}
.pp-thinking span:nth-child(2){animation-delay:.2s}
.pp-thinking span:nth-child(3){animation-delay:.4s}
.pp-arena{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:6px;width:min(52%,380px);text-align:center;z-index:1}
.pp-category{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 14px;border-radius:12px;background:rgba(2,6,23,.82);border:1px solid rgba(251,191,36,.45);box-shadow:0 0 18px rgba(251,191,36,.25);animation:ppPop .45s cubic-bezier(.2,1.5,.4,1) both, ppFloat 3s 0.5s ease-in-out infinite}
.pp-category-tag{font-family:'Silkscreen',monospace;font-size:10px;letter-spacing:.16em;color:#fbbf24;text-transform:uppercase}
.pp-category-text{font-size:clamp(13px,2.2vw,16px);font-weight:700;color:#f8fafc}
.pp-bomb{position:relative;display:grid;place-items:center;width:150px;height:150px}
.pp-bomb-sprite{animation:ppShake var(--shake-dur,.6s) ease-in-out infinite;transform-origin:center}
.pp-aura{position:absolute;inset:8px;border-radius:50%;background:radial-gradient(circle,rgba(251,113,133,calc(.15 + var(--urg,0)*.45)),transparent 68%);animation:ppAura var(--aura-dur,1.6s) ease-in-out infinite}
.pp-bomb.is-exploding .pp-bomb-sprite{animation:ppBoom .7s ease-out both}
.pp-burst{position:absolute;inset:-30px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.85),rgba(251,191,36,.6) 30%,rgba(255,77,109,.35) 55%,transparent 70%);animation:ppBurst .8s ease-out both;pointer-events:none}
.pp-arena-msg{min-height:44px;display:flex;align-items:center;justify-content:center}
.pp-accepted{font-size:14px;animation:ppPop .35s cubic-bezier(.2,1.5,.4,1) both}
.pp-pill{display:inline-block;margin-left:4px;padding:1px 8px;border-radius:999px;color:#0b1020;font-family:'Silkscreen',monospace;font-size:10px}
.pp-splash{font-family:'Silkscreen',monospace;font-size:15px;animation:ppPop .4s ease both;text-shadow:0 0 10px currentColor}
.pp-hint{font-size:12px;color:#94a3b8}
.pp-inputbar{position:sticky;bottom:8px;padding:10px 12px;border-radius:14px;background:rgba(8,16,32,.9);border:1px solid rgba(125,211,252,.3);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;flex-direction:column;gap:6px;transition:opacity .2s}
.pp-inputbar.is-waiting{opacity:.6}
.pp-input-label{font-family:'Silkscreen',monospace;font-size:12px;letter-spacing:.08em}
.pp-input-row{display:flex;gap:8px}
.pp-input{flex:1;min-width:0;font:inherit;font-size:16px;padding:10px 12px;border-radius:10px;border:1px solid rgba(125,211,252,.4);background:rgba(2,6,23,.85);color:#f8fafc}
.pp-input:disabled{opacity:.6}
.pp-input.is-bad{border-color:#fb7185}
.pp-pass-btn{font-family:'Silkscreen',monospace;padding:0 16px;border-radius:10px;border:1px solid #ff85a2;background:linear-gradient(90deg,#ff4d6d,#f43f5e);color:#fff;cursor:pointer;font-size:14px}
.pp-pass-btn:disabled{opacity:.45;cursor:not-allowed}
.pp-feedback{min-height:1.1em;font-size:12px;color:#fda4af}
.pp-victory{display:flex;flex-direction:column;align-items:center;gap:16px;animation:ppRise .5s ease both}
.pp-victory-title{margin:0;font-family:'Silkscreen',monospace;font-weight:400;font-size:clamp(22px,5vw,36px);color:#fbbf24;text-shadow:0 0 18px rgba(251,191,36,.7);animation:ppPop .6s cubic-bezier(.2,1.5,.4,1) both}
.pp-podium{display:flex;align-items:flex-end;gap:10px}
.pp-step{display:flex;flex-direction:column;align-items:center;gap:4px;width:110px}
.pp-step-buddy{animation:ppFloat 2.8s ease-in-out infinite}
.pp-step-name{font-family:'Silkscreen',monospace;font-size:12px}
.pp-step-block{width:100%;display:grid;place-items:center;font-family:'Silkscreen',monospace;font-size:24px;color:#fff;background:rgba(15,23,42,.85);border:2px solid;border-bottom:none;border-radius:10px 10px 0 0}
.pp-step-1 .pp-step-block{height:110px;background:linear-gradient(rgba(251,191,36,.35),rgba(15,23,42,.85))}
.pp-step-2 .pp-step-block{height:78px}
.pp-step-3 .pp-step-block{height:56px}
.pp-step-1 .pp-step-buddy{filter:drop-shadow(0 0 14px rgba(251,191,36,.7))}
.pp-standings{width:100%;max-width:560px;border-collapse:collapse;background:rgba(8,16,32,.75);border-radius:12px;overflow:hidden;font-size:13px}
.pp-standings th,.pp-standings td{padding:8px 10px;text-align:left;border-bottom:1px solid rgba(148,163,184,.12)}
.pp-standings th{font-family:'Silkscreen',monospace;font-weight:400;font-size:11px;color:#7dd3fc;letter-spacing:.1em}
.pp-standings tr.is-winner{background:rgba(251,191,36,.1)}
.pp-victory-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center}
.pp-visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@keyframes ppRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes ppFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes ppGlow{0%,100%{box-shadow:0 0 18px rgba(251,191,36,.4)}50%{box-shadow:0 0 34px rgba(255,77,109,.6)}}
@keyframes ppRing{0%,100%{box-shadow:0 0 0 3px color-mix(in srgb,var(--seat-color) 40%,transparent),0 0 14px var(--seat-color)}50%{box-shadow:0 0 0 5px color-mix(in srgb,var(--seat-color) 25%,transparent),0 0 26px var(--seat-color)}}
@keyframes ppShake{0%,100%{transform:rotate(0) translate(0,0)}25%{transform:rotate(calc(var(--urg,0)*-7deg)) translate(calc(var(--urg,0)*-3px),0)}75%{transform:rotate(calc(var(--urg,0)*7deg)) translate(calc(var(--urg,0)*3px),0)}}
@keyframes ppAura{0%,100%{transform:scale(.9);opacity:.7}50%{transform:scale(1.12);opacity:1}}
@keyframes ppBoom{0%{transform:scale(1)}35%{transform:scale(1.5)}100%{transform:scale(.2);opacity:0}}
@keyframes ppBurst{0%{transform:scale(.2);opacity:1}100%{transform:scale(1.6);opacity:0}}
@keyframes ppPop{0%{opacity:0;transform:scale(.7)}100%{opacity:1;transform:scale(1)}}
@keyframes ppDot{0%,100%{opacity:.2}50%{opacity:1}}
@keyframes ppSplash{0%{transform:scale(1.2)}40%{transform:scale(.8) rotate(-8deg)}100%{transform:scale(1)}}
@media (max-width:640px){
  .pp-table{aspect-ratio:auto;height:min(78vh,560px);min-height:460px;border-radius:24px}
  .pp-seat{width:86px}
  .pp-seat-ring{width:46px;height:46px}
  .pp-arena{width:62%}
  .pp-bomb{width:116px;height:116px}
  .pp-config{grid-template-columns:1fr}
}
.pp-still *,.pp-still *::before,.pp-still *::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important}
@media (prefers-reduced-motion:reduce){
  .pp-root *,.pp-root *::before,.pp-root *::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important}
}
`;
