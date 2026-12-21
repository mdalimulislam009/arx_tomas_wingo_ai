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
    <div className="pro-card rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-blue-600" />
          <h3 className="text-sm font-semibold text-slate-900">Bankroll & Level 1–4 Planner</h3>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          {(['৳', '₹', '$'] as const).map((cur) => (
            <button
              key={cur}
              onClick={() => onChange({ ...config, currency: cur })}
              className={`min-h-[28px] w-7 rounded text-xs font-bold transition-colors ${
                config.currency === cur
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {cur}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <label className="block">
          <span className="text-[11px] font-medium text-slate-500">Base Unit</span>
          <input
            type="number"
            min={1}
            step={1}
            value={config.baseUnit}
            onChange={(e) =>
              onChange({ ...config, baseUnit: Math.max(1, parseFloat(e.target.value) || 1) })
            }
            className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono-num text-xs font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-medium text-slate-500">Stop-Loss (u)</span>
          <input
            type="number"
            min={1}
            step={1}
            value={config.stopLossUnits}
            onChange={(e) =>
              onChange({ ...config, stopLossUnits: Math.max(1, parseFloat(e.target.value) || 1) })
            }
            className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono-num text-xs font-semibold text-rose-600 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-medium text-slate-500">Target (u)</span>
          <input
            type="number"
            min={1}
            step={1}
            value={config.targetProfitUnits}
            onChange={(e) =>
              onChange({
                ...config,
                targetProfitUnits: Math.max(1, parseFloat(e.target.value) || 1),
              })
            }
            className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono-num text-xs font-semibold text-emerald-600 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </label>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-white text-[11px] text-slate-500">
              <th className="px-3 py-2 font-semibold">Level</th>
              <th className="px-3 py-2 text-right font-semibold">Stake</th>
              <th className="px-3 py-2 text-right font-semibold">Total Risk</th>
              <th className="px-3 py-2 text-right font-semibold">Gate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80 font-mono-num">
            {rows.map((r) => {
              const isCur = r.level === currentLevel;
              return (
                <tr key={r.level} className={isCur ? 'bg-blue-50' : ''}>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    L{r.level} <span className="text-slate-400">×{r.mult}</span>
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-blue-700">
                    {config.currency}
                    {r.stake.toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-700">
                    {config.currency}
                    {r.cumulative.toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-500">≥{r.gate}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap justify-between gap-2 font-mono-num text-[11px] text-slate-600">
        <span>
          Reserve ({totalDrawdownUnits}u):{' '}
          <strong className="text-slate-900">
            {config.currency}
            {totalCapitalRequired.toLocaleString()}
          </strong>
        </span>
        <span>
          SL:{' '}
          <strong className="text-rose-600">
            {config.currency}
            {stopLossAmount.toLocaleString()}
          </strong>{' '}
          · TP:{' '}
          <strong className="text-emerald-600">
            {config.currency}
            {targetProfitAmount.toLocaleString()}
          </strong>
        </span>
      </div>
    </div>
  );
};
