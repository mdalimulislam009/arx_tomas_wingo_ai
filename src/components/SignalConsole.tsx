import React, { useState } from 'react';
import {
  Copy,
  Check,
  Volume2,
  VolumeX,
  ShieldAlert,
  Clock,
  Sparkles,
  AlertTriangle,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { ageLabel, shortIssue } from '../lib/engine';
import { NumberBall } from './NumberBall';
import {
  MODES,
  type CopyTemplateStyle,
  type EngineStats,
  type LevelState,
  type Mode,
  type ModeConnection,
  type ModeStats,
  type MuseSystemConfig,
  type SignalData,
} from '../lib/types';

interface SignalConsoleProps {
  dur: Mode;
  onSelectDur: (m: Mode) => void;
  countdown: string;
  drawCounts: Record<Mode, number>;
  connByMode: Record<Mode, ModeConnection>;
  sig: SignalData | null;
  levelState: LevelState;
  stats: ModeStats;
  engineStats: EngineStats;
  sys: MuseSystemConfig;
  manualActive: boolean;
  manualPeriod: number;
  voiceAnnounce: boolean;
  onToggleVoice: () => void;
  onSpeakSignal: () => void;
  onCopySignal: (style: CopyTemplateStyle) => void;
  last10Nums: number[];
  onOpenAnalytics: () => void;
  onRetryAll: () => void;
  cooldownRemFallback: number;
}

export const SignalConsole: React.FC<SignalConsoleProps> = ({
  dur,
  onSelectDur,
  countdown,
  drawCounts,
  connByMode,
  sig,
  levelState,
  stats,
  engineStats,
  sys,
  manualActive,
  manualPeriod,
  voiceAnnounce,
  onToggleVoice,
  onSpeakSignal,
  onCopySignal,
  last10Nums,
  onOpenAnalytics,
  onRetryAll,
  cooldownRemFallback,
}) => {
  const [copyStyle, setCopyStyle] = useState<CopyTemplateStyle>('telegram');
  const [copiedJustNow, setCopiedJustNow] = useState(false);

  const conn = connByMode[dur];
  const lvl = sig ? sig.level : levelState.lvl;
  const cd = sig ? sig.cooldownRem : cooldownRemFallback;
  const gate = sig ? sig.gate : sys.level.gates[lvl - 1] ?? 54;
  const mults = sys.level.multipliers;
  const ownTwo = sig ? (sig.numbers || []).slice(0, 2) : [];

  const totalIssued = stats.pass + stats.fail;
  const issuedAcc = totalIssued ? Math.round((stats.pass / totalIssued) * 100) : null;
  const museTotal = engineStats.muse.pass + engineStats.muse.fail;
  const museAcc = museTotal ? Math.round((engineStats.muse.pass / museTotal) * 100) : null;

  const handleCopy = () => {
    onCopySignal(copyStyle);
    setCopiedJustNow(true);
    setTimeout(() => setCopiedJustNow(false), 1600);
  };

  const isClosingSoon = (() => {
    const parts = countdown.split(':');
    if (parts.length !== 2) return false;
    const totalSec = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    return Number.isFinite(totalSec) && totalSec > 0 && totalSec <= 5;
  })();

  return (
    <div className="space-y-5">
      {/* Mode Selector & Countdown Strip */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="pro-card grid flex-1 min-w-[260px] grid-cols-4 gap-1.5 rounded-2xl p-1.5">
          {MODES.map((m) => {
            const active = m === dur;
            const mc = connByMode[m];
            const count = drawCounts[m] || 0;
            return (
              <button
                key={m}
                onClick={() => onSelectDur(m)}
                className={`min-h-[48px] rounded-xl px-2 py-1.5 text-center transition-all active:scale-[0.98] ${
                  active
                    ? 'pro-btn-primary'
                    : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                <div className="font-mono-num text-sm font-bold leading-tight">{m}</div>
                <div
                  className={`mt-0.5 font-mono-num text-[10px] font-medium leading-none ${
                    active ? 'text-blue-100' : mc?.ok ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                >
                  {count} draws
                </div>
              </button>
            );
          })}
        </div>

        <div
          className={`flex min-h-[60px] min-w-[140px] items-center justify-center gap-2.5 rounded-2xl border px-4 transition-colors ${
            isClosingSoon
              ? 'border-amber-300 bg-amber-50 shadow-sm'
              : 'pro-card-blue'
          }`}
        >
          <Clock className={`h-4 w-4 ${isClosingSoon ? 'text-amber-600 animate-pulse' : 'text-blue-600'}`} />
          <div>
            <div
              className={`text-[10px] font-bold uppercase tracking-wider ${
                isClosingSoon ? 'text-amber-700' : 'text-blue-600'
              }`}
            >
              {isClosingSoon ? 'Closing' : 'Next Close'}
            </div>
            <div
              className={`font-mono-num text-xl font-extrabold leading-none ${
                isClosingSoon ? 'text-amber-700' : 'text-blue-700'
              }`}
            >
              {countdown}
            </div>
          </div>
        </div>
      </div>

      {/* Dragon Streak / Alert Notice */}
      {sig && sig.streak.len >= sys.level.dragon.streakAtLeast && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <span className="font-semibold text-amber-800">
              Dragon Streak Alert: {sig.streak.side} ×{sig.streak.len} consecutive draws.
            </span>{' '}
            Adaptive gate bonus (+{sig.dragonGate}%) applied if chasing the streak. Volatility risk is elevated.
          </div>
        </div>
      )}

      {/* Main Signal Verdict Card */}
      <section className="pro-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <span
          className={`absolute inset-x-0 top-0 h-[3px] ${
            !sig
              ? 'bg-blue-500'
              : sig.skip
              ? 'bg-amber-500'
              : sig.size === 'BIG'
              ? 'bg-emerald-500'
              : 'bg-rose-500'
          }`}
        />
        {/* Quiet unboxed metadata header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-900">WinGo {dur}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num font-medium text-blue-700">
              Period {manualActive ? `Manual #${manualPeriod}` : sig ? shortIssue(sig.issue) : '—'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {manualActive
                ? 'Manual Mode'
                : conn?.ok
                ? 'Live API'
                : sig && sig.dataLen === 0
                ? 'Firebase Live'
                : conn?.cached
                ? `Cached (${ageLabel(conn.cachedAt)})`
                : 'Connecting'}
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono-num text-xs text-slate-500">
            {sig ? (
              <span>
                {sig.dataLen === 0
                  ? 'Mirrored signal'
                  : sig.dataLen < 20
                  ? `${sig.dataLen} draws (preliminary)`
                  : `${sig.dataLen} draws locked`}
              </span>
            ) : (
              <span>Minimum 5 draws required</span>
            )}
            {!manualActive && !conn?.ok && (
              <button
                onClick={onRetryAll}
                className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-sans text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
              >
                <RefreshCw className="h-3 w-3" /> Retry
              </button>
            )}
          </div>
        </div>

        {/* Verdict Hero Row */}
        <div className="mt-5 grid gap-6 sm:grid-cols-[1.15fr_1fr] sm:items-center">
          <div>
            {!sig ? (
              <div>
                <div className="font-mono-num text-4xl font-bold tracking-tight text-slate-300 sm:text-5xl">
                  WAITING
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  Connecting to WinGo {dur} API. Predictions appear immediately once 5+ draws arrive (or use Manual Mode inside System).
                </p>
                <button
                  onClick={onRetryAll}
                  className="mt-3 inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Reconnect All APIs
                </button>
              </div>
            ) : (
              <div>
                <div className="text-xs font-medium text-slate-500">
                  {sig.skip
                    ? sig.skipReason === 'cooldown'
                      ? `Cooldown active · ${sig.cooldownRem} period(s) remaining`
                      : `Below Level ${sig.level} gate (${sig.gate}%) · Max ${sys.skip.maxConsecutiveSkips} skip(s) in a row`
                    : sig.forcedBySkipCap
                    ? `Active Prediction (skip cap reached · ${sig.agree.toFixed(1)}%) · Level ${sig.level} (×${sig.mult} unit)`
                    : `ARX TOMAS AI Consensus · Level ${sig.level} (×${sig.mult} unit)`}
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                  <span
                    className={`font-mono-num text-5xl font-extrabold tracking-tight sm:text-6xl ${
                      sig.skip
                        ? 'text-amber-600'
                        : sig.size === 'BIG'
                        ? 'text-emerald-600'
                        : 'text-rose-600'
                    }`}
                  >
                    {sig.skip ? 'SKIP' : sig.size}
                  </span>
                  {sig.skip && (
                    <span className="font-mono-num text-lg font-semibold text-slate-500">
                      lean {sig.size}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                  <span>
                    Grade:{' '}
                    <strong className="font-mono-num text-blue-700">
                      {sig.confidenceGrade ?? (sig.skip ? 'C' : sig.agree >= 56 ? 'A' : 'B')}
                    </strong>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    Regime:{' '}
                    <strong className="font-mono-num text-slate-900">
                      {sig.regime ?? 'BALANCED'}
                    </strong>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    Color:{' '}
                    <strong className={sig.color === 'GREEN' ? 'text-emerald-600' : 'text-rose-600'}>
                      {sig.color}
                    </strong>{' '}
                    <span className="font-mono-num text-xs text-slate-500">
                      ({sig.colorAgree.toFixed(1)}%)
                    </span>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    Confirm:{' '}
                    <strong className="font-mono-num text-slate-900">
                      {sig.confirm}/{sig.confirmTotal}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Own 2 Numbers + Consensus Meter */}
          <div className="space-y-4 sm:border-l sm:border-slate-200 sm:pl-6">
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Own 2 Numbers
                </span>
                {sig && (
                  <span className="font-mono-num text-[11px] font-semibold text-slate-600">
                    {sig.size === 'BIG' ? 'BIG side (5–9)' : 'SMALL side (0–4)'}
                  </span>
                )}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                {ownTwo.length > 0 ? (
                  ownTwo.map((n, idx) => {
                    const detail = sig?.numberDetails?.find((d) => d.n === n);
                    return (
                      <div
                        key={`${n}-${idx}`}
                        className="flex items-center gap-2.5 rounded-lg border border-blue-200/70 bg-white px-2.5 py-2 shadow-2xs"
                      >
                        <NumberBall
                          num={n}
                          sizeClass="h-10 w-10"
                          textClass="text-base"
                          className="ring-1 ring-slate-200"
                        />
                        <div className="min-w-0 leading-tight">
                          <div className="font-mono-num text-xs font-bold text-slate-900">
                            {detail ? `${detail.pct}%` : `#${n}`}
                          </div>
                          <div className="truncate text-[10px] font-medium text-blue-700">
                            {detail ? detail.tag : sig?.size}
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="col-span-2 text-xs text-slate-500">Pending data…</div>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-slate-500">Size Agreement</span>
                <span className="font-mono-num text-lg font-bold text-slate-900">
                  {sig ? `${sig.agree.toFixed(1)}%` : '—'}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-transform duration-500 ${
                    sig?.skip
                      ? 'bg-amber-500'
                      : sig?.size === 'BIG'
                      ? 'bg-emerald-500'
                      : 'bg-rose-500'
                  }`}
                  style={{
                    width: '100%',
                    transformOrigin: 'left center',
                    transform: `scaleX(${sig ? Math.min(1, sig.agree / 100) : 0})`,
                  }}
                />
              </div>
              <div className="mt-1.5 flex justify-between font-mono-num text-[11px] text-slate-500">
                <span>BIG {sig ? Math.round(sig.pBig * 100) : 50}%</span>
                <span>Gate ≥{gate}%</span>
                <span>SMALL {sig ? Math.round((1 - sig.pBig) * 100) : 50}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Level 1–4 Progression Strip */}
        <div
          className={`mt-6 rounded-xl border p-4 ${
            cd > 0 ? 'border-rose-200 bg-rose-50' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ShieldAlert className={`h-4 w-4 ${cd > 0 ? 'text-rose-600' : 'text-blue-600'}`} />
                <span className="font-mono-num text-sm font-bold text-slate-900">
                  {cd > 0 ? `COOLDOWN · ${cd} PERIODS` : `LEVEL ${lvl} / 4 · ×${mults[lvl - 1] ?? 1} UNIT`}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {cd > 0
                  ? 'Level 4 loss triggered cooldown. Skip until reset back to Level 1.'
                  : `Win resets to Level 1 · Loss advances to ${lvl < 4 ? `Level ${lvl + 1}` : 'Cooldown'} · Gate ≥${gate}%`}
                {sig?.adaptiveGate ? ` (+${sig.adaptiveGate}% adaptive)` : ''}
                {sig?.dragonGate ? ` (+${sig.dragonGate}% dragon)` : ''}
              </p>
            </div>

            <div className="flex items-center gap-1.5" aria-label="Level progression">
              {[1, 2, 3, 4].map((step) => {
                const active = step === lvl && cd === 0;
                return (
                  <div
                    key={step}
                    className={`flex h-9 w-9 flex-col items-center justify-center rounded-lg border font-mono-num text-xs font-bold ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-500'
                    }`}
                  >
                    <span>L{step}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Actions Bar: Copy Template + Copy + Auto Voice + Read Signal */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-1">
            {(['telegram', 'detailed', 'compact'] as CopyTemplateStyle[]).map((st) => (
              <button
                key={st}
                onClick={() => setCopyStyle(st)}
                className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium capitalize transition-colors ${
                  copyStyle === st
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <button
            onClick={handleCopy}
            className="pro-btn-primary inline-flex min-h-[42px] flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold"
          >
            {copiedJustNow ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedJustNow ? 'Copied' : 'Copy Signal'}
          </button>

          <button
            onClick={onToggleVoice}
            className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              voiceAnnounce
                ? 'border-blue-200 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {voiceAnnounce ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {voiceAnnounce ? 'Auto Voice ON' : 'Auto Voice OFF'}
          </button>

          <button
            onClick={onSpeakSignal}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4 text-blue-600" />
            Read Aloud
          </button>
        </div>

        {/* Performance Metrics Row */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-200 pt-5 sm:grid-cols-4">
          <div>
            <div className="text-xs text-slate-500">Issued PASS / FAIL</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold">
              <span className="text-emerald-600">{stats.pass}</span>
              <span className="mx-1 text-slate-300">/</span>
              <span className="text-rose-600">{stats.fail}</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Issued Accuracy</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-blue-700">
              {issuedAcc !== null ? `${issuedAcc}%` : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">All-Verdict Acc</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-slate-900">
              {museAcc !== null ? `${museAcc}%` : '—'}
              <span className="ml-1.5 text-xs font-normal text-slate-500">({museTotal})</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Current Streak</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-slate-800">
              {sig ? `${sig.streak.side} ×${sig.streak.len}` : '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Quick Last 10 Ribbon */}
      {last10Nums.length > 0 && (
        <section className="pro-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900">
              Last 10 Results (Newest → Oldest)
            </span>
            <button
              onClick={onOpenAnalytics}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Open Road Matrix <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {last10Nums.map((n, i) => (
              <NumberBall
                key={i}
                num={n}
                sizeClass="h-9 w-9"
                textClass="text-sm"
                title={`#${n} (${n >= 5 ? 'BIG' : 'SMALL'})`}
              />
            ))}
          </div>
        </section>
      )}

      {/* 5-Method Consensus Breakdown */}
      {sig && (
        <section className="pro-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">5-Method Backtest Consensus</h3>
            <span className="text-xs text-slate-500">
              {sig.seq
                ? `Sequence-${sig.seq.k}: ${sig.seq.matches} past hits → BIG ${sig.seq.nextBig} / SMALL ${sig.seq.nextSmall}`
                : 'Dynamic weights from last 50 draws'}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {sig.votes.map((v, idx) => {
              const side = v.p >= 0.5 ? 'BIG' : 'SMALL';
              const pct = Math.round(Math.max(v.p, 1 - v.p) * 100);
              return (
                <div key={`${v.key || v.name}-${idx}`} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      {v.name}
                      <span className="ml-2 font-mono-num text-[11px] text-slate-500">
                        w={v.w.toFixed(2)} · bt={Math.round(v.acc * 100)}%
                      </span>
                    </span>
                    <span
                      className={`font-mono-num font-semibold ${
                        side === 'BIG' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {side} {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        side === 'BIG' ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Window Balance Strip */}
          {sig.windows.length > 0 && (
            <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-4 sm:grid-cols-4">
              {sig.windows.map((w, idx) => (
                <div
                  key={`${w.n}-${idx}`}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center"
                >
                  <div className="text-[11px] text-slate-500">Last {w.n}</div>
                  <div className="mt-0.5 font-mono-num text-xs font-semibold">
                    <span className="text-emerald-600">B {w.big}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="text-rose-600">S {w.n - w.big}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
