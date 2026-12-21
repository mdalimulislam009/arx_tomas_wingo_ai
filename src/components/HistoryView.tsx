import React, { useMemo, useState } from 'react';
import { Download, Search, CheckCircle2, XCircle, Clock, MinusCircle } from 'lucide-react';
import { exportHistoryToCsv } from '../lib/assistant';
import { ballToneClass, fmtTime, shortIssue } from '../lib/engine';
import { issueCmp } from '../lib/firebase';
import { MODES, type Mode, type SignalHistoryRecord } from '../lib/types';

interface HistoryViewProps {
  signalHistory: Record<string, Record<string, SignalHistoryRecord>>;
  currentDur: Mode;
  onNotify: (msg: string, kind: 'info' | 'win' | 'loss' | 'warn') => void;
}

type StatusFilter = 'ALL' | 'WIN' | 'LOSS' | 'SKIP' | 'PENDING';

export const HistoryView: React.FC<HistoryViewProps> = ({ signalHistory, currentDur, onNotify }) => {
  const [modeFilter, setModeFilter] = useState<'ALL' | Mode>(currentDur);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');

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
  }, [signalHistory]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRecords.filter((r) => {
      if (modeFilter !== 'ALL' && r.mode !== modeFilter) return false;
      const res = r.result || 'PENDING';
      if (statusFilter === 'WIN' && res !== 'WIN') return false;
      if (statusFilter === 'LOSS' && res !== 'LOSS') return false;
      if (statusFilter === 'SKIP' && !r.skip && !res.startsWith('SKIP')) return false;
      if (statusFilter === 'PENDING' && res !== 'PENDING') return false;
      if (q) {
        const hay = `${r.issue} ${r.mode} ${r.prediction} ${r.color ?? ''} ${(r.numbers ?? []).join(' ')} ${res}`.toLowerCase();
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
    filtered.forEach((r) => {
      const res = r.result || 'PENDING';
      if (res === 'WIN') wins++;
      else if (res === 'LOSS') losses++;
      else if (res === 'PENDING') pending++;
      else skips++;
    });
    const issued = wins + losses;
    return { wins, losses, skips, pending, acc: issued ? (wins / issued) * 100 : null };
  }, [filtered]);

  const handleExport = () => {
    if (!filtered.length) {
      onNotify('No records to export', 'warn');
      return;
    }
    exportHistoryToCsv(filtered);
    onNotify(`Exported ${filtered.length} rows to CSV`, 'win');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-300">Firebase & Local Ledger</p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-[#ecfdf5]">Signal History Archive</h2>
          <p className="mt-0.5 text-xs text-emerald-100/55">
            {allRecords.length} total recorded signals · Exact-issue locked predictions & settled outcomes
          </p>
        </div>

        <button
          onClick={handleExport}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-400 px-4 text-xs font-bold text-[#04140e] transition-colors hover:bg-emerald-300 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          Export CSV ({filtered.length})
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-4">
          <div className="text-xs text-emerald-100/55">Issued Win Rate</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-emerald-300">
            {summary.acc !== null ? `${summary.acc.toFixed(1)}%` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-4">
          <div className="text-xs text-emerald-100/55">Wins / Losses</div>
          <div className="mt-1 font-mono-num text-xl font-bold">
            <span className="text-emerald-400">{summary.wins}</span>
            <span className="mx-1.5 text-emerald-100/30">/</span>
            <span className="text-rose-400">{summary.losses}</span>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-4">
          <div className="text-xs text-emerald-100/55">Skipped Periods</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-amber-300">{summary.skips}</div>
        </div>
        <div className="rounded-xl border border-emerald-300/12 bg-[#0c1613] p-4">
          <div className="text-xs text-emerald-100/55">Pending Settle</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-emerald-100/75">{summary.pending}</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-300/12 bg-[#0c1613] p-3">
        <div className="flex items-center gap-1 rounded-lg border border-emerald-300/10 bg-[#060c0a] p-1">
          {(['ALL', ...MODES] as Array<'ALL' | Mode>).map((m) => (
            <button
              key={m}
              onClick={() => setModeFilter(m)}
              className={`min-h-[34px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                modeFilter === m ? 'bg-emerald-400/20 text-emerald-200' : 'text-emerald-100/55 hover:text-[#ecfdf5]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-emerald-300/10 bg-[#060c0a] p-1">
          {(['ALL', 'WIN', 'LOSS', 'SKIP', 'PENDING'] as StatusFilter[]).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`min-h-[34px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === st ? 'bg-emerald-400/20 text-[#ecfdf5]' : 'text-emerald-100/55 hover:text-[#ecfdf5]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-100/40" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search issue, side, number..."
            className="min-h-[38px] w-full rounded-lg border border-emerald-300/12 bg-[#060c0a] pl-9 pr-3 text-xs text-[#ecfdf5] placeholder:text-emerald-100/35 focus:border-emerald-400/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-emerald-300/12 bg-[#0c1613]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-emerald-100/80">No matching signals found</p>
            <p className="mt-1 text-xs text-emerald-100/45">
              Signals automatically lock and log here once live draws arrive and settle.
            </p>
          </div>
        ) : (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-emerald-300/10 bg-[#08110e] text-emerald-100/55">
                  <th className="px-4 py-3 font-semibold">Mode / Period</th>
                  <th className="px-4 py-3 font-semibold">Prediction</th>
                  <th className="px-4 py-3 font-semibold">Top Numbers</th>
                  <th className="px-4 py-3 font-semibold text-right">Agreement</th>
                  <th className="px-4 py-3 font-semibold text-right">Level</th>
                  <th className="px-4 py-3 font-semibold">Actual</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-300/[0.06]">
                {filtered.slice(0, 120).map((r) => {
                  const res = r.result || 'PENDING';
                  return (
                    <tr key={`${r.mode}-${r.issue}`} className="transition-colors hover:bg-emerald-400/[0.03]">
                      <td className="px-4 py-3 font-mono-num">
                        <span className="font-semibold text-[#ecfdf5]">{r.mode}</span>
                        <span className="mx-1.5 text-emerald-100/30">·</span>
                        <span className="text-emerald-100/75">{shortIssue(r.issue)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`font-semibold ${r.prediction === 'BIG' ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {r.prediction}
                        </span>
                        {r.color && (
                          <span className="ml-1.5 text-slate-400">· {r.color}</span>
                        )}
                        {r.skip && (
                          <span className="ml-1.5 text-amber-400">(SKIP)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-slate-300">
                        {(r.numbers ?? []).join(', ') || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-slate-200">
                        {r.agreement !== null && r.agreement !== undefined ? `${Number(r.agreement).toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-slate-300">
                        L{r.level || 1} ×{r.mult || 1}
                      </td>
                      <td className="px-4 py-3">
                        {r.actualNum !== undefined ? (
                          <div className="inline-flex items-center gap-2 font-mono-num">
                            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white ${ballToneClass(r.actualNum)}`}>
                              {r.actualNum}
                            </span>
                            <span className={r.actualSize === 'BIG' ? 'text-emerald-400' : 'text-rose-400'}>
                              {r.actualSize}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {res === 'WIN' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> WIN
                          </span>
                        ) : res === 'LOSS' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-400">
                            <XCircle className="h-3.5 w-3.5" /> LOSS
                          </span>
                        ) : res === 'PENDING' ? (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Clock className="h-3.5 w-3.5" /> Pending
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-400">
                            <MinusCircle className="h-3.5 w-3.5" /> {res}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-slate-500">
                        {r.createdAt ? fmtTime(r.createdAt) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
