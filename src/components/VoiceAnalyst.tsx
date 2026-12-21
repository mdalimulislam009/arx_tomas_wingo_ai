import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BrainCircuit,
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
import { NumberBall } from './NumberBall';
import { fmtTime, shortIssue } from '../lib/engine';
import type { ChatMessage, LangMode, Mode, RiskConfig, SignalData } from '../lib/types';

interface VoiceAnalystProps {
  messages: ChatMessage[];
  langMode: LangMode;
  onLangChange: (lang: LangMode) => void;
  onSend: (text: string) => void;
  speaking: boolean;
  listening: boolean;
  isTyping?: boolean;
  mood: MascotMood;
  dur: Mode;
  countdown: string;
  sig: SignalData | null;
  riskConfig: RiskConfig;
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
  { labelBn: '২ নম্বর', labelEn: '2 Numbers', promptBn: 'নিজস্ব ২ নম্বর কোনগুলো?', promptEn: 'Own 2 predicted numbers?', icon: Flame },
  { labelBn: 'রিস্ক প্ল্যান', labelEn: 'Risk Plan', promptBn: 'রিস্ক ম্যানেজমেন্ট বলো', promptEn: 'Risk management plan', icon: ShieldCheck },
  { labelBn: 'কেন এই কল?', labelEn: 'Why Call?', promptBn: 'কেন এই সিগন্যাল?', promptEn: 'Why this signal?', icon: BrainCircuit },
  { labelBn: 'সব মোড', labelEn: 'All Modes', promptBn: 'সব মোড তুলনা করো', promptEn: 'Compare all modes', icon: Layers },
  { labelBn: 'ব্যাকটেস্ট', labelEn: 'Backtest', promptBn: '৫ মেথড ব্যাকটেস্ট দেখাও', promptEn: 'Show backtest report', icon: BarChart3 },
  { labelBn: 'ড্রাগন', labelEn: 'Dragon', promptBn: 'স্ট্রিক ও ড্রাগন চেক', promptEn: 'Streak and dragon check', icon: TrendingUp },
  { labelBn: 'API স্ট্যাটাস', labelEn: 'API Status', promptBn: 'API ও Firebase স্ট্যাটাস', promptEn: 'API and Firebase status', icon: Radio },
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
  dur,
  countdown,
  sig,
  riskConfig,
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
      ? langMode === 'en' ? 'Speaking BIG/SMALL, 2 nums & risk' : 'BIG/SMALL, ২ নম্বর ও রিস্ক বলছি'
      : mood === 'win'
      ? langMode === 'en' ? 'Last signal hit WIN' : 'আগের সিগন্যাল WIN হয়েছে'
      : mood === 'loss'
      ? langMode === 'en' ? 'Risk control level updated' : 'রিস্ক কন্ট্রোল লেভেল আপডেট হয়েছে'
      : mood === 'alert'
      ? langMode === 'en' ? 'Caution: SKIP / High risk' : 'সতর্কতা: SKIP / উচ্চ ঝুঁকি'
      : langMode === 'en' ? 'Tap mascot · Voice: Size, 2 nums & risk' : 'ট্যাপ করুন · ভয়েস: সাইজ, ২ নম্বর ও রিস্ক';

  const ownTwo = sig ? (sig.numbers || []).slice(0, 2) : [];
  const grade = sig?.confidenceGrade ?? (sig?.skip ? 'C' : sig && sig.agree >= 56 ? 'A' : 'B');
  const stake = (sig?.mult ?? 1) * riskConfig.baseUnit;

  return (
    <div className="pro-card flex h-full flex-col overflow-hidden rounded-2xl">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-extrabold tracking-tight text-slate-900">
              ARX TOMAS AI
            </h3>
            <span className="font-mono-num text-[10px] font-bold text-blue-600">v1.4</span>
            {(speaking || listening) && (
              <div className="flex h-3.5 items-end gap-0.5" aria-hidden="true">
                {[0, 0.14, 0.28, 0.1].map((delay, i) => (
                  <span
                    key={i}
                    className={`anim-wave-bar h-3.5 w-0.5 rounded-full ${
                      listening ? 'bg-rose-500' : 'bg-blue-600'
                    }`}
                    style={{ animationDelay: `${delay}s` }}
                  />
                ))}
              </div>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">{statusText}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={onReplayLast}
            title="Speak current signal (Size + 2 numbers + risk)"
            aria-label="Speak current signal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
          >
            <Volume2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onStopSpeech}
            title="Stop voice"
            aria-label="Stop voice"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            onClick={onExportChat}
            title="Export chat (.txt)"
            aria-label="Export chat"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onClearChat}
            title="Clear chat"
            aria-label="Clear chat"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Hero AI Character Stage */}
      <div
        className="relative flex flex-col items-center justify-center border-b border-slate-200 px-4 pt-3 pb-3.5"
        style={{
          background:
            mood === 'listening'
              ? 'radial-gradient(280px 180px at 50% 42%, rgba(225,29,72,0.10), #f8fafc 74%)'
              : mood === 'win'
              ? 'radial-gradient(280px 180px at 50% 42%, rgba(5,150,105,0.12), #f8fafc 74%)'
              : mood === 'loss'
              ? 'radial-gradient(280px 180px at 50% 42%, rgba(220,38,38,0.10), #f8fafc 74%)'
              : mood === 'alert'
              ? 'radial-gradient(280px 180px at 50% 42%, rgba(217,119,6,0.12), #f8fafc 74%)'
              : 'radial-gradient(280px 180px at 50% 42%, rgba(37,99,235,0.12), #f8fafc 74%)',
        }}
      >
        <ArxMascot
          mood={mood}
          size="hero"
          onClick={onTapMascot}
          title="Tap ARX TOMAS AI to speak BIG/SMALL, 2 numbers & risk tip"
        />

        {/* Language Switcher */}
        <div className="mt-1.5 flex w-full max-w-[260px] items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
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
              className={`min-h-[30px] flex-1 rounded-lg text-xs font-semibold transition-colors ${
                langMode === l.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live AI Briefing Strip (Real-Time Telemetry) */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-blue-50/60 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono-num text-[10px] font-semibold text-slate-500">
            <span className="text-blue-700">{dur}</span>
            <span>·</span>
            <span>{sig ? shortIssue(sig.issue) : 'SYNC'}</span>
            <span>·</span>
            <span>{countdown}</span>
          </div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span
              className={`font-mono-num text-base font-extrabold leading-none ${
                !sig
                  ? 'text-slate-400'
                  : sig.skip
                  ? 'text-amber-600'
                  : sig.size === 'BIG'
                  ? 'text-emerald-600'
                  : 'text-rose-600'
              }`}
            >
              {!sig ? 'WAIT' : sig.skip ? 'SKIP' : sig.size}
            </span>
            {sig && (
              <span className="font-mono-num text-[10.5px] font-semibold text-slate-600">
                Grade {grade} · {riskConfig.currency}{stake.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {ownTwo.length > 0 ? (
            ownTwo.map((n, idx) => (
              <NumberBall
                key={`va-${n}-${idx}`}
                num={n}
                sizeClass="h-7 w-7"
                textClass="text-[11px]"
              />
            ))
          ) : (
            <span className="font-mono-num text-xs text-slate-400">—</span>
          )}
        </div>
      </div>

      {/* Chat Log */}
      <div className="thin-scroll flex-1 space-y-3 overflow-y-auto bg-white p-3.5 min-h-[200px] max-h-[320px]">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                m.role === 'user'
                  ? 'bg-blue-600 font-medium text-white shadow-xs'
                  : 'border border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              {m.text}
            </div>
            <div className="mt-1 flex items-center gap-2 px-1 font-mono-num text-[10px] text-slate-400">
              <span>{fmtTime(m.ts)}</span>
              {m.role === 'ai' && (
                <>
                  <button
                    type="button"
                    onClick={() => onSpeakMessage(m)}
                    title="Speak this reply"
                    aria-label="Speak this reply"
                    className="inline-flex items-center gap-1 transition-colors hover:text-blue-600"
                  >
                    <Volume2 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(m)}
                    title="Copy reply"
                    aria-label="Copy reply"
                    className="inline-flex items-center gap-1 transition-colors hover:text-blue-600"
                  >
                    {copiedId === m.id ? (
                      <Check className="h-3 w-3 text-emerald-600" />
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
            <div className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              {[0, 0.16, 0.32].map((d, i) => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full bg-blue-600/80 animate-bounce"
                  style={{ animationDelay: `${d}s`, animationDuration: '0.8s' }}
                />
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Command Grid */}
      <div className="border-t border-slate-200 bg-slate-50/85 px-3 pt-2.5 pb-2">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {QUICK_COMMANDS.map((cmd) => {
            const Icon = cmd.icon;
            const isEn = langMode === 'en';
            return (
              <button
                key={cmd.labelEn}
                type="button"
                onClick={() => onSend(isEn ? cmd.promptEn : cmd.promptBn)}
                className="flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap"
              >
                <Icon className="h-3 w-3 shrink-0 text-blue-600" />
                <span className="truncate">{isEn ? cmd.labelEn : cmd.labelBn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Composer */}
      <form onSubmit={submit} className="flex items-center gap-2 border-t border-slate-200 bg-white p-3">
        <button
          type="button"
          onClick={onToggleMic}
          aria-label={listening ? 'Stop listening' : 'Start voice input'}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
            listening
              ? 'bg-rose-600 text-white'
              : 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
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
              ? 'Ask signal, 2 numbers, why, or risk plan…'
              : 'সিগন্যাল, ২ নম্বর, কারণ বা রিস্ক প্ল্যান লিখুন…'
          }
          className="min-h-[44px] flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
        />

        <button
          type="submit"
          aria-label="Send message"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm transition-colors hover:bg-blue-700"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
