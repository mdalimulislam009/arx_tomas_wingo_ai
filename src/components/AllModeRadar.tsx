import React from 'react';
import { Award } from 'lucide-react';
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
  // Determine strongest non-SKIP consensus mode across live WinGo feeds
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
    <section
      aria-label="All-mode live radar"
      className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
    >
      {MODES.map((m) => {
        const s = allSignals[m];
        const c = allConn[m];
        const count = drawCounts[m];
        const isActive = m === activeMode;
        const isBest = m === bestMode && bestAgree >= 50;

        const verdictLabel = !s
          ? c.loading ? 'SYNCING' : 'WAITING'
          : s.skip
          ? 'SKIP'
          : s.size;

        const verdictColor = !s
          ? 'text-emerald-100/45'
          : s.skip
          ? 'text-amber-300'
          : s.size === 'BIG'
          ? 'text-emerald-300'
          : 'text-rose-300';

        const connLabel = c.ok ? 'LIVE' : c.cached ? 'CACHE' : c.loading ? 'SYNC' : 'OFF';

        return (
          <button
            key={m}
            type="button"
            onClick={() => onSelectMode(m)}
            className={`group flex flex-col justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all ${
              isActive
                ? 'border-emerald-400/55 bg-[#10211c] shadow-[0_0_24px_-12px_rgba(52,211,153,0.45)]'
                : isBest
                ? 'border-emerald-400/35 bg-[#0d1b17] hover:border-emerald-400/55'
                : 'border-emerald-300/10 bg-[#0c1613] hover:border-emerald-300/25 hover:bg-[#0f1c18]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-mono-num text-xs font-bold tracking-wider ${
                    isActive ? 'text-emerald-300' : 'text-emerald-50/90'
                  }`}
                >
                  WinGo {m}
                </span>
                {isBest && (
                  <Award
                    className="h-3.5 w-3.5 text-emerald-300"
                    aria-label="Strongest live consensus"
                  />
                )}
              </div>
              <span className="font-mono-num text-[10px] font-medium uppercase tracking-wider text-emerald-100/45">
                {connLabel}
              </span>
            </div>

            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className={`font-mono-num text-lg font-extrabold leading-none ${verdictColor}`}>
                {verdictLabel}
              </span>
              <span className="font-mono-num text-xs font-semibold text-emerald-100/80">
                {s ? `${s.agree.toFixed(1)}%` : '—'}
              </span>
            </div>

            <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-emerald-100/50 font-mono-num">
              <span>
                {s ? `${s.streak.side === 'BIG' ? 'B' : s.streak.side === 'SMALL' ? 'S' : '—'}×${s.streak.len} · L${s.level}` : '—'}
              </span>
              <span>{count} draws</span>
            </div>
          </button>
        );
      })}
    </section>
  );
};
