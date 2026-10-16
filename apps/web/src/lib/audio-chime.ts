// Synthesized audio chime & mobile haptics for visit & follow-up reminders

let audioCtx: AudioContext | null = null;
let hasUserInteracted = false;

if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    hasUserInteracted = true;
    if (audioCtx && audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
    window.removeEventListener('touchstart', unlockAudio);
    window.removeEventListener('click', unlockAudio);
  };
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });
  window.addEventListener('click', unlockAudio, { passive: true });
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        audioCtx = new AudioCtxClass();
      }
    }
    const isAllowed = hasUserInteracted || Boolean((navigator as any)?.userActivation?.hasBeenActive);
    if (audioCtx && audioCtx.state === 'suspended' && isAllowed) {
      void audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function playReminderChime(type: '1H' | '30M' = '1H'): void {
  const isGestureActive =
    hasUserInteracted ||
    Boolean((navigator as any)?.userActivation?.hasBeenActive) ||
    Boolean(typeof document !== 'undefined' && document.hasFocus());

  // 1. Mobile Vibration (only when user has interacted to prevent browser intervention warning)
  if (isGestureActive && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      if (type === '30M') {
        navigator.vibrate([250, 100, 250, 100, 300]);
      } else {
        navigator.vibrate([200, 100, 200]);
      }
    } catch {
      // Non-blocking vibration
    }
  }

  // 2. Synthesized Web Audio Chime (only when audio context is active or user has interacted)
  if (!isGestureActive) {
    return;
  }

  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  try {
    const now = ctx.currentTime;

    if (type === '30M') {
      // Urgent chime: 3 ascending musical notes (A5 -> C#6 -> E6)
      const notes = [880, 1108.73, 1318.51];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);

        gain.gain.setValueAtTime(0, now + idx * 0.12);
        gain.gain.linearRampToValueAtTime(0.3, now + idx * 0.12 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.36);
      });
    } else {
      // 1-Hour reminder: Pleasant double chime (E5 -> G#5)
      const notes = [659.25, 830.61];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.16);

        gain.gain.setValueAtTime(0, now + idx * 0.16);
        gain.gain.linearRampToValueAtTime(0.25, now + idx * 0.16 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.45);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.46);
      });
    }
  } catch (audioErr) {
    console.warn('[AudioChime] Failed to play chime:', audioErr);
  }
}
