import type { SaveData, SfxApi } from './types';

let actx: AudioContext | null = null;
let saveRef: SaveData | null = null;
const muted = (): boolean => !!saveRef?.muted;

export function bindAudioSave(save: SaveData): void {
  saveRef = save;
}

export function audioOn(): void {
  if (!actx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      actx = new Ctor();
    } catch {
      return;
    }
  }
  if (actx.state === 'suspended') actx.resume().catch(() => {});
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.06, slide = 0, delay = 0): void {
  if (!actx || muted()) return;
  const t0 = actx.currentTime + delay;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(actx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
function noise(dur: number, vol = 0.15): void {
  if (!actx || muted()) return;
  const len = Math.floor(actx.sampleRate * dur), buf = actx.createBuffer(1, len, actx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = actx.createBufferSource(), g = actx.createGain();
  s.buffer = buf;
  g.gain.value = vol;
  s.connect(g).connect(actx.destination);
  s.start();
}
export const sfx: SfxApi = {
  jump: () => tone(440, 0.1, 'square', 0.04, 320),
  die: () => { noise(0.3, 0.18); tone(180, 0.35, 'sawtooth', 0.06, -140); },
  trap: () => tone(110, 0.18, 'triangle', 0.12, -60),
  thud: () => { noise(0.18, 0.2); tone(70, 0.2, 'sine', 0.2, -30); },
  pop: () => tone(1200, 0.06, 'square', 0.04, -700),
  flip: () => tone(260, 0.22, 'sine', 0.09, 520),
  move: () => tone(700, 0.15, 'triangle', 0.05, 500),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, 'square', 0.05, 0, i * 0.07)),
  reveal: () => tone(880, 0.08, 'triangle', 0.06, 200),
  click: () => tone(600, 0.04, 'square', 0.03),
  laser: () => { tone(1600, 0.3, 'sawtooth', 0.06, -1200); noise(0.15, 0.08); },
};

// ---------------------------------------------------------------- music: a tiny chiptune sequencer
// Each channel is bars of 16 steps (sixteenth notes): a note ('c#4'), '.' rest, '-' hold the last note.
// Channels loop on their own lengths, so a 1-bar drum loop runs under a 4-bar melody.
interface Song { bpm: number; lead?: string[]; bass?: string[]; arp?: string[]; drums?: string[] }
const SONGS: Record<string, Song> = {
  title: { bpm: 96,
    lead: ['d4 - - . a3 - d4 - f4 - - . e4 - d4 -', 'c4 - - . a3 - c4 - e4 - - . d4 - c4 -', 'a#3 - - . f3 - a#3 - d4 - - . c4 - a#3 -', 'a3 - - - c#4 - - - e4 - - - a4 - - -'],
    bass: ['d2 . d2 . d2 . d2 . d2 . d2 . d2 . d2 .', 'c2 . c2 . c2 . c2 . c2 . c2 . c2 . c2 .', 'a#1 . a#1 . a#1 . a#1 . a#1 . a#1 . a#1 . a#1 .', 'a1 . a1 . a1 . a1 . a1 . a1 . a1 . a1 .'],
    drums: ['k . . . s . . . k . k . s . . h'] },
  area0: { bpm: 120, // the upper halls: brisk, almost friendly
    lead: ['a4 . e4 . a4 . b4 . c5 . b4 . a4 . e4 .', 'f4 . c4 . f4 . g4 . a4 . g4 . f4 . e4 .', 'd4 . a3 . d4 . e4 . f4 . e4 . d4 . c4 .', 'e4 . b3 . e4 . g#4 . b4 - - - . . . .'],
    bass: ['a2 . a3 . a2 . a3 . a2 . a3 . a2 . a3 .', 'f2 . f3 . f2 . f3 . f2 . f3 . f2 . f3 .', 'd2 . d3 . d2 . d3 . d2 . d3 . d2 . d3 .', 'e2 . e3 . e2 . e3 . e2 . e3 . e2 . e3 .'],
    drums: ['k . h . s . h . k . k . s . h h'] },
  area1: { bpm: 84, // the crypt: sparse, a tritone, a bell
    lead: ['e4 - - - . . . . g4 - - - f#4 - - -', 'e4 - - - . . . . a#4 - - - - - - -', 'b3 - - - . . . . d4 - - - c4 - - -', 'b3 - - - - - - - . . . . . . . .'],
    bass: ['e2 - - - - - - - - - - - - - - -', 'c2 - - - - - - - b1 - - - - - - -'],
    arp: ['e5 . . . g5 . . . b5 . . . g5 . . .'],
    drums: ['k . . . . . . . . . h . . . . .'] },
  area2: { bpm: 100, // the flooded depths: drips
    lead: ['f#4 - - - - - . . a4 - - - g#4 - - -', 'e4 - - - - - - - . . . . . . . .', 'd4 - - - - - . . f#4 - - - e4 - - -', 'c#4 - - - - - - - . . . . . . . .'],
    arp: ['f#5 . c#5 . a4 . c#5 . f#5 . c#5 . a4 . c#5 .', 'e5 . b4 . g#4 . b4 . e5 . b4 . g#4 . b4 .', 'd5 . a4 . f#4 . a4 . d5 . a4 . f#4 . a4 .', 'c#5 . g#4 . f4 . g#4 . c#5 . g#4 . f4 . g#4 .'],
    bass: ['f#2 . . . . . f#2 . e2 . . . . . e2 .', 'd2 . . . . . d2 . c#2 . . . . . c#2 .'],
    drums: ['k . . h . . s . . h k . . . s .'] },
  area3: { bpm: 140, // the molten core: driving
    lead: ['c4 - - . d#4 - - . g4 - - . f4 - d#4 -', 'd4 - - . c4 - - . b3 - - - g3 - - -'],
    bass: ['c2 c2 c3 c2 c2 c3 c2 c3 c2 c2 c3 c2 d#2 d#3 f2 f3', 'g#1 g#1 g#2 g#1 g#1 g#2 g#1 g#2 g1 g1 g2 g1 g1 g2 b1 b2'],
    drums: ['k . h k s . h . k k h . s . s s'] },
  boss0: { bpm: 152, // the Warden: a march that won't stop
    lead: ['e4 . e4 f4 e4 . b3 . e4 . e4 f4 g4 - f4 -', 'e4 . e4 f4 e4 . b3 . c4 - b3 - a#3 - b3 -', 'g4 . g4 a#4 g4 . d4 . g4 . a4 g4 f4 - e4 -', 'e4 - - - f4 - - - b3 - - - . . . .'],
    bass: ['e2 e2 e3 e2 e2 e3 e2 e3 e2 e2 e3 e2 f2 f3 f2 f3', 'e2 e2 e3 e2 e2 e3 e2 e3 c2 c3 c2 c3 b1 b2 b1 b2'],
    arp: ['e5 . b4 . e5 . f5 . e5 . b4 . g5 . f5 .'],
    drums: ['k . h k s . h k k . h k s s h s'] },
  boss1: { bpm: 126, // the Undertaker: an organ, a waltz gone wrong
    lead: ['a4 - - c5 - - b4 - - g#4 - - a4 - - .', 'f4 - - a4 - - g#4 - - e4 - - d#4 - - .', 'a4 - - e5 - - d5 - - c5 - - b4 - - .', 'g#4 - - - - - e4 - - - - - . . . .'],
    bass: ['a1 . . a2 . . a1 . . a2 . . a1 . . e2', 'f1 . . f2 . . e1 . . e2 . . e1 . . g#1'],
    arp: ['a5 e5 c5 a4 e5 c5 a4 e4 c5 a4 e4 c4 a4 e4 c4 e4'],
    drums: ['k . . h . . s . . h . . k . s h'] },
  boss2: { bpm: 140, // Old Gnasher: churning
    lead: ['f#4 . . f#4 g4 . f#4 . c#5 - - . b4 . a4 .', 'f#4 . . f#4 g4 . f#4 . d4 - - . c#4 - - -'],
    bass: ['f#1 f#2 f#1 f#2 f#1 f#2 f#1 f#2 d1 d2 d1 d2 c#1 c#2 c#1 c#2'],
    arp: ['f#5 c#5 a4 c#5 f#5 c#5 a4 c#5 d5 a4 f#4 a4 c#5 g#4 f4 g#4'],
    drums: ['k h k h s h k h k h k h s s s h'] },
  boss3: { bpm: 168, // the Mimic: frantic
    lead: ['c5 . c5 d#5 . c5 g4 . c5 . c5 d#5 f5 - d#5 -', 'c5 . c5 d#5 . c5 g4 . g#4 - g4 - f4 - g4 -', 'd#5 . d#5 f5 . d#5 c5 . g5 - f5 - d#5 - d5 -', 'c5 - - - . . . . c4 . c4 . c4 . . .'],
    bass: ['c2 c3 c2 c3 c2 c3 c2 c3 g#1 g#2 g#1 g#2 g1 g2 g1 g2', 'c2 c3 c2 c3 c2 c3 c2 c3 f1 f2 f1 f2 g1 g2 b1 b2'],
    drums: ['k h s h k k s h k h s h k s s s'] },
  ending: { bpm: 80, // the treasure room: something's wrong
    lead: ['a3 - - - a#3 - - - a3 - - - a#3 - - -'],
    bass: ['a1 - - - - - - - a1 - - - - - - -'],
    drums: ['k . . . . . . . k . . . . . . .'] },
  win: { bpm: 120,
    lead: ['c5 . c5 . c5 . g4 . a4 - - . c5 - e5 -', 'd5 - - - - - . . c5 - - - - - - -'],
    bass: ['c3 . g2 . c3 . g2 . f2 . c3 . f2 . c3 .', 'g2 . d3 . g2 . d3 . c3 . g2 . c3 . g2 .'],
    drums: ['k . h . s . h . k . h . s . s s'] },
  credits: { bpm: 112, // triumphant march for the credits roll
    lead: ['d4 . f4 . a4 - d5 - c5 - a4 . g4 - f4 -', 'g4 . a#4 . d5 - c5 - a4 - f4 . e4 - d4 -', 'a#3 . d4 . f4 - a#4 - a4 - f4 . c5 - a4 -', 'g4 - a4 - a#4 - c5 - d5 - - - . . . .'],
    bass: ['d2 . d3 . d2 . d3 . c2 . c3 . c2 . c3 .', 'g2 . g3 . c2 . c3 . f2 . f3 . d2 . d3 .', 'a#1 . a#2 . a#1 . a#2 . f2 . f3 . f2 . f3 .', 'g2 . a2 . a#2 . c3 . d3 - - - a2 - - -'],
    arp: ['d5 . a4 . f4 . a4 . c5 . g4 . e4 . g4 .', 'd5 . a#4 . g4 . e4 . c5 . a4 . f4 . e4 .'],
    drums: ['k . h . s . h . k . k . s . h h'] },
};
const midi = (n: string): number => {
  const m = /^([a-g])(#?)(\d)$/.exec(n)!;
  return 12 * (+m[3] + 1) + 'c d ef g a b'.indexOf(m[1]) + (m[2] ? 1 : 0);
};
type Step = { note: string; len: number } | null;
// a channel's bars -> one note or null per step
function track(bars: string[]): Step[] {
  const steps = bars.join(' ').trim().split(/\s+/), out: Step[] = steps.map(() => null);
  let last = -1;
  steps.forEach((tok, i) => {
    if (tok === '-') { if (last >= 0) out[last]!.len++; return; }
    if (tok === '.') { last = -1; return; }
    out[i] = { note: tok, len: 1 };
    last = i;
  });
  if (steps.length % 16) console.warn('song channel is not whole bars:', steps.length);
  return out;
}
type Channel = 'lead' | 'bass' | 'arp' | 'drums';
const PARSED: Record<string, { bpm: number; ch: Array<{ k: Channel; steps: Step[] }> }> = {};
const song = (id: string): (typeof PARSED)[string] =>
  PARSED[id] || (PARSED[id] = { bpm: SONGS[id].bpm, ch: (['lead', 'bass', 'arp', 'drums'] as Channel[]).filter((k) => SONGS[id][k]).map((k) => ({ k, steps: track(SONGS[id][k]!) })) });
let musicOut: GainNode | null = null, noiseBuf: AudioBuffer | null = null;
function voice(type: OscillatorType, freq: number, t0: number, dur: number, vol: number): OscillatorNode {
  const o = actx!.createOscillator(), g = actx!.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(vol, t0);
  g.gain.setValueAtTime(vol, t0 + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(musicOut!);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
  return o;
}
function drum(kind: string, t0: number): void {
  if (kind === 'k') {
    const o = voice('sine', 130, t0, 0.14, 0.32);
    o.frequency.exponentialRampToValueAtTime(40, t0 + 0.12);
    return;
  }
  const src = actx!.createBufferSource(), g = actx!.createGain(), hp = actx!.createBiquadFilter();
  src.buffer = noiseBuf;
  hp.type = 'highpass';
  hp.frequency.value = kind === 'h' ? 7000 : 1500;
  const dur = kind === 'h' ? 0.03 : 0.1, vol = kind === 'h' ? 0.05 : 0.12;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(hp).connect(g).connect(musicOut!);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}
const VOICE: Record<string, [OscillatorType, number]> = { lead: ['square', 0.03], bass: ['triangle', 0.09], arp: ['square', 0.014] };
export const music = {
  id: null as string | null,
  step: 0,
  next: 0,
  want(id: string): void {
    if (id === this.id) return;
    this.id = id;
    this.step = 0;
    if (actx) this.next = actx.currentTime + 0.05;
  },
  // schedule notes a little ahead of the audio clock (setInterval alone is too jittery to play on)
  tick(): void {
    if (!actx || !this.id || muted() || actx.state !== 'running') {
      if (actx) this.next = actx.currentTime + 0.05;
      return;
    }
    if (!musicOut) {
      musicOut = actx.createGain();
      musicOut.gain.value = 0.7;
      musicOut.connect(actx.destination);
      noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.2, actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const S = song(this.id), dt = 60 / S.bpm / 4;
    if (this.next < actx.currentTime - 0.2) this.next = actx.currentTime + 0.05; // tab was asleep: don't catch up
    while (this.next < actx.currentTime + 0.15) {
      for (const c of S.ch) {
        const n = c.steps[this.step % c.steps.length];
        if (!n) continue;
        if (c.k === 'drums') {
          for (const k of n.note) drum(k, this.next);
          continue;
        }
        const [type, vol] = VOICE[c.k];
        voice(type, 440 * 2 ** ((midi(n.note) - 69) / 12), this.next, dt * n.len * (c.k === 'arp' ? 0.6 : 0.95), vol);
      }
      this.step++;
      this.next += dt;
    }
  },
};
setInterval(() => music.tick(), 30);
