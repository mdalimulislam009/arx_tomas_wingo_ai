import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Clock,
  Gamepad2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  AlertTriangle,
  ExternalLink,
  X,
} from 'lucide-react';
import { AllModeRadar } from './components/AllModeRadar';
import { AnalyticsView } from './components/AnalyticsView';
import { GameOverlay } from './components/GameOverlay';
import { HistoryView } from './components/HistoryView';
import { RiskCalculator } from './components/RiskCalculator';
import { SignalConsole } from './components/SignalConsole';
import { SystemView } from './components/SystemView';
import { VoiceAnalyst } from './components/VoiceAnalyst';
import type { MascotMood } from './components/ArxMascot';
import { fetchWinGoPage, mergeDrawHistory, sortDrawsDesc } from './lib/api';
import {
  buildVoiceAnnouncement,
  exportChatToTxt,
  formatCopyText,
  formatSignalSummary,
  generateAssistantReply,
  type AssistantContext,
} from './lib/assistant';
import {
  DEFAULT_MUSE_SYSTEM,
  cloneJson,
  computeAnalytics,
  computeFreshSignal,
  fbVersionCmp,
  isBig,
  nextIssue,
  sanitizeMuseSystem,
  shortIssue,
} from './lib/engine';
import { dedupePushQueue, fbRestFetch, fbSettle, issueCmp } from './lib/firebase';
import { playChime } from './lib/sound';
import { LS, getOrCreateDeviceId } from './lib/storage';
import {
  DURATIONS,
  FB_SIGNAL_CAP,
  MODES,
  OWNER_NAME,
  OWNER_TG,
  OWNER_TG_URL,
  type ChatMessage,
  type CopyTemplateStyle,
  type DrawRecord,
  type EngineStats,
  type FbQueueItem,
  type FbSyncState,
  type FbSystemSource,
  type LangMode,
  type LevelState,
  type Mode,
  type ModeConnection,
  type ModeStats,
  type MuseSystemConfig,
  type NavTab,
  type PendingSignal,
  type RiskConfig,
  type SignalData,
  type SignalHistoryRecord,
  type ToastNotice,
} from './lib/types';

function freshConn(): ModeConnection {
  return {
    ok: false,
    path: '—',
    lastSync: null,
    cached: false,
    cachedAt: null,
    loading: false,
    lastError: '',
    paths: {},
    attempts: 0,
    failStreak: 0,
  };
}

function freshLevel(): LevelState {
  return { lvl: 1, cooldownUntil: null, cooldownLeft: 0, recent: [], consecutiveSkips: 0 };
}

function freshEngineStats(): EngineStats {
  return {
    arx: { pass: 0, fail: 0 },
    muse: { pass: 0, fail: 0 },
    final: { pass: 0, fail: 0 },
  };
}

function loadCachedDraws(dur: Mode): { list: DrawRecord[]; cachedAt: number | null } {
  const raw = LS.get<unknown[]>(`hist_${dur}`, []);
  const list: DrawRecord[] = [];
  if (Array.isArray(raw)) {
    for (const r of raw) {
      if (Array.isArray(r) && r[0] && Number(r[1]) >= 0 && Number(r[1]) <= 9) {
        list.push({ issue: String(r[0]), num: parseInt(String(r[1]), 10) });
      }
    }
    sortDrawsDesc(list);
  }
  const meta = LS.get<{ at?: number } | null>(`histmeta_${dur}`, null);
  return { list, cachedAt: meta?.at ?? null };
}

function saveCachedDraws(dur: Mode, list: DrawRecord[]): void {
  LS.set(
    `hist_${dur}`,
    list.slice(0, 800).map((r) => [r.issue, r.num])
  );
  LS.set(`histmeta_${dur}`, {
    at: Date.now(),
    lastIssue: list.length ? list[0].issue : null,
    count: list.length,
  });
}

function detectPreviewEnv(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname || '';
  if (/(^|\.)muse\.ai$/i.test(host)) return true;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export default function App() {
  const [navTab, setNavTab] = useState<NavTab>('signal');
  const [gameOpen, setGameOpen] = useState(false);
  const [dur, setDur] = useState<Mode>('30S');
  const [countdown, setCountdown] = useState('--:--');
  const [langMode, setLangMode] = useState<LangMode>('bn');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [voiceAnnounce, setVoiceAnnounce] = useState(() => LS.get<boolean>('voiceAnnounce', true) !== false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [dismissPreviewNote, setDismissPreviewNote] = useState(false);
  const [riskConfig, setRiskConfig] = useState<RiskConfig>(() =>
    LS.get<RiskConfig>('riskConfig', {
      currency: '৳',
      baseUnit: 10,
      stopLossUnits: 15,
      targetProfitUnits: 10,
    })
  );

  // Trigger counter to keep React state synchronized with mutable engine refs
  const [, setTick] = useState(0);
  const bump = useCallback(() => setTick((t) => t + 1), []);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init',
      role: 'ai',
      lang: 'bn',
      ts: Date.now(),
      text: 'আসসালামু আলাইকুম! আমি ARX TOMAS AI v1.5 (৫০০+ ড্র · Quantum Mirror Matrix · Zero-Skip)। এখন প্রতি পিরিয়ডে নিরবিচ্ছিন্ন BIG/SMALL, নিজস্ব ২টি নম্বর ও রিস্ক ম্যানেজমেন্ট বলা হবে।',
    },
  ]);

  // Persistent mutable engine store (avoids stale closures inside timers/callbacks)
  const storeRef = useRef<{
    initialized: boolean;
    interacted: boolean;
    dur: Mode;
    langMode: LangMode;
    sound: boolean;
    voiceAnnounce: boolean;
    sys: MuseSystemConfig;
    history: Record<Mode, DrawRecord[]>;
    conn: Record<Mode, ModeConnection>;
    pending: Record<string, PendingSignal>;
    settled: Record<string, string[]>;
    stats: Record<string, ModeStats>;
    engineStats: Record<string, EngineStats>;
    level: Record<string, LevelState>;
    signalHistory: Record<string, Record<string, SignalHistoryRecord>>;
    historyRev: number;
    dismissedIssues: Record<string, string[]>;
    clearedAt: Record<string, number>;
    signalByDur: Partial<Record<Mode, SignalData>>;
    manual: { active: boolean; nums: number[]; period: number };
    rememberedPath: string | null;
    pageSizeByDur: Partial<Record<Mode, number>>;
    deepState: Partial<Record<Mode, { running: boolean; done: boolean; queued: boolean }>>;
    deepQueue: Mode[];
    syncInFlight: Partial<Record<Mode, boolean>>;
    lastVoicedKey: string | null;
    pendingVoice: { text: string; lang: 'bn' | 'en'; key: string; at: number } | null;
    settleVoiceKind: 'win' | 'loss' | null;
    lastAnswer: { text: string; lang: 'bn' | 'en' };
    deviceId: string;
    fb: {
      status: 'connected' | 'syncing' | 'offline';
      systemSource: FbSystemSource;
      lastSync: number | null;
      lastError: string;
      restored: boolean;
      ready: boolean;
      loading: boolean;
      flushing: boolean;
      queue: FbQueueItem[];
      retryMs: number;
      retryTimer: number | null;
      debounceTimer: number | null;
      localUpdatedAtAtLoad: number;
      sessionPending: Record<string, string>;
    };
  }>(null as never);

  if (!storeRef.current) {
    const history: Record<Mode, DrawRecord[]> = { '30S': [], '1M': [], '3M': [], '5M': [] };
    const conn: Record<Mode, ModeConnection> = {
      '30S': freshConn(),
      '1M': freshConn(),
      '3M': freshConn(),
      '5M': freshConn(),
    };
    MODES.forEach((m) => {
      const cached = loadCachedDraws(m);
      history[m] = cached.list;
      conn[m].cached = cached.list.length > 0;
      conn[m].cachedAt = cached.cachedAt;
    });

    storeRef.current = {
      initialized: true,
      interacted: false,
      dur: '30S',
      langMode: 'bn',
      sound: true,
      voiceAnnounce: LS.get<boolean>('voiceAnnounce', true) !== false,
      sys: cloneJson(DEFAULT_MUSE_SYSTEM),
      history,
      conn,
      pending: LS.get('pending', {}),
      settled: LS.get('settled', {}),
      stats: LS.get('stats', {}),
      engineStats: LS.get('engineStats', {}),
      level: LS.get('level', {}),
      signalHistory: LS.get('signalHistory', {}),
      historyRev: 0,
      dismissedIssues: LS.get('dismissedIssues', {}),
      clearedAt: LS.get('clearedAt', {}),
      signalByDur: {},
      manual: { active: false, nums: [], period: 0 },
      rememberedPath: LS.get<string | null>('path', null),
      pageSizeByDur: {},
      deepState: {},
      deepQueue: [],
      syncInFlight: {},
      lastVoicedKey: null,
      pendingVoice: null,
      settleVoiceKind: null,
      lastAnswer: {
        text: 'আসসালামু আলাইকুম! আমি ARX TOMAS AI v1.5 (৫০০+ ম্যাট্রিক্স · Zero-Skip)।',
        lang: 'bn',
      },
      deviceId: getOrCreateDeviceId(),
      fb: {
        status: 'syncing',
        systemSource: 'loading',
        lastSync: LS.get<number | null>('fbLastSync', null),
        lastError: '',
        restored: false,
        ready: false,
        loading: false,
        flushing: false,
        queue: Array.isArray(LS.get('fbQueue', [])) ? LS.get<FbQueueItem[]>('fbQueue', []) : [],
        retryMs: 4000,
        retryTimer: null,
        debounceTimer: null,
        localUpdatedAtAtLoad: LS.get<number>('fbLocalUpdatedAt', 0) || 0,
        sessionPending: {},
      },
    };
  }

  const toastTimerRef = useRef<number | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const isPreview = useMemo(() => detectPreviewEnv(), []);

  const showToast = useCallback((text: string, kind: ToastNotice['kind'] = 'info') => {
    setToast({ id: Date.now(), text, kind });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const appendMessage = useCallback((role: 'ai' | 'user', text: string, lang: 'bn' | 'en') => {
    setMessages((prev) => [
      ...prev.slice(-49),
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, role, text, lang, ts: Date.now() },
    ]);
  }, []);

  const speakText = useCallback((text: string, lang: 'bn' | 'en') => {
    const s = storeRef.current;
    if (!s.sound || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[✅❌⚠️⏳🎯📊🔌✨★━•]/g, ' ');
      const u = new SpeechSynthesisUtterance(cleaned);
      u.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
      const voices = window.speechSynthesis.getVoices() || [];
      const want = lang === 'bn' ? ['bn-BD', 'bn-IN', 'bn'] : ['en-US', 'en-GB', 'en'];
      for (const prefix of want) {
        const match = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix.toLowerCase()));
        if (match) {
          u.voice = match;
          break;
        }
      }
      u.rate = 0.98;
      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
    } catch {
      setSpeaking(false);
    }
  }, []);

  // Helper getters on store
  const getLevelState = (m: Mode): LevelState => {
    const s = storeRef.current;
    let ls = s.level[m];
    if (!ls || typeof ls !== 'object') {
      ls = freshLevel();
      s.level[m] = ls;
    }
    if (!(ls.lvl >= 1 && ls.lvl <= 4)) ls.lvl = 1;
    if (!Array.isArray(ls.recent)) ls.recent = [];
    return ls;
  };

  const getEngineStats = (m: Mode): EngineStats => {
    const s = storeRef.current;
    if (!s.engineStats[m]) s.engineStats[m] = freshEngineStats();
    return s.engineStats[m];
  };

  const getNumsChrono = (m: Mode): number[] => {
    const s = storeRef.current;
    if (s.manual.active && m === s.dur) return s.manual.nums.slice();
    return (s.history[m] || []).slice().reverse().map((r) => r.num);
  };

  const getCurrentIssueKey = (m: Mode): string | null => {
    const s = storeRef.current;
    if (s.manual.active && m === s.dur) return `M${s.manual.period}`;
    const h = s.history[m] || [];
    return h.length ? nextIssue(h[0].issue) : null;
  };

  const getCooldownRem = (m: Mode, issue: string | null): number => {
    const s = storeRef.current;
    const ls = getLevelState(m);
    if (s.manual.active && m === s.dur) return ls.cooldownLeft > 0 ? ls.cooldownLeft : 0;
    if (!ls.cooldownUntil || !issue) return 0;
    try {
      const diff = BigInt(ls.cooldownUntil) - BigInt(issue) + 1n;
      if (diff > 0n) return Number(diff);
    } catch {
      return 0;
    }
    ls.cooldownUntil = null;
    ls.lvl = 1;
    LS.set('level', s.level);
    return 0;
  };

  // Firebase Queue Helpers
  const saveFbQueue = () => {
    LS.set('fbQueue', storeRef.current.fb.queue);
  };

  const fbFlush = useCallback(() => {
    const s = storeRef.current;
    const fb = s.fb;
    if (fb.flushing || !fb.ready) return;
    if (!fb.queue.length) {
      if (fb.status === 'syncing') {
        fb.status = 'connected';
        bump();
      }
      return;
    }
    fb.flushing = true;
    fb.status = 'syncing';
    bump();

    const item = fb.queue[0];
    fbRestFetch(item.method, item.path, item.body)
      .then(() => {
        fb.queue.shift();
        saveFbQueue();
        fb.flushing = false;
        fb.retryMs = 4000;
        fb.lastError = '';
        fb.lastSync = Date.now();
        LS.set('fbLastSync', fb.lastSync);
        fb.status = fb.queue.length ? 'syncing' : 'connected';
        bump();
        if (fb.queue.length) fbFlush();
      })
      .catch((e) => {
        fb.flushing = false;
        fb.status = 'offline';
        fb.lastError = e instanceof Error ? e.message : String(e);
        bump();
        if (fb.retryTimer) clearTimeout(fb.retryTimer);
        fb.retryTimer = window.setTimeout(() => {
          fb.retryTimer = null;
          fbFlush();
        }, fb.retryMs);
        fb.retryMs = Math.min(60000, fb.retryMs * 2);
      });
  }, [bump]);

  const fbScheduleFlush = useCallback(
    (delay = 500) => {
      const fb = storeRef.current.fb;
      if (!fb.ready) return;
      if (fb.debounceTimer) clearTimeout(fb.debounceTimer);
      fb.debounceTimer = window.setTimeout(() => {
        fb.debounceTimer = null;
        fbFlush();
      }, delay);
    },
    [fbFlush]
  );

  const fbQueueWrite = useCallback(
    (method: 'PUT' | 'DELETE' | 'PATCH', path: string, body?: unknown) => {
      const fb = storeRef.current.fb;
      fb.queue = dedupePushQueue(fb.queue, { method, path, body, ts: Date.now() });
      saveFbQueue();
      if (fb.status === 'connected') fb.status = 'syncing';
      bump();
      fbScheduleFlush(500);
    },
    [bump, fbScheduleFlush]
  );

  const fbSyncState = useCallback(() => {
    const s = storeRef.current;
    const t = Date.now();
    LS.set('fbLocalUpdatedAt', t);
    const modesSummary: Record<string, unknown> = {};
    MODES.forEach((m) => {
      const ls = getLevelState(m);
      const st = s.stats[m] || { pass: 0, fail: 0 };
      const es = getEngineStats(m);
      modesSummary[m] = {
        level: ls.lvl,
        cooldownUntil: ls.cooldownUntil || null,
        pass: st.pass,
        fail: st.fail,
        musePass: es.muse.pass,
        museFail: es.muse.fail,
        issuedPass: es.final.pass,
        issuedFail: es.final.fail,
      };
    });
    const payload = cloneJson({
      deviceId: s.deviceId,
      updatedAt: t,
      systemVersion: s.sys.version,
      systemUpdatedAt: s.sys.updatedAt,
      settings: {
        voiceAnnounce: s.voiceAnnounce,
        sound: s.sound,
        langMode: s.langMode,
      },
      modes: modesSummary,
      level: s.level,
      stats: s.stats,
      engineStats: s.engineStats,
      pending: s.pending,
      settled: s.settled,
    });
    fbQueueWrite('PUT', `devices/${s.deviceId}/state`, payload);
    fbQueueWrite('PUT', 'latestDevice', { deviceId: s.deviceId, updatedAt: t });
  }, [fbQueueWrite]);

  const commitSignalHistory = () => {
    const s = storeRef.current;
    s.signalHistory = { ...s.signalHistory };
    s.historyRev += 1;
    LS.set('signalHistory', s.signalHistory);
  };

  const markDismissedIssue = (m: Mode, issue: string) => {
    const s = storeRef.current;
    const key = String(issue);
    const list = s.dismissedIssues[m] || [];
    if (!list.includes(key)) {
      s.dismissedIssues[m] = [...list, key].slice(-120);
    }
  };

  const isIssueDismissed = (m: Mode, issue: string, createdAt?: number): boolean => {
    const s = storeRef.current;
    const key = String(issue);
    if ((s.dismissedIssues[m] || []).includes(key)) return true;
    const cut = s.clearedAt[m] || 0;
    if (cut > 0 && typeof createdAt === 'number' && createdAt > 0 && createdAt <= cut) return true;
    return false;
  };

  const pruneHistory = (m: Mode) => {
    const s = storeRef.current;
    const box = { ...(s.signalHistory[m] || {}) };
    const keys = Object.keys(box).sort(issueCmp);
    while (keys.length > FB_SIGNAL_CAP) {
      const old = keys.shift()!;
      delete box[old];
      fbQueueWrite('DELETE', `signals/${m}/${old}`);
    }
    s.signalHistory = { ...s.signalHistory, [m]: box };
  };

  const buildHistoryRecord = (sig: SignalData, existing?: SignalHistoryRecord): SignalHistoryRecord => {
    const s = storeRef.current;
    const rec: SignalHistoryRecord = existing ? cloneJson(existing) : { issue: String(sig.issue), mode: sig.dur, prediction: sig.size };
    rec.issue = String(sig.issue);
    rec.mode = sig.dur;
    rec.prediction = sig.size;
    rec.color = sig.color;
    rec.numbers = sig.numbers.slice();
    rec.agreement = Math.round(sig.agree * 10) / 10;
    rec.colorAgreement = Math.round(sig.colorAgree * 10) / 10;
    rec.level = sig.level;
    rec.mult = sig.mult;
    rec.gate = sig.gate;
    rec.skip = sig.skip;
    rec.skipReason = sig.skipReason;
    rec.systemVersion = s.sys.version;
    if (!rec.createdAt) rec.createdAt = Date.now();
    if (!rec.result) rec.result = 'PENDING';
    rec.deviceId = s.deviceId;
    return rec;
  };

  const computeSignalForMode = useCallback(
    (m: Mode): SignalData | null => {
      const s = storeRef.current;
      const isManual = s.manual.active && m === s.dur;
      const nums = getNumsChrono(m);
      const issue = getCurrentIssueKey(m);
      if (nums.length < 5 || !issue) return null;

      const cached = s.signalByDur[m];
      if (cached && cached.issue === issue && cached.manual === isManual) {
        return cached;
      }

      const ls = getLevelState(m);
      const cdRem = getCooldownRem(m, issue);
      const pend = !isManual ? s.pending[m] : undefined;

      let sig: SignalData | null = null;
      if (pend && pend.issue === issue && pend.size) {
        const last10big = nums.slice(-10).filter(isBig).length;
        const last30big = nums.slice(-30).filter(isBig).length;
        const last30green = nums.slice(-30).filter((n) => n % 2 === 1).length;
        const lockedVotes = pend.votes || [];
        sig = {
          dur: m,
          issue,
          manual: false,
          dataLen: pend.dataLen || nums.length,
          pBig: pend.pBig ?? (pend.size === 'BIG' ? 0.55 : 0.45),
          pGreen: pend.pGreen ?? 0.5,
          size: pend.size,
          agree: pend.agree || 55,
          skip: false,
          skipReason: null,
          forcedBySkipCap: false,
          level: pend.level || ls.lvl,
          mult: pend.mult || s.sys.level.multipliers[(pend.level || ls.lvl) - 1] || 1,
          gate: pend.gate || s.sys.level.gates[(pend.level || ls.lvl) - 1] || 50,
          baseGate: s.sys.level.gates[(pend.level || ls.lvl) - 1] || 50,
          adaptiveGate: 0,
          dragonGate: 0,
          cooldownRem: 0,
          windows: pend.windows || [],
          confirm: pend.confirm || 0,
          confirmTotal: lockedVotes.length || 6,
          seq: pend.seq || null,
          color: pend.color || 'GREEN',
          colorAgree: pend.colorAgree || 50,
          numbers: (pend.numbers || []).slice(0, s.sys.numbers.top || 2),
          votes: lockedVotes,
          streak: { side: '—', len: 0 },
          last10big,
          last30big,
          last30green,
        };
        // Recompute live streak display without mutating locked verdict
        const fresh = computeFreshSignal(m, issue, nums, ls, cdRem, false, s.sys);
        if (fresh) {
          sig.streak = fresh.streak;
          if (!sig.votes.length) {
            sig.votes = fresh.votes;
            sig.confirmTotal = fresh.confirmTotal;
            sig.confirm = fresh.confirm;
          }
          if (!sig.windows.length) sig.windows = fresh.windows;
          if (!sig.numbers.length) sig.numbers = fresh.numbers.slice(0, s.sys.numbers.top || 2);
          sig.numberDetails = fresh.numberDetails;
          sig.confidenceGrade = fresh.confidenceGrade;
          sig.regime = fresh.regime;
          sig.chopRate = fresh.chopRate;
          sig.mirrorSignal = fresh.mirrorSignal;
        }
        if (!isIssueDismissed(m, issue)) {
          const box = { ...(s.signalHistory[m] || {}) };
          if (!box[issue]) {
            box[issue] = buildHistoryRecord(sig);
            s.signalHistory = { ...s.signalHistory, [m]: box };
            commitSignalHistory();
          }
        }
      } else {
        sig = computeFreshSignal(m, issue, nums, ls, cdRem, isManual, s.sys);
        if (!sig) return null;
        if (!isManual) {
          s.pending[m] = {
            issue,
            size: sig.size,
            skip: false,
            skipReason: null,
            forcedBySkipCap: false,
            level: sig.level,
            mult: sig.mult,
            gate: sig.gate,
            cooldown: false,
            agree: sig.agree,
            color: sig.color,
            colorAgree: sig.colorAgree,
            pBig: sig.pBig,
            pGreen: sig.pGreen,
            numbers: sig.numbers,
            votes: sig.votes,
            seq: sig.seq,
            windows: sig.windows,
            confirm: sig.confirm,
            dataLen: sig.dataLen,
          };
          LS.set('pending', s.pending);
          s.fb.sessionPending[m] = issue;
          if (!isIssueDismissed(m, issue)) {
            const box = { ...(s.signalHistory[m] || {}) };
            const rec = buildHistoryRecord(sig, box[issue]);
            box[issue] = rec;
            s.signalHistory = { ...s.signalHistory, [m]: box };
            pruneHistory(m);
            commitSignalHistory();
            fbQueueWrite('PUT', `signals/${m}/${issue}`, rec);
            fbQueueWrite('PUT', `latest/${m}`, rec);
          }
          fbSyncState();
        }
      }
      s.signalByDur[m] = sig;
      return sig;
    },
    [fbQueueWrite, fbSyncState]
  );

  // Pure read helper for React render phase (ZERO side effects / never calls setTick or fbQueueWrite)
  const readSignalForMode = (m: Mode): SignalData | null => {
    const s = storeRef.current;
    const isManual = s.manual.active && m === s.dur;
    const cached = s.signalByDur[m];
    const issue = getCurrentIssueKey(m);
    if (cached && (!issue || (cached.issue === issue && cached.manual === isManual))) {
      return cached;
    }
    const nums = getNumsChrono(m);
    if (nums.length < 5 || !issue) {
      // Fallback: show latest Firebase mirrored signal if available and not manual
      if (!isManual && s.pending[m]) {
        const p = s.pending[m];
        const lockedVotes = p.votes || [];
        return {
          dur: m,
          issue: p.issue,
          manual: false,
          dataLen: p.dataLen || 0,
          pBig: p.pBig ?? (p.size === 'BIG' ? 0.55 : 0.45),
          pGreen: p.pGreen ?? 0.5,
          size: p.size,
          agree: p.agree || 55,
          skip: false,
          skipReason: null,
          forcedBySkipCap: false,
          level: p.level || 1,
          mult: p.mult || 1,
          gate: p.gate || 50,
          baseGate: p.gate || 50,
          adaptiveGate: 0,
          dragonGate: 0,
          cooldownRem: 0,
          windows: p.windows || [],
          confirm: p.confirm || 0,
          confirmTotal: lockedVotes.length || 6,
          seq: p.seq || null,
          color: p.color || 'GREEN',
          colorAgree: p.colorAgree || 50,
          numbers: (p.numbers || []).slice(0, s.sys.numbers.top || 2),
          votes: lockedVotes,
          streak: { side: '—', len: 0 },
          last10big: 0,
          last30big: 0,
          last30green: 0,
        };
      }
      return null;
    }
    return computeFreshSignal(m, issue, nums, getLevelState(m), getCooldownRem(m, issue), isManual, s.sys);
  };

  const applyLevelResult = (m: Mode, won: boolean, _settledIssue: string | number, _isManual: boolean) => {
    const s = storeRef.current;
    const ls = getLevelState(m);
    ls.recent.push(won ? 1 : 0);
    ls.recent = ls.recent.slice(-10);
    let cycleReset = false;
    if (won) {
      ls.lvl = 1;
      ls.cooldownUntil = null;
      ls.cooldownLeft = 0;
    } else if (ls.lvl < 4) {
      ls.lvl++;
    } else {
      // Zero-Skip Continuous Mode: Level 4 loss resets back to Level 1 immediately
      ls.lvl = 1;
      ls.cooldownUntil = null;
      ls.cooldownLeft = 0;
      cycleReset = true;
    }
    LS.set('level', s.level);
    return { lvl: ls.lvl, cooldown: false, cycleReset };
  };

  const settleMode = useCallback(
    (m: Mode) => {
      const s = storeRef.current;
      const pend = s.pending[m];
      if ((s.manual.active && m === s.dur) || !pend) return;
      const h = s.history[m] || [];
      const found = h.find((r) => r.issue === pend.issue);
      if (!found) {
        if (h.length) {
          try {
            if (BigInt(h[0].issue) - BigInt(pend.issue) > 800n) {
              delete s.pending[m];
              LS.set('pending', s.pending);
              if (s.signalByDur[m]?.issue === pend.issue) delete s.signalByDur[m];
            }
          } catch {
            // ignore
          }
        }
        return;
      }

      const settledList = s.settled[m] || [];
      if (settledList.includes(pend.issue)) {
        delete s.pending[m];
        LS.set('pending', s.pending);
        return;
      }
      s.settled[m] = [...settledList, pend.issue].slice(-300);
      LS.set('settled', s.settled);
      delete s.pending[m];
      LS.set('pending', s.pending);

      const actual: 'BIG' | 'SMALL' = isBig(found.num) ? 'BIG' : 'SMALL';
      const won = actual === pend.size;
      const es = getEngineStats(m);
      if (won) es.muse.pass++;
      else es.muse.fail++;

      const lsCur = getLevelState(m);
      lsCur.consecutiveSkips = 0;
      if (!s.stats[m]) s.stats[m] = { pass: 0, fail: 0 };
      if (won) {
        s.stats[m].pass++;
        es.final.pass++;
      } else {
        s.stats[m].fail++;
        es.final.fail++;
      }
      LS.set('stats', s.stats);
      const trans = applyLevelResult(m, won, pend.issue, false);
      LS.set('engineStats', s.engineStats);

      if (s.fb.sessionPending[m] === String(pend.issue)) delete s.fb.sessionPending[m];
      if (!isIssueDismissed(m, pend.issue)) {
        const box = { ...(s.signalHistory[m] || {}) };
        const existing = box[pend.issue];
        const rec: SignalHistoryRecord = existing
          ? cloneJson(existing)
          : {
              issue: String(pend.issue),
              mode: m,
              prediction: pend.size,
              color: pend.color || null,
              numbers: pend.numbers || [],
              agreement: pend.agree ? Math.round(pend.agree * 10) / 10 : null,
              level: pend.level || 1,
              mult: pend.mult || 1,
              gate: pend.gate || null,
              skip: false,
              skipReason: null,
              systemVersion: s.sys.version,
              createdAt: Date.now(),
              deviceId: s.deviceId,
            };
        rec.skip = false;
        rec.skipReason = null;
        rec.result = won ? 'WIN' : 'LOSS';
        rec.verdictWon = won;
        rec.actualNum = found.num;
        rec.actualSize = actual;
        rec.settledAt = Date.now();
        box[pend.issue] = rec;
        s.signalHistory = { ...s.signalHistory, [m]: box };
        pruneHistory(m);
        commitSignalHistory();
        fbQueueWrite('PUT', `signals/${m}/${pend.issue}`, rec);
      }
      fbSyncState();

      delete s.signalByDur[m];

      if (m === s.dur) {
        s.settleVoiceKind = won ? 'win' : 'loss';
        showToast(
          `Period -${String(pend.issue).slice(-5)} ${won ? 'WIN' : trans.cycleReset ? 'LOSS · L4 Reset → L1' : `LOSS · Level ${trans.lvl}`}`,
          won ? 'win' : 'loss'
        );
        playChime(won ? 'win' : 'loss', s.sound);
        if (won && navigator.vibrate) {
          try {
            navigator.vibrate(80);
          } catch {
            // ignore
          }
        }
        appendMessage(
          'ai',
          `পিরিয়ড ${shortIssue(pend.issue)} রেজাল্ট ${found.num} (${actual}) — সিগন্যাল ছিল ${pend.size} (L${pend.level || 1}) → ${won ? 'PASS (Level 1 রিসেট)' : trans.cycleReset ? 'FAIL (L4 Cycle Reset → L1)' : `FAIL (Level ${trans.lvl})`}`,
          'bn'
        );
      }
    },
    [appendMessage, fbQueueWrite, fbSyncState, showToast]
  );

  const maybeAnnounceSignal = useCallback(
    (sig: SignalData) => {
      const s = storeRef.current;
      if (!s.manual.active && !s.conn[sig.dur]?.ok) return;
      const key = `${sig.dur}:${s.manual.active ? `M${s.manual.period}` : sig.issue}`;
      if (s.lastVoicedKey === key) return;
      s.lastVoicedKey = key;

      if (sig.streak.len >= s.sys.level.dragon.streakAtLeast) {
        playChime('dragon', s.sound);
      } else {
        playChime('signal', s.sound);
      }

      const lang: 'bn' | 'en' = s.langMode === 'en' ? 'en' : 'bn';
      const summary = formatSignalSummary(sig, sig.dur, s.manual.active, s.manual.period, lang);
      s.lastAnswer = { text: summary, lang };
      appendMessage('ai', summary, lang);

      if (!s.voiceAnnounce || !s.sound) {
        s.settleVoiceKind = null;
        return;
      }
      const vText = buildVoiceAnnouncement(sig, s.manual.active, s.manual.period, lang, s.settleVoiceKind);
      s.settleVoiceKind = null;
      if (!s.interacted) {
        s.pendingVoice = { text: vText, lang, key, at: Date.now() };
        return;
      }
      speakText(vText, lang);
    },
    [appendMessage, speakText]
  );

  const onModeData = useCallback(
    (m: Mode) => {
      settleMode(m);
      const sig = computeSignalForMode(m);
      if (m === storeRef.current.dur && sig) {
        maybeAnnounceSignal(sig);
      }
      bump();
    },
    [bump, computeSignalForMode, maybeAnnounceSignal, settleMode]
  );

  // Progressive deep history loader
  const pumpDeepRef = useRef<() => void>(() => {});
  const runDeepLoad = useCallback(
    async (m: Mode) => {
      const s = storeRef.current;
      const ds = s.deepState[m] || (s.deepState[m] = { running: false, done: false, queued: false });
      if (ds.running || ds.done || s.manual.active) return;
      if (s.history[m].length >= 620) {
        ds.done = true;
        return;
      }
      ds.running = true;
      let size = s.pageSizeByDur[m] || 60;
      let pageNo = Math.max(1, Math.floor(s.history[m].length / size));
      let pages = 0;
      let triedSmall = false;

      const finish = (done: boolean) => {
        ds.running = false;
        if (done || s.history[m].length >= 620) ds.done = true;
        bump();
        pumpDeepRef.current();
      };

      while (!s.manual.active && s.history[m].length < 620 && pages < (size === 60 ? 18 : 70)) {
        pages++;
        const pref = s.conn[m].path !== '—' ? s.conn[m].path : s.rememberedPath || 'Direct';
        const res = await fetchWinGoPage(m, pageNo, size, 'deep', pref);
        if ('error' in res) {
          if (size === 60 && !triedSmall) {
            triedSmall = true;
            size = 10;
            s.pageSizeByDur[m] = 10;
            pageNo = Math.floor(s.history[m].length / 10) + 1;
            continue;
          }
          finish(false);
          return;
        }
        const merged = mergeDrawHistory(s.history[m], res.draws);
        s.history[m] = merged.list;
        saveCachedDraws(m, merged.list);
        bump();
        if (res.draws.length < size) {
          if (size === 60 && res.draws.length <= 10 && !triedSmall && s.history[m].length < 620) {
            triedSmall = true;
            size = 10;
            s.pageSizeByDur[m] = 10;
            pageNo = Math.floor(s.history[m].length / 10) + 1;
            continue;
          }
          finish(true);
          return;
        }
        pageNo++;
        if (merged.added === 0 && pageNo * size > s.history[m].length + size) {
          finish(true);
          return;
        }
      }
      finish(false);
    },
    [bump]
  );

  pumpDeepRef.current = () => {
    const s = storeRef.current;
    for (const m of MODES) {
      if (s.deepState[m]?.running) return;
    }
    const next = s.deepQueue.shift();
    if (!next) return;
    const ds = s.deepState[next];
    if (ds) ds.queued = false;
    runDeepLoad(next);
  };

  const queueDeep = useCallback((m: Mode, front = false) => {
    const s = storeRef.current;
    const ds = s.deepState[m] || (s.deepState[m] = { running: false, done: false, queued: false });
    if (ds.done || ds.running || s.manual.active) return;
    if (s.history[m].length >= 620) {
      ds.done = true;
      return;
    }
    if (!ds.queued) {
      ds.queued = true;
      if (front) s.deepQueue.unshift(m);
      else s.deepQueue.push(m);
    } else if (front) {
      s.deepQueue = s.deepQueue.filter((x) => x !== m);
      s.deepQueue.unshift(m);
    }
    pumpDeepRef.current();
  }, []);

  const syncModeRef = useRef<(m: Mode, deep: boolean) => Promise<void>>(async () => {});

  const scheduleRetry = useCallback(() => {
    const s = storeRef.current;
    if (retryTimerRef.current || s.manual.active || s.conn[s.dur].ok) return;
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      if (!s.manual.active && !s.conn[s.dur].ok) {
        syncModeRef.current(s.dur, true);
      }
    }, 5000);
  }, []);

  const syncMode = useCallback(
    async (m: Mode, deep: boolean) => {
      const s = storeRef.current;
      if (s.manual.active || s.syncInFlight[m]) return;
      s.syncInFlight[m] = true;
      const c = s.conn[m];
      c.loading = true;
      c.attempts++;
      if (m === s.dur) bump();

      const mode: 'quick' | 'full' = c.ok && c.failStreak < 2 ? 'quick' : 'full';
      const pref = c.path !== '—' ? c.path : s.rememberedPath || 'Direct';
      const reqSize = s.history[m].length < 60 ? 60 : s.pageSizeByDur[m] === 60 ? 20 : 10;

      const res = await fetchWinGoPage(m, 1, reqSize, mode, pref, {
        onPathStatus: (pathName, status, detail) => {
          c.paths[pathName] = { status, detail, at: Date.now() };
          if (m === s.dur) bump();
        },
      });

      s.syncInFlight[m] = false;
      c.loading = false;

      if (!('error' in res)) {
        if (res.size60Accepted) s.pageSizeByDur[m] = 60;
        const merged = mergeDrawHistory(s.history[m], res.draws);
        s.history[m] = merged.list;
        saveCachedDraws(m, merged.list);
        c.ok = true;
        c.cached = false;
        c.cachedAt = null;
        c.path = res.pathName;
        s.rememberedPath = res.pathName;
        LS.set('path', res.pathName);
        c.lastSync = Date.now();
        c.lastError = '';
        c.failStreak = 0;
        if (m === s.dur && retryTimerRef.current) {
          clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
        }
        onModeData(m);
        if (deep && s.history[m].length < 620) queueDeep(m, m === s.dur);
      } else {
        c.failStreak++;
        c.lastError = res.error;
        const age = c.lastSync ? Date.now() - c.lastSync : Infinity;
        if (s.history[m].length && age < 60000) {
          c.ok = true;
        } else {
          c.ok = false;
          c.cached = s.history[m].length > 0;
          if (m === s.dur) scheduleRetry();
        }
        bump();
      }
    },
    [bump, onModeData, queueDeep, scheduleRetry]
  );
  syncModeRef.current = syncMode;

  const preloadAllModes = useCallback(() => {
    MODES.forEach((m) => {
      syncMode(m, true);
    });
  }, [syncMode]);

  // Initial Firebase load (non-blocking, parallel with WinGo API)
  const fbLoadInitial = useCallback(async () => {
    const s = storeRef.current;
    const fb = s.fb;
    if (fb.loading) return;
    fb.loading = true;
    fb.status = 'syncing';
    bump();

    try {
      const [sysRes, ownRes, ptrRes, latestRes, sigRes] = await Promise.all([
        fbSettle(fbRestFetch('GET', 'muse_ai_system')),
        fbSettle(fbRestFetch('GET', `devices/${s.deviceId}/state`)),
        fbSettle(fbRestFetch('GET', 'latestDevice')),
        fbSettle(fbRestFetch('GET', 'latest')),
        fbSettle(fbRestFetch('GET', 'signals')),
      ]);

      const anyOk = [sysRes, ownRes, ptrRes, latestRes, sigRes].some((x) => x.ok);
      const firstErr = [sysRes, ownRes, ptrRes, latestRes, sigRes].find((x) => !x.ok);

      let systemApplied = false;
      if (sysRes.ok) {
        if (!sysRes.value) {
          s.sys.updatedAt = Date.now();
          fb.systemSource = 'seeded';
          fbQueueWrite('PUT', 'muse_ai_system', cloneJson(s.sys));
        } else {
          const clean = sanitizeMuseSystem(sysRes.value);
          const remoteNewer =
            clean.updatedAt > DEFAULT_MUSE_SYSTEM.updatedAt ||
            fbVersionCmp(clean.version, DEFAULT_MUSE_SYSTEM.version) > 0;
          if (remoteNewer) {
            s.sys = clean;
            fb.systemSource = 'firebase';
            systemApplied = true;
          } else {
            s.sys = cloneJson(DEFAULT_MUSE_SYSTEM);
            fb.systemSource = 'local';
            fbQueueWrite('PUT', 'muse_ai_system', cloneJson(s.sys));
          }
        }
      } else {
        s.sys = cloneJson(DEFAULT_MUSE_SYSTEM);
        fb.systemSource = 'offline';
      }

      // Merge remote signals
      if (sigRes.ok && sigRes.value && typeof sigRes.value === 'object') {
        const remoteSigs = sigRes.value as Record<string, Record<string, SignalHistoryRecord>>;
        let mergedRemote = false;
        MODES.forEach((m) => {
          const box = remoteSigs[m];
          if (!box || typeof box !== 'object') return;
          const nextBox = { ...(s.signalHistory[m] || {}) };
          Object.keys(box).forEach((issue) => {
            const r = box[issue];
            if (!r || typeof r !== 'object' || !r.prediction) return;
            if (isIssueDismissed(m, issue, r.createdAt)) return;
            const local = nextBox[issue];
            if (!local) {
              nextBox[issue] = r;
              mergedRemote = true;
              return;
            }
            const rSettled = r.result && r.result !== 'PENDING';
            const lSettled = local.result && local.result !== 'PENDING';
            if (rSettled && !lSettled) {
              nextBox[issue] = r;
              mergedRemote = true;
            } else if (!rSettled && !lSettled && (r.createdAt || 0) < (local.createdAt || Infinity)) {
              nextBox[issue] = r;
              mergedRemote = true;
            }
          });
          s.signalHistory = { ...s.signalHistory, [m]: nextBox };
          pruneHistory(m);
        });
        if (mergedRemote) commitSignalHistory();
        else LS.set('signalHistory', s.signalHistory);
      }

      // Reconcile state
      const ownState = ownRes.ok && ownRes.value ? (ownRes.value as Record<string, unknown>) : null;
      const ptr = ptrRes.ok && ptrRes.value ? (ptrRes.value as { deviceId?: string; updatedAt?: number }) : null;
      let finalState = ownState;
      if (
        ptr?.deviceId &&
        ptr.deviceId !== s.deviceId &&
        (ptr.updatedAt || 0) > (Number(ownState?.updatedAt) || 0)
      ) {
        const other = await fbSettle(fbRestFetch('GET', `devices/${ptr.deviceId}/state`));
        if (other.ok && other.value && typeof other.value === 'object') {
          finalState = other.value as Record<string, unknown>;
        }
      }

      let restored = false;
      if (finalState && (Number(finalState.updatedAt) || 0) > fb.localUpdatedAtAtLoad) {
        if (finalState.level && typeof finalState.level === 'object') {
          s.level = finalState.level as Record<string, LevelState>;
          LS.set('level', s.level);
        }
        if (finalState.stats && typeof finalState.stats === 'object') {
          s.stats = finalState.stats as Record<string, ModeStats>;
          LS.set('stats', s.stats);
        }
        if (finalState.engineStats && typeof finalState.engineStats === 'object') {
          s.engineStats = finalState.engineStats as Record<string, EngineStats>;
          LS.set('engineStats', s.engineStats);
        }
        if (finalState.pending && typeof finalState.pending === 'object') {
          s.pending = finalState.pending as Record<string, PendingSignal>;
          LS.set('pending', s.pending);
        }
        if (finalState.settled && typeof finalState.settled === 'object') {
          s.settled = finalState.settled as Record<string, string[]>;
          LS.set('settled', s.settled);
        }
        s.signalByDur = {};
        fb.restored = true;
        restored = true;
        LS.set('fbLocalUpdatedAt', Number(finalState.updatedAt));
      }

      // Seed pending from latest if empty
      if (latestRes.ok && latestRes.value && typeof latestRes.value === 'object') {
        const latest = latestRes.value as Record<string, SignalHistoryRecord>;
        let latestMerged = false;
        MODES.forEach((m) => {
          const r = latest[m];
          if (!r || !r.issue || !r.prediction) return;
          if (isIssueDismissed(m, String(r.issue), r.createdAt)) return;
          const nextBox = { ...(s.signalHistory[m] || {}) };
          if (!nextBox[r.issue]) {
            nextBox[r.issue] = r;
            s.signalHistory = { ...s.signalHistory, [m]: nextBox };
            latestMerged = true;
          }
          if (s.pending[m]) return;
          if ((s.settled[m] || []).includes(String(r.issue))) return;
          if (getCurrentIssueKey(m) !== String(r.issue)) return;
          s.pending[m] = {
            issue: String(r.issue),
            size: r.prediction,
            skip: false,
            skipReason: null,
            level: r.level || 1,
            mult: r.mult || 1,
            gate: r.gate || 50,
            agree: r.agreement || 55,
            color: r.color || 'GREEN',
            colorAgree: r.colorAgreement || 50,
            pBig: r.prediction === 'BIG' ? 0.55 : 0.45,
            pGreen: r.color === 'GREEN' ? 0.55 : 0.45,
            numbers: (r.numbers || []).slice(0, s.sys.numbers.top || 2),
            votes: [],
            seq: null,
            windows: [],
            confirm: 0,
            dataLen: s.history[m].length,
          };
          LS.set('pending', s.pending);
          delete s.signalByDur[m];
        });
        if (latestMerged) commitSignalHistory();
      }

      if (systemApplied && !restored) {
        MODES.forEach((m) => {
          const issue = fb.sessionPending[m];
          if (issue && s.pending[m]?.issue === issue && !(s.settled[m] || []).includes(issue)) {
            delete s.pending[m];
            delete s.signalByDur[m];
            delete fb.sessionPending[m];
          }
        });
      }

      MODES.forEach((m) => {
        if (s.history[m].length) {
          settleMode(m);
          computeSignalForMode(m);
        }
      });

      fb.loading = false;
      fb.ready = true;
      if (restored || !fb.localUpdatedAtAtLoad) fbSyncState();
      if (anyOk) {
        fb.lastError = '';
        fb.status = fb.queue.length ? 'syncing' : 'connected';
        fb.lastSync = Date.now();
        LS.set('fbLastSync', fb.lastSync);
      } else {
        fb.status = 'offline';
        fb.lastError = firstErr && !firstErr.ok ? firstErr.error.message : 'Firebase unavailable';
      }
      bump();
      fbFlush();
    } catch (e) {
      fb.loading = false;
      fb.ready = true;
      fb.status = 'offline';
      fb.lastError = e instanceof Error ? e.message : String(e);
      if (fb.systemSource === 'loading') fb.systemSource = 'offline';
      bump();
      fbFlush();
    }
  }, [bump, computeSignalForMode, fbFlush, fbQueueWrite, fbSyncState, settleMode]);

  // First user interaction unlocks SpeechSynthesis
  useEffect(() => {
    const unlock = () => {
      const s = storeRef.current;
      if (s.interacted) return;
      s.interacted = true;
      const pv = s.pendingVoice;
      s.pendingVoice = null;
      if (pv && s.voiceAnnounce && s.sound && Date.now() - pv.at <= 25000) {
        speakText(pv.text, pv.lang);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [speakText]);

  // Countdown tick
  useEffect(() => {
    const update = () => {
      const sec = DURATIONS[storeRef.current.dur];
      const rem = sec - (Math.floor(Date.now() / 1000) % sec);
      const m = Math.floor(rem / 60);
      const s = rem % 60;
      setCountdown(`${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`);
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  // Boot preload + Firebase + periodic sync timers
  useEffect(() => {
    preloadAllModes();
    fbLoadInitial();
    if ('speechSynthesis' in window) window.speechSynthesis.getVoices();

    const activeTimer = window.setInterval(() => {
      const s = storeRef.current;
      if (!s.manual.active && s.conn[s.dur].ok) {
        syncMode(s.dur, false);
      }
    }, 3000);

    let rotIdx = 0;
    const bgTimer = window.setInterval(() => {
      const s = storeRef.current;
      if (s.manual.active || document.hidden) return;
      const others = MODES.filter((m) => m !== s.dur);
      const m = others[rotIdx++ % others.length];
      syncMode(m, false);
    }, 7000);

    const onOnline = () => fbScheduleFlush(0);
    window.addEventListener('online', onOnline);

    // Firebase live mirror poll: if a mode is offline (e.g. sandboxed preview blocking draw.ar-lottery01.com),
    // mirror the latest live signals pushed by any connected browser.
    const fbMirrorTimer = window.setInterval(async () => {
      const s = storeRef.current;
      if (s.manual.active || document.hidden) return;
      const anyOffline = MODES.some((m) => !s.conn[m].ok);
      if (!anyOffline) return;
      const res = await fbSettle(fbRestFetch('GET', 'latest'));
      if (!res.ok || !res.value || typeof res.value !== 'object') return;
      const latest = res.value as Record<string, SignalHistoryRecord>;
      let changed = false;
      MODES.forEach((m) => {
        if (s.conn[m].ok) return;
        const r = latest[m];
        if (!r || !r.issue || !r.prediction) return;
        if (isIssueDismissed(m, String(r.issue), r.createdAt)) return;
        const nextBox = { ...(s.signalHistory[m] || {}) };
        if (!nextBox[r.issue]) {
          nextBox[r.issue] = r;
          s.signalHistory = { ...s.signalHistory, [m]: nextBox };
          changed = true;
        }
        const cur = s.pending[m];
        if (!cur || issueCmp(r.issue, cur.issue) > 0) {
          s.pending[m] = {
            issue: String(r.issue),
            size: r.prediction,
            skip: false,
            skipReason: null,
            level: r.level || 1,
            mult: r.mult || 1,
            gate: r.gate || 50,
            agree: r.agreement || 55,
            color: r.color || 'GREEN',
            colorAgree: r.colorAgreement || 50,
            pBig: r.prediction === 'BIG' ? 0.55 : 0.45,
            pGreen: r.color === 'GREEN' ? 0.55 : 0.45,
            numbers: (r.numbers || []).slice(0, s.sys.numbers.top || 2),
            votes: [],
            seq: null,
            windows: [],
            confirm: 0,
            dataLen: s.history[m].length,
          };
          delete s.signalByDur[m];
          changed = true;
        }
      });
      if (changed) {
        commitSignalHistory();
        LS.set('pending', s.pending);
        bump();
      }
    }, 8000);

    return () => {
      clearInterval(activeTimer);
      clearInterval(bgTimer);
      clearInterval(fbMirrorTimer);
      window.removeEventListener('online', onOnline);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, [bump, fbLoadInitial, fbScheduleFlush, preloadAllModes, syncMode]);

  // User Actions
  const handleSelectDur = (m: Mode) => {
    const s = storeRef.current;
    s.interacted = true;
    s.dur = m;
    setDur(m);
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    const c = s.conn[m];
    const age = c.lastSync ? Date.now() - c.lastSync : Infinity;
    if (!s.manual.active) {
      if (c.ok && age < 10000) queueDeep(m, true);
      else syncMode(m, true);
    }
    bump();
  };

  const handleToggleSound = () => {
    const s = storeRef.current;
    s.interacted = true;
    s.sound = !s.sound;
    setSoundEnabled(s.sound);
    if (!s.sound && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeaking(false);
    fbSyncState();
  };

  const handleToggleVoice = () => {
    const s = storeRef.current;
    s.interacted = true;
    s.voiceAnnounce = !s.voiceAnnounce;
    setVoiceAnnounce(s.voiceAnnounce);
    LS.set('voiceAnnounce', s.voiceAnnounce);
    fbSyncState();
    showToast(s.voiceAnnounce ? 'Auto Voice ON' : 'Auto Voice OFF', 'info');
    if (!s.voiceAnnounce && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  };

  const handleLangChange = (l: LangMode) => {
    const s = storeRef.current;
    s.interacted = true;
    s.langMode = l;
    setLangMode(l);
    fbSyncState();
  };

  const handleSendQuery = (raw: string) => {
    const s = storeRef.current;
    s.interacted = true;
    const trimmed = raw.trim();
    if (!trimmed) return;
    const userLang = s.langMode === 'en' ? 'en' : 'bn';
    appendMessage('user', trimmed, userLang);

    const nums = getNumsChrono(s.dur);
    const sig = computeSignalForMode(s.dur);
    const allSigs: Record<Mode, SignalData | null> = {
      '30S': readSignalForMode('30S'),
      '1M': readSignalForMode('1M'),
      '3M': readSignalForMode('3M'),
      '5M': readSignalForMode('5M'),
    };
    const counts: Record<Mode, number> = {
      '30S': s.manual.active && s.dur === '30S' ? s.manual.nums.length : s.history['30S'].length,
      '1M': s.manual.active && s.dur === '1M' ? s.manual.nums.length : s.history['1M'].length,
      '3M': s.manual.active && s.dur === '3M' ? s.manual.nums.length : s.history['3M'].length,
      '5M': s.manual.active && s.dur === '5M' ? s.manual.nums.length : s.history['5M'].length,
    };
    const ctx: AssistantContext = {
      allSignals: allSigs,
      allConn: s.conn,
      drawCounts: counts,
      fbState: {
        status: s.fb.status,
        systemSource: s.fb.systemSource,
        lastSync: s.fb.lastSync,
        lastError: s.fb.lastError,
        restored: s.fb.restored,
        queueLength: s.fb.queue.length,
        deviceId: s.deviceId,
        historyCount: MODES.reduce((sum, m) => sum + Object.keys(s.signalHistory[m] || {}).length, 0),
      },
      riskConfig,
      analytics: nums.length >= 5 ? computeAnalytics(nums) : null,
    };

    const reply = generateAssistantReply(
      trimmed,
      s.langMode,
      sig,
      nums,
      s.dur,
      s.manual.active,
      s.manual.period,
      countdown,
      ctx
    );

    setIsTyping(true);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      setIsTyping(false);
      s.lastAnswer = reply;
      appendMessage('ai', reply.text, reply.lang);
      const q = trimmed.toLowerCase();
      const asksSignalOrNum = /signal|predict|next|সিগন্যাল|প্রেডিক্ট|নাম্বার|নম্বর|number|big|small|বিগ|স্মল|2\s*num/.test(q);
      const asksRisk = /risk|রিস্ক|bankroll|level|লেভেল|ম্যানেজ|স্টপ|stop|capital|stake|প্ল্যান/.test(q);
      if (asksSignalOrNum && sig) {
        const focused = buildVoiceAnnouncement(sig, s.manual.active, s.manual.period, reply.lang, null);
        s.lastAnswer = { text: focused, lang: reply.lang };
        speakText(focused, reply.lang);
      } else if (asksRisk) {
        speakText(reply.text, reply.lang);
      }
    }, 180);
  };

  const handleClearChat = () => {
    const lang: 'bn' | 'en' = storeRef.current.langMode === 'en' ? 'en' : 'bn';
    setMessages([
      {
        id: `clr-${Date.now()}`,
        role: 'ai',
        lang,
        ts: Date.now(),
        text:
          lang === 'en'
            ? 'Chat cleared. ARX TOMAS AI is ready with BIG/SMALL + own 2 numbers and focused risk-management voice.'
            : 'চ্যাট ক্লিয়ার হয়েছে। BIG/SMALL + নিজের ২টি নাম্বার ও রিস্ক ম্যানেজমেন্ট ভয়েসের জন্য প্রস্তুত।',
      },
    ]);
    showToast('Chat cleared', 'info');
  };

  const handleExportChat = () => {
    if (!messages.length) {
      showToast('No messages to export', 'warn');
      return;
    }
    exportChatToTxt(messages);
    showToast('Chat exported (.txt)', 'win');
  };

  const handleCopyMessage = (text: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast('Reply copied', 'win'),
        () => showToast('Copy failed', 'loss')
      );
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast('Reply copied', 'win');
      } catch {
        showToast('Copy failed', 'loss');
      }
      ta.remove();
    }
  };

  const handleSpeakMessage = (msg: ChatMessage) => {
    storeRef.current.interacted = true;
    speakText(msg.text, msg.lang);
  };

  const handleSpeakSignal = () => {
    const s = storeRef.current;
    s.interacted = true;
    const sig = computeSignalForMode(s.dur);
    const lang: 'bn' | 'en' = s.langMode === 'en' ? 'en' : 'bn';
    const txt = formatSignalSummary(sig, s.dur, s.manual.active, s.manual.period, lang);
    s.lastAnswer = { text: txt, lang };
    appendMessage('ai', txt, lang);
    if (sig) {
      speakText(buildVoiceAnnouncement(sig, s.manual.active, s.manual.period, lang, null), lang);
    } else {
      speakText(txt, lang);
    }
  };

  const handleCopySignal = (style: CopyTemplateStyle) => {
    const s = storeRef.current;
    const sig = computeSignalForMode(s.dur);
    if (!sig) {
      showToast('Signal not ready yet', 'warn');
      return;
    }
    const text = formatCopyText(sig, s.dur, s.manual.active, s.manual.period, s.sys, style);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast('Signal copied to clipboard', 'win'),
        () => showToast('Copy failed — try again', 'loss')
      );
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast('Signal copied', 'win');
      } catch {
        showToast('Copy failed', 'loss');
      }
      ta.remove();
    }
  };

  const handleToggleMic = () => {
    const s = storeRef.current;
    s.interacted = true;
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onstart: () => void;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (e: { error: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onstart: () => void;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (e: { error: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      showToast('Voice input not supported in this browser', 'warn');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    const rec = new SR();
    rec.lang = s.langMode === 'en' ? 'en-US' : 'bn-BD';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript || '';
      if (transcript) handleSendQuery(transcript);
    };
    rec.onerror = (e) => {
      setListening(false);
      if (e.error !== 'aborted') showToast(`Voice error: ${e.error}`, 'warn');
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleStopSpeech = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  const handleRetryAll = () => {
    const s = storeRef.current;
    s.interacted = true;
    s.manual.active = false;
    s.rememberedPath = null;
    LS.set('path', null);
    MODES.forEach((m) => {
      s.conn[m].paths = {};
      s.conn[m].lastError = '';
      s.conn[m].failStreak = 0;
      if (s.deepState[m]) s.deepState[m]!.done = false;
    });
    showToast('Reconnecting all modes (Direct first)…', 'info');
    preloadAllModes();
    if (s.fb.queue.length && s.fb.ready) fbScheduleFlush(0);
    else if (!s.fb.loading && s.fb.status === 'offline') {
      s.fb.ready = false;
      fbLoadInitial();
    }
  };

  const handleUpdateSystem = (next: MuseSystemConfig) => {
    const s = storeRef.current;
    s.sys = next;
    // Recompute current prediction smoothly when user actively tunes engine
    delete s.signalByDur[s.dur];
    if (!s.manual.active) {
      delete s.pending[s.dur];
    }
    computeSignalForMode(s.dur);
    showToast('Engine parameters updated locally', 'info');
    bump();
  };

  const handleSaveSystemToFirebase = () => {
    const s = storeRef.current;
    s.sys.updatedAt = Date.now();
    fbQueueWrite('PUT', 'muse_ai_system', cloneJson(s.sys));
    s.fb.systemSource = 'firebase';
    fbScheduleFlush(0);
    showToast('Saving ARX TOMAS AI parameters to Firebase…', 'win');
    bump();
  };

  const handleLoadManualDigits = (digits: number[]) => {
    const s = storeRef.current;
    s.interacted = true;
    s.manual = { active: true, nums: digits.slice(-700), period: 1 };
    delete s.signalByDur[s.dur];
    const sig = computeSignalForMode(s.dur);
    showToast(`Manual dataset loaded (${digits.length} draws)`, 'win');
    setNavTab('signal');
    if (sig) maybeAnnounceSignal(sig);
    bump();
  };

  const handleExitManual = () => {
    const s = storeRef.current;
    s.manual = { active: false, nums: [], period: 0 };
    delete s.signalByDur[s.dur];
    showToast('Returned to live mode', 'info');
    syncMode(s.dur, true);
    bump();
  };

  const handlePushManualDigit = (n: number) => {
    const s = storeRef.current;
    s.interacted = true;
    if (!s.manual.active) {
      showToast('Load at least 20 manual numbers first', 'warn');
      return;
    }
    const sig = computeSignalForMode(s.dur);
    const actual: 'BIG' | 'SMALL' = isBig(n) ? 'BIG' : 'SMALL';
    if (sig) {
      const es = getEngineStats(s.dur);
      if (actual === sig.size) es.muse.pass++;
      else es.muse.fail++;
      const lsM = getLevelState(s.dur);
      lsM.consecutiveSkips = 0;
      if (!s.stats[s.dur]) s.stats[s.dur] = { pass: 0, fail: 0 };
      const won = actual === sig.size;
      if (won) {
        s.stats[s.dur].pass++;
        es.final.pass++;
      } else {
        s.stats[s.dur].fail++;
        es.final.fail++;
      }
      LS.set('stats', s.stats);
      const tr = applyLevelResult(s.dur, won, s.manual.period, true);
      playChime(won ? 'win' : 'loss', s.sound);
      showToast(
        `Manual #${s.manual.period} (${n}) ${won ? 'WIN' : tr.cycleReset ? 'LOSS · L4 Reset → L1' : `LOSS · L${tr.lvl}`}`,
        won ? 'win' : 'loss'
      );
      LS.set('engineStats', s.engineStats);
    }
    s.manual.nums.push(n);
    s.manual.period++;
    delete s.signalByDur[s.dur];
    fbSyncState();
    const next = computeSignalForMode(s.dur);
    if (next) maybeAnnounceSignal(next);
    bump();
  };

  const handleRiskChange = (next: RiskConfig) => {
    setRiskConfig(next);
    LS.set('riskConfig', next);
  };

  const handleTestMode = (m: Mode) => {
    const s = storeRef.current;
    s.interacted = true;
    s.conn[m].paths = {};
    s.conn[m].lastError = '';
    s.conn[m].failStreak = 0;
    showToast(`Testing WinGo ${m} API…`, 'info');
    syncMode(m, true);
  };

  const handleClearHistory = (scope: 'ALL' | Mode) => {
    const s = storeRef.current;
    const now = Date.now();
    const targets: Mode[] = scope === 'ALL' ? MODES.slice() : [scope];
    const nextHistory = { ...s.signalHistory };

    targets.forEach((m) => {
      const activeIssue = s.pending[m]?.issue || getCurrentIssueKey(m);
      if (activeIssue) markDismissedIssue(m, activeIssue);
      Object.keys(nextHistory[m] || {}).forEach((iss) => markDismissedIssue(m, iss));
      s.clearedAt[m] = now;
      nextHistory[m] = {};
      s.stats[m] = { pass: 0, fail: 0 };
      s.engineStats[m] = freshEngineStats();
      s.settled[m] = [];
      const ls = getLevelState(m);
      ls.lvl = 1;
      ls.recent = [];
      ls.consecutiveSkips = 0;
      delete s.pending[m];
      delete s.signalByDur[m];
      fbQueueWrite('DELETE', `signals/${m}`);
      fbQueueWrite('DELETE', `latest/${m}`);
    });
    if (scope === 'ALL') {
      fbQueueWrite('DELETE', 'signals');
      fbQueueWrite('DELETE', 'latest');
    }

    s.signalHistory = nextHistory;
    LS.set('clearedAt', s.clearedAt);
    LS.set('dismissedIssues', s.dismissedIssues);
    LS.set('stats', s.stats);
    LS.set('engineStats', s.engineStats);
    LS.set('settled', s.settled);
    LS.set('level', s.level);
    LS.set('pending', s.pending);
    commitSignalHistory();
    fbSyncState();
    fbScheduleFlush(0);
    showToast(
      scope === 'ALL' ? 'All signal history & statuses cleared' : `WinGo ${scope} history cleared`,
      'info'
    );
    bump();
  };

  const handleDeleteHistoryItem = (mode: Mode, issue: string) => {
    const s = storeRef.current;
    const box = s.signalHistory[mode];
    if (!box || !box[issue]) return;
    const rec = box[issue];
    const res = rec.result || 'PENDING';
    const nextBox = { ...box };
    delete nextBox[issue];
    s.signalHistory = { ...s.signalHistory, [mode]: nextBox };
    markDismissedIssue(mode, issue);

    if (s.settled[mode]) {
      s.settled[mode] = s.settled[mode].filter((x) => x !== issue);
    }
    const wasPending = s.pending[mode]?.issue === issue;
    if (wasPending) {
      delete s.pending[mode];
      delete s.signalByDur[mode];
    }

    if (res === 'WIN' || res === 'LOSS') {
      if (!s.stats[mode]) s.stats[mode] = { pass: 0, fail: 0 };
      const es = getEngineStats(mode);
      if (res === 'WIN') {
        s.stats[mode].pass = Math.max(0, s.stats[mode].pass - 1);
        es.final.pass = Math.max(0, es.final.pass - 1);
        es.muse.pass = Math.max(0, es.muse.pass - 1);
      } else {
        s.stats[mode].fail = Math.max(0, s.stats[mode].fail - 1);
        es.final.fail = Math.max(0, es.final.fail - 1);
        es.muse.fail = Math.max(0, es.muse.fail - 1);
      }
    }

    LS.set('dismissedIssues', s.dismissedIssues);
    LS.set('stats', s.stats);
    LS.set('engineStats', s.engineStats);
    LS.set('settled', s.settled);
    LS.set('pending', s.pending);
    commitSignalHistory();
    if (Object.keys(nextBox).length === 0) {
      fbQueueWrite('DELETE', `signals/${mode}`);
      fbQueueWrite('DELETE', `latest/${mode}`);
    } else {
      fbQueueWrite('DELETE', `signals/${mode}/${issue}`);
      if (wasPending || res === 'PENDING') {
        fbQueueWrite('DELETE', `latest/${mode}`);
      }
    }
    fbSyncState();
    fbScheduleFlush(0);
    showToast(`Removed ${mode} ${shortIssue(issue)}`, 'info');
    bump();
  };

  const handleRemoveHistoryByStatus = (
    scope: 'ALL' | Mode,
    status: 'ALL' | 'WIN' | 'LOSS' | 'PENDING' | 'SKIP'
  ) => {
    const s = storeRef.current;
    if (status === 'ALL') {
      handleClearHistory(scope);
      return;
    }
    const targets: Mode[] = scope === 'ALL' ? MODES.slice() : [scope];
    const nextHistory = { ...s.signalHistory };
    let removed = 0;

    targets.forEach((m) => {
      const origBox = nextHistory[m];
      if (!origBox) return;
      const nextBox = { ...origBox };
      const keys = Object.keys(nextBox);
      const removedIssues: string[] = [];
      let winDec = 0;
      let lossDec = 0;
      let clearedPending = false;

      keys.forEach((issue) => {
        const rec = nextBox[issue];
        const res = rec?.result || 'PENDING';
        const isSkipStatus = res !== 'WIN' && res !== 'LOSS' && res !== 'PENDING';
        const match =
          (status === 'WIN' && res === 'WIN') ||
          (status === 'LOSS' && res === 'LOSS') ||
          (status === 'PENDING' && res === 'PENDING') ||
          (status === 'SKIP' && (isSkipStatus || Boolean(rec?.skip)));
        if (!match) return;
        delete nextBox[issue];
        markDismissedIssue(m, issue);
        removedIssues.push(issue);
        removed++;
        if (res === 'WIN') winDec++;
        else if (res === 'LOSS') lossDec++;
        if (res === 'PENDING') clearedPending = true;
        if (s.pending[m]?.issue === issue) {
          delete s.pending[m];
          delete s.signalByDur[m];
          clearedPending = true;
        }
      });

      if (removedIssues.length > 0) {
        nextHistory[m] = nextBox;
        if (s.settled[m]) {
          const dropSet = new Set(removedIssues);
          s.settled[m] = s.settled[m].filter((x) => !dropSet.has(x));
        }
        if (winDec > 0 || lossDec > 0) {
          if (!s.stats[m]) s.stats[m] = { pass: 0, fail: 0 };
          const es = getEngineStats(m);
          s.stats[m].pass = Math.max(0, s.stats[m].pass - winDec);
          s.stats[m].fail = Math.max(0, s.stats[m].fail - lossDec);
          es.final.pass = Math.max(0, es.final.pass - winDec);
          es.final.fail = Math.max(0, es.final.fail - lossDec);
          es.muse.pass = Math.max(0, es.muse.pass - winDec);
          es.muse.fail = Math.max(0, es.muse.fail - lossDec);
        }
        if (Object.keys(nextBox).length === 0) {
          fbQueueWrite('DELETE', `signals/${m}`);
          fbQueueWrite('DELETE', `latest/${m}`);
        } else {
          removedIssues.forEach((iss) => fbQueueWrite('DELETE', `signals/${m}/${iss}`));
          if (clearedPending) fbQueueWrite('DELETE', `latest/${m}`);
        }
      }
    });

    if (removed === 0) {
      showToast(`No ${status} records to remove`, 'warn');
      return;
    }

    s.signalHistory = nextHistory;
    LS.set('dismissedIssues', s.dismissedIssues);
    LS.set('stats', s.stats);
    LS.set('engineStats', s.engineStats);
    LS.set('settled', s.settled);
    LS.set('pending', s.pending);
    commitSignalHistory();
    fbSyncState();
    fbScheduleFlush(0);
    showToast(`Removed ${removed} ${status} record${removed > 1 ? 's' : ''}`, 'info');
    bump();
  };

  const handleResetHistoryStats = (scope: 'ALL' | Mode) => {
    const s = storeRef.current;
    const targets: Mode[] = scope === 'ALL' ? MODES.slice() : [scope];
    targets.forEach((m) => {
      s.stats[m] = { pass: 0, fail: 0 };
      s.engineStats[m] = freshEngineStats();
      const ls = getLevelState(m);
      ls.lvl = 1;
      ls.recent = [];
      ls.consecutiveSkips = 0;
    });
    LS.set('stats', s.stats);
    LS.set('engineStats', s.engineStats);
    LS.set('level', s.level);
    fbSyncState();
    fbScheduleFlush(0);
    showToast(
      scope === 'ALL' ? 'W/L status counters reset' : `WinGo ${scope} W/L stats reset`,
      'info'
    );
    bump();
  };

  // Derived Snapshot for Rendering (100% pure reads)
  const s = storeRef.current;
  const currentNums = getNumsChrono(dur);
  const currentSig = readSignalForMode(dur);
  const currentLevel = getLevelState(dur);
  const currentStats = s.stats[dur] || { pass: 0, fail: 0 };
  const currentEngineStats = getEngineStats(dur);
  const currentIssueKey = getCurrentIssueKey(dur);
  const cooldownFallback = getCooldownRem(dur, currentIssueKey);
  const last10Nums = currentNums.slice(-10).reverse();

  const drawCounts: Record<Mode, number> = {
    '30S': s.manual.active && dur === '30S' ? s.manual.nums.length : s.history['30S'].length,
    '1M': s.manual.active && dur === '1M' ? s.manual.nums.length : s.history['1M'].length,
    '3M': s.manual.active && dur === '3M' ? s.manual.nums.length : s.history['3M'].length,
    '5M': s.manual.active && dur === '5M' ? s.manual.nums.length : s.history['5M'].length,
  };

  const allSignalsSnapshot: Record<Mode, SignalData | null> = {
    '30S': readSignalForMode('30S'),
    '1M': readSignalForMode('1M'),
    '3M': readSignalForMode('3M'),
    '5M': readSignalForMode('5M'),
  };

  const lastIssues: Record<Mode, string | null> = {
    '30S': s.history['30S'][0]?.issue ?? null,
    '1M': s.history['1M'][0]?.issue ?? null,
    '3M': s.history['3M'][0]?.issue ?? null,
    '5M': s.history['5M'][0]?.issue ?? null,
  };

  const fbHistoryCount = MODES.reduce(
    (sum, m) => sum + Object.keys(s.signalHistory[m] || {}).length,
    0
  );
  const fbSnapshot: FbSyncState = {
    status: s.fb.status,
    systemSource: s.fb.systemSource,
    lastSync: s.fb.lastSync,
    lastError: s.fb.lastError,
    restored: s.fb.restored,
    queueLength: s.fb.queue.length,
    deviceId: s.deviceId,
    historyCount: fbHistoryCount,
  };

  const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'signal', label: 'Signals', icon: <Activity className="h-4 w-4" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'history', label: 'History', icon: <Clock className="h-4 w-4" /> },
    { id: 'system', label: 'System', icon: <SlidersHorizontal className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen text-[#0f172a] pb-20 md:pb-8">
      {/* Top Bar (Strict 3-Zone Contract) */}
      <header className="pro-header-glass sticky top-0 z-40">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-6 px-4">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            onClick={() => setNavTab('signal')}
            className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ARX TOMAS <span className="text-blue-600">AI</span>
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-500">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                onClick={() => setNavTab(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                  navTab === item.id ? 'font-bold text-blue-700' : 'hover:text-slate-900'
                }`}
              >
                {item.label}
                {navTab === item.id && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-[2.5px] rounded-full bg-blue-600" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action + compact mute icon */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
            </button>
            <button
              onClick={() => setGameOpen(true)}
              className="pro-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold whitespace-nowrap shrink-0"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              Play Game
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1280px] px-4 pt-5 pb-10">
        {/* Subtle Preview Notice */}
        {isPreview && !dismissPreviewNote && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span className="truncate sm:whitespace-normal">
                Embedded preview detected: external WinGo API calls may be restricted by browser sandbox. Manual Mode is ready anytime inside the System tab.
              </span>
            </div>
            <button
              onClick={() => setDismissPreviewNote(true)}
              aria-label="Dismiss notice"
              className="shrink-0 text-amber-700 hover:text-amber-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Active View */}
        {navTab === 'signal' && (
          <div key="tab-signal" className="anim-view-enter space-y-5">
            <AllModeRadar
              activeMode={dur}
              onSelectMode={handleSelectDur}
              allSignals={allSignalsSnapshot}
              allConn={s.conn}
              drawCounts={drawCounts}
            />

            <div className="grid gap-6 lg:grid-cols-[1.52fr_1fr] items-start">
              <SignalConsole
                dur={dur}
                onSelectDur={handleSelectDur}
                countdown={countdown}
                drawCounts={drawCounts}
                connByMode={s.conn}
                sig={currentSig}
                levelState={currentLevel}
                stats={currentStats}
                engineStats={currentEngineStats}
                sys={s.sys}
                manualActive={s.manual.active}
                manualPeriod={s.manual.period}
                voiceAnnounce={voiceAnnounce}
                onToggleVoice={handleToggleVoice}
                onSpeakSignal={handleSpeakSignal}
                onCopySignal={handleCopySignal}
                last10Nums={last10Nums}
                onOpenAnalytics={() => setNavTab('analytics')}
                onRetryAll={handleRetryAll}
                cooldownRemFallback={cooldownFallback}
              />

              <div className="space-y-6 lg:sticky lg:top-[76px]">
                <VoiceAnalyst
                  messages={messages}
                  langMode={langMode}
                  onLangChange={handleLangChange}
                  onSend={handleSendQuery}
                  speaking={speaking}
                  listening={listening}
                  isTyping={isTyping}
                  dur={dur}
                  countdown={countdown}
                  sig={currentSig}
                  riskConfig={riskConfig}
                  mood={
                    (listening
                      ? 'listening'
                      : speaking
                      ? 'speaking'
                      : toast?.kind === 'win'
                      ? 'win'
                      : toast?.kind === 'loss'
                      ? 'loss'
                      : currentSig && currentSig.streak.len >= s.sys.level.dragon.streakAtLeast
                      ? 'alert'
                      : 'idle') as MascotMood
                  }
                  onTapMascot={handleSpeakSignal}
                  onToggleMic={handleToggleMic}
                  onStopSpeech={handleStopSpeech}
                  onReplayLast={() => {
                    const lang: 'bn' | 'en' = s.langMode === 'en' ? 'en' : 'bn';
                    const sig = readSignalForMode(s.dur);
                    if (sig) {
                      speakText(buildVoiceAnnouncement(sig, s.manual.active, s.manual.period, lang, null), lang);
                    } else {
                      speakText(s.lastAnswer.text, s.lastAnswer.lang);
                    }
                  }}
                  onSpeakMessage={handleSpeakMessage}
                  onCopyMessage={handleCopyMessage}
                  onClearChat={handleClearChat}
                  onExportChat={handleExportChat}
                />

                <RiskCalculator
                  config={riskConfig}
                  onChange={handleRiskChange}
                  currentLevel={currentSig ? currentSig.level : currentLevel.lvl}
                  sys={s.sys}
                />
              </div>
            </div>
          </div>
        )}

        {navTab === 'analytics' && (
          <div key="tab-analytics" className="anim-view-enter">
            <AnalyticsView dur={dur} nums={currentNums} manualActive={s.manual.active} />
          </div>
        )}

        {navTab === 'history' && (
          <div key="tab-history" className="anim-view-enter">
            <HistoryView
              signalHistory={s.signalHistory}
              historyRev={s.historyRev}
              currentDur={dur}
              onNotify={showToast}
              onClearHistory={handleClearHistory}
              onDeleteHistoryItem={handleDeleteHistoryItem}
              onRemoveHistoryByStatus={handleRemoveHistoryByStatus}
              onResetHistoryStats={handleResetHistoryStats}
            />
          </div>
        )}

        {navTab === 'system' && (
          <div key="tab-system" className="anim-view-enter">
            <SystemView
              dur={dur}
              connByMode={s.conn}
              drawCounts={drawCounts}
              lastIssues={lastIssues}
              fbState={fbSnapshot}
              sys={s.sys}
              onRetryAll={handleRetryAll}
              onTestMode={handleTestMode}
              onUpdateSystem={handleUpdateSystem}
              onSaveSystemToFirebase={handleSaveSystemToFirebase}
              manualActive={s.manual.active}
              onLoadManualDigits={handleLoadManualDigits}
              onExitManual={handleExitManual}
              onPushManualDigit={handlePushManualDigit}
            />
          </div>
        )}

        {/* Risk Disclaimer & Clean Footer */}
        <footer className="mt-10 border-t border-slate-200 pt-6 text-xs text-slate-500">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-2xl leading-relaxed">
              <strong className="text-blue-700">Risk Notice:</strong> Every WinGo draw is random — past patterns do not guarantee future outcomes. Agreement percentages represent ensemble consensus only. Level 1–4 progression increases stake exposure proportionally; never exceed your daily stop-loss.
            </p>
            <div className="shrink-0 sm:text-right">
              <div className="font-semibold text-slate-900">{OWNER_NAME}</div>
              <a
                href={OWNER_TG_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
              >
                {OWNER_TG} <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </footer>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden">
        {NAV_ITEMS.map((item) => {
          const active = navTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setNavTab(item.id)}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                active ? 'text-blue-600' : 'text-slate-500'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Compact Game Portal + Live Prediction Overlay */}
      <GameOverlay
        open={gameOpen}
        onClose={() => setGameOpen(false)}
        dur={dur}
        onSelectDur={handleSelectDur}
        countdown={countdown}
        sig={currentSig}
        allSignals={allSignalsSnapshot}
        voiceAnnounce={voiceAnnounce}
        onToggleVoice={handleToggleVoice}
        onSpeakSignal={handleSpeakSignal}
        last10Nums={last10Nums}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 top-16 z-[60] -translate-x-1/2 rounded-full border px-5 py-2.5 text-xs font-bold shadow-lg backdrop-blur-md transition-opacity ${
            toast.kind === 'win'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : toast.kind === 'loss'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : toast.kind === 'warn'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-blue-200 bg-white text-slate-900'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
