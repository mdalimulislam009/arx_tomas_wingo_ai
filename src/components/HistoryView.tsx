import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  MinusCircle,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { exportHistoryToCsv } from '../lib/assistant';
import { fmtTime, shortIssue } from '../lib/engine';
import { NumberBall } from './NumberBall';
import { issueCmp } from '../lib/firebase';
import { MODES, type Mode, type SignalHistoryRecord } from '../lib/types';

interface HistoryViewProps {
  signalHistory: Record<string, Record<string, SignalHistoryRecord>>;
  historyRev?: number;
  currentDur: Mode;
  onNotify: (msg: string, kind: 'info' | 'win' | 'loss' | 'warn') => void;
  onClearHistory: (scope: 'ALL' | Mode) => void;
  onDeleteHistoryItem: (mode: Mode, issue: string) => void;
  onRemoveHistoryByStatus: (scope: 'ALL' | Mode, status: 'ALL' | 'WIN' | 'LOSS' | 'PENDING' | 'SKIP') => void;
  onResetHistoryStats: (scope: 'ALL' | Mode) => void;
}

type StatusFilter = 'ALL' | 'WIN' | 'LOSS' | 'NUM_HIT' | 'PENDING';

function isNumberHit(r: SignalHistoryRecord): boolean {
  if (r.actualNum === undefined || r.actualNum === null) return false;
  const ownTwo = (r.numbers ?? []).slice(0, 2);
  return ownTwo.includes(r.actualNum);
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  signalHistory,
  historyRev = 0,
  currentDur,
  onNotify,
  onClearHistory,
  onDeleteHistoryItem,
  onRemoveHistoryByStatus,
  onResetHistoryStats,
}) => {
  const [modeFilter, setModeFilter] = useState<'ALL' | Mode>(currentDur);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(40);
  const [manageOpen, setManageOpen] = useState(false);
  const [manageScope, setManageScope] = useState<'ALL' | Mode>('ALL');
  const [confirmClear, setConfirmClear] = useState<'ALL' | Mode | null>(null);

  const allRecords = useMemo(() => {
    const out: SignalHistoryRecord[] = [];
    for (const m of MODES) {
      const box = signalHistory[m];
      if (!box) continue;
      for (const issue of Object.keys(box)) {
        const rec = box[issue];
        if (rec && rec.prediction) {
          out.push({ ...rec, mode: rec.mode || m, issue: String(rec.issue || issue) });
        }
      }
    }
    out.sort((a, b) => {
      const tDiff = (b.createdAt || 0) - (a.createdAt || 0);
      if (tDiff !== 0) return tDiff;
      return issueCmp(b.issue, a.issue);
    });
    return out;
  }, [signalHistory, historyRev]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRecords.filter((r) => {
      if (modeFilter !== 'ALL' && r.mode !== modeFilter) return false;
      const res = r.result || 'PENDING';
      if (statusFilter === 'WIN' && res !== 'WIN') return false;
      if (statusFilter === 'LOSS' && res !== 'LOSS') return false;
      if (statusFilter === 'NUM_HIT' && !isNumberHit(r)) return false;
      if (statusFilter === 'PENDING' && res !== 'PENDING') return false;
      if (q) {
        const ownTwo = (r.numbers ?? []).slice(0, 2).join(' ');
        const hay = `${r.issue} ${r.mode} ${r.prediction} ${r.color ?? ''} ${ownTwo} ${res}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRecords, modeFilter, statusFilter, search]);

  const summary = useMemo(() => {
    let wins = 0;
    let losses = 0;
    let skips = 0;
    let pending = 0;
    let settledWithActual = 0;
    let numHits = 0;
    filtered.forEach((r) => {
      const res = r.result || 'PENDING';
      if (res === 'WIN') wins++;
      else if (res === 'LOSS') losses++;
      else if (res === 'PENDING') pending++;
      else skips++;
      if (r.actualNum !== undefined && (r.numbers ?? []).length > 0) {
        settledWithActual++;
        if (isNumberHit(r)) numHits++;
      }
    });
    const issued = wins + losses;

    // Compute current W/L streak from newest settled issued signals
    let streakType: 'WIN' | 'LOSS' | null = null;
    let streakLen = 0;
    for (const r of filtered) {
      if (r.result !== 'WIN' && r.result !== 'LOSS') continue;
      if (!streakType) {
        streakType = r.result;
        streakLen = 1;
      } else if (r.result === streakType) {
        streakLen++;
      } else {
        break;
      }
    }

    const recentForm = filtered
      .filter((r) => r.result && r.result !== 'PENDING')
      .slice(0, 20)
      .reverse();

    return {
      wins,
      losses,
      skips,
      pending,
      acc: issued ? (wins / issued) * 100 : null,
      numHits,
      settledWithActual,
      numHitRate: settledWithActual ? (numHits / settledWithActual) * 100 : null,
      streakType,
      streakLen,
      recentForm,
    };
  }, [filtered]);

  const scopeCounts = useMemo(() => {
    let win = 0;
    let loss = 0;
    let pending = 0;
    let skips = 0;
    let total = 0;
    allRecords.forEach((r) => {
      if (manageScope !== 'ALL' && r.mode !== manageScope) return;
      total++;
      const res = r.result || 'PENDING';
      if (res === 'WIN') win++;
      else if (res === 'LOSS') loss++;
      else if (res === 'PENDING') pending++;
      else skips++;
    });
    return { win, loss, pending, skips, total };
  }, [allRecords, manageScope]);

  const handleExport = () => {
    if (!filtered.length) {
      onNotify('No records to export', 'warn');
      return;
    }
    exportHistoryToCsv(filtered);
    onNotify(`Exported ${filtered.length} rows to CSV`, 'win');
  };

  const handleCopyReport = () => {
    const accText = summary.acc !== null ? `${summary.acc.toFixed(1)}%` : '—';
    const numText = summary.numHitRate !== null ? `${summary.numHitRate.toFixed(1)}%` : '—';
    const latest = filtered
      .slice(0, 8)
      .map((r) => {
        const ownTwo = (r.numbers ?? []).slice(0, 2).join('/');
        return `${r.mode} ${shortIssue(r.issue)} · ${r.prediction} [${ownTwo}] → ${r.actualNum ?? '—'} (${r.result || 'PENDING'})`;
      })
      .join('\n');
    const reportLines = [
      `ARX TOMAS AI — Signal Ledger Summary (${modeFilter})`,
      `Win Rate: ${accText} · W/L: ${summary.wins}/${summary.losses}`,
      `Own 2-Number Hit Rate: ${numText} (${summary.numHits}/${summary.settledWithActual})`,
      summary.skips > 0
        ? `Pending: ${summary.pending} · Legacy Skips: ${summary.skips}`
        : `Pending: ${summary.pending}`,
      '──────────────────',
      latest || 'No recent records',
    ];
    const report = reportLines.join('\n');

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(report).then(
        () => onNotify('Ledger summary copied', 'win'),
        () => onNotify('Copy failed', 'loss')
      );
    } else {
      onNotify('Clipboard unavailable', 'warn');
    }
  };

  const shown = filtered.slice(0, visibleCount);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-600">ARX TOMAS AI · Verified Ledger</p>
          <h2 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900">
            Premium Signal History
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {allRecords.length} locked predictions · BIG/SMALL + exact Own 2-Number hit tracking
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyReport}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Report
          </button>
          <button
            onClick={handleExport}
            className="pro-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Export CSV ({filtered.length})
          </button>
          <button
            onClick={() => {
              setManageOpen((v) => !v);
              setConfirmClear(null);
            }}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0 ${
              manageOpen
                ? 'border-rose-300 bg-rose-600 text-white'
                : 'border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 hover:bg-rose-100'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove / Status
          </button>
        </div>
      </div>

      {/* Inline Status & Record Removal Manager (no window.confirm) */}
      {manageOpen && (
        <div className="pro-card rounded-2xl border-rose-200 bg-rose-50/50 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-200/70 pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-900">
                History & Status Removal
              </span>
              <div className="inline-flex items-center gap-1 rounded-lg border border-rose-200/80 bg-white p-0.5">
                {(['ALL', ...MODES] as Array<'ALL' | Mode>).map((sc) => (
                  <button
                    key={`scope-${sc}`}
                    type="button"
                    onClick={() => {
                      setManageScope(sc);
                      setConfirmClear(null);
                    }}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                      manageScope === sc
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-600 hover:bg-rose-50 hover:text-rose-700'
                    }`}
                  >
                    {sc === 'ALL' ? `All Modes (${allRecords.length})` : sc}
                  </button>
                ))}
              </div>
              <span className="font-mono-num text-[11px] text-slate-500">
                {scopeCounts.total} in scope
              </span>
            </div>
            <button
              onClick={() => {
                setManageOpen(false);
                setConfirmClear(null);
              }}
              aria-label="Close removal manager"
              className="rounded-md p-1 text-slate-500 hover:bg-white hover:text-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onRemoveHistoryByStatus(manageScope, 'PENDING');
                setExpandedKey(null);
              }}
              disabled={scopeCounts.pending === 0}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:border-rose-300 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              Remove Pending ({scopeCounts.pending})
            </button>

            <button
              type="button"
              onClick={() => {
                onRemoveHistoryByStatus(manageScope, 'LOSS');
                setExpandedKey(null);
              }}
              disabled={scopeCounts.loss === 0}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <XCircle className="h-3.5 w-3.5" />
              Remove LOSS ({scopeCounts.loss})
            </button>

            <button
              type="button"
              onClick={() => {
                onRemoveHistoryByStatus(manageScope, 'WIN');
                setExpandedKey(null);
              }}
              disabled={scopeCounts.win === 0}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 font-semibold text-emerald-700 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Remove WIN ({scopeCounts.win})
            </button>

            {scopeCounts.skips > 0 && (
              <button
                type="button"
                onClick={() => {
                  onRemoveHistoryByStatus(manageScope, 'SKIP');
                  setExpandedKey(null);
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 font-semibold text-amber-700 hover:bg-amber-50"
              >
                <MinusCircle className="h-3.5 w-3.5" />
                Remove Legacy SKIP ({scopeCounts.skips})
              </button>
            )}

            <button
              type="button"
              onClick={() => onResetHistoryStats(manageScope)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 font-semibold text-blue-700 hover:bg-blue-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset W/L Counters
            </button>

            {confirmClear === null ? (
              <button
                type="button"
                onClick={() => setConfirmClear(manageScope)}
                disabled={manageScope === 'ALL' ? allRecords.length === 0 : scopeCounts.total === 0}
                className="ml-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 font-bold text-white shadow-xs hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {manageScope === 'ALL' ? 'Clear All History & Statuses' : `Clear ${manageScope} History`}
              </button>
            ) : (
              <div className="ml-auto flex flex-wrap items-center gap-1.5">
                {confirmClear !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => {
                      setManageScope('ALL');
                      setConfirmClear('ALL');
                    }}
                    className="min-h-[34px] rounded-lg border border-rose-200 bg-white px-2.5 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Switch to All Modes
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory(confirmClear);
                    setConfirmClear(null);
                    setExpandedKey(null);
                    setVisibleCount(40);
                    setManageOpen(false);
                  }}
                  className="min-h-[34px] rounded-lg bg-rose-700 px-3 font-bold text-white shadow-xs hover:bg-rose-800"
                >
                  Confirm Clear {confirmClear === 'ALL' ? 'All' : confirmClear}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(null)}
                  className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Premium KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="pro-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Issued Win Rate</span>
            <span className="font-mono-num text-[11px] font-semibold text-blue-600">
              {summary.streakLen > 0 ? `${summary.streakType === 'WIN' ? 'W' : 'L'}×${summary.streakLen}` : '—'}
            </span>
          </div>
          <div className="mt-1.5 font-mono-num text-2xl font-extrabold text-blue-700">
            {summary.acc !== null ? `${summary.acc.toFixed(1)}%` : '—'}
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-500"
              style={{ width: `${summary.acc !== null ? Math.min(100, summary.acc) : 0}%` }}
            />
          </div>
        </div>

        <div className="pro-card rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500">Wins / Losses</div>
          <div className="mt-1.5 font-mono-num text-2xl font-extrabold">
            <span className="text-emerald-600">{summary.wins}</span>
            <span className="mx-1.5 text-slate-300">/</span>
            <span className="text-rose-600">{summary.losses}</span>
          </div>
          <p className="mt-2 font-mono-num text-[11px] text-slate-500">
            Total issued: {summary.wins + summary.losses} signals
          </p>
        </div>

        <div className="pro-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Own 2-Number Hits</span>
            <Target className="h-3.5 w-3.5 text-blue-600" />
          </div>
          <div className="mt-1.5 font-mono-num text-2xl font-extrabold text-slate-900">
            {summary.numHitRate !== null ? `${summary.numHitRate.toFixed(1)}%` : '—'}
          </div>
          <p className="mt-2 font-mono-num text-[11px] text-slate-500">
            {summary.numHits} exact hit(s) / {summary.settledWithActual} settled
          </p>
        </div>

        <div className="pro-card rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500">Settled / Pending</div>
          <div className="mt-1.5 font-mono-num text-2xl font-extrabold">
            <span className="text-blue-700">{summary.wins + summary.losses}</span>
            <span className="mx-1.5 text-slate-300">/</span>
            <span className="text-slate-600">{summary.pending}</span>
          </div>
          <p className="mt-2 font-mono-num text-[11px] text-slate-500">
            {summary.skips > 0
              ? `Zero-Skip active (${summary.skips} legacy skips)`
              : 'Zero-Skip Continuous Engine'}
          </p>
        </div>
      </div>

      {/* Recent 20 Form Strip */}
      {summary.recentForm.length > 0 && (
        <div className="pro-card rounded-2xl px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              Recent Form (Last {summary.recentForm.length} Settled)
            </span>
            <span className="font-mono-num text-[11px] text-slate-400">Oldest → Newest</span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {summary.recentForm.map((r) => {
              const isWin = r.result === 'WIN';
              const isLoss = r.result === 'LOSS';
              const hitNum = isNumberHit(r);
              return (
                <div
                  key={`form-${r.mode}-${r.issue}`}
                  title={`${r.mode} ${shortIssue(r.issue)} · ${r.prediction} [${(r.numbers ?? []).slice(0, 2).join(',')}] → ${r.actualNum ?? '—'} (${r.result}${hitNum ? ' ★ NUM HIT' : ''})`}
                  className={`relative flex h-7 w-7 items-center justify-center rounded-lg font-mono-num text-[11px] font-bold transition-transform hover:scale-110 ${
                    isWin
                      ? 'bg-emerald-600 text-white'
                      : isLoss
                      ? 'bg-rose-600 text-white'
                      : 'bg-amber-100 text-amber-800 border border-amber-300'
                  }`}
                >
                  {isWin ? 'W' : isLoss ? 'L' : 'S'}
                  {hitNum && (
                    <span
                      className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-blue-600 ring-2 ring-white"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="pro-card flex flex-wrap items-center gap-3 rounded-2xl p-3">
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {(['ALL', ...MODES] as Array<'ALL' | Mode>).map((m) => (
            <button
              key={m}
              onClick={() => {
                setModeFilter(m);
                setVisibleCount(40);
              }}
              className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                modeFilter === m
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="thin-scroll flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-1">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'WIN', label: 'WIN' },
              { id: 'LOSS', label: 'LOSS' },
              { id: 'NUM_HIT', label: '2-Num Hit' },
              { id: 'PENDING', label: 'Pending' },
            ] as Array<{ id: StatusFilter; label: string }>
          ).map((st) => (
            <button
              key={st.id}
              onClick={() => {
                setStatusFilter(st.id);
                setVisibleCount(40);
              }}
              className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === st.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search issue, BIG/SMALL, digit..."
            className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Ledger Table / Cards */}
      <div className="overflow-hidden pro-card rounded-2xl">
        {shown.length === 0 ? (
          <div className="p-12 text-center">
            <Sparkles className="mx-auto mb-2.5 h-7 w-7 text-blue-500/70" />
            <p className="text-sm font-semibold text-slate-800">No matching signals found</p>
            <p className="mt-1 text-xs text-slate-500">
              Signals automatically lock and archive here once live draws arrive and settle.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Premium Table */}
            <div className="thin-scroll hidden overflow-x-auto md:block">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3 font-semibold">Mode / Period</th>
                    <th className="px-4 py-3 font-semibold">Prediction</th>
                    <th className="px-4 py-3 font-semibold">Own 2 Numbers</th>
                    <th className="px-4 py-3 font-semibold text-right">Agreement</th>
                    <th className="px-4 py-3 font-semibold text-right">Level</th>
                    <th className="px-4 py-3 font-semibold">Actual</th>
                    <th className="px-4 py-3 font-semibold">Result</th>
                    <th className="px-4 py-3 font-semibold text-right">Time</th>
                    <th className="w-20 px-3 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shown.map((r) => {
                    const key = `${r.mode}-${r.issue}`;
                    const res = r.result || 'PENDING';
                    const ownTwo = (r.numbers ?? []).slice(0, 2);
                    const hitNum = isNumberHit(r);
                    const isOpen = expandedKey === key;

                    return (
                      <React.Fragment key={key}>
                        <tr
                          onClick={() => setExpandedKey(isOpen ? null : key)}
                          className={`cursor-pointer transition-colors ${
                            isOpen ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-4 py-3 font-mono-num">
                            <span className="font-bold text-slate-900">{r.mode}</span>
                            <span className="mx-1.5 text-slate-300">·</span>
                            <span className="text-slate-600">{shortIssue(r.issue)}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`font-extrabold ${
                                r.prediction === 'BIG' ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {r.prediction}
                            </span>
                            {r.skip && (
                              <span className="ml-1.5 font-mono-num text-[10px] font-bold text-amber-600">
                                (SKIP)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              {ownTwo.length ? (
                                ownTwo.map((n, idx) => {
                                  const matched = r.actualNum === n;
                                  return (
                                    <NumberBall
                                      key={`${key}-num-${idx}`}
                                      num={n}
                                      sizeClass="h-7 w-7"
                                      textClass="text-[11px]"
                                      className={
                                        matched ? 'ring-2 ring-blue-600 ring-offset-1 ring-offset-white' : ''
                                      }
                                    />
                                  );
                                })
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                              {hitNum && (
                                <span className="ml-1 font-mono-num text-[10px] font-bold text-blue-700">
                                  HIT
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num">
                            {r.agreement !== null && r.agreement !== undefined ? (
                              <div className="inline-flex flex-col items-end gap-1">
                                <span className="font-semibold text-slate-800">
                                  {Number(r.agreement).toFixed(1)}%
                                </span>
                                <div className="h-1 w-14 overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className="h-full rounded-full bg-blue-600"
                                    style={{ width: `${Math.min(100, Number(r.agreement))}%` }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num font-medium text-slate-700">
                            L{r.level || 1} ×{r.mult || 1}
                          </td>
                          <td className="px-4 py-3">
                            {r.actualNum !== undefined ? (
                              <div className="inline-flex items-center gap-2 font-mono-num">
                                <NumberBall
                                  num={r.actualNum}
                                  sizeClass="h-7 w-7"
                                  textClass="text-[11px]"
                                />
                                <span
                                  className={`font-semibold ${
                                    r.actualSize === 'BIG' ? 'text-emerald-600' : 'text-rose-600'
                                  }`}
                                >
                                  {r.actualSize}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {res === 'WIN' ? (
                              <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" /> WIN
                              </span>
                            ) : res === 'LOSS' ? (
                              <span className="inline-flex items-center gap-1 font-bold text-rose-600">
                                <XCircle className="h-3.5 w-3.5" /> LOSS
                              </span>
                            ) : res === 'PENDING' ? (
                              <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                                <Clock className="h-3.5 w-3.5" /> Pending
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                                <MinusCircle className="h-3.5 w-3.5" /> {res}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-slate-500">
                            {r.createdAt ? fmtTime(r.createdAt) : '—'}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteHistoryItem(r.mode, r.issue);
                                }}
                                title="Remove this prediction record"
                                aria-label={`Remove ${r.mode} ${shortIssue(r.issue)}`}
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                              <span className="text-slate-400">
                                {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              </span>
                            </div>
                          </td>
                        </tr>

                        {isOpen && (
                          <tr className="bg-blue-50/40">
                            <td colSpan={9} className="px-5 py-3.5">
                              <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                                <div>
                                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                    Full Period ID
                                  </div>
                                  <div className="mt-0.5 font-mono-num font-semibold text-slate-800 break-all">
                                    {r.issue}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                    Gate & Color Lean
                                  </div>
                                  <div className="mt-0.5 font-mono-num font-semibold text-slate-800">
                                    Gate ≥{r.gate ?? '—'}% · {r.color ?? '—'}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                    Own 2-Number Check
                                  </div>
                                  <div className="mt-0.5 font-mono-num font-semibold text-slate-800">
                                    {r.actualNum === undefined
                                      ? `Pending (${ownTwo.join(', ')})`
                                      : hitNum
                                      ? `Exact Match (${r.actualNum})`
                                      : `No match (${ownTwo.join(', ')} vs ${r.actualNum})`}
                                  </div>
                                </div>
                                <div className="flex items-end justify-between gap-2">
                                  <div>
                                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                      Settled At
                                    </div>
                                    <div className="mt-0.5 font-mono-num font-semibold text-slate-800">
                                      {r.settledAt ? fmtTime(r.settledAt) : 'Awaiting draw'}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setExpandedKey(null);
                                      onDeleteHistoryItem(r.mode, r.issue);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    Remove
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Ledger Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {shown.map((r) => {
                const key = `m-${r.mode}-${r.issue}`;
                const res = r.result || 'PENDING';
                const ownTwo = (r.numbers ?? []).slice(0, 2);
                const hitNum = isNumberHit(r);
                return (
                  <div key={key} className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-mono-num text-xs">
                        <span className="font-bold text-slate-900">{r.mode}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="text-slate-600">{shortIssue(r.issue)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold ${
                            res === 'WIN'
                              ? 'text-emerald-600'
                              : res === 'LOSS'
                              ? 'text-rose-600'
                              : res === 'PENDING'
                              ? 'text-slate-500'
                              : 'text-amber-600'
                          }`}
                        >
                          {res}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteHistoryItem(r.mode, r.issue)}
                          aria-label={`Remove ${r.mode} ${shortIssue(r.issue)}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`font-mono-num text-base font-extrabold ${
                            r.prediction === 'BIG' ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {r.prediction}
                        </span>
                        <div className="flex items-center gap-1">
                          {ownTwo.map((n, idx) => (
                            <NumberBall
                              key={`${key}-${idx}`}
                              num={n}
                              sizeClass="h-6.5 w-6.5"
                              textClass="text-[11px]"
                              className={
                                r.actualNum === n ? 'ring-2 ring-blue-600 ring-offset-1' : ''
                              }
                            />
                          ))}
                        </div>
                        {hitNum && (
                          <span className="font-mono-num text-[10px] font-bold text-blue-700">HIT</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 font-mono-num text-xs">
                        {r.actualNum !== undefined ? (
                          <NumberBall
                            num={r.actualNum}
                            sizeClass="h-6.5 w-6.5"
                            textClass="text-[11px]"
                          />
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                        <span className="text-slate-500">L{r.level || 1}</span>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between font-mono-num text-[10.5px] text-slate-400">
                      <span>
                        {r.agreement !== null && r.agreement !== undefined
                          ? `Agreement ${Number(r.agreement).toFixed(1)}%`
                          : '—'}
                      </span>
                      <span>{r.createdAt ? fmtTime(r.createdAt) : '—'}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Load More */}
            {filtered.length > visibleCount && (
              <div className="border-t border-slate-100 bg-slate-50/70 p-3 text-center">
                <button
                  onClick={() => setVisibleCount((c) => c + 40)}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-xs font-semibold text-blue-700 shadow-xs transition-colors hover:border-blue-400 hover:bg-blue-50"
                >
                  Load More ({filtered.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
