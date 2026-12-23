/**
 * Studio-Grade Mechanical Clock Tick Sound Generator (Web Audio API)
 * Crisp, Loud, Crystal-Clear Mechanical Clock Tick
 */

let audioContextInstance: AudioContext | null = null;

export const playClockTickSound = () => {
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

    // 1. Master Output Gain (Boosted to loud, clear, crisp audible volume)
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.65, t);

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(2200, t);
    bandpass.Q.setValueAtTime(1.5, t);

    // 2. High-frequency click impulse (Clock escapement pallet strike)
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();

    clickOsc.type = "sine";
    clickOsc.frequency.setValueAtTime(2800, t);
    clickOsc.frequency.exponentialRampToValueAtTime(300, t + 0.012);

    clickGain.gain.setValueAtTime(0.0001, t);
    clickGain.gain.linearRampToValueAtTime(0.9, t + 0.0015);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);

    clickOsc.connect(clickGain);
    clickGain.connect(bandpass);

    // 3. Wooden frame resonance (Warm clock casing click)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();

    bodyOsc.type = "triangle";
    bodyOsc.frequency.setValueAtTime(650, t);
    bodyOsc.frequency.exponentialRampToValueAtTime(160, t + 0.02);

    bodyGain.gain.setValueAtTime(0.0001, t);
    bodyGain.gain.linearRampToValueAtTime(0.6, t + 0.0015);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(bandpass);

    bandpass.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Precise sub-millisecond scheduling
    clickOsc.start(t);
    bodyOsc.start(t);

    clickOsc.stop(t + 0.013);
    bodyOsc.stop(t + 0.021);
  } catch {
    // Ignore audio permission errors
  }
};

export const playSynthesizedClockTick = playClockTickSound;
