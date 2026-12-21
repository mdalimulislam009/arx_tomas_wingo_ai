export type Mode = '30S' | '1M' | '3M' | '5M';
export type LangMode = 'bn' | 'en' | 'auto';
export type NavTab = 'signal' | 'analytics' | 'history' | 'system' | 'game';
export type CopyTemplateStyle = 'detailed' | 'telegram' | 'compact';

export interface DrawRecord {
  issue: string;
  num: number;
}

export interface MethodVote {
  key: MethodKey;
  name: string;
  p: number;
  w: number;
  acc: number;
  sampleCount: number;
}

export type MethodKey =
  | 'sequenceMatch'
  | 'markov'
  | 'quantumMirror'
  | 'windowBalance'
  | 'streakDue'
  | 'momentum';

export interface SeqDetail {
  k: number;
  matches: number;
  nextBig: number;
  nextSmall: number;
}

export interface WindowStat {
  n: number;
  big: number;
}

export interface StreakInfo {
  side: 'BIG' | 'SMALL' | '—';
  len: number;
}

export type MarketRegime = 'CHOP' | 'TREND' | 'BALANCED';
export type ConfidenceGrade = 'S' | 'A' | 'B' | 'C';

export interface NumberPickDetail {
  n: number;
  pct: number;
  tag: 'Color Fit' | 'Due Gap' | 'Hot Digit' | 'Transition' | 'Mirror Pair';
}

export interface MirrorSignalMeta {
  digitMirrorHits: number;
  invertedEchoHits: number;
  chopRunLen: number;
}

export interface MuseSystemConfig {
  systemName: string;
  version: string;
  updatedAt: number;
  owner: { name: string; telegram: string };
  modes: Mode[];
  methods: {
    sequenceMatch: {
      enabled: boolean;
      lengths: number[];
      lengthWeights: number[];
      minHistoryExtra: number;
      minMatches: number;
      laplace: number;
      matchWeightDivisor: number;
      detailMinMatches: number;
      clamp: [number, number];
    };
    markov: {
      enabled: boolean;
      minHistory: number;
      order2MinHistory: number;
      order1Laplace: number;
      order2Laplace: number;
      order2MinSamples: number;
      order2MaxWeight: number;
      order2WeightDivisor: number;
      clamp: [number, number];
    };
    quantumMirror: {
      enabled: boolean;
      minHistory: number;
      order3MinHistory: number;
      order3Laplace: number;
      order3MinSamples: number;
      mirrorInvertWeight: number;
      digitMirrorWeight: number;
      clamp: [number, number];
    };
    windowBalance: {
      enabled: boolean;
      windows: number[];
      weights: number[];
      minWindow: number;
      pull: number;
      clamp: [number, number];
    };
    streakDue: {
      enabled: boolean;
      minRuns: number;
      laplace: number;
      fallbackBase: number;
      fallbackPerStreak: number;
      fallbackClamp: [number, number];
      clamp: [number, number];
    };
    momentum: {
      enabled: boolean;
      window: number;
      decay: number;
      strength: number;
      clamp: [number, number];
    };
  };
  backtest: {
    window: number;
    minHistory: number;
    neutralBand: number;
    baseWeight: number;
    accuracySlope: number;
    weightClamp: [number, number];
  };
  agreement: {
    ensembleClamp: [number, number];
    methodClamp: [number, number];
    rule: string;
  };
  level: {
    gates: number[];
    multipliers: number[];
    cooldownPeriods: number;
    adaptive: { minRecent: number; winRateBelow: number; gateBonus: number };
    dragon: { streakAtLeast: number; gateBonus: number };
    maxGate: number;
    rule: string;
  };
  skip: { rule: string; maxConsecutiveSkips: number };
  color: { rule: string; method: string };
  numbers: {
    top: number;
    freqWindow: number;
    transitionDivisor: number;
    gapDivisor: number;
    weights: {
      size: number;
      color: number;
      frequency: number;
      transition: number;
      dueGap: number;
    };
  };
  templates: {
    voiceBn: string;
    voiceEn: string;
    copyHeader: string;
    copyFooter: string;
    winToast: string;
  };
  note: string;
}

export interface SignalData {
  dur: Mode;
  issue: string;
  manual: boolean;
  dataLen: number;
  pBig: number;
  pGreen: number;
  size: 'BIG' | 'SMALL';
  agree: number;
  skip: boolean;
  skipReason: 'cooldown' | 'gate' | null;
  forcedBySkipCap?: boolean;
  level: number;
  mult: number;
  gate: number;
  baseGate: number;
  adaptiveGate: number;
  dragonGate: number;
  cooldownRem: number;
  windows: WindowStat[];
  confirm: number;
  confirmTotal: number;
  seq: SeqDetail | null;
  color: 'GREEN' | 'RED';
  colorAgree: number;
  numbers: number[];
  numberDetails?: NumberPickDetail[];
  confidenceGrade?: ConfidenceGrade;
  regime?: MarketRegime;
  chopRate?: number;
  mirrorSignal?: MirrorSignalMeta;
  votes: MethodVote[];
  colorVotes?: MethodVote[];
  streak: StreakInfo;
  last10big: number;
  last30big: number;
  last30green: number;
}

export interface PendingSignal {
  issue: string;
  size: 'BIG' | 'SMALL';
  skip: boolean;
  skipReason: 'cooldown' | 'gate' | null;
  forcedBySkipCap?: boolean;
  level: number;
  mult: number;
  gate: number;
  cooldown?: boolean;
  agree: number;
  color: 'GREEN' | 'RED';
  colorAgree: number;
  pBig: number;
  pGreen: number;
  numbers: number[];
  votes: MethodVote[];
  seq: SeqDetail | null;
  windows: WindowStat[];
  confirm: number;
  dataLen: number;
}

export interface SignalHistoryRecord {
  issue: string;
  mode: Mode;
  prediction: 'BIG' | 'SMALL';
  color?: 'GREEN' | 'RED' | null;
  numbers?: number[];
  agreement?: number | null;
  colorAgreement?: number | null;
  level?: number;
  mult?: number;
  gate?: number | null;
  skip?: boolean;
  skipReason?: 'cooldown' | 'gate' | null;
  systemVersion?: string;
  createdAt?: number;
  result?: 'PENDING' | 'WIN' | 'LOSS' | 'SKIP-WIN' | 'SKIP-LOSS';
  verdictWon?: boolean;
  actualNum?: number;
  actualSize?: 'BIG' | 'SMALL';
  settledAt?: number;
  deviceId?: string;
}

export interface LevelState {
  lvl: number;
  cooldownUntil: string | null;
  cooldownLeft: number;
  recent: number[];
  consecutiveSkips?: number;
}

export interface ModeStats {
  pass: number;
  fail: number;
}

export interface EngineStats {
  arx: ModeStats;
  muse: ModeStats;
  final: ModeStats;
}

export interface PathStatus {
  status: 'ok' | 'bad' | 'try';
  detail: string;
  at: number;
}

export interface ModeConnection {
  ok: boolean;
  path: string;
  lastSync: number | null;
  cached: boolean;
  cachedAt: number | null;
  loading: boolean;
  lastError: string;
  paths: Record<string, PathStatus>;
  attempts: number;
  failStreak: number;
}

export interface FbQueueItem {
  method: 'PUT' | 'DELETE' | 'PATCH';
  path: string;
  body?: unknown;
  ts: number;
}

export type FbStatus = 'connected' | 'syncing' | 'offline';
export type FbSystemSource = 'loading' | 'firebase' | 'seeded' | 'local' | 'offline';

export interface FbSyncState {
  status: FbStatus;
  systemSource: FbSystemSource;
  lastSync: number | null;
  lastError: string;
  restored: boolean;
  queueLength: number;
  deviceId: string;
  historyCount: number;
}

export interface ChatMessage {
  id: string;
  role: 'ai' | 'user';
  text: string;
  lang: 'bn' | 'en';
  ts: number;
}

export interface ToastNotice {
  id: number;
  text: string;
  kind: 'win' | 'loss' | 'info' | 'warn';
}

export interface RiskConfig {
  currency: '৳' | '₹' | '$';
  baseUnit: number;
  stopLossUnits: number;
  targetProfitUnits: number;
}

export const DURATIONS: Record<Mode, number> = {
  '30S': 30,
  '1M': 60,
  '3M': 180,
  '5M': 300,
};

export const MODES: Mode[] = ['30S', '1M', '3M', '5M'];

export const GAME_URL = 'https://neoxclub20.com/register?inviteCode=FG98KTN&from=web';
export const OWNER_NAME = 'ARX OWNER ABIR';
export const OWNER_TG = '@TOP_OWNER_ABIR_VAI';
export const OWNER_TG_URL = 'https://t.me/TOP_OWNER_ABIR_VAI';
export const FB_SIGNAL_CAP = 200;

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBrNaFnXfhl1PUENlDxt7IpZo855slqymU',
  authDomain: 'abirhackadmin.firebaseapp.com',
  databaseURL: 'https://abirhackadmin-default-rtdb.firebaseio.com',
  projectId: 'abirhackadmin',
  storageBucket: 'abirhackadmin.appspot.com',
  messagingSenderId: '73986520865',
  appId: '1:73986520865:web:0e115f5ca06c2a32d93060',
};

export const FB_ROOT = `${FIREBASE_CONFIG.databaseURL.replace(/\/+$/, '')}/arx_ai`;
