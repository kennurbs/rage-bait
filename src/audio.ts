import type { SaveData, SfxApi } from './types';

let actx: AudioContext | null = null;
let dieBuf: AudioBuffer | null = null;
let thudBuf: AudioBuffer | null = null;
let saveRef: SaveData | null = null;

export function bindAudioSave(save: SaveData): void {
  saveRef = save;
}

function makeNoiseBuf(ctx: AudioContext, dur: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  return buf;
}

export function audioOn(): void {
  if (!actx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      actx = new Ctor();
      dieBuf = makeNoiseBuf(actx, 0.3);
      thudBuf = makeNoiseBuf(actx, 0.18);
    } catch {
      return;
    }
  }
  if (actx.state === 'suspended') actx.resume().catch(() => {});
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.06, slide = 0, delay = 0): void {
  if (!actx || saveRef?.muted) return;
  const t0 = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(actx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function playNoise(buf: AudioBuffer | null, vol: number): void {
  if (!actx || !buf || saveRef?.muted) return;
  const s = actx.createBufferSource();
  const g = actx.createGain();
  s.buffer = buf;
  g.gain.value = vol;
  s.connect(g).connect(actx.destination);
  s.start();
}

export const sfx: SfxApi = {
  jump: () => tone(440, 0.1, 'square', 0.04, 320),
  die: () => {
    playNoise(dieBuf, 0.18);
    tone(180, 0.35, 'sawtooth', 0.06, -140);
  },
  trap: () => tone(110, 0.18, 'triangle', 0.12, -60),
  thud: () => {
    playNoise(thudBuf, 0.2);
    tone(70, 0.2, 'sine', 0.2, -30);
  },
  pop: () => tone(1200, 0.06, 'square', 0.04, -700),
  flip: () => tone(260, 0.22, 'sine', 0.09, 520),
  move: () => tone(700, 0.15, 'triangle', 0.05, 500),
  win: () => {
    const notes = [523, 659, 784, 1046];
    for (let i = 0; i < notes.length; i++) tone(notes[i], 0.14, 'square', 0.05, 0, i * 0.07);
  },
  reveal: () => tone(880, 0.08, 'triangle', 0.06, 200),
  click: () => tone(600, 0.04, 'square', 0.03),
};
