// ============================================================================
// FROZEN SHARED CONTRACT — DO NOT MODIFY IN WORKER TASKS
// Every module in the Krillion clone builds against these exact types.
// ============================================================================

export type RarityTier =
  | 'miss'
  | 'plankton'
  | 'too_clever'
  | 'schooler'
  | 'rare'
  | 'deep_cut'
  | 'krillion';

export type PackId = 'ocean' | 'movies' | 'words' | 'sports' | 'geography';

export type GameMode = 'daily' | 'unlimited' | 'archive' | 'pack' | 'party';

export type BuddyId =
  | 'krill'
  | 'schooler'
  | 'squid'
  | 'angler'
  | 'evil_krill'
  | 'hackmanite'
  | 'fossil'
  | 'mantis'
  | 'leviathan';

export type DivePhase =
  | 'intro'
  | 'countdown'
  | 'active'
  | 'sinking'
  | 'reveal'
  | 'summary';

export type AppView =
  | 'landing'
  | 'playing'
  | 'archive'
  | 'packs'
  | 'party'
  | 'logbook';

export interface TierMeta {
  id: RarityTier;
  points: number;
  depthMeters: number;
  label: string;
  shortLabel: string;
  color: string;
  glowColor: string;
  flavor: string;
  emoji: string;
}

export const TIER_ORDER: RarityTier[] = [
  'miss',
  'plankton',
  'too_clever',
  'schooler',
  'rare',
  'deep_cut',
  'krillion',
];

export const SCORING_TIERS: RarityTier[] = [
  'krillion',
  'deep_cut',
  'rare',
  'schooler',
  'too_clever',
  'plankton',
];

export const TIER_META: Record<RarityTier, TierMeta> = {
  miss: {
    id: 'miss',
    points: 0,
    depthMeters: 0,
    label: 'NO SIGNAL',
    shortLabel: 'MISS',
    color: '#64748b',
    glowColor: 'rgba(100, 116, 139, 0.35)',
    flavor: 'The sonar returned silence. Back on deck.',
    emoji: '⬜',
  },
  plankton: {
    id: 'plankton',
    points: 10,
    depthMeters: 100,
    label: 'PLANKTON',
    shortLabel: 'PLANKTON',
    color: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.45)',
    flavor: 'The answer everyone blurts out. Still near the sun.',
    emoji: '⚪',
  },
  too_clever: {
    id: 'too_clever',
    points: 15,
    depthMeters: 150,
    label: 'TOO CLEVER',
    shortLabel: 'CLEVER',
    color: '#60a5fa',
    glowColor: 'rgba(96, 165, 250, 0.45)',
    flavor: "The classic 'obscure' pick everyone also thought of.",
    emoji: '🔹',
  },
  schooler: {
    id: 'schooler',
    points: 30,
    depthMeters: 300,
    label: 'SCHOOLER',
    shortLabel: 'SCHOOLER',
    color: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.55)',
    flavor: 'Comfortably mid-water. Solid dive with the school.',
    emoji: '🟦',
  },
  rare: {
    id: 'rare',
    points: 60,
    depthMeters: 600,
    label: 'RARE',
    shortLabel: 'RARE',
    color: '#ff4d6d',
    glowColor: 'rgba(255, 77, 109, 0.65)',
    flavor: 'Genuinely uncommon. Below the thermocline. Nice pull.',
    emoji: '🟥',
  },
  deep_cut: {
    id: 'deep_cut',
    points: 85,
    depthMeters: 850,
    label: 'DEEP CUT',
    shortLabel: 'DEEP CUT',
    color: '#a855f7',
    glowColor: 'rgba(168, 85, 247, 0.72)',
    flavor: 'True obscurity. Few divers ever see these depths.',
    emoji: '🟪',
  },
  krillion: {
    id: 'krillion',
    points: 100,
    depthMeters: 1000,
    label: 'ONE IN A KRILLION',
    shortLabel: 'KRILLION',
    color: '#fbbf24',
    glowColor: 'rgba(251, 191, 36, 0.85)',
    flavor: 'Trench dweller. Truly one in a krillion.',
    emoji: '🟨',
  },
};

export interface BearingRank {
  id: RarityTier;
  minScore: number;
  maxScore: number;
  title: string;
  description: string;
  color: string;
  iconTier: RarityTier;
}

export const BEARING_RANKS: BearingRank[] = [
  {
    id: 'plankton',
    minScore: 0,
    maxScore: 150,
    title: 'Plankton',
    description: 'Plankton. Plenty of ocean left down there.',
    color: '#94a3b8',
    iconTier: 'plankton',
  },
  {
    id: 'schooler',
    minScore: 151,
    maxScore: 250,
    title: 'Schooler',
    description: 'Schooler. Swimming with the school.',
    color: '#38bdf8',
    iconTier: 'schooler',
  },
  {
    id: 'rare',
    minScore: 251,
    maxScore: 350,
    title: 'Rare',
    description: 'Rare. Below the thermocline. Nice.',
    color: '#ff4d6d',
    iconTier: 'rare',
  },
  {
    id: 'deep_cut',
    minScore: 351,
    maxScore: 449,
    title: 'Deep Cut',
    description: 'Deep cut. Seriously deep dive.',
    color: '#a855f7',
    iconTier: 'deep_cut',
  },
  {
    id: 'krillion',
    minScore: 450,
    maxScore: 700,
    title: 'One in a Krillion',
    description: 'One in a Krillion. Abyssal legend.',
    color: '#fbbf24',
    iconTier: 'krillion',
  },
];

export const MAX_ROUNDS = 7;
export const MAX_SCORE = 700;
export const ROUND_TIME_SECONDS = 25;
export const METERS_PER_POINT = 10;

// -------------------- Data Model --------------------

export interface AnswerEntry {
  text: string;
  tier: Exclude<RarityTier, 'miss'>;
  aliases?: string[];
  lore?: string;
}

export interface PromptData {
  id: string;
  pack: PackId;
  category: string;
  prompt: string;
  answers: AnswerEntry[];
}

export interface DiveDefinition {
  id: string;
  number: number;
  title: string;
  subtitle?: string;
  pack: PackId;
  mode: Exclude<GameMode, 'party'>;
  date?: string; // YYYY-MM-DD for daily
  promptIds: string[]; // length 7
  accentColor?: string;
}

export interface PackThemeConfig {
  id: PackId;
  name: string;
  tagline: string;
  description: string;
  accentColor: string;
  secondaryColor: string;
  bgGradient: [string, string];
  badgeText: string;
  // Diegetic terminology
  depthLabel: string; // e.g. DEPTH, BLOCK, PAGE, YARD, KM
  unitSuffix: string; // e.g. m, blk, pg, yd, km
  unitMultiplier: number; // 10 for ocean (100pts = 1000m), 0.1 for movies (100pts = 10 blk)
  unitPrefix: string; // e.g. -, '', ''
  promptLabel: string; // PROMPT, SCENE, CHAPTER, PLAY, STAGE
  submitLabel: string; // DIVE, ACTION, INSCRIBE, SNAP, LAUNCH
  nextLabel: string; // DESCEND, DRIVE ON, TURN PAGE, NEXT PLAY, CHART ON
  finishLabel: string; // SURFACE, WRAP IT, CLOSE BOOK, FINAL, ARRIVE
  countdownLabel: string; // descending · the clock starts in, quiet on set · rolling in, ...
  moveVerb: string; // sink, drive, turn, gain, chart
  startCta: string; // BEGIN DESCENT, TAKE THE DRIVE, OPEN NOTEBOOK, KICK OFF, SET SAIL
}

export interface BuddyInfo {
  id: BuddyId;
  name: string;
  milestoneLabel: string;
  requiredStreak: number;
  primaryColor: string;
  accentColor: string;
  flavor: string;
}

// -------------------- Gameplay & Matching --------------------

export interface MatchResult {
  matched: boolean;
  entry?: AnswerEntry;
  tier: RarityTier;
  points: number;
  depthMeters: number;
  rawInput: string;
  canonicalText: string;
  wasCorrected: boolean;
}

export interface RoundResult {
  roundIndex: number; // 0..6
  prompt: PromptData;
  rawInput: string;
  canonicalText: string;
  wasCorrected: boolean;
  tier: RarityTier;
  points: number;
  depthMeters: number;
  timeUsedSeconds: number;
  lore?: string;
}

export interface DiveSessionState {
  dive: DiveDefinition;
  prompts: PromptData[];
  currentRound: number; // 0..6
  phase: DivePhase;
  timeRemaining: number; // seconds (float ok)
  countdownValue: number; // 2 -> 1 -> 0
  totalScore: number;
  totalDepthMeters: number;
  results: RoundResult[];
  lastRejection: string | null;
  rejectedGuesses: string[];
  activeRoundResult: RoundResult | null;
  targetDepthMeters: number;
}

export interface SceneState {
  pack: PackId;
  view: AppView;
  phase: DivePhase;
  buddyId: BuddyId;
  currentDepthMeters: number; // cumulative before active round
  targetDepthMeters: number; // cumulative target including active round
  roundDepthGain: number;
  activeTier: RarityTier | null;
  activeAnswerText: string | null;
  timeRemaining: number;
  roundTimeTotal: number;
  roundIndex: number;
  totalRounds: number;
  pufferUrgency?: number; // 0..1 for party mode bomb excitement
  pufferExploding?: boolean;
}

// -------------------- Settings & Persistence --------------------

export interface PlayerSettings {
  soundEnabled: boolean;
  soundVolume: number; // 0..1
  lowPowerMode: boolean; // pause/simplify continuous canvas motion
  colorblindMode: boolean;
  answerCorrections: boolean;
  scanlinesEnabled: boolean;
  selectedBuddy: BuddyId;
}

export interface DiveHistoryEntry {
  diveId: string;
  diveTitle: string;
  diveNumber: number;
  pack: PackId;
  mode: Exclude<GameMode, 'party'>;
  score: number;
  depthMeters: number;
  maxScore: number;
  percentile: number;
  completedAt: string; // ISO
  tiers: RarityTier[];
}

export interface PlayerProfile {
  currentStreak: number;
  bestStreak: number;
  lastDailyDate: string | null; // YYYY-MM-DD
  completedDailyDates: string[];
  bestScore: number;
  bestDepthMeters: number;
  totalDives: number;
  totalScore: number;
  tierCounts: Record<RarityTier, number>;
  history: DiveHistoryEntry[];
  bestByDiveId: Record<string, { score: number; depthMeters: number; completedAt: string }>;
  rejectedLog: string[];
}

// -------------------- Puffer Party --------------------

export type PufferDifficulty = 'chill' | 'normal' | 'shark';

export interface PufferPlayer {
  id: string;
  name: string;
  isBot: boolean;
  buddyId: BuddyId;
  lives: number;
  maxLives: number;
  eliminated: boolean;
  score: number;
  answersGiven: number;
  color: string;
}

export interface PufferPartyConfig {
  mode: 'solo_bots' | 'pass_play';
  playerCount: number; // 2..6
  livesPerPlayer: number; // 2..4
  difficulty: PufferDifficulty;
  pack: PackId | 'all';
}

// -------------------- Component Prop Contracts --------------------

export interface SpriteCanvasProps {
  kind: 'buddy' | 'tier' | 'puffer';
  buddyId?: BuddyId;
  tier?: RarityTier;
  size?: number;
  animate?: boolean;
  urgency?: number; // 0..1 for puffer
  exploding?: boolean;
  className?: string;
  label?: string;
}

export interface LandingViewProps {
  dailyDive: DiveDefinition;
  dailyCompleted: boolean;
  dailyBestScore?: number;
  streak: number;
  soundEnabled: boolean;
  buddyId: BuddyId;
  onStartDaily: () => void;
  onStartUnlimited: () => void;
  onOpenArchive: () => void;
  onOpenPacks: () => void;
  onOpenParty: () => void;
  onOpenMenu: () => void;
  onOpenSettings: () => void;
  onOpenWardrobe: () => void;
  onToggleSound: () => void;
}

export interface DiveHudProps {
  session: DiveSessionState;
  packTheme: PackThemeConfig;
  buddyId: BuddyId;
  soundEnabled: boolean;
  inputValue: string;
  displayDepthMeters: number;
  onInputChange: (val: string) => void;
  onSubmitAnswer: () => void;
  onNextRound: () => void;
  onOpenMenu: () => void;
  onToggleSound: () => void;
  onExitToHome: () => void;
}

export interface SummaryViewProps {
  session: DiveSessionState;
  packTheme: PackThemeConfig;
  buddyId: BuddyId;
  percentile: number;
  rank: BearingRank;
  isNewBest: boolean;
  onPlayAgain: () => void;
  onNextDive: () => void;
  onBackHome: () => void;
  onOpenPacks: () => void;
  onCopyShare: () => Promise<boolean>;
}

export interface PufferPartyViewProps {
  prompts: PromptData[];
  buddyId: BuddyId;
  soundEnabled: boolean;
  lowPowerMode: boolean;
  onExit: () => void;
  onOpenMenu: () => void;
  onToggleSound: () => void;
}

export interface MenuModalProps {
  open: boolean;
  currentView: AppView;
  streak: number;
  totalDives: number;
  onClose: () => void;
  onNavigate: (view: AppView | 'daily' | 'unlimited') => void;
  onOpenSettings: () => void;
  onOpenWardrobe: () => void;
  onOpenHowToPlay: () => void;
}

export interface SettingsModalProps {
  open: boolean;
  settings: PlayerSettings;
  rejectedCount: number;
  onClose: () => void;
  onUpdate: (patch: Partial<PlayerSettings>) => void;
  onClearRejected: () => void;
  onResetStats: () => void;
}

export interface WardrobeModalProps {
  open: boolean;
  selectedBuddy: BuddyId;
  bestStreak: number;
  lowPowerMode: boolean;
  onClose: () => void;
  onSelectBuddy: (id: BuddyId) => void;
}

export interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export interface ArchiveViewProps {
  dives: DiveDefinition[];
  bestByDiveId: PlayerProfile['bestByDiveId'];
  onPlayDive: (dive: DiveDefinition) => void;
  onBack: () => void;
  onOpenMenu: () => void;
}

export interface ThemedPacksViewProps {
  packs: PackThemeConfig[];
  divesByPack: Record<PackId, DiveDefinition[]>;
  bestByDiveId: PlayerProfile['bestByDiveId'];
  onPlayDive: (dive: DiveDefinition) => void;
  onBack: () => void;
  onOpenMenu: () => void;
}

export interface LogbookViewProps {
  profile: PlayerProfile;
  buddyId: BuddyId;
  onReplayDiveId: (diveId: string) => void;
  onStartDaily: () => void;
  onBack: () => void;
  onOpenMenu: () => void;
}

// ============================================================================
// EXPECTED MODULE EXPORTS ACROSS THE 4 WORKERS
//
// Worker 1 (pharnaphat):
//   src/data/promptsOcean.ts  -> OCEAN_PROMPTS: PromptData[]
//   src/data/promptsPacks.ts  -> PACK_PROMPTS: PromptData[], MOVIES_PROMPTS, WORDS_PROMPTS, SPORTS_PROMPTS, GEOGRAPHY_PROMPTS
//   src/data/dives.ts         -> ALL_PROMPTS, PROMPT_MAP, ALL_PACK_METAS, getPackMeta,
//                                ARCHIVE_DIVES, PACK_DIVES, getDailyDive, getDailyDiveNumber,
//                                getUnlimitedDive, getPufferPrompts, getDiveById
//   src/engine/matcher.ts     -> normalizeAnswer, evaluateAnswer, computePercentile, getBearingRank, levenshtein
//   src/engine/storage.ts     -> DEFAULT_SETTINGS, loadSettings, saveSettings, loadProfile,
//                                saveProfile, recordDiveCompletion, buildShareText, resetProfile
//
// Worker 2 (sale):
//   src/graphics/sprites.ts   -> BUDDY_LIST: BuddyInfo[], getBuddyInfo, drawBuddySprite, drawTierIcon, drawPufferSprite
//   src/graphics/audio.ts     -> soundEngine singleton
//   src/graphics/oceanRenderer.ts -> renderOceanScene
//   src/graphics/themedRenderers.ts -> renderThemedScene
//   src/components/SceneCanvas.tsx -> SceneCanvas, SpriteCanvas
//
// Worker 3 (somsak):
//   src/styles/theme.css
//   src/components/LandingView.tsx -> LandingView
//   src/components/DiveHud.tsx     -> DiveHud
//   src/components/Modals.tsx      -> MenuModal, SettingsModal, WardrobeModal, HowToPlayModal
//   src/components/CatalogViews.tsx -> ArchiveView, ThemedPacksView, LogbookView
//
// Worker 4 (thananan):
//   src/components/SummaryView.tsx     -> SummaryView
//   src/components/PufferPartyView.tsx -> PufferPartyView
//   src/App.tsx                        -> App (default & named export)
//   src/main.tsx
// ============================================================================
