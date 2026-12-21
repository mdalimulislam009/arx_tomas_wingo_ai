import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, RefreshCw, AlertTriangle } from 'lucide-react';
import { GAME_URL, OWNER_NAME } from '../lib/types';

interface GameOverlayProps {
  open: boolean;
  onClose: () => void;
}

export const GameOverlay: React.FC<GameOverlayProps> = ({ open, onClose }) => {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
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
      // Cross-origin frame successfully loaded
      setIsLoaded(true);
      setBlocked(false);
      if (timerRef.current) clearTimeout(timerRef.current);
    }
  };

  if (!open && !loadedSrc) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col bg-[#060c0a] ${open ? '' : 'hidden'}`}
      role="dialog"
      aria-label="Game Frame"
    >
      <header className="flex items-center justify-between gap-3 border-b border-emerald-300/12 bg-[#08110e] px-3 py-2.5">
        <button
          onClick={onClose}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 text-xs font-bold text-[#04140e] hover:bg-emerald-300 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Signals
        </button>

        <div className="min-w-0 flex-1 text-center">
          <div className="truncate text-sm font-bold text-[#ecfdf5]">Game Portal</div>
          <div className="truncate text-[10px] font-medium text-emerald-300">{OWNER_NAME}</div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={reload}
            aria-label="Reload game"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-300/12 bg-emerald-400/[0.04] text-emerald-100/80 hover:bg-emerald-400/12"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <a
            href={GAME_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open in browser"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-300/12 bg-emerald-400/[0.04] text-emerald-100/80 hover:bg-emerald-400/12"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </header>

      {blocked && (
        <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            This site may block embedded frames. Tap the external link icon above to open it directly in your browser.
          </span>
        </div>
      )}

      {loadedSrc && (
        <iframe
          src={loadedSrc}
          title="Game Portal"
          onLoad={handleLoad}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="fullscreen; payment"
          allowFullScreen
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          className="flex-1 w-full border-0 bg-[#0a0620]"
        />
      )}

      {!isLoaded && (
        <div className="border-t border-emerald-300/10 bg-[#08110e] px-4 py-2 text-center text-[11px] text-emerald-100/55">
          Signals, auto-settling, and voice alerts remain active in the background.
        </div>
      )}
    </div>
  );
};
