import type {
  ConfidenceGrade,
  LevelState,
  MarketRegime,
  MethodKey,
  MethodVote,
  Mode,
  MuseSystemConfig,
  NumberPickDetail,
  SeqDetail,
  SignalData,
  StreakInfo,
  WindowStat,
} from './types';

export function clamp(x: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, x));
}

export function cloneJson<T>(o: T): T {
  return JSON.parse(JSON.stringify(o)) as T;
}

export function isBig(n: number): boolean {
  return n >= 5;
}

export function isGreenSide(n: number): boolean {
  return n % 2 === 1;
}

export function isViolet(n: number): boolean {
  return n === 0 || n === 5;
}

export function ballToneClass(n: number): string {
  if (n === 0) return 'bg-gradient-to-br from-rose-500 via-rose-600 to-purple-600';
  if (n === 5) return 'bg-gradient-to-br from-emerald-500 via-emerald-600 to-purple-600';
  if (n % 2 === 1) return 'bg-gradient-to-br from-emerald-400 to-emerald-700';
  return 'bg-gradient-to-br from-rose-400 to-rose-700';
}

export function shortIssue(issue: string): string {
  const s = String(issue);
  return s.length > 6 ? `…${s.slice(-6)}` : s;
}

export function nextIssue(issue: string): string {
  try {
    return (BigInt(String(issue)) + 1n).toString();
  } catch {
    return `${issue}+1`;
  }
}

export function fmtTime(ts: number | Date): string {
  const d = typeof ts === 'number' ? new Date(ts) : ts;
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function ageLabel(ts: number | null): string {
  if (!ts) return '';
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.round(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.round(sec / 3600)}h ago`;
  return `${Math.round(sec / 86400)}d ago`;
}

export function bnDigits(str: string | number): string {
  const map: Record<string, string> = {
    '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
    '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
  };
  return String(str).split('').map((c) => map[c] ?? c).join(' ');
}

export const DEFAULT_MUSE_SYSTEM: MuseSystemConfig = {
  systemName: 'ARX TOMAS AI — Quantum Mirror v1.5 (500+ Matrix)',
  version: '1.5',
  updatedAt: 1797843000000,
  owner: { name: 'ARX OWNER ABIR', telegram: '@TOP_OWNER_ABIR_VAI' },
  modes: ['30S', '1M', '3M', '5M'],
  methods: {
    sequenceMatch: {
      enabled: true,
      lengths: [3, 4, 5, 6, 7],
      lengthWeights: [0.8, 1.2, 2, 3, 3.6],
      minHistoryExtra: 8,
      minMatches: 3,
      laplace: 1,
      matchWeightDivisor: 18,
      detailMinMatches: 4,
      clamp: [0.22, 0.78],
    },
    markov: {
      enabled: true,
      minHistory: 12,
      order2MinHistory: 20,
      order1Laplace: 2,
      order2Laplace: 1.5,
      order2MinSamples: 4,
      order2MaxWeight: 0.65,
      order2WeightDivisor: 30,
      clamp: [0.22, 0.78],
    },
    quantumMirror: {
      enabled: true,
      minHistory: 18,
      order3MinHistory: 40,
      order3Laplace: 1.5,
      order3MinSamples: 4,
      mirrorInvertWeight: 0.36,
      digitMirrorWeight: 0.26,
      clamp: [0.22, 0.78],
    },
    windowBalance: {
      enabled: true,
      windows: [10, 30, 100, 300, 500],
      weights: [0.22, 0.25, 0.22, 0.18, 0.13],
      minWindow: 8,
      pull: 0.64,
      clamp: [0.26, 0.74],
    },
    streakDue: {
      enabled: true,
      minRuns: 6,
      laplace: 1.5,
      fallbackBase: 0.62,
      fallbackPerStreak: 0.045,
      fallbackClamp: [0.3, 0.62],
      clamp: [0.22, 0.78],
    },
    momentum: {
      enabled: true,
      window: 80,
      decay: 0.945,
      strength: 0.74,
      clamp: [0.26, 0.74],
    },
  },
  backtest: {
    window: 120,
    minHistory: 40,
    neutralBand: 0.03,
    baseWeight: 0.3,
    accuracySlope: 3.0,
    weightClamp: [0.15, 1.5],
  },
  agreement: {
    ensembleClamp: [0.28, 0.72],
    methodClamp: [0.05, 0.95],
    rule: 'agreement% = max(pBig,1-pBig)*100; model consensus, not a win guarantee',
  },
  level: {
    gates: [50, 50, 50, 50],
    multipliers: [1, 2, 4, 8],
    cooldownPeriods: 0,
    adaptive: { minRecent: 6, winRateBelow: 0.4, gateBonus: 1 },
    dragon: { streakAtLeast: 6, gateBonus: 1 },
    maxGate: 56,
    rule: 'win -> Level 1; loss -> next level; Level 4 loss -> continuous cycle reset to Level 1 (Zero-Skip)',
  },
  skip: {
    maxConsecutiveSkips: 0,
    rule: 'Zero-Skip Continuous Mode: always issues BIG or SMALL + Own 2 Numbers on every draw',
  },
  color: {
    rule: 'odd = GREEN side, even = RED side, 0 = red/violet, 5 = green/violet',
    method: 'same 6-method Quantum Mirror ensemble on the GREEN/RED series',
  },
  numbers: {
    top: 2,
    freqWindow: 300,
    transitionDivisor: 8,
    gapDivisor: 28,
    weights: { size: 3.2, color: 2.0, frequency: 2.2, transition: 1.2, dueGap: 0.85 },
  },
  templates: {
    voiceBn: '{sizeBn}। নম্বর {numbers}। রিস্ক ম্যানেজমেন্ট মেনে বেস ইউনিট ব্যবহার করুন।',
    voiceEn: '{size}. Numbers {numbers}. Follow risk management and use your base unit.',
    copyHeader: 'ARX TOMAS AI WinGo Signal',
    copyFooter: 'AI OWNER: ARX OWNER ABIR\n@TOP_OWNER_ABIR_VAI',
    winToast: 'Period -{periodTail5} WIN',
  },
  note: 'Parameter/model definition only — 500+ draw Quantum Mirror Matrix + Zero-Skip continuous ensemble.',
};

function fbNum(v: unknown, def: number, min: number, max: number): number {
  const n = parseFloat(String(v));
  return Number.isFinite(n) ? clamp(n, min, max) : def;
}
function fbInt(v: unknown, def: number, min: number, max: number): number {
  return Math.round(fbNum(v, def, min, max));
}
function fbBool(v: unknown, def: boolean): boolean {
  return typeof v === 'boolean' ? v : def;
}
function fbStr(v: unknown, def: string, maxLen = 200): string {
  return typeof v === 'string' && v.trim() ? v.slice(0, maxLen) : def;
}
function fbNumArray(v: unknown, def: number[], min: number, max: number, maxLen = 8): number[] {
  if (!Array.isArray(v) || !v.length) return def.slice();
  return v.slice(0, maxLen).map((x, i) => fbNum(x, def[Math.min(i, def.length - 1)], min, max));
}
function fbClampPair(v: unknown, def: [number, number]): [number, number] {
  const a = fbNumArray(v, def, 0.01, 0.99, 2);
  if (a.length < 2 || a[0] >= a[1]) return [def[0], def[1]];
  return [a[0], a[1]];
}

export function sanitizeMuseSystem(remote: unknown): MuseSystemConfig {
  const d = DEFAULT_MUSE_SYSTEM;
  const s = cloneJson(d);
  if (!remote || typeof remote !== 'object') return s;
  const r = remote as Record<string, unknown>;
  s.systemName = fbStr(r.systemName, d.systemName, 120);
  s.version = fbStr(r.version, d.version, 20);
  s.updatedAt = fbNum(r.updatedAt, d.updatedAt, 0, 4102444800000);
  if (r.owner && typeof r.owner === 'object') {
    const o = r.owner as Record<string, unknown>;
    s.owner.name = fbStr(o.name, d.owner.name, 80);
    s.owner.telegram = fbStr(o.telegram, d.owner.telegram, 80);
  }
  const m = (r.methods && typeof r.methods === 'object' ? r.methods : {}) as Record<string, Record<string, unknown>>;
  if (m.sequenceMatch) {
    const q = m.sequenceMatch;
    s.methods.sequenceMatch.enabled = fbBool(q.enabled, true);
    s.methods.sequenceMatch.lengths = fbNumArray(q.lengths, d.methods.sequenceMatch.lengths, 2, 10, 6).map(Math.round);
    s.methods.sequenceMatch.lengthWeights = fbNumArray(q.lengthWeights, d.methods.sequenceMatch.lengthWeights, 0, 20, 6);
    s.methods.sequenceMatch.minHistoryExtra = fbInt(q.minHistoryExtra, 8, 0, 100);
    s.methods.sequenceMatch.minMatches = fbInt(q.minMatches, 3, 1, 50);
    s.methods.sequenceMatch.laplace = fbNum(q.laplace, 1, 0, 10);
    s.methods.sequenceMatch.matchWeightDivisor = fbNum(q.matchWeightDivisor, 14, 1, 200);
    s.methods.sequenceMatch.detailMinMatches = fbInt(q.detailMinMatches, 4, 1, 50);
    s.methods.sequenceMatch.clamp = fbClampPair(q.clamp, d.methods.sequenceMatch.clamp);
  }
  if (m.markov) {
    const q = m.markov;
    s.methods.markov.enabled = fbBool(q.enabled, true);
    s.methods.markov.minHistory = fbInt(q.minHistory, 12, 2, 200);
    s.methods.markov.order2MinHistory = fbInt(q.order2MinHistory, 20, 2, 300);
    s.methods.markov.order1Laplace = fbNum(q.order1Laplace, 2, 0, 20);
    s.methods.markov.order2Laplace = fbNum(q.order2Laplace, 1.5, 0, 20);
    s.methods.markov.order2MinSamples = fbInt(q.order2MinSamples, 4, 1, 100);
    s.methods.markov.order2MaxWeight = fbNum(q.order2MaxWeight, 0.65, 0, 1);
    s.methods.markov.order2WeightDivisor = fbNum(q.order2WeightDivisor, 30, 1, 500);
    s.methods.markov.clamp = fbClampPair(q.clamp, d.methods.markov.clamp);
  }
  if (m.quantumMirror) {
    const q = m.quantumMirror;
    s.methods.quantumMirror.enabled = fbBool(q.enabled, true);
    s.methods.quantumMirror.minHistory = fbInt(q.minHistory, 18, 5, 200);
    s.methods.quantumMirror.order3MinHistory = fbInt(q.order3MinHistory, 40, 10, 400);
    s.methods.quantumMirror.order3Laplace = fbNum(q.order3Laplace, 1.5, 0.1, 20);
    s.methods.quantumMirror.order3MinSamples = fbInt(q.order3MinSamples, 4, 1, 100);
    s.methods.quantumMirror.mirrorInvertWeight = fbNum(q.mirrorInvertWeight, 0.36, 0, 1);
    s.methods.quantumMirror.digitMirrorWeight = fbNum(q.digitMirrorWeight, 0.26, 0, 1);
    s.methods.quantumMirror.clamp = fbClampPair(q.clamp, d.methods.quantumMirror.clamp);
  }
  if (m.windowBalance) {
    const q = m.windowBalance;
    s.methods.windowBalance.enabled = fbBool(q.enabled, true);
    s.methods.windowBalance.windows = fbNumArray(q.windows, d.methods.windowBalance.windows, 3, 1000, 6).map(Math.round);
    s.methods.windowBalance.weights = fbNumArray(q.weights, d.methods.windowBalance.weights, 0, 5, 6);
    s.methods.windowBalance.minWindow = fbInt(q.minWindow, 8, 1, 100);
    s.methods.windowBalance.pull = fbNum(q.pull, 0.62, 0, 3);
    s.methods.windowBalance.clamp = fbClampPair(q.clamp, d.methods.windowBalance.clamp);
  }
  if (m.streakDue) {
    const q = m.streakDue;
    s.methods.streakDue.enabled = fbBool(q.enabled, true);
    s.methods.streakDue.minRuns = fbInt(q.minRuns, 6, 1, 100);
    s.methods.streakDue.laplace = fbNum(q.laplace, 1.5, 0, 20);
    s.methods.streakDue.fallbackBase = fbNum(q.fallbackBase, 0.62, 0.05, 0.95);
    s.methods.streakDue.fallbackPerStreak = fbNum(q.fallbackPerStreak, 0.045, 0, 0.5);
    s.methods.streakDue.fallbackClamp = fbClampPair(q.fallbackClamp, d.methods.streakDue.fallbackClamp);
    s.methods.streakDue.clamp = fbClampPair(q.clamp, d.methods.streakDue.clamp);
  }
  if (m.momentum) {
    const q = m.momentum;
    s.methods.momentum.enabled = fbBool(q.enabled, true);
    s.methods.momentum.window = fbInt(q.window, 60, 5, 1000);
    s.methods.momentum.decay = fbNum(q.decay, 0.94, 0.5, 0.999);
    s.methods.momentum.strength = fbNum(q.strength, 0.72, 0, 3);
    s.methods.momentum.clamp = fbClampPair(q.clamp, d.methods.momentum.clamp);
  }
  if (r.backtest && typeof r.backtest === 'object') {
    const q = r.backtest as Record<string, unknown>;
    s.backtest.window = fbInt(q.window, 50, 5, 500);
    s.backtest.minHistory = fbInt(q.minHistory, 40, 0, 500);
    s.backtest.neutralBand = fbNum(q.neutralBand, 0.03, 0, 0.4);
    s.backtest.baseWeight = fbNum(q.baseWeight, 0.3, 0, 5);
    s.backtest.accuracySlope = fbNum(q.accuracySlope, 3.0, 0, 20);
    const wc = fbNumArray(q.weightClamp, d.backtest.weightClamp, 0.01, 10, 2);
    s.backtest.weightClamp = wc.length >= 2 && wc[0] < wc[1] ? [wc[0], wc[1]] : [...d.backtest.weightClamp];
  }
  if (r.agreement && typeof r.agreement === 'object') {
    const q = r.agreement as Record<string, unknown>;
    s.agreement.ensembleClamp = fbClampPair(q.ensembleClamp, d.agreement.ensembleClamp);
    s.agreement.methodClamp = fbClampPair(q.methodClamp, d.agreement.methodClamp);
  }
  if (r.level && typeof r.level === 'object') {
    const q = r.level as Record<string, unknown>;
    const gates = fbNumArray(q.gates, d.level.gates, 40, 90, 4);
    while (gates.length < 4) gates.push(d.level.gates[gates.length]);
    s.level.gates = gates;
    const mults = fbNumArray(q.multipliers, d.level.multipliers, 1, 64, 4);
    while (mults.length < 4) mults.push(d.level.multipliers[mults.length]);
    s.level.multipliers = mults;
    s.level.cooldownPeriods = fbInt(q.cooldownPeriods, 0, 0, 2);
    const ad = (q.adaptive && typeof q.adaptive === 'object' ? q.adaptive : {}) as Record<string, unknown>;
    s.level.adaptive.minRecent = fbInt(ad.minRecent, 6, 1, 50);
    s.level.adaptive.winRateBelow = fbNum(ad.winRateBelow, 0.4, 0, 1);
    s.level.adaptive.gateBonus = fbNum(ad.gateBonus, 1, 0, 10);
    const dr = (q.dragon && typeof q.dragon === 'object' ? q.dragon : {}) as Record<string, unknown>;
    s.level.dragon.streakAtLeast = fbInt(dr.streakAtLeast, 6, 2, 30);
    s.level.dragon.gateBonus = fbNum(dr.gateBonus, 1, 0, 10);
    s.level.maxGate = fbNum(q.maxGate, 56, 50, 85);
  }
  if (r.skip && typeof r.skip === 'object') {
    const q = r.skip as Record<string, unknown>;
    s.skip.maxConsecutiveSkips = fbInt(q.maxConsecutiveSkips, 0, 0, 2);
  }
  if (r.numbers && typeof r.numbers === 'object') {
    const q = r.numbers as Record<string, unknown>;
    s.numbers.top = fbInt(q.top, 2, 1, 5);
    s.numbers.freqWindow = fbInt(q.freqWindow, 300, 10, 1000);
    s.numbers.transitionDivisor = fbNum(q.transitionDivisor, 8, 1, 100);
    s.numbers.gapDivisor = fbNum(q.gapDivisor, 28, 1, 200);
    const nw = (q.weights && typeof q.weights === 'object' ? q.weights : {}) as Record<string, unknown>;
    s.numbers.weights.size = fbNum(nw.size, 3.2, 0, 20);
    s.numbers.weights.color = fbNum(nw.color, 2.0, 0, 20);
    s.numbers.weights.frequency = fbNum(nw.frequency, 2.2, 0, 20);
    s.numbers.weights.transition = fbNum(nw.transition, 1.2, 0, 20);
    s.numbers.weights.dueGap = fbNum(nw.dueGap, 0.85, 0, 20);
  }
  if (r.templates && typeof r.templates === 'object') {
    const q = r.templates as Record<string, unknown>;
    s.templates.voiceBn = fbStr(q.voiceBn, d.templates.voiceBn, 400);
    s.templates.voiceEn = fbStr(q.voiceEn, d.templates.voiceEn, 400);
    s.templates.copyHeader = fbStr(q.copyHeader, d.templates.copyHeader, 120);
    s.templates.copyFooter = fbStr(q.copyFooter, d.templates.copyFooter, 200);
    s.templates.winToast = fbStr(q.winToast, d.templates.winToast, 80);
  }
  return s;
}

export function fbVersionCmp(a: string, b: string): number {
  const pa = String(a || '0').split('.');
  const pb = String(b || '0').split('.');
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = parseInt(pa[i], 10) || 0;
    const y = parseInt(pb[i], 10) || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

function streakOf(s: number[]): { v: number; len: number } {
  const v = s[s.length - 1];
  let c = 0;
  for (let i = s.length - 1; i >= 0 && s[i] === v; i--) c++;
  return { v, len: c };
}

export function streakInfo(nums: number[]): StreakInfo {
  if (!nums.length) return { side: '—', len: 0 };
  const v = isBig(nums[nums.length - 1]);
  let c = 0;
  for (let i = nums.length - 1; i >= 0 && isBig(nums[i]) === v; i--) c++;
  return { side: v ? 'BIG' : 'SMALL', len: c };
}

function seqMatchP(s: number[], sys: MuseSystemConfig): number {
  const cfg = sys.methods.sequenceMatch;
  let totalW = 0;
  let sum = 0;
  cfg.lengths.forEach((k, ki) => {
    if (s.length < k + cfg.minHistoryExtra) return;
    const key = s.slice(-k);
    let to1 = 0;
    let to0 = 0;
    for (let i = 0; i + k < s.length; i++) {
      let ok = true;
      for (let j = 0; j < k; j++) {
        if (s[i + j] !== key[j]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        if (s[i + k]) to1++;
        else to0++;
      }
    }
    const n = to1 + to0;
    if (n < cfg.minMatches) return;
    const p = (to1 + cfg.laplace) / (n + 2 * cfg.laplace);
    const lw = cfg.lengthWeights[Math.min(ki, cfg.lengthWeights.length - 1)];
    const w = lw * Math.min(1, n / cfg.matchWeightDivisor);
    sum += p * w;
    totalW += w;
  });
  return totalW ? clamp(sum / totalW, cfg.clamp[0], cfg.clamp[1]) : 0.5;
}

function seqMatchDetail(s: number[], sys: MuseSystemConfig): SeqDetail | null {
  const cfg = sys.methods.sequenceMatch;
  let best: SeqDetail | null = null;
  const sorted = cfg.lengths.slice().sort((a, b) => b - a);
  for (const k of sorted) {
    if (best || s.length < k + cfg.minHistoryExtra) continue;
    const key = s.slice(-k);
    let to1 = 0;
    let to0 = 0;
    for (let i = 0; i + k < s.length; i++) {
      let ok = true;
      for (let j = 0; j < k; j++) {
        if (s[i + j] !== key[j]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        if (s[i + k]) to1++;
        else to0++;
      }
    }
    if (to1 + to0 >= cfg.detailMinMatches) {
      best = { k, matches: to1 + to0, nextBig: to1, nextSmall: to0 };
    }
  }
  return best;
}

function markovP(s: number[], sys: MuseSystemConfig): number {
  const cfg = sys.methods.markov;
  if (s.length < cfg.minHistory) return 0.5;
  const last = s[s.length - 1];
  let a1 = 0;
  let b1 = 0;
  for (let i = 0; i < s.length - 1; i++) {
    if (s[i] === last) {
      if (s[i + 1]) a1++;
      else b1++;
    }
  }
  const p1 = (a1 + cfg.order1Laplace) / (a1 + b1 + 2 * cfg.order1Laplace);
  if (s.length < cfg.order2MinHistory) return p1;
  const x = s[s.length - 2];
  let a2 = 0;
  let b2 = 0;
  for (let i = 0; i < s.length - 2; i++) {
    if (s[i] === x && s[i + 1] === last) {
      if (s[i + 2]) a2++;
      else b2++;
    }
  }
  if (a2 + b2 < cfg.order2MinSamples) return p1;
  const p2 = (a2 + cfg.order2Laplace) / (a2 + b2 + 2 * cfg.order2Laplace);
  const w2 = Math.min(cfg.order2MaxWeight, (a2 + b2) / cfg.order2WeightDivisor);
  return clamp(p1 * (1 - w2) + p2 * w2, cfg.clamp[0], cfg.clamp[1]);
}

function windowBalanceP(s: number[], sys: MuseSystemConfig): number {
  const cfg = sys.methods.windowBalance;
  let pull = 0;
  let wsum = 0;
  cfg.windows.forEach((win, i) => {
    const wt = cfg.weights[Math.min(i, cfg.weights.length - 1)];
    const w = s.slice(-win);
    if (w.length < cfg.minWindow) return;
    const ratio = w.reduce((x, y) => x + y, 0) / w.length;
    pull += (0.5 - ratio) * wt;
    wsum += wt;
  });
  if (!wsum) return 0.5;
  return clamp(0.5 + (pull / wsum) * cfg.pull, cfg.clamp[0], cfg.clamp[1]);
}

function chopRunLength(s: number[]): number {
  if (s.length < 2) return 0;
  let c = 0;
  for (let i = s.length - 1; i > 0; i--) {
    if (s[i] !== s[i - 1]) c++;
    else break;
  }
  return c;
}

function quantumMirrorStats(
  s: number[],
  sys: MuseSystemConfig,
  rawNums?: number[]
): { p: number; digitMirrorHits: number; invertedEchoHits: number } {
  const cfg = sys.methods.quantumMirror;
  if (s.length < cfg.minHistory) {
    return { p: 0.5, digitMirrorHits: 0, invertedEchoHits: 0 };
  }

  // 1) Order-3 Trajectory Triplet across 500+ draws
  let pOrder3 = 0.5;
  let hasOrder3 = false;
  if (s.length >= cfg.order3MinHistory) {
    const a = s[s.length - 3];
    const b = s[s.length - 2];
    const c = s[s.length - 1];
    let to1 = 0;
    let to0 = 0;
    for (let i = 0; i < s.length - 3; i++) {
      if (s[i] === a && s[i + 1] === b && s[i + 2] === c) {
        if (s[i + 3]) to1++;
        else to0++;
      }
    }
    if (to1 + to0 >= cfg.order3MinSamples) {
      pOrder3 = (to1 + cfg.order3Laplace) / (to1 + to0 + 2 * cfg.order3Laplace);
      hasOrder3 = true;
    }
  }

  // 2) Mirror Phase Inversion Matrix (checks exact & inverted 1-bit symmetry across 4/5/6-draw keys)
  let invSum = 0;
  let invW = 0;
  let invertedEchoHits = 0;
  [4, 5, 6].forEach((k, idx) => {
    if (s.length < k + 12) return;
    const key = s.slice(-k);
    let to1 = 0;
    let to0 = 0;
    for (let i = 0; i + k < s.length; i++) {
      let invMatch = true;
      for (let j = 0; j < k; j++) {
        if (s[i + j] !== (1 - key[j])) {
          invMatch = false;
          break;
        }
      }
      if (invMatch) {
        invertedEchoHits++;
        // Under mirror symmetry, inverted phase outcome mirrors back via (1 - s[i+k])
        const mirroredNext = 1 - s[i + k];
        if (mirroredNext) to1++;
        else to0++;
      }
    }
    const n = to1 + to0;
    if (n >= 3) {
      const pK = (to1 + cfg.order3Laplace) / (n + 2 * cfg.order3Laplace);
      const w = (idx + 1) * Math.min(1, n / 12);
      invSum += pK * w;
      invW += w;
    }
  });
  const pInvert = invW > 0 ? invSum / invW : 0.5;

  // 3) WinGo Digit Mirror Coupling (0↔9, 1↔8, 2↔7, 3↔6, 4↔5) across 500+ draws
  let pDigitMirror = 0.5;
  let digitMirrorHits = 0;
  if (rawNums && rawNums.length === s.length && rawNums.length >= 15) {
    const lastDigit = rawNums[rawNums.length - 1];
    const mirrorDigit = 9 - lastDigit;
    let m1 = 0;
    let m0 = 0;
    for (let i = 0; i < rawNums.length - 1; i++) {
      if (rawNums[i] === lastDigit || rawNums[i] === mirrorDigit) {
        digitMirrorHits++;
        if (rawNums[i] === lastDigit) {
          if (s[i + 1]) m1 += 1;
          else m0 += 1;
        } else {
          // Mirror digit symmetry inverted-weighted
          const mirrorTarget = 1 - s[i + 1];
          if (mirrorTarget) m1 += 0.65;
          else m0 += 0.65;
        }
      }
    }
    if (m1 + m0 >= 4) {
      pDigitMirror = (m1 + 1.5) / (m1 + m0 + 3);
    }
  }

  let wBase = hasOrder3 ? 1 : 0.35;
  let wInv = invW > 0 ? cfg.mirrorInvertWeight : 0;
  let wDig = digitMirrorHits >= 4 ? cfg.digitMirrorWeight : 0;
  const totalW = wBase + wInv + wDig || 1;
  const combined = (pOrder3 * wBase + pInvert * wInv + pDigitMirror * wDig) / totalW;

  return {
    p: clamp(combined, cfg.clamp[0], cfg.clamp[1]),
    digitMirrorHits,
    invertedEchoHits,
  };
}

function quantumMirrorP(s: number[], sys: MuseSystemConfig, rawNums?: number[]): number {
  return quantumMirrorStats(s, sys, rawNums).p;
}

function streakDueP(s: number[], sys: MuseSystemConfig): number {
  const cfg = sys.methods.streakDue;
  const st = streakOf(s);
  const runs: number[] = [];
  let cur = 1;
  for (let i = 1; i < s.length; i++) {
    if (s[i] === s[i - 1]) cur++;
    else {
      runs.push(cur);
      cur = 1;
    }
  }
  let reached = 0;
  let continued = 0;
  runs.forEach((len) => {
    if (len >= st.len) {
      reached++;
      if (len > st.len) continued++;
    }
  });
  const pCont =
    reached >= cfg.minRuns
      ? (continued + cfg.laplace) / (reached + 2 * cfg.laplace)
      : clamp(cfg.fallbackBase - cfg.fallbackPerStreak * st.len, cfg.fallbackClamp[0], cfg.fallbackClamp[1]);
  const pStreak = st.v ? pCont : 1 - pCont;

  // Upgraded Alternating Chop-Run Hazard Logic (e.g. B-S-B-S... over 500+ draws)
  const chopLen = chopRunLength(s);
  if (chopLen >= 2 && s.length >= 24) {
    const chopRuns: number[] = [];
    let curChop = 0;
    for (let i = 1; i < s.length; i++) {
      if (s[i] !== s[i - 1]) {
        curChop++;
      } else {
        if (curChop > 0) chopRuns.push(curChop);
        curChop = 0;
      }
    }
    let cReached = 0;
    let cContinued = 0;
    chopRuns.forEach((len) => {
      if (len >= chopLen) {
        cReached++;
        if (len > chopLen) cContinued++;
      }
    });
    if (cReached >= 4) {
      const pChopCont = (cContinued + cfg.laplace) / (cReached + 2 * cfg.laplace);
      const lastBit = s[s.length - 1];
      const pChop = lastBit ? 1 - pChopCont : pChopCont;
      const chopW = Math.min(0.45, 0.18 + chopLen * 0.06);
      return clamp(pStreak * (1 - chopW) + pChop * chopW, cfg.clamp[0], cfg.clamp[1]);
    }
  }

  return clamp(pStreak, cfg.clamp[0], cfg.clamp[1]);
}

function momentumP(s: number[], sys: MuseSystemConfig): number {
  const cfg = sys.methods.momentum;
  const w = s.slice(-cfg.window);
  let num = 0;
  let den = 0;
  for (let i = 0; i < w.length; i++) {
    const wt = Math.pow(cfg.decay, w.length - 1 - i);
    num += w[i] * wt;
    den += wt;
  }
  if (!den) return 0.5;
  return clamp(0.5 + (num / den - 0.5) * cfg.strength, cfg.clamp[0], cfg.clamp[1]);
}

export const MUSE_METHOD_LIST: Array<{
  key: MethodKey;
  name: string;
  descBn: string;
  descEn: string;
  fn: (s: number[], sys: MuseSystemConfig, rawNums?: number[]) => number;
}> = [
  {
    key: 'sequenceMatch',
    name: 'Sequence Match',
    descBn: '৫০০+ ড্রয়ে ৩/৪/৫/৬/৭ প্যাটার্নের ম্যাচ রেট',
    descEn: '500+ draw 3–7 step pattern match rate',
    fn: seqMatchP,
  },
  {
    key: 'quantumMirror',
    name: 'Quantum Mirror Matrix',
    descBn: 'অর্ডার-৩ + ইনভার্টেড ফেজ + মিরর ডিজিট (0↔9)',
    descEn: 'Order-3 + inverted phase + mirror digit (0↔9)',
    fn: quantumMirrorP,
  },
  {
    key: 'markov',
    name: 'Markov',
    descBn: 'অর্ডার ১ ও ২ ট্রানজিশন প্রোবাবিলিটি',
    descEn: 'Order-1 & Order-2 state transitions',
    fn: markovP,
  },
  {
    key: 'windowBalance',
    name: 'Window Balance',
    descBn: '১০/৩০/১০০/৩০০/৫০০ উইন্ডো মিন রিভার্শন',
    descEn: '10–500 macro-window mean reversion',
    fn: windowBalanceP,
  },
  {
    key: 'streakDue',
    name: 'Streak & Chop Logic',
    descBn: 'স্ট্রিক ও চপ রান (B-S-B-S) ব্রেক প্রোবাবিলিটি',
    descEn: 'Run-length + alternating chop hazard curve',
    fn: streakDueP,
  },
  {
    key: 'momentum',
    name: 'Momentum',
    descBn: 'সাম্প্রতিক ড্রয়ের ডিকে-ওয়েটেড ট্রেন্ড',
    descEn: 'Exponentially decayed recency trend',
    fn: momentumP,
  },
];

function museEnsemble(
  s: number[],
  sys: MuseSystemConfig,
  rawNums?: number[]
): { p: number; votes: MethodVote[] } {
  const active = MUSE_METHOD_LIST.filter((m) => sys.methods[m.key].enabled);
  const methods = active.length ? active : MUSE_METHOD_LIST;
  const bt = sys.backtest;
  const start = Math.max(bt.minHistory, s.length - bt.window);

  const weights = methods.map((m) => {
    let hit = 0;
    let total = 0;
    for (let i = start; i < s.length; i++) {
      const p = m.fn(s.slice(0, i), sys, rawNums ? rawNums.slice(0, i) : undefined);
      if (Math.abs(p - 0.5) < bt.neutralBand) continue;
      total++;
      if ((p > 0.5 ? 1 : 0) === s[i]) hit++;
    }
    const acc = total ? hit / total : 0.5;
    const w = clamp(bt.baseWeight + (acc - 0.5) * bt.accuracySlope, bt.weightClamp[0], bt.weightClamp[1]);
    return { acc, w, n: total };
  });

  let sum = 0;
  let wsum = 0;
  const votes: MethodVote[] = [];
  methods.forEach((m, i) => {
    const p = clamp(m.fn(s, sys, rawNums), sys.agreement.methodClamp[0], sys.agreement.methodClamp[1]);
    sum += p * weights[i].w;
    wsum += weights[i].w;
    votes.push({
      key: m.key,
      name: m.name,
      p,
      w: weights[i].w,
      acc: weights[i].acc,
      sampleCount: weights[i].n,
    });
  });

  votes.sort((a, b) => Math.abs(b.p - 0.5) * b.w - Math.abs(a.p - 0.5) * a.w);
  return {
    p: clamp(wsum ? sum / wsum : 0.5, sys.agreement.ensembleClamp[0], sys.agreement.ensembleClamp[1]),
    votes,
  };
}

export function scoredTopNumbers(
  nums: number[],
  pBig: number,
  pGreen: number,
  sys: MuseSystemConfig
): NumberPickDetail[] {
  const cfg = sys.numbers;
  const last = nums[nums.length - 1];
  const mirrorLast = 9 - last;
  const predictBig = pBig >= 0.5;
  const pool = predictBig ? [5, 6, 7, 8, 9] : [0, 1, 2, 3, 4];
  const freq = new Array(10).fill(0);
  const recentFreq = new Array(10).fill(0);
  const trans = new Array(10).fill(0);
  const mirrorTrans = new Array(10).fill(0);
  const gap = new Array(10).fill(99);

  nums.slice(-cfg.freqWindow).forEach((n) => {
    freq[n]++;
  });
  nums.slice(-30).forEach((n) => {
    recentFreq[n]++;
  });
  for (let i = 0; i < nums.length - 1; i++) {
    if (nums[i] === last) trans[nums[i + 1]]++;
    if (nums[i] === mirrorLast) mirrorTrans[nums[i + 1]]++;
  }
  for (let d = 0; d < 10; d++) {
    for (let j = nums.length - 1; j >= 0; j--) {
      if (nums[j] === d) {
        gap[d] = nums.length - 1 - j;
        break;
      }
    }
  }

  const scored: Array<{ n: number; score: number; tag: NumberPickDetail['tag'] }> = [];
  const denomFreq = Math.max(1, Math.min(cfg.freqWindow, nums.length));
  const denomRecent = Math.max(1, Math.min(30, nums.length));

  for (const n of pool) {
    const cSize = (isBig(n) ? pBig : 1 - pBig) * cfg.weights.size;
    const cColor = (isGreenSide(n) ? pGreen : 1 - pGreen) * cfg.weights.color;
    const cFreq =
      ((freq[n] / denomFreq) * 0.65 + (recentFreq[n] / denomRecent) * 0.35) * cfg.weights.frequency;
    const cTrans = Math.min(1, trans[n] / cfg.transitionDivisor) * cfg.weights.transition;
    const cMirror =
      (n === mirrorLast ? 0.35 : 0) +
      Math.min(0.8, mirrorTrans[n] / Math.max(4, cfg.transitionDivisor)) * 0.65;
    const cGap = Math.min(1, gap[n] / cfg.gapDivisor) * cfg.weights.dueGap;
    const score = cSize + cColor + cFreq + cTrans + cMirror + cGap;

    let tag: NumberPickDetail['tag'] = 'Color Fit';
    if (n === mirrorLast || (cMirror >= 0.48 && mirrorTrans[n] >= 3)) tag = 'Mirror Pair';
    else if (cGap >= cTrans && gap[n] >= 12) tag = 'Due Gap';
    else if (cTrans >= 0.45 && trans[n] >= 2) tag = 'Transition';
    else if (recentFreq[n] >= 4 || freq[n] / denomFreq >= 0.13) tag = 'Hot Digit';

    scored.push({ n, score, tag });
  }
  scored.sort((a, b) => b.score - a.score);
  const pickCount = clamp(cfg.top || 2, 1, 2);
  const top = scored.slice(0, pickCount);
  const totalScore = top.reduce((acc, x) => acc + Math.max(0.01, x.score), 0) || 1;
  return top.map((x) => ({
    n: x.n,
    pct: Math.round((Math.max(0.01, x.score) / totalScore) * 100),
    tag: x.tag,
  }));
}

export function topNumbers(nums: number[], pBig: number, pGreen: number, sys: MuseSystemConfig): number[] {
  return scoredTopNumbers(nums, pBig, pGreen, sys).map((x) => x.n);
}

export function effectiveGate(
  ls: LevelState,
  streak: StreakInfo,
  sizeSide: 'BIG' | 'SMALL',
  sys: MuseSystemConfig
) {
  const cfg = sys.level;
  const gate = cfg.gates[ls.lvl - 1] ?? 50;
  let adaptive = 0;
  let dragon = 0;
  if (ls.recent.length >= cfg.adaptive.minRecent) {
    const wins = ls.recent.filter(Boolean).length;
    if (wins / ls.recent.length < cfg.adaptive.winRateBelow) {
      adaptive = cfg.adaptive.gateBonus;
    }
  }
  if (streak.len >= cfg.dragon.streakAtLeast && streak.side === sizeSide) {
    dragon = cfg.dragon.gateBonus;
  }
  return {
    gate: Math.min(Math.max(cfg.maxGate, gate), gate + adaptive + dragon),
    base: gate,
    adaptive,
    dragon,
  };
}

export function computeFreshSignal(
  dur: Mode,
  issue: string,
  nums: number[],
  ls: LevelState,
  _cdRem: number,
  isManual: boolean,
  sys: MuseSystemConfig
): SignalData | null {
  if (nums.length < 5 || !issue) return null;
  const sizeS: number[] = nums.map((n) => (isBig(n) ? 1 : 0));
  const colorS: number[] = nums.map((n) => (isGreenSide(n) ? 1 : 0));
  const size = museEnsemble(sizeS, sys, nums);
  const color = museEnsemble(colorS, sys, nums);
  const mirrorMeta = quantumMirrorStats(sizeS, sys, nums);

  const seenWindowSizes = new Set<number>();
  const windows: WindowStat[] = sys.methods.windowBalance.windows
    .map((w) => {
      const slice = sizeS.slice(-w);
      return { n: slice.length, big: slice.reduce((x, y) => x + y, 0) };
    })
    .filter((w) => {
      if (w.n < sys.methods.windowBalance.minWindow) return false;
      if (seenWindowSizes.has(w.n)) return false;
      seenWindowSizes.add(w.n);
      return true;
    });

  const sizeSide: 'BIG' | 'SMALL' = size.p >= 0.5 ? 'BIG' : 'SMALL';
  const agree = Math.max(size.p, 1 - size.p) * 100;
  const colorSide: 'GREEN' | 'RED' = color.p >= 0.5 ? 'GREEN' : 'RED';
  const colorAgree = Math.max(color.p, 1 - color.p) * 100;
  const streak = streakInfo(nums);
  const g = effectiveGate(ls, streak, sizeSide, sys);

  const confirm = size.votes.filter((v) => (v.p >= 0.5 ? 'BIG' : 'SMALL') === sizeSide).length;
  const numDetails = scoredTopNumbers(nums, size.p, color.p, sys);

  const recent50 = sizeS.slice(-50);
  let flips = 0;
  for (let i = 1; i < recent50.length; i++) {
    if (recent50[i] !== recent50[i - 1]) flips++;
  }
  const chopRate = recent50.length > 1 ? (flips / (recent50.length - 1)) * 100 : 50;
  const regime: MarketRegime =
    chopRate >= 57 ? 'CHOP' : chopRate <= 43 ? 'TREND' : 'BALANCED';

  const confidenceGrade: ConfidenceGrade =
    agree >= 59 && confirm >= 5
      ? 'S'
      : agree >= 55 || confirm >= 4
      ? 'A'
      : agree >= 52
      ? 'B'
      : 'C';

  return {
    dur,
    issue,
    manual: isManual,
    dataLen: nums.length,
    pBig: size.p,
    pGreen: color.p,
    size: sizeSide,
    agree,
    // Zero-Skip Continuous Mode: always issue prediction
    skip: false,
    skipReason: null,
    forcedBySkipCap: false,
    level: ls.lvl,
    mult: sys.level.multipliers[ls.lvl - 1] ?? 1,
    gate: g.gate,
    baseGate: g.base,
    adaptiveGate: g.adaptive,
    dragonGate: g.dragon,
    cooldownRem: 0,
    windows,
    confirm,
    confirmTotal: size.votes.length,
    seq: seqMatchDetail(sizeS, sys),
    color: colorSide,
    colorAgree,
    numbers: numDetails.map((d) => d.n),
    numberDetails: numDetails,
    confidenceGrade,
    regime,
    chopRate,
    mirrorSignal: {
      digitMirrorHits: mirrorMeta.digitMirrorHits,
      invertedEchoHits: mirrorMeta.invertedEchoHits,
      chopRunLen: chopRunLength(sizeS),
    },
    votes: size.votes,
    colorVotes: color.votes,
    streak,
    last10big: nums.slice(-10).filter(isBig).length,
    last30big: nums.slice(-30).filter(isBig).length,
    last30green: nums.slice(-30).filter(isGreenSide).length,
  };
}

export interface AnalyticsSummary {
  bigCount: number;
  smallCount: number;
  oddCount: number;
  evenCount: number;
  violetCount: number;
  longestBigStreak: number;
  longestSmallStreak: number;
  chopRate: number;
  digits: Array<{ n: number; count: number; pct: number; gap: number; hot: boolean; cold: boolean }>;
  bigRoadCols: Array<Array<{ side: 'B' | 'S'; num: number }>>;
}

export function computeAnalytics(nums: number[]): AnalyticsSummary {
  const total = nums.length || 1;
  let bigCount = 0;
  let smallCount = 0;
  let oddCount = 0;
  let evenCount = 0;
  let violetCount = 0;
  const freq = new Array(10).fill(0);
  const gap = new Array(10).fill(nums.length);

  for (let i = 0; i < nums.length; i++) {
    const n = nums[i];
    freq[n]++;
    if (isBig(n)) bigCount++;
    else smallCount++;
    if (n % 2 === 1) oddCount++;
    else evenCount++;
    if (isViolet(n)) violetCount++;
  }

  for (let d = 0; d < 10; d++) {
    for (let j = nums.length - 1; j >= 0; j--) {
      if (nums[j] === d) {
        gap[d] = nums.length - 1 - j;
        break;
      }
    }
  }

  let longestBig = 0;
  let longestSmall = 0;
  let flips = 0;
  let curLen = 0;
  let curSide: 'B' | 'S' | null = null;
  const bigRoadCols: Array<Array<{ side: 'B' | 'S'; num: number }>> = [];

  for (let i = 0; i < nums.length; i++) {
    const side: 'B' | 'S' = isBig(nums[i]) ? 'B' : 'S';
    if (i > 0) {
      const prevSide: 'B' | 'S' = isBig(nums[i - 1]) ? 'B' : 'S';
      if (side !== prevSide) flips++;
    }
    if (side === curSide) {
      curLen++;
      bigRoadCols[bigRoadCols.length - 1].push({ side, num: nums[i] });
    } else {
      curSide = side;
      curLen = 1;
      bigRoadCols.push([{ side, num: nums[i] }]);
    }
    if (side === 'B' && curLen > longestBig) longestBig = curLen;
    if (side === 'S' && curLen > longestSmall) longestSmall = curLen;
  }

  const expected = total / 10;
  const digits = Array.from({ length: 10 }, (_, n) => ({
    n,
    count: freq[n],
    pct: (freq[n] / total) * 100,
    gap: gap[n],
    hot: nums.length >= 20 && freq[n] >= expected * 1.35,
    cold: nums.length >= 20 && (gap[n] >= 18 || freq[n] <= expected * 0.55),
  }));

  return {
    bigCount,
    smallCount,
    oddCount,
    evenCount,
    violetCount,
    longestBigStreak: longestBig,
    longestSmallStreak: longestSmall,
    chopRate: nums.length > 1 ? (flips / (nums.length - 1)) * 100 : 50,
    digits,
    bigRoadCols: bigRoadCols.slice(-26),
  };
}
