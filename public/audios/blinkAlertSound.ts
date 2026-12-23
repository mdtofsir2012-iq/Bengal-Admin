/**
 * Utility for playing periodic sidebar blink alert warning chime.
 * Synthesizes a subtle, clear double-pulse alert tone via Web Audio API.
 */

let audioContextInstance: AudioContext | null = null;

export const playBlinkAlertSound = () => {
  try {
    if (typeof window === "undefined") return;

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioContextInstance || audioContextInstance.state === "closed") {
      audioContextInstance = new AudioContextClass();
    }
    const ctx = audioContextInstance;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const t = ctx.currentTime;

    const playPulse = (freq: number, startTime: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2000, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.45, startTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.14);
    };

    // First pulse at 880Hz, second pulse 120ms later at 1046.5Hz
    playPulse(880, t);
    playPulse(1046.5, t + 0.12);
  } catch {
    // Ignore audio permission errors
  }
};
