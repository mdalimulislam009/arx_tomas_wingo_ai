import React from 'react';
import { Calculator } from 'lucide-react';
import type { MuseSystemConfig, RiskConfig } from '../lib/types';

interface RiskCalculatorProps {
  config: RiskConfig;
  onChange: (next: RiskConfig) => void;
  currentLevel: number;
  sys: MuseSystemConfig;
}

export const RiskCalculator: React.FC<RiskCalculatorProps> = ({
  config,
  onChange,
  currentLevel,
  sys,
}) => {
  const mults = sys.level.multipliers.slice(0, 4);
  const gates = sys.level.gates.slice(0, 4);
  const totalDrawdownUnits = mults.reduce((sum, m) => sum + m, 0);
  const totalCapitalRequired = totalDrawdownUnits * config.baseUnit;
  const stopLossAmount = config.stopLossUnits * config.baseUnit;
  const targetProfitAmount = config.targetProfitUnits * config.baseUnit;

  let cumulative = 0;
  const rows = mults.map((m, i) => {
    const stake = m * config.baseUnit;
    cumulative += stake;
    return {
      level: i + 1,
      mult: m,
      gate: gates[i] ?? 54,
      stake,
      cumulative,
      estNetOnWin: stake * 0.96 - (cumulative - stake),
    };
  });

  return (
    <div className="rounded-2xl border border-emerald-300/12 bg-[#0c1613] p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-[#ecfdf5]">Bankroll & Level 1–4 Planner</h3>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-emerald-300/10 bg-[#060c0a] p-0.5">
          {(['৳', '₹', '$'] as const).map((cur) => (
            <button
              key={cur}
              onClick={() => onChange({ ...config, currency: cur })}
              className={`min-h-[28px] w-7 rounded text-xs font-bold transition-colors ${
                config.currency === cur ? 'bg-emerald-400 text-[#04140e]' : 'text-emerald-100/55 hover:text-[#ecfdf5]'
              }`}
            >
              {cur}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <label className="block">
          <span className="text-[11px] text-emerald-100/55">Base Unit</span>
          <input
            type="number"
            min={1}
            step={1}
            value={config.baseUnit}
            onChange={(e) =>
              onChange({ ...config, baseUnit: Math.max(1, parseFloat(e.target.value) || 1) })
            }
            className="mt-1 min-h-[38px] w-full rounded-lg border border-emerald-300/12 bg-[#060c0a] px-2.5 font-mono-num text-xs font-semibold text-[#ecfdf5] focus:border-emerald-400/60 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-emerald-100/55">Stop-Loss (u)</span>
          <input
            type="number"
            min={1}
            step={1}
            value={config.stopLossUnits}
            onChange={(e) =>
              onChange({ ...config, stopLossUnits: Math.max(1, parseFloat(e.target.value) || 1) })
            }
            className="mt-1 min-h-[38px] w-full rounded-lg border border-emerald-300/12 bg-[#060c0a] px-2.5 font-mono-num text-xs font-semibold text-rose-300 focus:border-emerald-400/60 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-emerald-100/55">Target (u)</span>
          <input
            type="number"
            min={1}
            step={1}
            value={config.targetProfitUnits}
            onChange={(e) =>
              onChange({ ...config, targetProfitUnits: Math.max(1, parseFloat(e.target.value) || 1) })
            }
            className="mt-1 min-h-[38px] w-full rounded-lg border border-emerald-300/12 bg-[#060c0a] px-2.5 font-mono-num text-xs font-semibold text-emerald-300 focus:border-emerald-400/60 focus:outline-none"
          />
        </label>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-emerald-300/10 bg-[#08110e]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-emerald-300/10 text-[11px] text-emerald-100/55">
              <th className="px-3 py-2 font-medium">Level</th>
              <th className="px-3 py-2 font-medium text-right">Stake</th>
              <th className="px-3 py-2 font-medium text-right">Total Risk</th>
              <th className="px-3 py-2 font-medium text-right">Gate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-emerald-300/[0.06] font-mono-num">
            {rows.map((r) => {
              const isCur = r.level === currentLevel;
              return (
                <tr key={r.level} className={isCur ? 'bg-emerald-400/10' : ''}>
                  <td className="px-3 py-2 font-semibold text-[#ecfdf5]">
                    L{r.level} <span className="text-emerald-100/40">×{r.mult}</span>
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-emerald-300">
                    {config.currency}
                    {r.stake.toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-right text-emerald-100/75">
                    {config.currency}
                    {r.cumulative.toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-right text-emerald-100/50">≥{r.gate}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap justify-between gap-2 text-[11px] text-emerald-100/55 font-mono-num">
        <span>
          Reserve ({totalDrawdownUnits}u): <strong className="text-[#ecfdf5]">{config.currency}{totalCapitalRequired.toLocaleString()}</strong>
        </span>
        <span>
          SL: <strong className="text-rose-400">{config.currency}{stopLossAmount.toLocaleString()}</strong> · TP: <strong className="text-emerald-300">{config.currency}{targetProfitAmount.toLocaleString()}</strong>
        </span>
      </div>
    </div>
  );
};
