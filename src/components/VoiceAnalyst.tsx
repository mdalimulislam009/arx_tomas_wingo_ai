import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  Copy,
  Download,
  Flame,
  Layers,
  Mic,
  MicOff,
  Radio,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import { ArxMascot, type MascotMood } from './ArxMascot';
import { fmtTime } from '../lib/engine';
import type { ChatMessage, LangMode } from '../lib/types';

interface VoiceAnalystProps {
  messages: ChatMessage[];
  langMode: LangMode;
  onLangChange: (lang: LangMode) => void;
  onSend: (text: string) => void;
  speaking: boolean;
  listening: boolean;
  isTyping?: boolean;
  mood: MascotMood;
  onTapMascot: () => void;
  onToggleMic: () => void;
  onStopSpeech: () => void;
  onReplayLast: () => void;
  onSpeakMessage: (msg: ChatMessage) => void;
  onCopyMessage: (text: string) => void;
  onClearChat: () => void;
  onExportChat: () => void;
}

interface QuickCommand {
  labelBn: string;
  labelEn: string;
  promptBn: string;
  promptEn: string;
  icon: React.FC<{ className?: string }>;
}

const QUICK_COMMANDS: QuickCommand[] = [
  { labelBn: 'সিগন্যাল', labelEn: 'Signal', promptBn: 'পরের সিগন্যাল দাও', promptEn: 'Next signal', icon: Sparkles },
  { labelBn: 'সব মোড', labelEn: 'All Modes', promptBn: 'সব মোড তুলনা করো', promptEn: 'Compare all modes', icon: Layers },
  { labelBn: 'ব্যাকটেস্ট', labelEn: 'Backtest', promptBn: '৫ মেথড ব্যাকটেস্ট দেখাও', promptEn: 'Show backtest report', icon: BarChart3 },
  { labelBn: 'হট / ডিউ', labelEn: 'Hot / Due', promptBn: 'হট ও কোল্ড নম্বর দেখাও', promptEn: 'Hot and due digits', icon: Flame },
  { labelBn: 'ড্রাগন', labelEn: 'Dragon', promptBn: 'স্ট্রিক ও ড্রাগন চেক', promptEn: 'Streak and dragon check', icon: TrendingUp },
  { labelBn: 'লেভেল প্ল্যান', labelEn: 'Level Plan', promptBn: 'লেভেল ও ব্যাংকরোল প্ল্যান', promptEn: 'Level and bankroll plan', icon: ShieldCheck },
  { labelBn: 'API স্ট্যাটাস', labelEn: 'API Status', promptBn: 'API ও Firebase স্ট্যাটাস', promptEn: 'API and Firebase status', icon: Radio },
  { labelBn: 'অ্যানালাইসিস', labelEn: 'Analysis', promptBn: 'মার্কেট অ্যানালাইসিস করো', promptEn: 'Market analysis', icon: Activity },
];

export const VoiceAnalyst: React.FC<VoiceAnalystProps> = ({
  messages,
  langMode,
  onLangChange,
  onSend,
  speaking,
  listening,
  isTyping = false,
  mood,
  onTapMascot,
  onToggleMic,
  onStopSpeech,
  onReplayLast,
  onSpeakMessage,
  onCopyMessage,
  onClearChat,
  onExportChat,
}) => {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isTyping]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const val = input.trim();
    if (!val) return;
    setInput('');
    onSend(val);
  };

  const handleCopy = (msg: ChatMessage) => {
    onCopyMessage(msg.text);
    setCopiedId(msg.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1400);
  };

  const statusText =
    mood === 'listening'
      ? langMode === 'en' ? 'Listening to your voice…' : 'আপনার ভয়েস শুনছি…'
      : mood === 'speaking'
      ? langMode === 'en' ? 'Speaking live signal…' : 'লাইভ সিগন্যাল বলছি…'
      : mood === 'win'
      ? langMode === 'en' ? 'Last signal hit PASS' : 'আগের সিগন্যাল PASS হয়েছে'
      : mood === 'loss'
      ? langMode === 'en' ? 'Risk control stepped up' : 'লেভেল আপডেট হয়েছে'
      : mood === 'alert'
      ? langMode === 'en' ? 'Caution: SKIP / High risk' : 'সতর্কতা: SKIP / উচ্চ ঝুঁকি'
      : langMode === 'en' ? 'Muse AI v1.2 · Tap mascot to hear signal' : 'Muse AI v1.2 · শুনতে ক্যারেক্টারে ট্যাপ করুন';

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-emerald-300/12 bg-[#0c1613]">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-emerald-300/10 bg-[#08110e] px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-bold tracking-tight text-[#ecfdf5]">
              ARX TOMAS AI
            </h3>
            {(speaking || listening) && (
              <div className="flex h-3.5 items-end gap-0.5" aria-hidden="true">
                {[0, 0.14, 0.28, 0.1].map((delay, i) => (
                  <span
                    key={i}
                    className={`anim-wave-bar h-3.5 w-0.5 rounded-full ${
                      listening ? 'bg-rose-400' : 'bg-emerald-400'
                    }`}
                    style={{ animationDelay: `${delay}s` }}
                  />
                ))}
              </div>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-emerald-100/60">{statusText}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={onReplayLast}
            title="Replay last message"
            aria-label="Replay last message"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-300/12 bg-emerald-400/[0.04] text-emerald-100/75 transition-colors hover:bg-emerald-400/12 hover:text-emerald-300"
          >
            <Volume2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onStopSpeech}
            title="Stop voice"
            aria-label="Stop voice"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-300/12 bg-emerald-400/[0.04] text-emerald-100/75 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            onClick={onExportChat}
            title="Export chat (.txt)"
            aria-label="Export chat"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-300/12 bg-emerald-400/[0.04] text-emerald-100/75 transition-colors hover:bg-emerald-400/12 hover:text-emerald-300"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onClearChat}
            title="Clear chat"
            aria-label="Clear chat"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-300/12 bg-emerald-400/[0.04] text-emerald-100/75 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Hero AI Character Stage */}
      <div
        className="relative flex flex-col items-center justify-center border-b border-emerald-300/10 px-4 pt-3 pb-3.5"
        style={{
          background:
            mood === 'listening'
              ? 'radial-gradient(280px 180px at 50% 42%, rgba(251,113,133,0.16), rgba(6,12,10,0.98) 72%)'
              : mood === 'win'
              ? 'radial-gradient(280px 180px at 50% 42%, rgba(110,231,183,0.18), rgba(6,12,10,0.98) 72%)'
              : mood === 'loss'
              ? 'radial-gradient(280px 180px at 50% 42%, rgba(244,63,94,0.15), rgba(6,12,10,0.98) 72%)'
              : mood === 'alert'
              ? 'radial-gradient(280px 180px at 50% 42%, rgba(251,191,36,0.14), rgba(6,12,10,0.98) 72%)'
              : 'radial-gradient(280px 180px at 50% 42%, rgba(52,211,153,0.16), rgba(6,12,10,0.98) 72%)',
        }}
      >
        <ArxMascot
          mood={mood}
          size="hero"
          onClick={onTapMascot}
          title="ARX TOMAS AI Character — tap to read live signal"
        />

        {/* Language Switcher */}
        <div className="mt-1.5 flex w-full max-w-[260px] items-center gap-1 rounded-lg border border-emerald-300/12 bg-[#060c0a]/90 p-1">
          {(
            [
              { id: 'bn', label: 'বাংলা' },
              { id: 'en', label: 'English' },
              { id: 'auto', label: 'Auto' },
            ] as const
          ).map((l) => (
            <button
              key={l.id}
              onClick={() => onLangChange(l.id)}
              className={`min-h-[30px] flex-1 rounded-md text-xs font-semibold transition-colors ${
                langMode === l.id
                  ? 'bg-emerald-400/20 text-emerald-200'
                  : 'text-emerald-100/55 hover:text-emerald-50'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Log */}
      <div className="thin-scroll flex-1 space-y-3 overflow-y-auto p-3.5 min-h-[210px] max-h-[340px]">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] whitespace-pre-line rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                m.role === 'user'
                  ? 'bg-emerald-400 font-medium text-[#04140e]'
                  : 'border border-emerald-300/12 bg-[#08110e] text-[#ecfdf5]/90'
              }`}
            >
              {m.text}
            </div>
            <div className={`mt-1 flex items-center gap-2 px-1 text-[10px] text-emerald-100/40 font-mono-num`}>
              <span>{fmtTime(m.ts)}</span>
              {m.role === 'ai' && (
                <>
                  <button
                    type="button"
                    onClick={() => onSpeakMessage(m)}
                    title="Speak this reply"
                    aria-label="Speak this reply"
                    className="inline-flex items-center gap-1 hover:text-emerald-300 transition-colors"
                  >
                    <Volume2 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(m)}
                    title="Copy reply"
                    aria-label="Copy reply"
                    className="inline-flex items-center gap-1 hover:text-emerald-300 transition-colors"
                  >
                    {copiedId === m.id ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex items-start">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/12 bg-[#08110e] px-3.5 py-2.5">
              {[0, 0.16, 0.32].map((d, i) => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400/80 animate-bounce"
                  style={{ animationDelay: `${d}s`, animationDuration: '0.8s' }}
                />
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Muse AI Pro Command Grid */}
      <div className="border-t border-emerald-300/10 bg-[#08110e]/85 px-3 pt-2.5 pb-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {QUICK_COMMANDS.map((cmd) => {
            const Icon = cmd.icon;
            const isEn = langMode === 'en';
            return (
              <button
                key={cmd.labelEn}
                type="button"
                onClick={() => onSend(isEn ? cmd.promptEn : cmd.promptBn)}
                className="flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-emerald-300/10 bg-emerald-400/[0.03] px-2 text-[11px] font-medium text-emerald-100/80 transition-colors hover:border-emerald-400/40 hover:bg-emerald-400/10 hover:text-emerald-200 whitespace-nowrap"
              >
                <Icon className="h-3 w-3 shrink-0 text-emerald-400/85" />
                <span className="truncate">{isEn ? cmd.labelEn : cmd.labelBn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Composer */}
      <form onSubmit={submit} className="flex items-center gap-2 border-t border-emerald-300/10 bg-[#08110e] p-3">
        <button
          type="button"
          onClick={onToggleMic}
          aria-label={listening ? 'Stop listening' : 'Start voice input'}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
            listening
              ? 'bg-rose-500 text-white'
              : 'border border-emerald-400/35 bg-emerald-400/12 text-emerald-300 hover:bg-emerald-400/20'
          }`}
        >
          {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            langMode === 'en'
              ? 'Ask signal, backtest, hot digits, API…'
              : 'সিগন্যাল, ব্যাকটেস্ট, হট নম্বর বা স্ট্যাটাস লিখুন…'
          }
          className="min-h-[44px] flex-1 min-w-0 rounded-xl border border-emerald-300/12 bg-[#060c0a] px-3.5 text-sm text-[#ecfdf5] placeholder:text-emerald-100/35 focus:border-emerald-400/60 focus:outline-none"
        />

        <button
          type="submit"
          aria-label="Send message"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400 text-[#04140e] transition-colors hover:bg-emerald-300"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
