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
  const verdict = sig.skip
    ? `SKIP (${sig.skipReason === 'cooldown' ? (lang === 'en' ? 'cooldown' : 'কুলডাউন চলছে') : lang === 'en' ? 'below gate' : 'গেটের নিচে'}, lean ${sig.size})`
    : sig.forcedBySkipCap
    ? `${sig.size} (${lang === 'en' ? 'skip-cap active' : 'স্কিপ-ক্যাপ'})`
    : sig.size;

  if (lang === 'en') {
    return [
      `ARX TOMAS AI · WinGo ${dur} · Period ${period}`,
      `Level: ${sig.cooldownRem > 0 ? `COOLDOWN (${sig.cooldownRem} left → L1)` : `Level ${sig.level}/4 · ×${sig.mult} unit · Gate ${sig.gate}%`}`,
      `Signal: ${verdict} · ${sig.color} · Agreement ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal})`,
      sig.seq ? `Sequence-${sig.seq.k}: seen ${sig.seq.matches}× before (BIG ${sig.seq.nextBig} / SMALL ${sig.seq.nextSmall})` : null,
      `Numbers: ${sig.numbers.join(', ')}`,
      `Note: Agreement reflects model consensus, not a win guarantee.`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `ARX TOMAS AI · WinGo ${dur} · পিরিয়ড ${period}`,
    `লেভেল: ${sig.cooldownRem > 0 ? `COOLDOWN (আরও ${sig.cooldownRem} পিরিয়ড, তারপর L1)` : `Level ${sig.level}/4 · ×${sig.mult} unit · Gate ${sig.gate}%`}`,
    `সিগন্যাল: ${verdict} · ${sig.color} · Agreement ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal})`,
    sig.seq ? `Sequence-${sig.seq.k}: আগে ${sig.seq.matches} বার (পরেরটা BIG ${sig.seq.nextBig} / SMALL ${sig.seq.nextSmall})` : null,
    `নম্বর: ${sig.numbers.join(', ')}`,
    `নোট: Agreement মানে মডেল ঐকমত্য — জয়ের গ্যারান্টি নয়।`,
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
  const verdict = sig.skip
    ? `SKIP (${sig.skipReason === 'cooldown' ? 'COOLDOWN' : 'BELOW GATE'} · lean ${sig.size})`
    : `${sig.size} / ${sig.color}`;
  const timeStr = fmtTime(new Date());

  if (style === 'compact') {
    return `ARX TOMAS AI · WinGo ${dur} | #${manual ? `M${manualPeriod}` : String(sig.issue).slice(-5)} | ${sig.skip ? `SKIP (${sig.size})` : `${sig.size} · ${sig.color}`} | L${sig.level} (×${sig.mult}) | ${sig.agree.toFixed(1)}% | Top: ${sig.numbers.join(',')}`;
  }

  if (style === 'telegram') {
    const border = '━━━━━━━━━━━━━━━━━━';
    return [
      `★ ${sys.templates.copyHeader.toUpperCase()} ★`,
      border,
      `• Mode: WinGo ${dur}`,
      `• Period: #${manual ? `M${manualPeriod}` : String(sig.issue).slice(-6)}`,
      `• Level: ${sig.cooldownRem > 0 ? `COOLDOWN (${sig.cooldownRem} left)` : `LEVEL ${sig.level}/4 (×${sig.mult} unit)`}`,
      `• Verdict: ${verdict}`,
      `• Numbers: ${sig.numbers.join(' · ')}`,
      `• Consensus: ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} methods · Gate ${sig.gate}%)`,
      `• Time: ${timeStr}`,
      border,
      sys.templates.copyFooter,
    ].join('\n');
  }

  return [
    sys.templates.copyHeader,
    `Mode: WinGo ${dur}`,
    `Period: ${period}`,
    `Level: ${sig.cooldownRem > 0 ? `COOLDOWN (${sig.cooldownRem} left)` : `${sig.level}/4 · ×${sig.mult} unit · Gate ${sig.gate}%`}`,
    `Signal: ${verdict}`,
    `Method confirm: ${sig.confirm}/${sig.confirmTotal}${sig.seq ? ` · Sequence-${sig.seq.k} matches ${sig.seq.matches} (next BIG ${sig.seq.nextBig} / SMALL ${sig.seq.nextSmall})` : ''}`,
    `Numbers: ${sig.numbers.join(', ')}`,
    `Agreement: ${sig.agree.toFixed(1)}%`,
    `Time: ${timeStr}`,
    sys.templates.copyFooter,
  ].join('\n');
}

export function buildVoiceAnnouncement(
  sig: SignalData,
  manual: boolean,
  manualPeriod: number,
  lang: 'bn' | 'en',
  settlePrefix: 'win' | 'loss' | null
): string {
  const tail = manual ? String(manualPeriod) : String(sig.issue).slice(-3);
  const prefix =
    settlePrefix === 'win'
      ? lang === 'en' ? 'Win! ' : 'উইন হয়েছে! '
      : settlePrefix === 'loss'
      ? lang === 'en' ? 'Loss. ' : 'লস হয়েছে। '
      : '';
  const lvlBn = ['', 'এক', 'দুই', 'তিন', 'চার'][sig.level] || String(sig.level);

  if (sig.skip) {
    if (sig.skipReason === 'cooldown') {
      return (
        prefix +
        (lang === 'en'
          ? `ARX TOMAS AI. Cooldown active. Skip this period. ${sig.cooldownRem} periods left, then level one.`
          : `এ আর এক্স টমাস এ আই। কুলডাউন চলছে। এই পিরিয়ড স্কিপ করুন। আরও ${bnDigits(sig.cooldownRem)} পিরিয়ড, তারপর লেভেল এক।`)
      );
    }
    return (
      prefix +
      (lang === 'en'
        ? `ARX TOMAS AI. New period ending ${tail.split('').join(' ')}. Level ${sig.level}. Skip this period, agreement is below gate.`
        : `এ আর এক্স টমাস এ আই। নতুন পিরিয়ড ${bnDigits(tail)}। লেভেল ${lvlBn}। এই পিরিয়ড স্কিপ করুন, এগ্রিমেন্ট গেটের নিচে।`)
    );
  }

  const sizeBn = sig.size === 'BIG' ? 'বিগ' : 'স্মল';
  const colorBn = sig.color === 'GREEN' ? 'গ্রিন' : 'রেড';
  const numsBn = sig.numbers.map((n) => bnDigits(n)).join(', ');

  return (
    prefix +
    (lang === 'en'
      ? `ARX TOMAS AI signal. Level ${sig.level}. Period ending ${tail.split('').join(' ')}. ${sig.size}, ${sig.color}. Numbers ${sig.numbers.join(', ')}. Agreement ${Math.round(sig.agree)} percent.`
      : `এ আর এক্স টমাস এ আই সিগন্যাল। লেভেল ${lvlBn}। পিরিয়ড ${bnDigits(tail)}। ${sizeBn}, ${colorBn}। নম্বর ${numsBn}। এগ্রিমেন্ট ${bnDigits(Math.round(sig.agree))} পারসেন্ট।`)
  );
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
    ? `Market Analysis (WinGo ${dur}, ${sig.dataLen} draws):\n• Last 30: BIG ${sig.last30big} / SMALL ${Math.max(0, Math.min(30, sig.dataLen) - sig.last30big)} · GREEN ${sig.last30green} / RED ${Math.max(0, Math.min(30, sig.dataLen) - sig.last30green)}\n• Current streak: ${sig.streak.side} × ${sig.streak.len}${ctx?.analytics ? ` · Chop ${ctx.analytics.chopRate.toFixed(0)}%` : ''}\n• Top methods: ${sig.votes.slice(0, 3).map((v) => `${v.name} ${(Math.max(v.p, 1 - v.p) * 100).toFixed(0)}%`).join(', ')}\n\n${formatSignalSummary(sig, dur, manual, manualPeriod, 'en')}`
    : `মার্কেট অ্যানালাইসিস (WinGo ${dur}, ${sig.dataLen}টি ড্র):\n• শেষ ৩০: BIG ${sig.last30big} / SMALL ${Math.max(0, Math.min(30, sig.dataLen) - sig.last30big)} · GREEN ${sig.last30green} / RED ${Math.max(0, Math.min(30, sig.dataLen) - sig.last30green)}\n• বর্তমান স্ট্রিক: ${sig.streak.side} × ${sig.streak.len}${ctx?.analytics ? ` · Chop ${ctx.analytics.chopRate.toFixed(0)}%` : ''}\n• শীর্ষ মেথড: ${sig.votes.slice(0, 3).map((v) => `${v.name} ${(Math.max(v.p, 1 - v.p) * 100).toFixed(0)}%`).join(', ')}\n\n${formatSignalSummary(sig, dur, manual, manualPeriod, 'bn')}`;

  let text = analysis;

  if (has('ব্যাকটেস্ট', 'backtest', 'মেথড', 'method', 'weight', 'ওয়েট', 'accuracy', 'একিউরেসি')) {
    if (!sig || !sig.votes.length) {
      text = formatSignalSummary(null, dur, manual, manualPeriod, lang);
    } else {
      const rows = sig.votes.map((v) => {
        const side = v.p >= 0.5 ? 'BIG' : 'SMALL';
        const pct = (Math.max(v.p, 1 - v.p) * 100).toFixed(1);
        return `• ${v.name}: ${side} ${pct}% | Backtest ${(v.acc * 100).toFixed(0)}% (n=${v.sampleCount}) | w=${v.w.toFixed(2)}`;
      });
      text =
        lang === 'en'
          ? `Muse AI 5-Method Backtest Report (WinGo ${dur}):\n${rows.join('\n')}\n\nFinal weighted consensus: ${sig.size} · ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} agree).`
          : `Muse AI ৫-মেথড ব্যাকটেস্ট রিপোর্ট (WinGo ${dur}):\n${rows.join('\n')}\n\nচূড়ান্ত ওয়েটেড ঐকমত্য: ${sig.size} · ${sig.agree.toFixed(1)}% (${sig.confirm}/${sig.confirmTotal} একমত)।`;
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
        if (!s.skip && (!best || s.agree > best.sig.agree)) {
          best = { mode: m, sig: s };
        }
        const tag = s.skip ? `SKIP (lean ${s.size})` : s.size;
        lines.push(`• ${m}: ${tag} · ${s.color} · ${s.agree.toFixed(1)}% · L${s.level} (${count} draws)`);
      }
      const topPick = best
        ? lang === 'en'
          ? `\nStrongest consensus: WinGo ${best.mode} (${best.sig.size} · ${best.sig.agree.toFixed(1)}%)`
          : `\nসবচেয়ে শক্তিশালী ঐকমত্য: WinGo ${best.mode} (${best.sig.size} · ${best.sig.agree.toFixed(1)}%)`
        : lang === 'en'
        ? '\nAll active modes are currently in SKIP / waiting.'
        : '\nসব অ্যাক্টিভ মোড এখন SKIP / অপেক্ষায় আছে।';
      text =
        (lang === 'en' ? 'All-Mode Live Scanner:\n' : 'সব মোড লাইভ স্ক্যানার:\n') +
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
      const regime =
        a.chopRate >= 58
          ? lang === 'en' ? 'Choppy / alternating' : 'চপি / অদল-বদল'
          : a.chopRate <= 42
          ? lang === 'en' ? 'Streaky / trending' : 'স্ট্রিকি / ট্রেন্ডিং'
          : lang === 'en' ? 'Balanced' : 'ব্যালেন্সড';
      text =
        lang === 'en'
          ? `Streak & Dragon Report (WinGo ${dur}):\n• Active run: ${sig.streak.side} × ${sig.streak.len}${isDragon ? ' (DRAGON ALERT!)' : ''}\n• Longest BIG run: ${a.longestBigStreak} · Longest SMALL run: ${a.longestSmallStreak}\n• Flip / Chop rate: ${a.chopRate.toFixed(1)}% (${regime})\n• Dragon gate bonus: +${sig.dragonGate}%`
          : `স্ট্রিক ও ড্রাগন রিপোর্ট (WinGo ${dur}):\n• চলমান স্ট্রিক: ${sig.streak.side} × ${sig.streak.len}${isDragon ? ' (ড্রাগন অ্যালার্ট!)' : ''}\n• সর্বোচ্চ BIG রান: ${a.longestBigStreak} · সর্বোচ্চ SMALL রান: ${a.longestSmallStreak}\n• চপ / পরিবর্তনের হার: ${a.chopRate.toFixed(1)}% (${regime})\n• ড্রাগন গেট বোনাস: +${sig.dragonGate}%`;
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
          ? `ARX TOMAS AI active on WinGo ${dur} (${nums.length} draws loaded).`
          : `ARX TOMAS AI চালু আছে WinGo ${dur}-এ (${nums.length}টি ড্র লোডেড)।`;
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
        ? 'Risk Management: WinGo draws are random — no model can guarantee wins. The Level 1–4 plan controls progression: win resets to L1, loss steps up (×2/×4/×8 raises risk equally), and an L4 loss triggers a short cooldown before resetting. Keep 15× base unit reserve, set a strict daily stop-loss, and follow SKIP signals.'
        : 'রিস্ক ম্যানেজমেন্ট: WinGo-র রেজাল্ট সম্পূর্ণ র‍্যান্ডম — কোনো সিগন্যাল বা Level জয়ের গ্যারান্টি দেয় না। Level 1–4 সিস্টেম শুধু loss-control: জিতলে L1, হারলে পরের লেভেল (×2/×4/×8 ঝুঁকি সমানভাবে বাড়ায়), আর L4-এ হারলে কুলডাউন শেষে L1। ৪ লেভেল কভার করতে ১৫× বেস ইউনিট রাখুন, দৈনিক stop-loss ঠিক করুন, আর SKIP সিগন্যাল মেনে চলুন।';
  } else if (has('কেন', 'why', 'কারণ', 'reason')) {
    text = !sig
      ? formatSignalSummary(null, dur, manual, manualPeriod, lang)
      : lang === 'en'
      ? `Why this signal? Last 10 draws had BIG ${sig.last10big}×; current streak is ${sig.streak.side} × ${sig.streak.len}. Strongest votes: ${sig.votes.slice(0, 3).map((v) => `${v.name} (${v.p >= 0.5 ? 'BIG' : 'SMALL'} ${Math.round(Math.max(v.p, 1 - v.p) * 100)}%)`).join(', ')}. Weighted consensus is ${sig.agree.toFixed(1)}% (Gate ${sig.gate}%).`
      : `কেন এই সিগন্যাল? শেষ ১০ ড্রতে BIG এসেছে ${sig.last10big} বার; এখন ${sig.streak.side} স্ট্রিক × ${sig.streak.len}। শক্তিশালী ভোট: ${sig.votes.slice(0, 3).map((v) => `${v.name} (${v.p >= 0.5 ? 'BIG' : 'SMALL'} ${Math.round(Math.max(v.p, 1 - v.p) * 100)}%)`).join(', ')}। ওয়েটেড ঐকমত্য ${sig.agree.toFixed(1)}% (Gate ${sig.gate}%)।`;
  } else if (has('নম্বর', 'number', 'সংখ্যা', 'কোনটা আসবে')) {
    text = !sig
      ? formatSignalSummary(null, dur, manual, manualPeriod, lang)
      : lang === 'en'
      ? `Top candidate numbers for period ${shortIssue(sig.issue)}: ${sig.numbers.join(', ')} — scored by ${sig.size} / ${sig.color} lean, frequency, transitions, and due-gap. Exact number picks carry the highest variance; use as a hint only.`
      : `পিরিয়ড ${shortIssue(sig.issue)}-এর সম্ভাব্য নম্বর: ${sig.numbers.join(', ')} — ${sig.size} / ${sig.color} lean, সাম্প্রতিক frequency, transition ও due-gap মিলিয়ে বাছাই করা। নম্বর প্রেডিকশন সবচেয়ে ঝুঁকিপূর্ণ, শুধু হিন্ট হিসেবে নিন।`;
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
        ? 'I am ARX TOMAS AI (Muse AI Engine v1.2). Ask me:\n• "Next signal" or "Why this signal?"\n• "All modes" to compare 30S/1M/3M/5M\n• "Backtest" for 5-method live weights\n• "Hot / Due" for digit gaps & frequency\n• "Dragon" for streak & chop regime\n• "Level plan" for exact stake calculation\n• "API status" for live feeds & Firebase sync'
        : 'আমি ARX TOMAS AI (Muse AI ইঞ্জিন v1.2)। আমাকে যা জিজ্ঞেস করতে পারেন:\n• "পরের সিগন্যাল" বা "কেন এই সিগন্যাল?"\n• "সব মোড" — 30S/1M/3M/5M তুলনা\n• "ব্যাকটেস্ট" — ৫ মেথডের লাইভ ওয়েট\n• "হট / কোল্ড" — ডিজিট গ্যাপ ও ফ্রিকোয়েন্সি\n• "ড্রাগন" — স্ট্রিক ও চপ রিপোর্ট\n• "লেভেল প্ল্যান" — বর্তমান স্টেক হিসাব\n• "API স্ট্যাটাস" — লাইভ ফিড ও Firebase অবস্থা';
  } else if (has('সালাম', 'হ্যালো', 'hello', 'hi', 'হাই', 'আসসালামু', 'কেমন আছো', 'কেমন আছেন')) {
    text =
      (lang === 'en'
        ? 'Hello! Welcome to ARX TOMAS AI WinGo Terminal. '
        : 'আসসালামু আলাইকুম! ARX TOMAS AI WinGo Terminal-এ স্বাগতম। ') +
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
