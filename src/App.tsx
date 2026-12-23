import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { MAX_ROUNDS, ROUND_TIME_SECONDS } from './types/game';
import type {
  AppView,
  BearingRank,
  BuddyId,
  DiveDefinition,
  DiveSessionState,
  PackId,
  PlayerProfile,
  PlayerSettings,
  PromptData,
  RoundResult,
  SceneState,
} from './types/game';
import {
  ARCHIVE_DIVES,
  ALL_PACK_METAS,
  PACK_DIVES,
  PROMPT_MAP,
  getDailyDive,
  getDiveById,
  getPackMeta,
  getPufferPrompts,
  getUnlimitedDive,
} from './data/dives';
import { computePercentile, evaluateAnswer, getBearingRank } from './engine/matcher';
import {
  buildShareText,
  loadProfile,
  loadSettings,
  recordDiveCompletion,
  resetProfile,
  saveProfile,
  saveSettings,
} from './engine/storage';
import { soundEngine } from './graphics/audio';
import { SceneCanvas } from './components/SceneCanvas';
import { LandingView } from './components/LandingView';
import { DiveHud } from './components/DiveHud';
import { HowToPlayModal, MenuModal, SettingsModal, WardrobeModal } from './components/Modals';
import { ArchiveView, LogbookView, ThemedPacksView } from './components/CatalogViews';
import { SummaryView } from './components/SummaryView';
import { PufferPartyView } from './components/PufferPartyView';

// ============================================================================
// Constants
// ============================================================================

const COUNTDOWN_STEP_MS = 600; // 2 -> 1 -> go -> active  (≈1.8s total)
const SINK_FALLBACK_MS = 3600;
const TIMER_TICK_MS = 100;
const REJECTED_LOG_CAP = 300;
const PACK_IDS: PackId[] = ['ocean', 'movies', 'words', 'sports', 'geography'];

// ============================================================================
// Hash routing
// ============================================================================

type Route =
  | { kind: 'landing' }
  | { kind: 'daily' }
  | { kind: 'unlimited' }
  | { kind: 'archive' }
  | { kind: 'packs' }
  | { kind: 'pack'; packId: PackId; diveId?: string }
  | { kind: 'dive'; diveId: string }
  | { kind: 'party' }
  | { kind: 'logbook' };

function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/^\/+/, '').replace(/\/+$/, '');
  const [head, a, b] = path.split('/').map((s) => decodeURIComponent(s));
  switch (head) {
    case '':
      return { kind: 'landing' };
    case 'daily':
      return { kind: 'daily' };
    case 'unlimited':
      return { kind: 'unlimited' };
    case 'archive':
      return a ? { kind: 'dive', diveId: a } : { kind: 'archive' };
    case 'packs':
      return { kind: 'packs' };
    case 'pack':
      if (a && (PACK_IDS as string[]).includes(a)) return { kind: 'pack', packId: a as PackId, diveId: b || undefined };
      return { kind: 'packs' };
    case 'dive':
      return a ? { kind: 'dive', diveId: a } : { kind: 'landing' };
    case 'party':
      return { kind: 'party' };
    case 'logbook':
      return { kind: 'logbook' };
    default:
      return { kind: 'landing' };
  }
}

function hashForDive(dive: DiveDefinition): string {
  switch (dive.mode) {
    case 'daily':
      return '#/daily';
    case 'unlimited':
      return '#/unlimited';
    case 'pack':
      return `#/pack/${dive.pack}/${encodeURIComponent(dive.id)}`;
    default:
      return `#/archive/${encodeURIComponent(dive.id)}`;
  }
}

function hashForView(view: AppView): string {
  switch (view) {
    case 'landing':
      return '#/';
    case 'archive':
      return '#/archive';
    case 'packs':
      return '#/packs';
    case 'party':
      return '#/party';
    case 'logbook':
      return '#/logbook';
    default:
      return '#/';
  }
}

// ============================================================================
// Helpers
// ============================================================================

function resolvePrompts(dive: DiveDefinition): PromptData[] {
  return dive.promptIds
    .map((id) => PROMPT_MAP[id])
    .filter((p): p is PromptData => !!p)
    .slice(0, MAX_ROUNDS);
}

function createSession(dive: DiveDefinition): DiveSessionState {
  return {
    dive,
    prompts: resolvePrompts(dive),
    currentRound: 0,
    phase: 'countdown',
    timeRemaining: ROUND_TIME_SECONDS,
    countdownValue: 2,
    totalScore: 0,
    totalDepthMeters: 0,
    results: [],
    lastRejection: null,
    rejectedGuesses: [],
    activeRoundResult: null,
    targetDepthMeters: 0,
  };
}

function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function sinkDurationFor(gainMeters: number): number {
  // deeper catches sink a little longer, but always settle well before the fallback
  return 1100 + Math.min(1, gainMeters / 1000) * 1300;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function todayKey(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

interface SummaryInfo {
  percentile: number;
  rank: BearingRank;
  isNewBest: boolean;
}

// ============================================================================
// App
// ============================================================================

export function App() {
  // ---------------- persistent state ----------------
  const [settings, setSettings] = useState<PlayerSettings>(() => loadSettings());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);
  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  // ---------------- view / modal state ----------------
  const [view, setView] = useState<AppView>('landing');
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [howToOpen, setHowToOpen] = useState(false);

  // ---------------- dive state ----------------
  const [session, setSessionState] = useState<DiveSessionState | null>(null);
  const sessionRef = useRef<DiveSessionState | null>(null);
  const commitSession = useCallback((next: DiveSessionState | null) => {
    sessionRef.current = next;
    setSessionState(next);
  }, []);
  const [inputValue, setInputValue] = useState('');
  const [displayDepth, setDisplayDepth] = useState(0);
  const [summary, setSummary] = useState<SummaryInfo | null>(null);

  const countdownTimers = useRef<number[]>([]);
  const sinkFallbackRef = useRef<number | undefined>(undefined);
  const sinkHandledRoundRef = useRef<number>(-1);
  const roundStartRef = useRef(0);
  const lastTickSecondRef = useRef<number>(-1);
  const sinkAnimRef = useRef<number>(0);

  const dailyDive = useMemo(() => getDailyDive(), []);
  const buddyId: BuddyId = settings.selectedBuddy;
  const activePack: PackId = session?.dive.pack ?? 'ocean';
  const packTheme = useMemo(() => getPackMeta(activePack), [activePack]);
  const pufferPrompts = useMemo(() => getPufferPrompts(), []);

  // Reset scroll position when switching top-level views.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view]);

  // ---------------- global document sync ----------------
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.colorblind = settings.colorblindMode ? 'true' : 'false';
    root.dataset.scanlines = settings.scanlinesEnabled ? 'true' : 'false';
    root.dataset.lowPower = settings.lowPowerMode ? 'true' : 'false';
  }, [settings.colorblindMode, settings.scanlinesEnabled, settings.lowPowerMode]);

  useEffect(() => {
    soundEngine.setEnabled(settings.soundEnabled);
    soundEngine.setVolume(settings.soundVolume);
  }, [settings.soundEnabled, settings.soundVolume]);

  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<PlayerSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
  }, []);
  const toggleSound = useCallback(() => {
    setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }));
  }, []);

  // ---------------- timers housekeeping ----------------
  const clearCountdown = useCallback(() => {
    countdownTimers.current.forEach((t) => window.clearTimeout(t));
    countdownTimers.current = [];
  }, []);
  const clearSink = useCallback(() => {
    window.clearTimeout(sinkFallbackRef.current);
    sinkFallbackRef.current = undefined;
    cancelAnimationFrame(sinkAnimRef.current);
  }, []);
  const stopDive = useCallback(() => {
    clearCountdown();
    clearSink();
  }, [clearCountdown, clearSink]);
  useEffect(() => stopDive, [stopDive]);

  // ---------------- dive state machine ----------------
  const runCountdown = useCallback(() => {
    clearCountdown();
    const set = (patch: Partial<DiveSessionState>) => {
      const cur = sessionRef.current;
      if (!cur) return;
      commitSession({ ...cur, ...patch });
    };
    countdownTimers.current.push(
      window.setTimeout(() => set({ countdownValue: 1 }), COUNTDOWN_STEP_MS),
      window.setTimeout(() => set({ countdownValue: 0 }), COUNTDOWN_STEP_MS * 2),
      window.setTimeout(() => {
        const cur = sessionRef.current;
        if (!cur || cur.phase !== 'countdown') return;
        roundStartRef.current = performance.now();
        lastTickSecondRef.current = Math.ceil(ROUND_TIME_SECONDS);
        commitSession({ ...cur, phase: 'active', timeRemaining: ROUND_TIME_SECONDS, countdownValue: 0 });
      }, COUNTDOWN_STEP_MS * 3),
    );
  }, [clearCountdown, commitSession]);

  const startDive = useCallback(
    (dive: DiveDefinition) => {
      stopDive();
      const next = createSession(dive);
      if (next.prompts.length === 0) return;
      sinkHandledRoundRef.current = -1;
      commitSession(next);
      setInputValue('');
      setDisplayDepth(0);
      setSummary(null);
      setView('playing');
      setMenuOpen(false);
      runCountdown();
    },
    [commitSession, runCountdown, stopDive],
  );

  const recordTimeout = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur || cur.phase !== 'active') return;
    const prompt = cur.prompts[cur.currentRound];
    const result: RoundResult = {
      roundIndex: cur.currentRound,
      prompt,
      rawInput: '',
      canonicalText: '',
      wasCorrected: false,
      tier: 'miss',
      points: 0,
      depthMeters: 0,
      timeUsedSeconds: ROUND_TIME_SECONDS,
    };
    commitSession({
      ...cur,
      phase: 'reveal',
      timeRemaining: 0,
      results: [...cur.results, result],
      activeRoundResult: result,
      targetDepthMeters: cur.totalDepthMeters,
      lastRejection: null,
    });
    setInputValue('');
    soundEngine.playTierReveal('miss');
  }, [commitSession]);

  // active timer: real-time delta so it never drifts (works when throttled too)
  const phase = session?.phase;
  useEffect(() => {
    if (phase !== 'active') return;
    const tick = () => {
      const cur = sessionRef.current;
      if (!cur || cur.phase !== 'active') return;
      const elapsed = (performance.now() - roundStartRef.current) / 1000;
      const remaining = Math.max(0, ROUND_TIME_SECONDS - elapsed);
      const whole = Math.ceil(remaining);
      if (whole !== lastTickSecondRef.current && remaining > 0) {
        lastTickSecondRef.current = whole;
        soundEngine.playSonarTick(whole <= 5);
      }
      if (remaining <= 0) {
        recordTimeout();
        return;
      }
      commitSession({ ...cur, timeRemaining: remaining });
    };
    const id = window.setInterval(tick, TIMER_TICK_MS);
    return () => window.clearInterval(id);
  }, [phase, commitSession, recordTimeout]);

  const handleSinkComplete = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur || cur.phase !== 'sinking' || !cur.activeRoundResult) return;
    if (sinkHandledRoundRef.current === cur.currentRound) return;
    sinkHandledRoundRef.current = cur.currentRound;
    clearSink();
    const r = cur.activeRoundResult;
    commitSession({
      ...cur,
      phase: 'reveal',
      results: [...cur.results, r],
      totalScore: cur.totalScore + r.points,
      totalDepthMeters: cur.totalDepthMeters + r.depthMeters,
      targetDepthMeters: cur.totalDepthMeters + r.depthMeters,
    });
    setDisplayDepth(cur.totalDepthMeters + r.depthMeters);
    soundEngine.playTierReveal(r.tier);
  }, [clearSink, commitSession]);

  const submitAnswer = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur || cur.phase !== 'active') return;
    const raw = inputValue.trim();
    if (!raw) return;
    const prompt = cur.prompts[cur.currentRound];
    const match = evaluateAnswer(prompt, raw, settings.answerCorrections);
    if (!match.matched) {
      commitSession({
        ...cur,
        lastRejection: raw,
        rejectedGuesses: [...cur.rejectedGuesses, raw],
      });
      setProfile((p) => ({
        ...p,
        rejectedLog: [...p.rejectedLog, `${prompt.id}::${raw}`].slice(-REJECTED_LOG_CAP),
      }));
      soundEngine.playReject();
      return;
    }
    const elapsed = (performance.now() - roundStartRef.current) / 1000;
    const result: RoundResult = {
      roundIndex: cur.currentRound,
      prompt,
      rawInput: raw,
      canonicalText: match.canonicalText,
      wasCorrected: match.wasCorrected,
      tier: match.tier,
      points: match.points,
      depthMeters: match.depthMeters,
      timeUsedSeconds: Math.min(ROUND_TIME_SECONDS, Math.round(elapsed * 10) / 10),
      lore: match.entry?.lore,
    };
    setInputValue('');
    const target = cur.totalDepthMeters + match.depthMeters;
    commitSession({
      ...cur,
      phase: 'sinking',
      activeRoundResult: result,
      targetDepthMeters: target,
      lastRejection: null,
    });
    soundEngine.playDiveLaunch();

    // Animate the HUD depth counter, then settle. Fallback guarantees we never stall.
    clearSink();
    const from = cur.totalDepthMeters;
    const dur = sinkDurationFor(match.depthMeters);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      setDisplayDepth(from + (target - from) * easeInOut(t));
      if (t < 1) sinkAnimRef.current = requestAnimationFrame(step);
      else handleSinkComplete();
    };
    sinkAnimRef.current = requestAnimationFrame(step);
    sinkFallbackRef.current = window.setTimeout(handleSinkComplete, SINK_FALLBACK_MS);
  }, [inputValue, settings.answerCorrections, commitSession, clearSink, handleSinkComplete]);

  const finishDive = useCallback(
    (cur: DiveSessionState) => {
      const percentile = computePercentile(cur.totalScore);
      const rank = getBearingRank(cur.totalScore);
      const { profile: nextProfile, isNewBest } = recordDiveCompletion(
        profileRef.current,
        cur.dive,
        cur.results,
        percentile,
      );
      setProfile(nextProfile);
      setSummary({ percentile, rank, isNewBest });
      commitSession({ ...cur, phase: 'summary' });
      soundEngine.playVictory();
    },
    [commitSession],
  );

  const nextRound = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur || cur.phase !== 'reveal') return;
    if (cur.currentRound + 1 < cur.prompts.length) {
      commitSession({
        ...cur,
        currentRound: cur.currentRound + 1,
        phase: 'countdown',
        countdownValue: 2,
        timeRemaining: ROUND_TIME_SECONDS,
        lastRejection: null,
        rejectedGuesses: [],
        activeRoundResult: null,
        targetDepthMeters: cur.totalDepthMeters,
      });
      setInputValue('');
      runCountdown();
    } else {
      finishDive(cur);
    }
  }, [commitSession, finishDive, runCountdown]);

  // ---------------- navigation ----------------
  const applyRoute = useCallback(
    (route: Route) => {
      setMenuOpen(false);
      switch (route.kind) {
        case 'daily':
          startDive(getDailyDive());
          return;
        case 'unlimited':
          startDive(getUnlimitedDive(sessionRef.current?.dive.promptIds ?? []));
          return;
        case 'dive': {
          const dive = getDiveById(route.diveId);
          if (dive) {
            startDive(dive);
            return;
          }
          stopDive();
          commitSession(null);
          setView('archive');
          return;
        }
        case 'pack': {
          const list = PACK_DIVES[route.packId] ?? [];
          const best = profileRef.current.bestByDiveId;
          const dive =
            (route.diveId && (list.find((d) => d.id === route.diveId) ?? getDiveById(route.diveId))) ||
            list.find((d) => !best[d.id]) ||
            list[Math.floor(Math.random() * list.length)];
          if (dive) {
            startDive(dive);
            return;
          }
          stopDive();
          commitSession(null);
          setView('packs');
          return;
        }
        default: {
          stopDive();
          commitSession(null);
          setView(route.kind === 'landing' ? 'landing' : route.kind);
        }
      }
    },
    [commitSession, startDive, stopDive],
  );

  const navigate = useCallback(
    (hash: string, opts: { replace?: boolean; apply?: boolean } = {}) => {
      if (window.location.hash !== hash) {
        if (opts.replace) window.history.replaceState(null, '', hash);
        else window.history.pushState(null, '', hash);
      }
      if (opts.apply !== false) applyRoute(parseHash(hash));
      window.scrollTo({ top: 0 });
    },
    [applyRoute],
  );

  // initial route + back/forward
  useEffect(() => {
    applyRoute(parseHash(window.location.hash));
    const onHash = () => applyRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playDive = useCallback(
    (dive: DiveDefinition) => {
      const hash = hashForDive(dive);
      if (window.location.hash !== hash) window.history.pushState(null, '', hash);
      startDive(dive);
    },
    [startDive],
  );

  const goView = useCallback((v: AppView) => navigate(hashForView(v)), [navigate]);
  const goHome = useCallback(() => navigate('#/'), [navigate]);

  const onMenuNavigate = useCallback(
    (target: AppView | 'daily' | 'unlimited') => {
      setMenuOpen(false);
      if (target === 'daily') navigate('#/daily');
      else if (target === 'unlimited') navigate('#/unlimited');
      else if (target === 'playing') {
        if (!sessionRef.current) navigate('#/daily');
      } else goView(target);
    },
    [goView, navigate],
  );

  const replayDiveId = useCallback(
    (diveId: string) => {
      const dive = getDiveById(diveId);
      if (dive) playDive(dive);
    },
    [playDive],
  );

  const onPlayAgain = useCallback(() => {
    const cur = sessionRef.current;
    if (cur) startDive(cur.dive);
  }, [startDive]);

  const onNextDive = useCallback(() => {
    const cur = sessionRef.current;
    if (cur?.dive.mode === 'pack') {
      const list = PACK_DIVES[cur.dive.pack] ?? [];
      const idx = list.findIndex((d) => d.id === cur.dive.id);
      const nextPack = list[(idx + 1) % Math.max(1, list.length)];
      if (nextPack && nextPack.id !== cur.dive.id) {
        playDive(nextPack);
        return;
      }
    }
    navigate('#/unlimited');
  }, [navigate, playDive]);

  const onCopyShare = useCallback(async () => {
    const cur = sessionRef.current;
    if (!cur) return false;
    const percentile = summary?.percentile ?? computePercentile(cur.totalScore);
    return copyText(buildShareText(cur.dive, cur.results, getPackMeta(cur.dive.pack), percentile));
  }, [summary]);

  // ---------------- profile actions ----------------
  const clearRejected = useCallback(() => setProfile((p) => ({ ...p, rejectedLog: [] })), []);
  const resetStats = useCallback(() => setProfile(resetProfile()), []);

  // ---------------- scene ----------------
  const scene: SceneState = useMemo(() => {
    const active = session?.activeRoundResult ?? null;
    const inDive = view === 'playing' && !!session;
    return {
      pack: inDive ? activePack : 'ocean',
      view,
      phase: inDive ? session!.phase : 'intro',
      buddyId,
      currentDepthMeters: inDive ? session!.totalDepthMeters : 0,
      targetDepthMeters: inDive ? session!.targetDepthMeters : 0,
      roundDepthGain: inDive && active ? active.depthMeters : 0,
      activeTier: inDive && active ? active.tier : null,
      activeAnswerText: inDive && active ? active.canonicalText || null : null,
      timeRemaining: inDive ? session!.timeRemaining : ROUND_TIME_SECONDS,
      roundTimeTotal: ROUND_TIME_SECONDS,
      roundIndex: inDive ? session!.currentRound : 0,
      totalRounds: inDive ? session!.prompts.length : MAX_ROUNDS,
    };
  }, [session, view, activePack, buddyId]);

  // ---------------- derived landing data ----------------
  const dailyCompleted =
    profile.completedDailyDates.includes(dailyDive.date ?? todayKey()) || !!profile.bestByDiveId[dailyDive.id];
  const dailyBestScore = profile.bestByDiveId[dailyDive.id]?.score;

  // ---------------- render ----------------
  let content: ReactNode = null;
  if (view === 'landing') {
    content = (
      <LandingView
        dailyDive={dailyDive}
        dailyCompleted={dailyCompleted}
        dailyBestScore={dailyBestScore}
        streak={profile.currentStreak}
        soundEnabled={settings.soundEnabled}
        buddyId={buddyId}
        onStartDaily={() => navigate('#/daily')}
        onStartUnlimited={() => navigate('#/unlimited')}
        onOpenArchive={() => goView('archive')}
        onOpenPacks={() => goView('packs')}
        onOpenParty={() => goView('party')}
        onOpenMenu={() => setMenuOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenWardrobe={() => setWardrobeOpen(true)}
        onToggleSound={toggleSound}
      />
    );
  } else if (view === 'playing' && session) {
    if (session.phase === 'summary' && summary) {
      content = (
        <SummaryView
          session={session}
          packTheme={packTheme}
          buddyId={buddyId}
          percentile={summary.percentile}
          rank={summary.rank}
          isNewBest={summary.isNewBest}
          onPlayAgain={onPlayAgain}
          onNextDive={onNextDive}
          onBackHome={goHome}
          onOpenPacks={() => goView('packs')}
          onCopyShare={onCopyShare}
        />
      );
    } else {
      content = (
        <DiveHud
          session={session}
          packTheme={packTheme}
          buddyId={buddyId}
          soundEnabled={settings.soundEnabled}
          inputValue={inputValue}
          displayDepthMeters={displayDepth}
          onInputChange={setInputValue}
          onSubmitAnswer={submitAnswer}
          onNextRound={nextRound}
          onOpenMenu={() => setMenuOpen(true)}
          onToggleSound={toggleSound}
          onExitToHome={goHome}
        />
      );
    }
  } else if (view === 'archive') {
    content = (
      <ArchiveView
        dives={ARCHIVE_DIVES}
        bestByDiveId={profile.bestByDiveId}
        onPlayDive={playDive}
        onBack={goHome}
        onOpenMenu={() => setMenuOpen(true)}
      />
    );
  } else if (view === 'packs') {
    content = (
      <ThemedPacksView
        packs={ALL_PACK_METAS}
        divesByPack={PACK_DIVES}
        bestByDiveId={profile.bestByDiveId}
        onPlayDive={playDive}
        onBack={goHome}
        onOpenMenu={() => setMenuOpen(true)}
      />
    );
  } else if (view === 'party') {
    content = (
      <PufferPartyView
        prompts={pufferPrompts}
        buddyId={buddyId}
        soundEnabled={settings.soundEnabled}
        lowPowerMode={settings.lowPowerMode}
        onExit={goHome}
        onOpenMenu={() => setMenuOpen(true)}
        onToggleSound={toggleSound}
      />
    );
  } else if (view === 'logbook') {
    content = (
      <LogbookView
        profile={profile}
        buddyId={buddyId}
        onReplayDiveId={replayDiveId}
        onStartDaily={() => navigate('#/daily')}
        onBack={goHome}
        onOpenMenu={() => setMenuOpen(true)}
      />
    );
  }

  return (
    <div className="app-shell" data-view={view} data-pack={scene.pack} style={{ position: 'relative', minHeight: '100dvh' }}>
      <div
        className="app-scene-layer"
        aria-hidden="true"
        style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}
      >
        <SceneCanvas scene={scene} lowPowerMode={settings.lowPowerMode} onSinkComplete={handleSinkComplete} />
      </div>
      <div
        className="app-content-layer"
        style={{ position: 'relative', zIndex: 1, minHeight: '100dvh' }}
      >
        {content}
      </div>

      <MenuModal
        open={menuOpen}
        currentView={view}
        streak={profile.currentStreak}
        totalDives={profile.totalDives}
        onClose={() => setMenuOpen(false)}
        onNavigate={onMenuNavigate}
        onOpenSettings={() => {
          setMenuOpen(false);
          setSettingsOpen(true);
        }}
        onOpenWardrobe={() => {
          setMenuOpen(false);
          setWardrobeOpen(true);
        }}
        onOpenHowToPlay={() => {
          setMenuOpen(false);
          setHowToOpen(true);
        }}
      />
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        rejectedCount={profile.rejectedLog.length}
        onClose={() => setSettingsOpen(false)}
        onUpdate={updateSettings}
        onClearRejected={clearRejected}
        onResetStats={resetStats}
      />
      <WardrobeModal
        open={wardrobeOpen}
        selectedBuddy={buddyId}
        bestStreak={profile.bestStreak}
        lowPowerMode={settings.lowPowerMode}
        onClose={() => setWardrobeOpen(false)}
        onSelectBuddy={(id) => updateSettings({ selectedBuddy: id })}
      />
      <HowToPlayModal open={howToOpen} onClose={() => setHowToOpen(false)} />
    </div>
  );
}

export default App;
