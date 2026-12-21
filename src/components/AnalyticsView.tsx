import React, { useMemo, useState } from 'react';
import { Flame, Snowflake, TrendingUp, Activity, Layers } from 'lucide-react';
import { computeAnalytics, isBig, streakInfo } from '../lib/engine';
import { NumberBall } from './NumberBall';
import type { Mode } from '../lib/types';

interface AnalyticsViewProps {
  dur: Mode;
  nums: number[]; // oldest -> newest
  manualActive: boolean;
}

type WindowOpt = 30 | 60 | 120 | 500 | 0; // 0 = all loaded

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ dur, nums, manualActive }) => {
  const [win, setWin] = useState<WindowOpt>(120);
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
      <div className="pro-card rounded-2xl p-8 text-center shadow-xs">
        <Activity className="mx-auto mb-3 h-8 w-8 text-blue-500" />
        <h3 className="text-base font-semibold text-slate-900">Insufficient draw data</h3>
        <p className="mt-1 text-sm text-slate-500">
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
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            WinGo {dur} {manualActive ? '· Manual Dataset' : '· Live Analytics'}
          </p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">
            Pattern Matrix & Digit Distribution
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Analyzing {sliced.length} of {nums.length} loaded draws · Longest run: BIG ×{stats.longestBigStreak} / SMALL ×{stats.longestSmallStreak}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
          {([30, 60, 120, 500, 0] as WindowOpt[]).map((opt) => (
            <button
              key={opt}
              onClick={() => setWin(opt)}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                win === opt
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              {opt === 0 ? `All (${nums.length})` : `Last ${opt}`}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="pro-card rounded-2xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Current Streak</div>
          <div
            className={`mt-1 font-mono-num text-xl font-bold ${
              fullStreak.side === 'BIG'
                ? 'text-emerald-600'
                : fullStreak.side === 'SMALL'
                ? 'text-rose-600'
                : 'text-slate-700'
            }`}
          >
            {fullStreak.side} ×{fullStreak.len}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {fullStreak.len >= 6
              ? 'Dragon stretch active'
              : fullStreak.len >= 4
              ? 'Extended run'
              : 'Normal volatility'}
          </div>
        </div>

        <div className="pro-card rounded-2xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Chop / Flip Rate</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-blue-700">
            {stats.chopRate.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.chopRate >= 56
              ? 'Ping-pong tendency'
              : stats.chopRate <= 44
              ? 'Streaky regime'
              : 'Balanced alternation'}
          </div>
        </div>

        <div className="pro-card rounded-2xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Violet Frequency (0 & 5)</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-violet-700">
            {stats.violetCount}{' '}
            <span className="text-xs font-normal text-slate-500">
              ({((stats.violetCount / total) * 100).toFixed(1)}%)
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Theoretical baseline 20.0%</div>
        </div>

        <div className="pro-card rounded-2xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Big / Small Split</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-slate-900">
            <span className="text-emerald-600">{bigPct.toFixed(0)}</span>
            <span className="mx-1 text-slate-300">/</span>
            <span className="text-rose-600">{smallPct.toFixed(0)}</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.bigCount} BIG · {stats.smallCount} SMALL
          </div>
        </div>
      </div>

      {/* Interactive Road Map: Big Road & Bead Plate */}
      <div className="pro-card rounded-2xl p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              {roadTab === 'bigroad' ? 'Big Road Streak Matrix' : 'Bead Plate Draw Grid'}
            </h3>
            <span className="text-xs text-slate-500">
              ·{' '}
              {roadTab === 'bigroad'
                ? 'Grouped consecutive BIG/SMALL columns'
                : 'Last 72 draws (oldest → newest)'}
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              onClick={() => setRoadTab('bigroad')}
              className={`min-h-[32px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                roadTab === 'bigroad'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Big Road
            </button>
            <button
              onClick={() => setRoadTab('bead')}
              className={`min-h-[32px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                roadTab === 'bead'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bead Plate
            </button>
          </div>
        </div>

        <div className="thin-scroll overflow-x-auto pb-2">
          {roadTab === 'bigroad' ? (
            <div className="flex min-w-max gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
              {stats.bigRoadCols.map((col, ci) => (
                <div key={ci} className="flex w-7 shrink-0 flex-col gap-1.5">
                  {col.slice(0, 8).map((cell, ri) => (
                    <div
                      key={ri}
                      title={`${cell.side === 'B' ? 'BIG' : 'SMALL'} (${cell.num})`}
                      className={`flex h-7 w-7 items-center justify-center rounded-full border-2 font-mono-num text-[11px] font-bold ${
                        cell.side === 'B'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                          : 'border-rose-500 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {cell.num}
                    </div>
                  ))}
                  {col.length > 8 && (
                    <div className="text-center font-mono-num text-[10px] font-semibold text-amber-700">
                      +{col.length - 8}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex min-w-max gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
              {beadCols.map((col, ci) => (
                <div key={ci} className="flex w-8 shrink-0 flex-col gap-1.5">
                  {col.map((n, ri) => (
                    <NumberBall
                      key={ri}
                      num={n}
                      sizeClass="h-8 w-8"
                      textClass="text-xs"
                      title={`#${n} · ${isBig(n) ? 'BIG' : 'SMALL'} · ${n % 2 === 1 ? 'GREEN' : 'RED'}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> BIG (5–9) / Odd (Green)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> SMALL (0–4) / Even (Red)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-500" /> 0 Red/Violet · 5 Green/Violet
          </span>
        </div>
      </div>

      {/* Distribution Balance Bars */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="pro-card rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-900">Size Distribution</span>
            <span className="font-mono-num">
              BIG {bigPct.toFixed(1)}% · SMALL {smallPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-emerald-500 transition-transform duration-300"
              style={{ width: `${bigPct}%` }}
            />
            <div
              className="h-full bg-rose-500 transition-transform duration-300"
              style={{ width: `${smallPct}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between font-mono-num text-xs text-slate-500">
            <span>{stats.bigCount} draws (5–9)</span>
            <span>{stats.smallCount} draws (0–4)</span>
          </div>
        </div>

        <div className="pro-card rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-900">Color / Parity Distribution</span>
            <span className="font-mono-num">
              GREEN {oddPct.toFixed(1)}% · RED {evenPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-emerald-500 transition-transform duration-300"
              style={{ width: `${oddPct}%` }}
            />
            <div
              className="h-full bg-rose-500 transition-transform duration-300"
              style={{ width: `${evenPct}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between font-mono-num text-xs text-slate-500">
            <span>{stats.oddCount} odd draws</span>
            <span>{stats.evenCount} even draws</span>
          </div>
        </div>
      </div>

      {/* 0–9 Frequency & Due-Gap Heatmap */}
      <div className="pro-card rounded-2xl p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Digit 0–9 Frequency & Due-Gap Heatmap
            </h3>
          </div>
          <span className="text-xs text-slate-500">Expected share per digit: 10.0%</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {stats.digits.map((d) => {
            const barH = Math.max(8, Math.round((d.count / maxDigitCount) * 100));
            return (
              <div
                key={d.n}
                className={`rounded-lg border p-3 transition-colors ${
                  d.hot
                    ? 'border-amber-300 bg-amber-50'
                    : d.cold
                    ? 'border-blue-200 bg-blue-50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <NumberBall num={d.n} sizeClass="h-8 w-8" textClass="text-xs" />
                  {d.hot ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                      <Flame className="h-3 w-3" /> Hot
                    </span>
                  ) : d.cold ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700">
                      <Snowflake className="h-3 w-3" /> Due
                    </span>
                  ) : (
                    <span className="font-mono-num text-[11px] font-semibold text-slate-500">
                      {isBig(d.n) ? 'B' : 'S'}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-baseline justify-between font-mono-num">
                  <span className="text-lg font-bold text-slate-900">{d.count}</span>
                  <span className="text-xs text-slate-500">{d.pct.toFixed(1)}%</span>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                  <div
                    className={`h-full rounded-full ${isBig(d.n) ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${barH}%` }}
                  />
                </div>

                <div className="mt-2 flex items-center justify-between font-mono-num text-[11px] text-slate-500">
                  <span>Gap</span>
                  <span className={d.gap >= 15 ? 'font-semibold text-blue-700' : 'text-slate-700'}>
                    {d.gap} draws
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Last 10 + Last 30 Spark Chart */}
      <div className="pro-card rounded-2xl p-5 shadow-xs">
        <h3 className="text-sm font-semibold text-slate-900">Recent 10 Draws (Newest → Oldest)</h3>
        <div className="mt-3 flex flex-wrap gap-3">
          {last10.map((n, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <NumberBall num={n} sizeClass="h-10 w-10" textClass="text-sm" />
              <span
                className={`font-mono-num text-[10px] font-bold ${
                  isBig(n) ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {isBig(n) ? 'BIG' : 'SML'}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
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
                    isBig(n)
                      ? 'bg-gradient-to-t from-emerald-600 to-emerald-400'
                      : 'bg-gradient-to-t from-rose-600 to-rose-400'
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
