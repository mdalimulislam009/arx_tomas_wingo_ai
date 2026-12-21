import React from 'react';
import { Award } from 'lucide-react';
import { NumberBall } from './NumberBall';
import type { Mode, ModeConnection, SignalData } from '../lib/types';
import { MODES } from '../lib/types';

interface AllModeRadarProps {
  activeMode: Mode;
  onSelectMode: (m: Mode) => void;
  allSignals: Record<Mode, SignalData | null>;
  allConn: Record<Mode, ModeConnection>;
  drawCounts: Record<Mode, number>;
}

export const AllModeRadar: React.FC<AllModeRadarProps> = ({
  activeMode,
  onSelectMode,
  allSignals,
  allConn,
  drawCounts,
}) => {
  let bestMode: Mode | null = null;
  let bestAgree = -1;
  for (const m of MODES) {
    const s = allSignals[m];
    if (s && !s.skip && s.agree > bestAgree) {
      bestAgree = s.agree;
      bestMode = m;
    }
  }

  return (
    <section aria-label="All-mode live radar" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {MODES.map((m) => {
        const s = allSignals[m];
        const c = allConn[m];
        const count = drawCounts[m];
        const isActive = m === activeMode;
        const isBest = m === bestMode && bestAgree >= 50;
        const ownTwo = s ? (s.numbers || []).slice(0, 2) : [];

        const verdictLabel = !s ? (c.loading ? 'SYNCING' : 'WAITING') : s.skip ? 'SKIP' : s.size;

        const verdictColor = !s
          ? 'text-slate-400'
          : s.skip
          ? 'text-amber-600'
          : s.size === 'BIG'
          ? 'text-emerald-600'
          : 'text-rose-600';

        const barColor = !s
          ? 'bg-slate-200'
          : s.skip
          ? 'bg-amber-500'
          : s.size === 'BIG'
          ? 'bg-emerald-500'
          : 'bg-rose-500';

        const connLabel = c.ok ? 'LIVE' : c.cached ? 'CACHE' : c.loading ? 'SYNC' : 'OFF';

        return (
          <button
            key={m}
            type="button"
            onClick={() => onSelectMode(m)}
            className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl px-4 py-3 text-left transition-all active:scale-[0.985] ${
              isActive
                ? 'pro-card-blue ring-2 ring-blue-600/20'
                : isBest
                ? 'pro-card border-blue-300 hover:border-blue-500'
                : 'pro-card hover:border-blue-300'
            }`}
          >
            {/* Top accent hairline for active mode */}
            {isActive && (
              <span className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-blue-500 via-blue-600 to-sky-500" />
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-mono-num text-xs font-extrabold tracking-wide ${
                    isActive ? 'text-blue-700' : 'text-slate-800'
                  }`}
                >
                  WinGo {m}
                </span>
                {isBest && (
                  <Award className="h-3.5 w-3.5 text-blue-600" aria-label="Strongest live consensus" />
                )}
              </div>
              <span
                className={`font-mono-num text-[10px] font-bold uppercase tracking-wider ${
                  c.ok ? 'text-emerald-600' : 'text-slate-400'
                }`}
              >
                {connLabel}
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className={`font-mono-num text-lg font-extrabold leading-none ${verdictColor}`}>
                {verdictLabel}
              </span>
              {ownTwo.length > 0 ? (
                <div className="flex items-center gap-1">
                  {ownTwo.map((n, idx) => (
                    <NumberBall
                      key={`${m}-${n}-${idx}`}
                      num={n}
                      sizeClass="h-6.5 w-6.5"
                      textClass="text-[11px]"
                    />
                  ))}
                </div>
              ) : (
                <span className="font-mono-num text-xs font-semibold text-slate-400">—</span>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between font-mono-num text-[10.5px] text-slate-500">
              <span>{s ? `${s.agree.toFixed(1)}% · G-${s.confidenceGrade ?? 'B'}` : '—'}</span>
              <span>{count} draws</span>
            </div>

            {/* Micro Consensus Strength Bar */}
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: s ? `${Math.min(100, s.agree)}%` : '0%' }}
              />
            </div>
          </button>
        );
      })}
    </section>
  );
};
