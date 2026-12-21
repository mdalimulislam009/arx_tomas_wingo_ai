let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, startDelay: number, gainVal: number, type: OscillatorType = 'sine') {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startDelay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playChime(kind: 'win' | 'loss' | 'signal' | 'dragon', enabled: boolean): void {
  if (!enabled) return;
  try {
    if (kind === 'win') {
      playTone(587.33, 0.14, 0, 0.08, 'triangle');
      playTone(880, 0.24, 0.09, 0.09, 'triangle');
    } else if (kind === 'loss') {
      playTone(311.13, 0.16, 0, 0.06, 'sine');
      playTone(233.08, 0.22, 0.11, 0.06, 'sine');
    } else if (kind === 'dragon') {
      playTone(784, 0.12, 0, 0.06, 'triangle');
      playTone(784, 0.12, 0.15, 0.06, 'triangle');
    } else {
      playTone(659.25, 0.12, 0, 0.045, 'sine');
    }
  } catch {
    // ignore Web Audio blocks
  }
}
