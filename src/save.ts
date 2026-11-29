// Saves. Each knight (local profile) has its own save; knight 0 keeps the original key, so old saves become the first
// knight. Loading validates every field, so a corrupt save comes back as clean defaults instead of crashing the game.
import type { Knight, ModeId, SaveData } from './types';

export const SAVE_KEY = 'ragebait.save.v1';
export const KNIGHTS_KEY = 'ragebait.knights.v1';
export const MAX_KNIGHTS = 8;
export const saveKey = (id: number): string => (id ? `${SAVE_KEY}:${id}` : SAVE_KEY);

// single-player keys stay numeric so old saves keep their per-level death counts
export function dkey(mode: ModeId, idx: number): string {
  return mode === 'single' ? String(idx) : `${mode}:${idx}`;
}

function posInt(v: unknown, fallback: number, min = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : fallback;
}
function pair(v: unknown): [number, number] {
  if (!Array.isArray(v) || v.length < 2) return [0, 0];
  return [posInt(v[0], 0), posInt(v[1], 0)];
}
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
function counts(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(obj(v))) {
    const c = posInt(n, -1);
    if (c >= 0) out[k] = c;
  }
  return out;
}

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export function loadSave(id = 0): SaveData {
  let o: Record<string, unknown> = {};
  try {
    o = obj(JSON.parse(read(saveKey(id)) || 'null'));
  } catch {
    o = {};
  }
  const unlocked = posInt(o.unlocked, 1, 1);
  const prog = obj(o.progress);
  const progress = { single: posInt(prog.single, unlocked, 1), multi: posInt(prog.multi, 1, 1), special: posInt(prog.special, 1, 1) };
  const sh = obj(o.shame);
  const best = { ...progress, ...counts(o.best) };
  return {
    unlocked,
    deaths: posInt(o.deaths, 0),
    levelDeaths: counts(o.levelDeaths),
    muted: o.muted === true,
    calm: o.calm === true,
    progress,
    shame: { multi: pair(sh.multi), special: pair(sh.special) },
    best,
    causes: counts(o.causes),
    // boss intros seen this session: never restored, so a boss's intro, tour and guide play the first time you enter
    // its level after loading the game (kept for good, a knight that had met a boss never saw them again)
    seen: {},
  };
}

export function persistSave(save: SaveData, id = 0): void {
  try {
    localStorage.setItem(saveKey(id), JSON.stringify(save));
  } catch {
    /* ignore */
  }
}

export interface Knights {
  cur: number;
  next: number;
  list: Knight[];
}
export function loadKnights(): Knights {
  try {
    const k = obj(JSON.parse(read(KNIGHTS_KEY) || 'null'));
    const list = Array.isArray(k.list)
      ? k.list.filter((q): q is Knight => !!q && typeof q.id === 'number' && typeof q.name === 'string')
      : [];
    if (list.length) {
      const cur = list.some((q) => q.id === k.cur) ? (k.cur as number) : list[0].id;
      return { cur, next: Math.max(posInt(k.next, 1), ...list.map((q) => q.id + 1)), list };
    }
  } catch {
    /* ignore */
  }
  return { cur: 0, next: 1, list: [{ id: 0, name: 'KNIGHT' }] };
}
export function persistKnights(k: Knights): void {
  try {
    localStorage.setItem(KNIGHTS_KEY, JSON.stringify(k));
  } catch {
    /* ignore */
  }
}
export function removeSave(id: number): void {
  try {
    localStorage.removeItem(saveKey(id));
  } catch {
    /* ignore */
  }
}
