import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  RefreshCw,
  AlertTriangle,
  Volume2,
  VolumeX,
  Sparkles,
  Minimize2,
  Maximize2,
  Columns2,
  Move,
  Eye,
  EyeOff,
} from 'lucide-react';
import { shortIssue } from '../lib/engine';
import { GAME_URL, MODES, OWNER_NAME, type Mode, type SignalData } from '../lib/types';
import { NumberBall } from './NumberBall';

type FrameLayout = 'compact' | 'split' | 'full';

interface GameOverlayProps {
  open: boolean;
  onClose: () => void;
  dur: Mode;
  onSelectDur: (m: Mode) => void;
  countdown: string;
  sig: SignalData | null;
  allSignals: Record<Mode, SignalData | null>;
  voiceAnnounce: boolean;
  onToggleVoice: () => void;
  onSpeakSignal: () => void;
  last10Nums: number[];
}

export const GameOverlay: React.FC<GameOverlayProps> = ({
  open,
  onClose,
  dur,
  onSelectDur,
  countdown,
  sig,
  allSignals,
  voiceAnnounce,
  onToggleVoice,
  onSpeakSignal,
  last10Nums,
}) => {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [layout, setLayout] = useState<FrameLayout>('compact');
  const [showOverlay, setShowOverlay] = useState(true);
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 14, y: 66 });
  const dragRef = useRef<{ dragging: boolean; ox: number; oy: number }>({
    dragging: false,
    ox: 0,
    oy: 0,
  });
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (open && !loadedSrc) {
      setLoadedSrc(GAME_URL);
    }
  }, [open, loadedSrc]);

  useEffect(() => {
    if (!open || isLoaded) return;
    timerRef.current = window.setTimeout(() => {
      if (!isLoaded) setBlocked(true);
    }, 12000);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [open, isLoaded, loadedSrc]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.dragging) return;
      const nx = Math.max(8, Math.min(window.innerWidth - 220, e.clientX - dragRef.current.ox));
      const ny = Math.max(54, Math.min(window.innerHeight - 130, e.clientY - dragRef.current.oy));
      setDragPos({ x: nx, y: ny });
    };
    const onUp = () => {
      dragRef.current.dragging = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const reload = () => {
    setBlocked(false);
    setIsLoaded(false);
    setLoadedSrc('about:blank');
    window.setTimeout(() => {
      setLoadedSrc(GAME_URL);
    }, 80);
  };

  const handleLoad = (e: React.SyntheticEvent<HTMLIFrameElement>) => {
    const frame = e.currentTarget;
    if (!frame.src || frame.src === 'about:blank') return;
    try {
      const doc = frame.contentDocument;
      if (!doc || (doc.URL && doc.URL !== 'about:blank')) {
        setIsLoaded(true);
        setBlocked(false);
        if (timerRef.current) clearTimeout(timerRef.current);
      }
    } catch {
      setIsLoaded(true);
      setBlocked(false);
      if (timerRef.current) clearTimeout(timerRef.current);
    }
  };

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      dragging: true,
      ox: e.clientX - dragPos.x,
      oy: e.clientY - dragPos.y,
    };
  };

  if (!open && !loadedSrc) return null;

  const ownTwo = sig ? (sig.numbers || []).slice(0, 2) : [];
  const verdict = !sig ? 'WAITING' : sig.skip ? 'SKIP' : sig.size;
  const verdictColor = !sig
    ? 'text-slate-400'
    : sig.skip
    ? 'text-amber-600'
    : sig.size === 'BIG'
    ? 'text-emerald-600'
    : 'text-rose-600';

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col bg-[#f4f7fb] ${open ? '' : 'hidden'}`}
      role="dialog"
      aria-label="Game Frame with Prediction Overlay"
    >
      {/* Compact White & Royal Blue Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 shadow-xs">
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onClose}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white shadow-xs hover:bg-blue-700 whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          <div className="hidden sm:block leading-tight">
            <div className="text-xs font-bold text-slate-900">Game Portal</div>
            <div className="text-[10px] font-semibold text-blue-600">{OWNER_NAME}</div>
          </div>
        </div>

        {/* Layout Size Switcher */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            onClick={() => setLayout('compact')}
            title="Compact centered frame with docked prediction bar"
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors ${
              layout === 'compact' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Minimize2 className="h-3 w-3" />
            <span className="hidden sm:inline">Compact</span>
          </button>
          <button
            onClick={() => setLayout('split')}
            title="Side-by-side prediction panel + game frame"
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors ${
              layout === 'split' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Columns2 className="h-3 w-3" />
            <span className="hidden sm:inline">Split</span>
          </button>
          <button
            onClick={() => setLayout('full')}
            title="Full game frame with draggable prediction overlay"
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors ${
              layout === 'full' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Maximize2 className="h-3 w-3" />
            <span className="hidden sm:inline">Overlay</span>
          </button>
        </div>

        {/* Right Quick Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {layout === 'full' && (
            <button
              onClick={() => setShowOverlay((v) => !v)}
              aria-label={showOverlay ? 'Hide overlay' : 'Show overlay'}
              title={showOverlay ? 'Hide floating overlay' : 'Show floating overlay'}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                showOverlay
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {showOverlay ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          )}
          <button
            onClick={onToggleVoice}
            aria-label={voiceAnnounce ? 'Auto voice ON' : 'Auto voice OFF'}
            title={voiceAnnounce ? 'Auto Voice ON' : 'Auto Voice OFF'}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              voiceAnnounce
                ? 'border-blue-200 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-slate-50 text-slate-500'
            }`}
          >
            {voiceAnnounce ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            onClick={reload}
            aria-label="Reload game"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <a
            href={GAME_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open in browser"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* Blocked Warning */}
      {blocked && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            This site may block embedded frames. Tap the external link icon above to open directly.
          </span>
        </div>
      )}

      {/* Docked Compact Prediction Bar (shown in compact mode on top — zero overlap over game) */}
      {layout === 'compact' && (
        <div className="border-b border-blue-200 bg-white px-3 py-2 shadow-xs">
          <div className="mx-auto flex max-w-[960px] flex-wrap items-center justify-between gap-2.5">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {MODES.map((m) => (
                <button
                  key={m}
                  onClick={() => onSelectDur(m)}
                  className={`min-h-[28px] rounded px-2 font-mono-num text-[11px] font-bold transition-colors ${
                    m === dur ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {/* Live Verdict + Own 2 Numbers */}
            <div className="flex items-center gap-3">
              <div className="leading-tight">
                <div className="font-mono-num text-[10px] font-semibold text-slate-500">
                  {sig ? `#${shortIssue(sig.issue)}` : 'SYNC'} · {countdown}
                </div>
                <div className={`font-mono-num text-xl font-extrabold leading-none ${verdictColor}`}>
                  {verdict}
                  {sig?.skip && (
                    <span className="ml-1.5 text-xs font-semibold text-slate-500">
                      ({sig.size})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3">
                {ownTwo.length > 0 ? (
                  ownTwo.map((n, idx) => (
                    <NumberBall
                      key={`ov-${n}-${idx}`}
                      num={n}
                      sizeClass="h-8 w-8"
                      textClass="text-xs"
                    />
                  ))
                ) : (
                  <span className="font-mono-num text-xs text-slate-400">—</span>
                )}
              </div>

              <div className="hidden sm:block text-right font-mono-num text-[11px] leading-tight text-slate-600">
                <div className="font-bold text-blue-700">
                  {sig ? `${sig.agree.toFixed(1)}%` : '—'}
                </div>
                <div className="text-[10px] text-slate-500">L{sig ? sig.level : 1}</div>
              </div>
            </div>

            {/* Quick Voice Button */}
            <button
              onClick={onSpeakSignal}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Speak
            </button>
          </div>
        </div>
      )}

      {/* Main Content Body */}
      <div
        className={`relative flex-1 min-h-0 flex ${
          layout === 'split'
            ? 'flex-col md:flex-row'
            : layout === 'compact'
            ? 'items-start justify-center overflow-auto bg-[#eaf0f8] p-2 sm:p-4'
            : 'flex-col'
        }`}
      >
        {/* Side Prediction Panel (Split Mode) */}
        {layout === 'split' && (
          <aside className="shrink-0 border-b border-slate-200 bg-white p-3.5 md:w-[270px] md:overflow-y-auto md:border-b-0 md:border-r">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                Live Overlay
              </span>
              <span className="rounded bg-blue-50 px-2 py-0.5 font-mono-num text-xs font-bold text-blue-700">
                {countdown}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
              {MODES.map((m) => (
                <button
                  key={m}
                  onClick={() => onSelectDur(m)}
                  className={`min-h-[30px] rounded font-mono-num text-[11px] font-bold transition-colors ${
                    m === dur ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3">
              <div className="flex items-center justify-between font-mono-num text-[10.5px] text-slate-600">
                <span>WinGo {dur}</span>
                <span>Period {sig ? shortIssue(sig.issue) : '—'}</span>
              </div>
              <div className={`mt-1 font-mono-num text-3xl font-extrabold leading-none ${verdictColor}`}>
                {verdict}
              </div>
              {sig?.skip && (
                <div className="mt-1 font-mono-num text-xs font-semibold text-slate-600">
                  Lean: {sig.size}
                </div>
              )}

              <div className="mt-3 flex items-center justify-between border-t border-blue-200/70 pt-2.5">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                    Own 2 Numbers
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    {ownTwo.length > 0 ? (
                      ownTwo.map((n, idx) => (
                        <NumberBall
                          key={`sp-${n}-${idx}`}
                          num={n}
                          sizeClass="h-10 w-10"
                          textClass="text-sm"
                          className="ring-2 ring-white shadow-sm"
                        />
                      ))
                    ) : (
                      <span className="font-mono-num text-xs text-slate-400">Pending…</span>
                    )}
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  <div className="text-sm font-extrabold text-slate-900">
                    {sig ? `${sig.agree.toFixed(1)}%` : '—'}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500">
                    L{sig ? sig.level : 1} · ×{sig ? sig.mult : 1}
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={onSpeakSignal}
              className="mt-2.5 inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Read Size, 2 Nums & Risk
            </button>

            {/* Quick All-Mode Mini Strip */}
            <div className="mt-3.5 hidden space-y-1.5 border-t border-slate-200 pt-3 md:block">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                All Modes Quick View
              </div>
              {MODES.map((m) => {
                const ms = allSignals[m];
                const nums = ms ? (ms.numbers || []).slice(0, 2) : [];
                return (
                  <button
                    key={`qm-${m}`}
                    onClick={() => onSelectDur(m)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                      m === dur
                        ? 'border-blue-300 bg-blue-50'
                        : 'border-slate-200 bg-slate-50 hover:border-blue-200'
                    }`}
                  >
                    <span className="font-mono-num text-[11px] font-bold text-slate-800">{m}</span>
                    <span
                      className={`font-mono-num text-xs font-extrabold ${
                        !ms
                          ? 'text-slate-400'
                          : ms.skip
                          ? 'text-amber-600'
                          : ms.size === 'BIG'
                          ? 'text-emerald-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {!ms ? '—' : ms.skip ? 'SKIP' : ms.size}
                    </span>
                    <div className="flex items-center gap-1">
                      {nums.map((n, idx) => (
                        <NumberBall key={`qm-${m}-${idx}`} num={n} sizeClass="h-5 w-5" textClass="text-[9px]" />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {last10Nums.length > 0 && (
              <div className="mt-3.5 hidden border-t border-slate-200 pt-3 md:block">
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Recent Results
                </div>
                <div className="flex flex-wrap gap-1">
                  {last10Nums.slice(0, 6).map((n, idx) => (
                    <NumberBall key={`lr-${idx}`} num={n} sizeClass="h-6 w-6" textClass="text-[10px]" />
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Game Iframe Container — intentionally compact & clean in Compact mode */}
        <div
          className={
            layout === 'compact'
              ? 'w-full max-w-[440px] h-[640px] max-h-full overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-lg'
              : 'flex-1 min-h-[340px] w-full bg-white'
          }
        >
          {loadedSrc && (
            <iframe
              src={loadedSrc}
              title="Game Portal"
              onLoad={handleLoad}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="fullscreen; payment"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
              className="h-full w-full border-0 bg-white"
            />
          )}
        </div>

        {/* Floating Draggable Prediction Overlay (Overlay / Full Mode) */}
        {layout === 'full' && showOverlay && (
          <div
            style={{ left: `${dragPos.x}px`, top: `${dragPos.y}px` }}
            className="fixed z-[55] w-[224px] rounded-2xl border border-blue-300 bg-white/95 p-3 shadow-xl backdrop-blur-md"
          >
            <div
              onPointerDown={startDrag}
              className="flex cursor-grab items-center justify-between gap-2 border-b border-slate-200 pb-1.5 active:cursor-grabbing touch-none"
            >
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-700">
                <Move className="h-3 w-3" /> {dur} · {countdown}
              </span>
              <button
                onClick={() => setShowOverlay(false)}
                className="text-[10px] font-bold text-slate-400 hover:text-slate-700"
              >
                Hide
              </button>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <div>
                <div className="font-mono-num text-[10px] text-slate-500">
                  {sig ? `#${shortIssue(sig.issue)}` : 'SYNC'}
                </div>
                <div className={`font-mono-num text-2xl font-extrabold leading-none ${verdictColor}`}>
                  {verdict}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {ownTwo.map((n, idx) => (
                  <NumberBall key={`fl-${n}-${idx}`} num={n} sizeClass="h-8 w-8" textClass="text-xs" />
                ))}
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="font-mono-num text-[10px] font-semibold text-slate-500">
                L{sig ? sig.level : 1} · {sig ? `${sig.agree.toFixed(0)}%` : '—'}
              </span>
              <button
                onClick={onSpeakSignal}
                className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-blue-700"
              >
                <Sparkles className="h-3 w-3" /> Speak
              </button>
            </div>
          </div>
        )}
      </div>

      {!isLoaded && (
        <div className="border-t border-slate-200 bg-white px-4 py-1.5 text-center text-[11px] text-slate-500">
          Signals, auto-settling, and focused voice alerts remain active while you play.
        </div>
      )}
    </div>
  );
};
