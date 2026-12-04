/** Tiny synthesized sound effects (Web Audio, no files). */
let ctx: AudioContext | null = null;
const audio = () => (ctx ??= new AudioContext());

/** Burst of filtered noise: thud (low) to glass (high). */
function noise(ms: number, freq: number, gain: number) {
  const a = audio();
  const len = Math.floor((a.sampleRate * ms) / 1000);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(a.destination);
  src.start();
}

function tone(freq: number, ms: number, gain: number) {
  const a = audio();
  const o = a.createOscillator();
  const g = a.createGain();
  o.frequency.setValueAtTime(freq, a.currentTime);
  o.frequency.exponentialRampToValueAtTime(freq * 1.5, a.currentTime + ms / 1000);
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + ms / 1000);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(a.currentTime + ms / 1000);
}

const safe = (fn: () => void) => () => {
  try {
    fn();
  } catch {
    // audio unavailable: silent
  }
};

export const sfx = {
  swing: safe(() => noise(120, 900, 0.08)),
  crack: safe(() => noise(140, 2200, 0.35)),
  smash: safe(() => {
    noise(450, 3200, 0.45);
    noise(250, 300, 0.4);
  }),
  thud: safe(() => noise(380, 160, 0.6)),
  barrier: safe(() => tone(520, 350, 0.15)),
};
