import React, { useState } from 'react';
import {
  RefreshCw,
  Database,
  SlidersHorizontal,
  RotateCcw,
  Save,
  Wifi,
  WifiOff,
  Keyboard,
} from 'lucide-react';
import { API_PATHS, WINGO_API_ENDPOINTS } from '../lib/api';
import { DEFAULT_MUSE_SYSTEM, MUSE_METHOD_LIST, cloneJson, fmtTime } from '../lib/engine';
import { NumberBall } from './NumberBall';
import {
  MODES,
  type FbSyncState,
  type MethodKey,
  type Mode,
  type ModeConnection,
  type MuseSystemConfig,
} from '../lib/types';

interface SystemViewProps {
  dur: Mode;
  connByMode: Record<Mode, ModeConnection>;
  drawCounts: Record<Mode, number>;
  lastIssues: Record<Mode, string | null>;
  fbState: FbSyncState;
  sys: MuseSystemConfig;
  onRetryAll: () => void;
  onTestMode: (m: Mode) => void;
  onUpdateSystem: (next: MuseSystemConfig) => void;
  onSaveSystemToFirebase: () => void;
  manualActive: boolean;
  onLoadManualDigits: (digits: number[]) => void;
  onExitManual: () => void;
  onPushManualDigit: (n: number) => void;
}

export const SystemView: React.FC<SystemViewProps> = ({
  dur,
  connByMode,
  drawCounts,
  lastIssues,
  fbState,
  sys,
  onRetryAll,
  onTestMode,
  onUpdateSystem,
  onSaveSystemToFirebase,
  manualActive,
  onLoadManualDigits,
  onExitManual,
  onPushManualDigit,
}) => {
  const [manualText, setManualText] = useState('');
  const [manualError, setManualError] = useState('');

  const curConn = connByMode[dur];

  const toggleMethod = (key: MethodKey) => {
    const next = cloneJson(sys);
    next.methods[key].enabled = !next.methods[key].enabled;
    const anyOn = MUSE_METHOD_LIST.some((m) => next.methods[m.key].enabled);
    if (!anyOn) return;
    next.updatedAt = Date.now();
    onUpdateSystem(next);
  };

  const setGate = (idx: number, val: number) => {
    const next = cloneJson(sys);
    next.level.gates[idx] = Math.max(45, Math.min(85, val));
    next.updatedAt = Date.now();
    onUpdateSystem(next);
  };

  const setMult = (idx: number, val: number) => {
    const next = cloneJson(sys);
    next.level.multipliers[idx] = Math.max(1, Math.min(32, val));
    next.updatedAt = Date.now();
    onUpdateSystem(next);
  };

  const resetDefaults = () => {
    const fresh = cloneJson(DEFAULT_MUSE_SYSTEM);
    fresh.updatedAt = Date.now();
    onUpdateSystem(fresh);
  };

  const handleLoadManual = () => {
    const digits = (manualText.match(/[0-9]/g) || []).map((d) => parseInt(d, 10));
    if (digits.length < 20) {
      setManualError(`Need at least 20 numbers (currently ${digits.length}).`);
      return;
    }
    setManualError('');
    onLoadManualDigits(digits);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Connectivity & Model Controls
          </p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">
            System Diagnostics & Engine Tuning
          </h2>
        </div>

        <button
          onClick={onRetryAll}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-4 w-4" />
          Reconnect All Modes
        </button>
      </div>

      {/* Mode Status Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map((m) => {
          const c = connByMode[m];
          return (
            <div key={m} className="pro-card rounded-2xl p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-sm font-bold text-slate-900">WinGo {m}</span>
                {c.ok ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <Wifi className="h-3.5 w-3.5" /> Live
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                    <WifiOff className="h-3.5 w-3.5" />{' '}
                    {c.loading ? 'Syncing' : c.cached ? 'Cached' : 'Offline'}
                  </span>
                )}
              </div>
              <div className="mt-3 space-y-1 font-mono-num text-xs text-slate-500">
                <div className="flex justify-between">
                  <span>Draws</span>
                  <span className="font-semibold text-slate-900">{drawCounts[m] || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span>Path</span>
                  <span className="text-slate-700">{c.path}</span>
                </div>
                <div className="flex justify-between">
                  <span>Last Sync</span>
                  <span>{c.lastSync ? fmtTime(c.lastSync) : '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Last Issue</span>
                  <span>{lastIssues[m] ? `…${String(lastIssues[m]).slice(-6)}` : '—'}</span>
                </div>
              </div>
              <div
                className="mt-2.5 truncate font-mono-num text-[10px] text-slate-400"
                title={WINGO_API_ENDPOINTS[m]}
              >
                {WINGO_API_ENDPOINTS[m].replace('https://', '')}
              </div>
              <button
                onClick={() => onTestMode(m)}
                className="mt-2.5 inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
              >
                <RefreshCw className={`h-3 w-3 ${c.loading ? 'animate-spin' : ''}`} />
                Test {m} API
              </button>
            </div>
          );
        })}
      </div>

      {/* Active Mode API Path Diagnostics + Firebase Sync */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="pro-card rounded-2xl p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900">
            API Path Diagnostics (WinGo {dur})
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Attempts: <span className="font-mono-num font-semibold text-slate-900">{curConn.attempts}</span>
            {curConn.failStreak > 0 && ` · Consecutive fails: ${curConn.failStreak}`}
          </p>
          <div className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50">
            {API_PATHS.map((p) => {
              const st = curConn.paths[p.name];
              return (
                <div key={p.name} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-slate-800">{p.name}</span>
                  <span
                    className={`truncate font-mono-num ${
                      st?.status === 'ok'
                        ? 'text-emerald-600'
                        : st?.status === 'bad'
                        ? 'text-rose-600'
                        : st?.status === 'try'
                        ? 'text-amber-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {st?.detail || 'Idle'}
                  </span>
                </div>
              );
            })}
          </div>
          {curConn.lastError && !curConn.ok && (
            <p className="mt-3 break-words text-xs text-rose-600">
              Last error: {curConn.lastError}
            </p>
          )}
        </div>

        {/* Firebase RTDB Panel */}
        <div className="pro-card rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-600" />
              <h3 className="text-sm font-semibold text-slate-900">Firebase RTDB Sync</h3>
            </div>
            <span
              className={`text-xs font-semibold ${
                fbState.status === 'connected'
                  ? 'text-emerald-600'
                  : fbState.status === 'syncing'
                  ? 'text-amber-600'
                  : 'text-rose-600'
              }`}
            >
              {fbState.status === 'connected'
                ? 'Connected'
                : fbState.status === 'syncing'
                ? 'Syncing'
                : 'Offline'}
            </span>
          </div>

          <div className="mt-4 space-y-2 text-xs text-slate-500">
            <div className="flex justify-between">
              <span>System Source</span>
              <span className="font-mono-num font-semibold capitalize text-slate-900">
                v{sys.version} · {fbState.systemSource}
              </span>
            </div>
            <div className="flex justify-between">
              <span>History Records</span>
              <span className="font-mono-num font-semibold text-slate-900">
                {fbState.historyCount}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Pending Queue</span>
              <span className="font-mono-num font-semibold text-slate-900">
                {fbState.queueLength}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Last Sync</span>
              <span className="font-mono-num font-semibold text-slate-900">
                {fbState.lastSync ? fmtTime(fbState.lastSync) : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Device ID</span>
              <span className="font-mono-num text-slate-700">{fbState.deviceId.slice(0, 14)}…</span>
            </div>
          </div>

          {fbState.lastError && (
            <p className="mt-2.5 break-words text-xs text-rose-600">{fbState.lastError}</p>
          )}

          <button
            onClick={onSaveSystemToFirebase}
            className="mt-4 inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            <Save className="h-3.5 w-3.5" />
            Save Active Parameters to Firebase
          </button>
        </div>
      </div>

      {/* Engine Tuning Studio */}
      <div className="pro-card rounded-2xl p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              ARX TOMAS AI Engine Tuning Studio
            </h3>
            <span className="font-mono-num text-[11px] font-semibold text-blue-600">
              · Own 2 Numbers
            </span>
          </div>
          <button
            onClick={resetDefaults}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          {/* Method Toggles */}
          <div>
            <div className="mb-2.5 text-xs font-semibold text-slate-700">
              Active Ensemble Methods
            </div>
            <div className="space-y-2">
              {MUSE_METHOD_LIST.map((m) => {
                const enabled = sys.methods[m.key].enabled;
                return (
                  <button
                    key={m.key}
                    onClick={() => toggleMethod(m.key)}
                    className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      enabled
                        ? 'border-blue-200 bg-blue-50/70'
                        : 'border-slate-200 bg-slate-50 opacity-60'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{m.name}</div>
                      <div className="text-[11px] text-slate-500">{m.descEn}</div>
                    </div>
                    <span
                      className={`font-mono-num text-[11px] font-bold ${
                        enabled ? 'text-blue-700' : 'text-slate-400'
                      }`}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Level Gates & Multipliers */}
          <div>
            <div className="mb-2.5 text-xs font-semibold text-slate-700">
              Level 1–4 Gates & Multipliers
            </div>
            <div className="space-y-2.5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[60px_1fr_1fr] items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                >
                  <span className="font-mono-num text-xs font-bold text-blue-700">
                    Level {idx + 1}
                  </span>
                  <label className="block">
                    <span className="text-[10px] font-medium text-slate-500">Gate (%)</span>
                    <input
                      type="number"
                      min={45}
                      max={85}
                      value={sys.level.gates[idx]}
                      onChange={(e) => setGate(idx, Number(e.target.value))}
                      className="mt-0.5 min-h-[32px] w-full rounded border border-slate-200 bg-white px-2 font-mono-num text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-medium text-slate-500">Unit (×)</span>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      value={sys.level.multipliers[idx]}
                      onChange={(e) => setMult(idx, Number(e.target.value))}
                      className="mt-0.5 min-h-[32px] w-full rounded border border-slate-200 bg-white px-2 font-mono-num text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </label>
                </div>
              ))}
            </div>

            {/* Max Consecutive Skip Cap */}
            <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">Max Consecutive SKIPs</span>
                <span className="font-mono-num text-[11px] font-semibold text-blue-700">
                  {sys.skip.maxConsecutiveSkips === 0
                    ? 'Always Predict'
                    : `Max ${sys.skip.maxConsecutiveSkips} in a row`}
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {[0, 1, 2].map((cap) => {
                  const active = (sys.skip.maxConsecutiveSkips ?? 1) === cap;
                  return (
                    <button
                      key={cap}
                      onClick={() => {
                        const next = cloneJson(sys);
                        next.skip.maxConsecutiveSkips = cap;
                        next.updatedAt = Date.now();
                        onUpdateSystem(next);
                      }}
                      className={`min-h-[34px] rounded-md border font-mono-num text-xs font-bold transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-700'
                      }`}
                    >
                      {cap === 0 ? '0 (No Skip)' : `${cap} Skip`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Manual Mode */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">Manual Input Mode</h3>
          </div>
          {manualActive && (
            <button
              onClick={onExitManual}
              className="min-h-[34px] rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              Exit Manual Mode
            </button>
          )}
        </div>

        <p className="mt-1.5 text-xs text-slate-500">
          Paste at least 20 recent draw digits (oldest → newest) to run predictions offline. Then tap digits below as new draws arrive.
        </p>

        <textarea
          value={manualText}
          onChange={(e) => setManualText(e.target.value)}
          placeholder="e.g. 3,7,1,9,4,6,2,8,5,0,3,7,9,1,4,6,8,2,5,7,3,9"
          className="mt-3 min-h-[76px] w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono-num text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
        />
        {manualError && <p className="mt-1.5 text-xs text-rose-600">{manualError}</p>}

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            onClick={handleLoadManual}
            className="min-h-[38px] rounded-lg bg-blue-600 px-4 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
          >
            Load Manual Dataset
          </button>
        </div>

        <div className="mt-4 border-t border-slate-200 pt-4">
          <div className="mb-2 text-xs text-slate-500">Tap new result digit to settle & advance:</div>
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
              <button
                key={d}
                onClick={() => onPushManualDigit(d)}
                aria-label={`Add draw digit ${d}`}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white p-0.5 shadow-xs transition-all hover:scale-105 hover:border-blue-400 hover:bg-blue-50 active:scale-95"
              >
                <NumberBall num={d} sizeClass="h-9 w-9" textClass="text-sm" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
