/**
 * Studio-Grade Universal Enterprise Notification Sound (Web Audio API)
 * Crystal-clear, harmonious ascending triple-cascade bell chord with sparkling overtone shimmer.
 */

let audioContextInstance: AudioContext | null = null;

export const playNotificationSound = () => {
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

    // Master Output Gain
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.5, t);

    // Warm Lowpass Filter
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(3200, t);
    filter.Q.setValueAtTime(1.0, t);

    masterGain.connect(filter);
    filter.connect(ctx.destination);

    // Harmonious Ascending Triad Chord (C5, E5, G5, C6)
    const frequencies = [523.25, 659.25, 783.99, 1046.50];

    frequencies.forEach((freq, index) => {
      const startTime = t + index * 0.08; // Staggered arpeggio cascade

      // Sine fundamental for pure bell tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(0.35, startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.45);

      osc.connect(gain);
      gain.connect(masterGain);

      osc.start(startTime);
      osc.stop(startTime + 0.48);

      // Triangle harmonic overtone for warmth
      const harmonicOsc = ctx.createOscillator();
      const harmonicGain = ctx.createGain();

      harmonicOsc.type = "triangle";
      harmonicOsc.frequency.setValueAtTime(freq * 2, startTime);

      harmonicGain.gain.setValueAtTime(0.0001, startTime);
      harmonicGain.gain.linearRampToValueAtTime(0.15, startTime + 0.008);
      harmonicGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.25);

      harmonicOsc.connect(harmonicGain);
      harmonicGain.connect(masterGain);

      harmonicOsc.start(startTime);
      harmonicOsc.stop(startTime + 0.28);
    });
  } catch {
    // Ignore audio permission errors
  }
};
