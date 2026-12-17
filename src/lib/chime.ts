// A soft two-note bell made in the browser, so no audio files are needed.
let ctx: AudioContext | null = null;

export function chime(freq: number) {
  try {
    ctx ||= new AudioContext();
    const t = ctx.currentTime;
    for (const [f, delay] of [[freq, 0], [freq * 1.5, 0.12]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t + delay);
      g.gain.linearRampToValueAtTime(0.18, t + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 1.2);
      o.connect(g).connect(ctx.destination);
      o.start(t + delay);
      o.stop(t + delay + 1.3);
    }
  } catch {}
}
