import { bnDigits, fmtTime, isBig, shortIssue } from './engine';
import type { AnalyticsSummary } from './engine';
import type {
  ChatMessage,
  CopyTemplateStyle,
  FbSyncState,
  LangMode,
  Mode,
  ModeConnection,
  MuseSystemConfig,
  RiskConfig,
  SignalData,
  SignalHistoryRecord,
} from './types';
import { MODES } from './types';

export interface AssistantContext {
  allSignals: Record<Mode, SignalData | null>;
  allConn: Record<Mode, ModeConnection>;
  drawCounts: Record<Mode, number>;
  fbState: FbSyncState;
  riskConfig: RiskConfig;
  analytics: AnalyticsSummary | null;
}

export function detectLang(text: string, mode: LangMode): 'bn' | 'en' {
  if (mode === 'bn') return 'bn';
  if (mode === 'en') return 'en';
  return /[\u0980-\u09FF]/.test(text) ? 'bn' : 'en';
}

export function formatSignalSummary(
  sig: SignalData | null,
  dur: Mode,
  manual: boolean,
  manualPeriod: number,
  lang: 'bn' | 'en'
): string {
  if (!sig) {
    return lang === 'en'
      ? 'Live data is not loaded yet. Wait for sync, check the System tab, or enable Manual Mode with at least 5 numbers.'
      : 'এখনো লাইভ ডেটা লোড হয়নি। একটু অপেক্ষা করুন, System ট্যাব দেখুন, অথবা Manual মোডে অন্তত ৫টি নম্বর দিন।';
  }
  const period = manual ? `Manual #${manualPeriod}` : shortIssue(sig.issue);
  const verdict = sig.size;

  const ownTwo = (sig.numbers || []).slice(0, 2);
  const detailsText = sig.numberDetails?.length
    ? sig.numberDetails.map((d) => `${d.n} (${d.tag})`).join(', ')
    : ownTwo.join(', ');
  const grade = sig.confidenceGrade ?? (sig.agree >= 56 ? 'A' : 'B');
  const regime = sig.regime ?? 'BALANCED';
  const matrixTag = sig.dataLen >= 500 ? `${sig.dataLen} draws · 500+ Matrix` : `${sig.dataLen} draws`;

  if (lang === 'en') {
    return [
      `ARX TOMAS AI v1.5 · WinGo ${dur} · Period ${period} (${matrixTag})`,
      `Signal: ${verdict} [Grade ${grade} · ${regime}]`,
      `Own 2 Numbers: ${detailsText}`,
      `Level: Level ${sig.level}/4 · ×${sig.mult} unit (Zero-Skip Continuous)`,
      `Consensus: ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} methods) · Color lean: ${sig.color}`,
      sig.seq ? `Sequence-${sig.seq.k}: seen ${sig.seq.matches}× before (BIG ${sig.seq.nextBig} / SMALL ${sig.seq.nextSmall})` : null,
      `Risk Management: Results are random. Stick to your base unit & daily stop-loss.`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `ARX TOMAS AI v1.5 · WinGo ${dur} · পিরিয়ড ${period} (${sig.dataLen >= 500 ? `${sig.dataLen} ড্র · ৫০০+ ম্যাট্রিক্স` : `${sig.dataLen} ড্র`})`,
    `সিগন্যাল: ${verdict} [গ্রেড ${grade} · ${regime}]`,
    `নিজস্ব ২ নম্বর: ${detailsText}`,
    `লেভেল: Level ${sig.level}/4 · ×${sig.mult} unit (Zero-Skip কন্টিনিউয়াস)`,
    `ঐকমত্য: ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} মেথড) · কালার: ${sig.color}`,
    sig.seq ? `Sequence-${sig.seq.k}: আগে ${sig.seq.matches} বার (পরেরটা BIG ${sig.seq.nextBig} / SMALL ${sig.seq.nextSmall})` : null,
    `রিস্ক ম্যানেজমেন্ট: রেজাল্ট র‍্যান্ডম। বেস ইউনিট ও দৈনিক স্টপ-লস মেনে চলুন।`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatCopyText(
  sig: SignalData,
  dur: Mode,
  manual: boolean,
  manualPeriod: number,
  sys: MuseSystemConfig,
  style: CopyTemplateStyle
): string {
  const period = manual ? `Manual #${manualPeriod}` : `${sig.issue} (${shortIssue(sig.issue)})`;
  const ownTwo = (sig.numbers || []).slice(0, 2);
  const verdict = sig.size;
  const timeStr = fmtTime(new Date());

  if (style === 'compact') {
    return `ARX TOMAS AI · WinGo ${dur} | #${manual ? `M${manualPeriod}` : String(sig.issue).slice(-5)} | ${verdict} | Own 2: ${ownTwo.join(',')} | L${sig.level} (×${sig.mult}) | ${sig.agree.toFixed(1)}%`;
  }

  if (style === 'telegram') {
    const border = '━━━━━━━━━━━━━━━━━━';
    return [
      `★ ${sys.templates.copyHeader.toUpperCase()} ★`,
      border,
      `• Mode: WinGo ${dur}`,
      `• Period: #${manual ? `M${manualPeriod}` : String(sig.issue).slice(-6)}`,
      `• Prediction: ${verdict}`,
      `• Own 2 Numbers: ${ownTwo.join(' · ')}`,
      `• Level: LEVEL ${sig.level}/4 (×${sig.mult} unit)`,
      `• Consensus: ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} methods · ${sig.dataLen} draws)`,
      `• Risk Rule: Use base unit & stop-loss`,
      `• Time: ${timeStr}`,
      border,
      sys.templates.copyFooter,
    ].join('\n');
  }

  return [
    sys.templates.copyHeader,
    `Mode: WinGo ${dur}`,
    `Period: ${period}`,
    `Prediction: ${verdict}`,
    `Own 2 Numbers: ${ownTwo.join(', ')}`,
    `Level: ${sig.level}/4 · ×${sig.mult} unit`,
    `Consensus: ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} methods · ${sig.dataLen} draws)`,
    `Risk Management: Protect capital with daily stop-loss`,
    `Time: ${timeStr}`,
    sys.templates.copyFooter,
  ].join('\n');
}

export function buildVoiceAnnouncement(
  sig: SignalData,
  _manual: boolean,
  _manualPeriod: number,
  lang: 'bn' | 'en',
  _settlePrefix: 'win' | 'loss' | null
): string {
  const ownTwo = (sig.numbers || []).slice(0, 2);
  const sizeBn = sig.size === 'BIG' ? 'বিগ' : 'স্মল';
  const numsEn = ownTwo.join(', ');
  const numsBn = ownTwo.map((n) => bnDigits(n)).join(', ');

  // Strictly speak ONLY: BIG/SMALL + own 2 numbers + concise risk management reminder
  return lang === 'en'
    ? `${sig.size}. Numbers ${numsEn}. Follow risk management and use a disciplined unit size.`
    : `${sizeBn}। নম্বর ${numsBn}। রিস্ক ম্যানেজমেন্ট মেনে বেস ইউনিট ব্যবহার করুন।`;
}

export function generateAssistantReply(
  raw: string,
  langMode: LangMode,
  sig: SignalData | null,
  nums: number[],
  dur: Mode,
  manual: boolean,
  manualPeriod: number,
  countdown: string,
  ctx?: AssistantContext
): { text: string; lang: 'bn' | 'en' } {
  const lang = detectLang(raw, langMode);
  const q = raw.toLowerCase();
  const has = (...words: string[]) => words.some((w) => q.includes(w));

  const analysis = !sig
    ? formatSignalSummary(null, dur, manual, manualPeriod, lang)
    : lang === 'en'
    ? `Quantum Matrix Analysis (WinGo ${dur}, ${sig.dataLen} draws):\n• Last 30: BIG ${sig.last30big} / SMALL ${Math.max(0, Math.min(30, sig.dataLen) - sig.last30big)} · GREEN ${sig.last30green} / RED ${Math.max(0, Math.min(30, sig.dataLen) - sig.last30green)}\n• Current streak: ${sig.streak.side} × ${sig.streak.len}${ctx?.analytics ? ` · Chop ${ctx.analytics.chopRate.toFixed(0)}%` : ''}\n• Top methods: ${sig.votes.slice(0, 3).map((v) => `${v.name} ${(Math.max(v.p, 1 - v.p) * 100).toFixed(0)}%`).join(', ')}\n\n${formatSignalSummary(sig, dur, manual, manualPeriod, 'en')}`
    : `কোয়ান্টাম ম্যাট্রিক্স অ্যানালাইসিস (WinGo ${dur}, ${sig.dataLen}টি ড্র):\n• শেষ ৩০: BIG ${sig.last30big} / SMALL ${Math.max(0, Math.min(30, sig.dataLen) - sig.last30big)} · GREEN ${sig.last30green} / RED ${Math.max(0, Math.min(30, sig.dataLen) - sig.last30green)}\n• বর্তমান স্ট্রিক: ${sig.streak.side} × ${sig.streak.len}${ctx?.analytics ? ` · Chop ${ctx.analytics.chopRate.toFixed(0)}%` : ''}\n• শীর্ষ মেথড: ${sig.votes.slice(0, 3).map((v) => `${v.name} ${(Math.max(v.p, 1 - v.p) * 100).toFixed(0)}%`).join(', ')}\n\n${formatSignalSummary(sig, dur, manual, manualPeriod, 'bn')}`;

  let text = analysis;

  if (has('ব্যাকটেস্ট', 'backtest', 'মেথড', 'method', 'weight', 'ওয়েট', 'accuracy', 'একিউরেসি', 'quantum', 'mirror', 'কোয়ান্টাম', 'মিরর')) {
    if (!sig || !sig.votes.length) {
      text = formatSignalSummary(null, dur, manual, manualPeriod, lang);
    } else {
      const rows = sig.votes.map((v) => {
        const side = v.p >= 0.5 ? 'BIG' : 'SMALL';
        const pct = (Math.max(v.p, 1 - v.p) * 100).toFixed(1);
        return `• ${v.name}: ${side} ${pct}% | Backtest ${(v.acc * 100).toFixed(0)}% (n=${v.sampleCount}) | w=${v.w.toFixed(2)}`;
      });
      const mirrorLine = sig.mirrorSignal
        ? lang === 'en'
          ? `\nQuantum Mirror: ${sig.mirrorSignal.digitMirrorHits} digit-mirror hits · ${sig.mirrorSignal.invertedEchoHits} inverted phase echoes · Chop run ×${sig.mirrorSignal.chopRunLen}`
          : `\nকোয়ান্টাম মিরর: ${sig.mirrorSignal.digitMirrorHits} ডিজিট-মিরর ম্যাচ · ${sig.mirrorSignal.invertedEchoHits} ইনভার্টেড ইকো · চপ রান ×${sig.mirrorSignal.chopRunLen}`
        : '';
      text =
        lang === 'en'
          ? `ARX TOMAS AI 6-Method Quantum Backtest (${sig.dataLen} draws · Grade ${sig.confidenceGrade ?? 'A'}):\n${rows.join('\n')}${mirrorLine}\n\nFinal weighted consensus: ${sig.size} · ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} agree · Regime: ${sig.regime ?? 'BALANCED'}).`
          : `ARX TOMAS AI ৬-মেথড কোয়ান্টাম ব্যাকটেস্ট (${sig.dataLen} ড্র · গ্রেড ${sig.confidenceGrade ?? 'A'}):\n${rows.join('\n')}${mirrorLine}\n\nচূড়ান্ত ওয়েটেড ঐকমত্য: ${sig.size} · ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} একমত · মার্কেট: ${sig.regime ?? 'BALANCED'})।`;
    }
  } else if (has('সব মোড', 'all mode', 'compare', 'best mode', 'তুলনা', 'কোন মোড', 'স্ক্যান', 'radar', 'scan')) {
    if (!ctx) {
      text = formatSignalSummary(sig, dur, manual, manualPeriod, lang);
    } else {
      let best: { mode: Mode; sig: SignalData } | null = null;
      const lines: string[] = [];
      for (const m of MODES) {
        const s = ctx.allSignals[m];
        const count = ctx.drawCounts[m];
        if (!s) {
          lines.push(
            lang === 'en'
              ? `• ${m}: Waiting (${count} draws)`
              : `• ${m}: অপেক্ষা করছে (${count} ড্র)`
          );
          continue;
        }
        if (!best || s.agree > best.sig.agree) {
          best = { mode: m, sig: s };
        }
        lines.push(`• ${m}: ${s.size} · ${s.color} · ${s.agree.toFixed(1)}% · L${s.level} (${count} draws)`);
      }
      const topPick = best
        ? lang === 'en'
          ? `\nStrongest consensus: WinGo ${best.mode} (${best.sig.size} · ${best.sig.agree.toFixed(1)}%)`
          : `\nসবচেয়ে শক্তিশালী ঐকমত্য: WinGo ${best.mode} (${best.sig.size} · ${best.sig.agree.toFixed(1)}%)`
        : lang === 'en'
        ? '\nWaiting for live draw sync across modes.'
        : '\nসব মোডে লাইভ ড্র সিঙ্ক হচ্ছে।';
      text =
        (lang === 'en' ? 'All-Mode Live Scanner (Zero-Skip):\n' : 'সব মোড লাইভ স্ক্যানার (Zero-Skip):\n') +
        lines.join('\n') +
        topPick;
    }
  } else if (has('ড্রাগন', 'dragon', 'স্ট্রিক', 'streak', 'chop', 'ট্রেন্ড', 'trend', 'প্যাটার্ন')) {
    if (!sig || !ctx?.analytics) {
      text = !sig
        ? formatSignalSummary(null, dur, manual, manualPeriod, lang)
        : lang === 'en'
        ? `Current Streak (WinGo ${dur}): ${sig.streak.side} × ${sig.streak.len}.`
        : `বর্তমান স্ট্রিক (WinGo ${dur}): ${sig.streak.side} × ${sig.streak.len}।`;
    } else {
      const a = ctx.analytics;
      const isDragon = sig.streak.len >= 6;
      const chopRun = sig.mirrorSignal?.chopRunLen ?? 0;
      const regime =
        a.chopRate >= 58
          ? lang === 'en' ? 'Choppy / alternating' : 'চপি / অদল-বদল'
          : a.chopRate <= 42
          ? lang === 'en' ? 'Streaky / trending' : 'স্ট্রিকি / ট্রেন্ডিং'
          : lang === 'en' ? 'Balanced' : 'ব্যালেন্সড';
      text =
        lang === 'en'
          ? `Streak & Chop Report (WinGo ${dur}, ${nums.length} draws):\n• Active streak: ${sig.streak.side} × ${sig.streak.len}${isDragon ? ' (DRAGON ALERT!)' : ''} · Chop run: ×${chopRun}\n• Longest BIG run: ${a.longestBigStreak} · Longest SMALL run: ${a.longestSmallStreak}\n• Flip / Chop rate: ${a.chopRate.toFixed(1)}% (${regime})\n• Adaptive gate bonus: +${sig.dragonGate}%`
          : `স্ট্রিক ও চপ রিপোর্ট (WinGo ${dur}, ${nums.length} ড্র):\n• চলমান স্ট্রিক: ${sig.streak.side} × ${sig.streak.len}${isDragon ? ' (ড্রাগন অ্যালার্ট!)' : ''} · চপ রান: ×${chopRun}\n• সর্বোচ্চ BIG রান: ${a.longestBigStreak} · সর্বোচ্চ SMALL রান: ${a.longestSmallStreak}\n• চপ / পরিবর্তনের হার: ${a.chopRate.toFixed(1)}% (${regime})\n• অ্যাডাপ্টিভ গেট বোনাস: +${sig.dragonGate}%`;
    }
  } else if (has('হট', 'hot', 'cold', 'কোল্ড', 'due', 'গ্যাপ', 'gap')) {
    if (!ctx?.analytics) {
      text = formatSignalSummary(null, dur, manual, manualPeriod, lang);
    } else {
      const hot = [...ctx.analytics.digits].sort((a, b) => b.count - a.count).slice(0, 3);
      const due = [...ctx.analytics.digits].sort((a, b) => b.gap - a.gap).slice(0, 3);
      text =
        lang === 'en'
          ? `Hot & Due Digits (WinGo ${dur}, ${nums.length} draws):\n• Hottest: ${hot.map((d) => `${d.n} (${d.count}× · ${d.pct.toFixed(1)}%)`).join(', ')}\n• Longest Due Gap: ${due.map((d) => `${d.n} (gap ${d.gap})`).join(', ')}\n• Model Top Pick: ${sig ? sig.numbers.join(', ') : '—'}`
          : `হট ও ডিউ ডিজিট (WinGo ${dur}, ${nums.length} ড্র):\n• সবচেয়ে হট: ${hot.map((d) => `${d.n} (${d.count} বার · ${d.pct.toFixed(1)}%)`).join(', ')}\n• দীর্ঘ গ্যাপ (ডিউ): ${due.map((d) => `${d.n} (গ্যাপ ${d.gap})`).join(', ')}\n• মডেল টপ পিক: ${sig ? sig.numbers.join(', ') : '—'}`;
    }
  } else if (has('লেভেল', 'level', 'stake', 'কত ধরব', 'ব্যাংকরোল', 'stop loss', 'প্ল্যান', 'plan')) {
    if (!ctx) {
      text = formatSignalSummary(sig, dur, manual, manualPeriod, lang);
    } else {
      const rc = ctx.riskConfig;
      const lvl = sig?.level ?? 1;
      const mult = sig?.mult ?? 1;
      const stake = rc.baseUnit * mult;
      const reserve = rc.baseUnit * 15;
      const sl = rc.baseUnit * rc.stopLossUnits;
      const tp = rc.baseUnit * rc.targetProfitUnits;
      text =
        lang === 'en'
          ? `Level & Bankroll Plan (${dur}):\n• Active Level: ${lvl}/4 (×${mult} unit) → Stake ${rc.currency}${stake.toLocaleString()}\n• L1–L4 Ladder: ×1 (${rc.currency}${rc.baseUnit}) / ×2 (${rc.currency}${rc.baseUnit * 2}) / ×4 (${rc.currency}${rc.baseUnit * 4}) / ×8 (${rc.currency}${rc.baseUnit * 8})\n• Recommended 4-level reserve: ${rc.currency}${reserve.toLocaleString()}\n• Stop-Loss: -${rc.currency}${sl.toLocaleString()} · Target: +${rc.currency}${tp.toLocaleString()}`
          : `লেভেল ও ব্যাংকরোল প্ল্যান (${dur}):\n• বর্তমান লেভেল: ${lvl}/4 (×${mult} ইউনিট) → ধরুন ${rc.currency}${stake.toLocaleString()}\n• L1–L4 সিঁড়ি: ×1 (${rc.currency}${rc.baseUnit}) / ×2 (${rc.currency}${rc.baseUnit * 2}) / ×4 (${rc.currency}${rc.baseUnit * 4}) / ×8 (${rc.currency}${rc.baseUnit * 8})\n• ৪ লেভেল রিজার্ভ: ${rc.currency}${reserve.toLocaleString()}\n• স্টপ-লস: -${rc.currency}${sl.toLocaleString()} · টার্গেট: +${rc.currency}${tp.toLocaleString()}`;
    }
  } else if (has('স্ট্যাটাস', 'status', 'api', 'firebase', 'কানেকশন', 'connection', 'sync', 'সিঙ্ক')) {
    if (!ctx) {
      text =
        lang === 'en'
          ? `ARX TOMAS AI v1.5 active on WinGo ${dur} (${nums.length} draws loaded).`
          : `ARX TOMAS AI v1.5 চালু আছে WinGo ${dur}-এ (${nums.length}টি ড্র লোডেড)।`;
    } else {
      const apiLines = MODES.map((m) => {
        const c = ctx.allConn[m];
        const status = c.ok ? 'LIVE' : c.cached ? 'CACHED' : c.loading ? 'SYNCING' : 'OFFLINE';
        return `• ${m}: ${status} (${ctx.drawCounts[m]} draws${c.path ? ` · ${c.path}` : ''})`;
      });
      const fb = ctx.fbState;
      text =
        lang === 'en'
          ? `System & API Status:\n${apiLines.join('\n')}\n\nFirebase Sync: ${fb.status.toUpperCase()} · Source: ${fb.systemSource} · Queue: ${fb.queueLength} · Signals saved: ${fb.historyCount}`
          : `সিস্টেম ও API স্ট্যাটাস:\n${apiLines.join('\n')}\n\nFirebase সিঙ্ক: ${fb.status.toUpperCase()} · সোর্স: ${fb.systemSource} · কিউ: ${fb.queueLength} · সেভড সিগন্যাল: ${fb.historyCount}`;
    }
  } else if (has('রিস্ক', 'risk', 'মানি ম্যানেজ', 'টাকা', 'লস', 'loss', 'martingale', 'ডাবল', 'bankroll')) {
    text =
      lang === 'en'
        ? 'Risk Management: WinGo draws are random — no model can guarantee wins. ARX TOMAS AI v1.5 runs in Zero-Skip Continuous Mode with Level 1–4 risk control: win resets to L1, loss steps up (×2/×4/×8), and an L4 loss resets back to L1 to prevent runaway escalation. Keep 15× base unit reserve and honor your daily stop-loss.'
        : 'রিস্ক ম্যানেজমেন্ট: WinGo-র রেজাল্ট সম্পূর্ণ র‍্যান্ডম — কোনো মডেল জয়ের গ্যারান্টি দেয় না। ARX TOMAS AI v1.5 Zero-Skip মোডে চলে এবং Level 1–4 কন্ট্রোল ব্যবহার করে: জিতলে L1, হারলে পরের লেভেল (×2/×4/×8), আর L4-এ হারলে ঝুঁকি নিয়ন্ত্রণে রাখতে L1-এ রিসেট হয়। ৪ লেভেলের জন্য ১৫× বেস ইউনিট রিজার্ভ রাখুন এবং দৈনিক স্টপ-লস মেনে চলুন।';
  } else if (has('কেন', 'why', 'কারণ', 'reason')) {
    const detailsText = sig?.numberDetails?.length
      ? sig.numberDetails.map((d) => `${d.n} (${d.tag} ${d.pct}%)`).join(', ')
      : sig?.numbers.slice(0, 2).join(', ') ?? '—';
    text = !sig
      ? formatSignalSummary(null, dur, manual, manualPeriod, lang)
      : lang === 'en'
      ? `AI Reasoning (${dur} · ${sig.dataLen} draws · Grade ${sig.confidenceGrade ?? 'A'} · ${sig.regime ?? 'BALANCED'}):\n• Last 10: BIG ${sig.last10big}/10 · Active streak: ${sig.streak.side} ×${sig.streak.len}\n• Strongest votes: ${sig.votes.slice(0, 3).map((v) => `${v.name} (${v.p >= 0.5 ? 'BIG' : 'SMALL'} ${Math.round(Math.max(v.p, 1 - v.p) * 100)}%)`).join(', ')}\n• Own 2 Numbers: ${detailsText}\n• Consensus ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} methods)`
      : `AI বিশ্লেষণ (${dur} · ${sig.dataLen} ড্র · গ্রেড ${sig.confidenceGrade ?? 'A'} · ${sig.regime ?? 'BALANCED'}):\n• শেষ ১০ ড্রতে BIG ${sig.last10big} বার · স্ট্রিক ${sig.streak.side} ×${sig.streak.len}\n• শক্তিশালী ভোট: ${sig.votes.slice(0, 3).map((v) => `${v.name} (${v.p >= 0.5 ? 'BIG' : 'SMALL'} ${Math.round(Math.max(v.p, 1 - v.p) * 100)}%)`).join(', ')}\n• নিজস্ব ২ নম্বর: ${detailsText}\n• ঐকমত্য ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} মেথড)`;
  } else if (has('নম্বর', 'number', 'সংখ্যা', 'কোনটা আসবে')) {
    const ownTwo = sig ? (sig.numbers || []).slice(0, 2) : [];
    const detailsText = sig?.numberDetails?.length
      ? sig.numberDetails.map((d) => `${d.n} (${d.tag} · ${d.pct}%)`).join(' & ')
      : ownTwo.join(' & ');
    text = !sig
      ? formatSignalSummary(null, dur, manual, manualPeriod, lang)
      : lang === 'en'
      ? `Own 2 predicted numbers for ${sig.size} (period ${shortIssue(sig.issue)}): ${detailsText} — selected strictly from the ${sig.size} range (${sig.size === 'BIG' ? '5–9' : '0–4'}) using color lean, 300-draw frequency, Markov & 9-digit mirror pair transitions, and due-gap. Exact number picks carry high variance — apply risk management.`
      : `${sig.size} সাইডের নিজস্ব ২টি প্রেডিক্টেড নম্বর (পিরিয়ড ${shortIssue(sig.issue)}): ${detailsText} — ${sig.size === 'BIG' ? '5–9' : '0–4'} রেঞ্জ থেকে কালার লিন, ৩০০-ড্র ফ্রিকোয়েন্সি, ট্রানজিশন, মিরর পেয়ার (9−digit) ও ডিউ-গ্যাপ হিসাব করে বাছাই করা। নম্বর প্রেডিকশনে ঝুঁকি বেশি, তাই রিস্ক ম্যানেজমেন্ট মেনে চলুন।`;
  } else if (has('কালার', 'color', 'colour', 'রঙ', 'red', 'green', 'লাল', 'সবুজ')) {
    text = !sig
      ? formatSignalSummary(null, dur, manual, manualPeriod, lang)
      : lang === 'en'
      ? `Color signal: ${sig.color} with ${sig.colorAgree.toFixed(1)}% agreement (GREEN vote ${Math.round(sig.pGreen * 100)}%). Odd = green side, even = red side; 0 is red/violet and 5 is green/violet.`
      : `কালার সিগন্যাল: ${sig.color}, Agreement ${sig.colorAgree.toFixed(1)}% (GREEN ভোট ${Math.round(sig.pGreen * 100)}%)। বিজোড় সবুজ সাইড, জোড় লাল সাইড; 0 লাল/বেগুনি, 5 সবুজ/বেগুনি।`;
  } else if (has('হিস্ট্রি', 'history', 'শেষ রেজাল্ট', 'আগের', 'last result', 'রেজাল্ট')) {
    const last = nums.slice(-10).reverse();
    text = last.length
      ? lang === 'en'
        ? `Last 10 results (newest → oldest): ${last.map((n) => `${n}(${isBig(n) ? 'B' : 'S'})`).join(' ')}\n\n${formatSignalSummary(sig, dur, manual, manualPeriod, 'en')}`
        : `শেষ ১০টি রেজাল্ট (নতুন → পুরনো): ${last.map((n) => `${n}(${isBig(n) ? 'BIG' : 'SMALL'})`).join(' ')}\n\n${formatSignalSummary(sig, dur, manual, manualPeriod, 'bn')}`
      : formatSignalSummary(null, dur, manual, manualPeriod, lang);
  } else if (has('সময়', 'time', 'কয়টা', 'ঘড়ি')) {
    const now = new Date();
    text =
      lang === 'en'
        ? `Local time is ${now.toLocaleTimeString('en-US')}. Next WinGo ${dur} period closes in ${countdown}.`
        : `এখন সময় ${now.toLocaleTimeString('bn-BD')}। পরের WinGo ${dur} পিরিয়ড শেষ হতে বাকি ${countdown}।`;
  } else if (has('কী করতে পারো', 'কি করতে পারো', 'what can you', 'সাহায্য', 'help', 'ফিচার')) {
    text =
      lang === 'en'
        ? 'I am ARX TOMAS AI (Quantum Mirror v1.5 · 500+ Matrix · Zero-Skip). Ask me:\n• "Next signal" or "Why this signal?"\n• "Own 2 numbers" for digit + mirror pair rationale\n• "Risk management" or "Level plan" for exact stake sizing\n• "All modes" to compare 30S/1M/3M/5M\n• "Backtest" for 6-method Quantum Matrix weights\n• "Dragon" for streak & alternating chop report'
        : 'আমি ARX TOMAS AI (কোয়ান্টাম মিরর v1.5 · ৫০০+ ম্যাট্রিক্স · Zero-Skip)। আমাকে যা জিজ্ঞেস করতে পারেন:\n• "পরের সিগন্যাল" বা "কেন এই সিগন্যাল?"\n• "নিজস্ব ২ নম্বর" — ডিজিট ও মিরর পেয়ার কারণ\n• "রিস্ক ম্যানেজমেন্ট" বা "লেভেল প্ল্যান" — স্টেক হিসাব\n• "সব মোড" — 30S/1M/3M/5M তুলনা\n• "ব্যাকটেস্ট" — ৬ মেথড কোয়ান্টাম ম্যাট্রিক্স\n• "ড্রাগন" — স্ট্রিক ও চপ রান রিপোর্ট';
  } else if (has('সালাম', 'হ্যালো', 'hello', 'hi', 'হাই', 'আসসালামু', 'কেমন আছো', 'কেমন আছেন')) {
    text =
      (lang === 'en'
        ? 'Hello! Welcome to ARX TOMAS AI v1.5 WinGo Terminal. '
        : 'আসসালামু আলাইকুম! ARX TOMAS AI v1.5 WinGo Terminal-এ স্বাগতম। ') +
      formatSignalSummary(sig, dur, manual, manualPeriod, lang);
  } else if (has('সিগন্যাল', 'signal', 'প্রেডিকশন', 'prediction', 'পরের', 'next', 'big', 'small', 'বিগ', 'স্মল')) {
    text = formatSignalSummary(sig, dur, manual, manualPeriod, lang);
  }

  return { text, lang };
}

export function exportChatToTxt(messages: ChatMessage[]): void {
  const lines = messages.map(
    (m) => `[${fmtTime(m.ts)}] ${m.role === 'user' ? 'YOU' : 'ARX TOMAS AI'}\n${m.text}\n`
  );
  const content = `ARX TOMAS AI — Chat Transcript\nExported: ${new Date().toLocaleString()}\n${'─'.repeat(42)}\n\n${lines.join('\n')}`;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `arx-tomas-ai-chat-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportHistoryToCsv(records: SignalHistoryRecord[]): void {
  const header = [
    'Mode',
    'Issue',
    'Prediction',
    'Color',
    'Numbers',
    'Agreement%',
    'Level',
    'Multiplier',
    'Gate%',
    'Skipped',
    'SkipReason',
    'ActualNum',
    'ActualSize',
    'Result',
    'CreatedAt',
    'SettledAt',
  ];
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = records.map((r) =>
    [
      r.mode,
      r.issue,
      r.prediction,
      r.color ?? '',
      (r.numbers ?? []).join(' '),
      r.agreement ?? '',
      r.level ?? '',
      r.mult ?? '',
      r.gate ?? '',
      r.skip ? 'Yes' : 'No',
      r.skipReason ?? '',
      r.actualNum ?? '',
      r.actualSize ?? '',
      r.result ?? 'PENDING',
      r.createdAt ? new Date(r.createdAt).toISOString() : '',
      r.settledAt ? new Date(r.settledAt).toISOString() : '',
    ]
      .map(escape)
      .join(',')
  );
  const csv = [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `arx-tomas-ai-wingo-history-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
