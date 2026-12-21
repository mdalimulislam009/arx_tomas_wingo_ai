import React, { useMemo, useState } from 'react';
import { Flame, Snowflake, TrendingUp, Activity, Layers } from 'lucide-react';
import { ballToneClass, computeAnalytics, isBig, streakInfo } from '../lib/engine';
import type { Mode } from '../lib/types';

interface AnalyticsViewProps {
  dur: Mode;
  nums: number[]; // oldest -> newest
  manualActive: boolean;
}

type WindowOpt = 30 | 60 | 120 | 0; // 0 = all loaded

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ dur, nums, manualActive }) => {
  const [win, setWin] = useState<WindowOpt>(60);
  const [roadTab, setRoadTab] = useState<'bigroad' | 'bead'>('bigroad');

  const sliced = useMemo(() => {
    if (win === 0 || nums.length <= win) return nums;
    return nums.slice(-win);
  }, [nums, win]);

  const stats = useMemo(() => computeAnalytics(sliced), [sliced]);
  const fullStreak = useMemo(() => streakInfo(nums), [nums]);
  const last10 = useMemo(() => nums.slice(-10).reverse(), [nums]);
  const last30 = useMemo(() => nums.slice(-30), [nums]);

  // Build 6-row bead plate columns (oldest -> newest, column-major)
  const beadCols = useMemo(() => {
    const recent = nums.slice(-72);
    const cols: number[][] = [];
    for (let i = 0; i < recent.length; i += 6) {
      cols.push(recent.slice(i, i + 6));
    }
    return cols;
  }, [nums]);

  const total = sliced.length || 1;
  const bigPct = (stats.bigCount / total) * 100;
  const smallPct = (stats.smallCount / total) * 100;
  const oddPct = (stats.oddCount / total) * 100;
  const evenPct = (stats.evenCount / total) * 100;
  const maxDigitCount = Math.max(1, ...stats.digits.map((d) => d.count));

  if (nums.length < 5) {
    return (
      <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-8 text-center">
        <Activity className="mx-auto mb-3 h-8 w-8 text-emerald-400/75" />
        <h3 className="text-base font-semibold text-[#ecfdf5]">Insufficient draw data</h3>
        <p className="mt-1 text-sm text-emerald-100/55">
          Wait for live WinGo {dur} history to sync, or load at least 20 numbers via Manual Mode in the System tab.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Window Selector */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-300">
            WinGo {dur} {manualActive ? '· Manual Dataset' : '· Live Analytics'}
          </p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-[#ecfdf5]">
            Pattern Matrix & Digit Distribution
          </h2>
          <p className="mt-0.5 text-xs text-emerald-100/55">
            Analyzing {sliced.length} of {nums.length} loaded draws · Longest run: BIG ×{stats.longestBigStreak} / SMALL ×{stats.longestSmallStreak}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-emerald-300/12 bg-[#0c1613] p-1">
          {([30, 60, 120, 0] as WindowOpt[]).map((opt) => (
            <button
              key={opt}
              onClick={() => setWin(opt)}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                win === opt
                  ? 'bg-emerald-400 text-[#04140e]'
                  : 'text-emerald-100/55 hover:text-[#ecfdf5]'
              }`}
            >
              {opt === 0 ? `All (${nums.length})` : `Last ${opt}`}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-4">
          <div className="text-xs text-emerald-100/55">Current Streak</div>
          <div className={`mt-1 font-mono-num text-xl font-bold ${fullStreak.side === 'BIG' ? 'text-emerald-300' : fullStreak.side === 'SMALL' ? 'text-rose-400' : 'text-emerald-100/70'}`}>
            {fullStreak.side} ×{fullStreak.len}
          </div>
          <div className="mt-1 text-xs text-emerald-100/45">
            {fullStreak.len >= 6 ? 'Dragon stretch active' : fullStreak.len >= 4 ? 'Extended run' : 'Normal volatility'}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-4">
          <div className="text-xs text-emerald-100/55">Chop / Flip Rate</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-emerald-300">
            {stats.chopRate.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-emerald-100/45">
            {stats.chopRate >= 56 ? 'Ping-pong tendency' : stats.chopRate <= 44 ? 'Streaky regime' : 'Balanced alternation'}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-4">
          <div className="text-xs text-emerald-100/55">Violet Frequency (0 & 5)</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-purple-300">
            {stats.violetCount} <span className="text-xs font-normal text-emerald-100/50">({((stats.violetCount / total) * 100).toFixed(1)}%)</span>
          </div>
          <div className="mt-1 text-xs text-emerald-100/45">Theoretical baseline 20.0%</div>
        </div>

        <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-4">
          <div className="text-xs text-emerald-100/55">Big / Small Split</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[#ecfdf5]">
            <span className="text-emerald-300">{bigPct.toFixed(0)}</span>
            <span className="mx-1 text-emerald-100/30">/</span>
            <span className="text-rose-400">{smallPct.toFixed(0)}</span>
          </div>
          <div className="mt-1 text-xs text-emerald-100/45">
            {stats.bigCount} BIG · {stats.smallCount} SMALL
          </div>
        </div>
      </div>

      {/* Interactive Road Map: Big Road & Bead Plate */}
      <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-[#ecfdf5]">
              {roadTab === 'bigroad' ? 'Big Road Streak Matrix' : 'Bead Plate Draw Grid'}
            </h3>
            <span className="text-xs text-emerald-100/45">
              · {roadTab === 'bigroad' ? 'Grouped consecutive BIG/SMALL columns' : 'Last 72 draws (oldest → newest)'}
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-emerald-300/10 bg-[#060c0a] p-1">
            <button
              onClick={() => setRoadTab('bigroad')}
              className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                roadTab === 'bigroad' ? 'bg-emerald-400/20 text-emerald-200' : 'text-emerald-100/55 hover:text-[#ecfdf5]'
              }`}
            >
              Big Road
            </button>
            <button
              onClick={() => setRoadTab('bead')}
              className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                roadTab === 'bead' ? 'bg-emerald-400/20 text-emerald-200' : 'text-emerald-100/55 hover:text-[#ecfdf5]'
              }`}
            >
              Bead Plate
            </button>
          </div>
        </div>

        <div className="thin-scroll overflow-x-auto pb-2">
          {roadTab === 'bigroad' ? (
            <div className="flex min-w-max gap-1.5 rounded-lg border border-emerald-300/10 bg-[#08110e] p-3">
              {stats.bigRoadCols.map((col, ci) => (
                <div key={ci} className="flex flex-col gap-1.5 w-7 shrink-0">
                  {col.slice(0, 8).map((cell, ri) => (
                    <div
                      key={ri}
                      title={`${cell.side === 'B' ? 'BIG' : 'SMALL'} (${cell.num})`}
                      className={`flex h-7 w-7 items-center justify-center rounded-full border-2 font-mono-num text-[11px] font-bold ${
                        cell.side === 'B'
                          ? 'border-emerald-400/90 bg-emerald-500/12 text-emerald-300'
                          : 'border-rose-400/90 bg-rose-500/12 text-rose-300'
                      }`}
                    >
                      {cell.num}
                    </div>
                  ))}
                  {col.length > 8 && (
                    <div className="text-center font-mono-num text-[10px] text-amber-300">
                      +{col.length - 8}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex min-w-max gap-1.5 rounded-lg border border-emerald-300/10 bg-[#08110e] p-3">
              {beadCols.map((col, ci) => (
                <div key={ci} className="flex flex-col gap-1.5 w-8 shrink-0">
                  {col.map((n, ri) => (
                    <div
                      key={ri}
                      title={`#${n} · ${isBig(n) ? 'BIG' : 'SMALL'} · ${n % 2 === 1 ? 'GREEN' : 'RED'}`}
                      className={`flex h-8 w-8 items-center justify-center rounded-full font-mono-num text-xs font-bold text-white shadow-inner ${ballToneClass(n)}`}
                    >
                      {n}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-emerald-100/55">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> BIG (5–9) / Odd (Green)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> SMALL (0–4) / Even (Red)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-purple-500" /> 0 Red/Violet · 5 Green/Violet
          </span>
        </div>
      </div>

      {/* Distribution Balance Bars */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-5">
          <div className="flex items-center justify-between text-xs text-emerald-100/55">
            <span className="font-semibold text-[#ecfdf5]">Size Distribution</span>
            <span className="font-mono-num">
              BIG {bigPct.toFixed(1)}% · SMALL {smallPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-emerald-300/10">
            <div
              className="h-full bg-emerald-400 transition-transform duration-300"
              style={{ width: `${bigPct}%` }}
            />
            <div
              className="h-full bg-rose-500 transition-transform duration-300"
              style={{ width: `${smallPct}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between font-mono-num text-xs text-emerald-100/45">
            <span>{stats.bigCount} draws (5–9)</span>
            <span>{stats.smallCount} draws (0–4)</span>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-5">
          <div className="flex items-center justify-between text-xs text-emerald-100/55">
            <span className="font-semibold text-[#ecfdf5]">Color / Parity Distribution</span>
            <span className="font-mono-num">
              GREEN {oddPct.toFixed(1)}% · RED {evenPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-emerald-300/10">
            <div
              className="h-full bg-emerald-400 transition-transform duration-300"
              style={{ width: `${oddPct}%` }}
            />
            <div
              className="h-full bg-rose-400 transition-transform duration-300"
              style={{ width: `${evenPct}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between font-mono-num text-xs text-emerald-100/45">
            <span>{stats.oddCount} odd draws</span>
            <span>{stats.evenCount} even draws</span>
          </div>
        </div>
      </div>

      {/* 0–9 Frequency & Due-Gap Heatmap */}
      <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-[#ecfdf5]">Digit 0–9 Frequency & Due-Gap Heatmap</h3>
          </div>
          <span className="text-xs text-emerald-100/50">Expected share per digit: 10.0%</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {stats.digits.map((d) => {
            const barH = Math.max(8, Math.round((d.count / maxDigitCount) * 100));
            return (
              <div
                key={d.n}
                className={`rounded-lg border p-3 transition-colors ${
                  d.hot
                    ? 'border-amber-400/35 bg-amber-500/[0.06]'
                    : d.cold
                    ? 'border-teal-400/30 bg-teal-400/[0.05]'
                    : 'border-emerald-300/10 bg-[#08110e]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full font-mono-num text-xs font-bold text-white ${ballToneClass(d.n)}`}
                  >
                    {d.n}
                  </span>
                  {d.hot ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400">
                      <Flame className="h-3 w-3" /> Hot
                    </span>
                  ) : d.cold ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-400">
                      <Snowflake className="h-3 w-3" /> Due
                    </span>
                  ) : (
                    <span className="font-mono-num text-[11px] text-slate-500">{isBig(d.n) ? 'B' : 'S'}</span>
                  )}
                </div>

                <div className="mt-3 flex items-baseline justify-between font-mono-num">
                  <span className="text-lg font-bold text-white">{d.count}</span>
                  <span className="text-xs text-slate-400">{d.pct.toFixed(1)}%</span>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/6">
                  <div
                    className={`h-full rounded-full ${isBig(d.n) ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${barH}%` }}
                  />
                </div>

                <div className="mt-2 flex items-center justify-between font-mono-num text-[11px] text-slate-500">
                  <span>Gap</span>
                  <span className={d.gap >= 15 ? 'font-semibold text-sky-300' : 'text-slate-300'}>
                    {d.gap} draws
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Last 10 + Last 30 Spark Chart */}
      <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-5">
        <h3 className="text-sm font-semibold text-[#ecfdf5]">Recent 10 Draws (Newest → Oldest)</h3>
        <div className="mt-3 flex flex-wrap gap-3">
          {last10.map((n, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className={`flex h-10 w-10 items-center justify-center rounded-full font-mono-num text-sm font-bold text-white ${ballToneClass(n)}`}>
                {n}
              </div>
              <span className={`font-mono-num text-[10px] font-semibold ${isBig(n) ? 'text-emerald-400' : 'text-rose-400'}`}>
                {isBig(n) ? 'BIG' : 'SML'}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-6 border-t border-white/6 pt-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Last 30 Value Magnitude Chart</span>
            <span className="font-mono-num">Oldest → Newest</span>
          </div>
          <div className="mt-3 flex h-20 items-end gap-1">
            {last30.map((n, i) => {
              const heightPct = 22 + n * 8.5;
              return (
                <div
                  key={i}
                  title={`Draw #${i + 1}: ${n} (${isBig(n) ? 'BIG' : 'SMALL'})`}
                  className={`flex-1 min-w-[4px] rounded-t-sm transition-opacity hover:opacity-80 ${
                    isBig(n) ? 'bg-gradient-to-t from-emerald-800 to-emerald-400' : 'bg-gradient-to-t from-rose-900 to-rose-400'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
