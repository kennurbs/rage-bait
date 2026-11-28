import type { ModeId, SaveData } from './types';

export const SAVE_KEY = 'ragebait.save.v1';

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

export function defaultSave(): SaveData {
  return {
    unlocked: 1,
    deaths: 0,
    levelDeaths: {},
    muted: false,
    progress: { single: 1, multi: 1, special: 1 },
    shame: { multi: [0, 0], special: [0, 0] },
  };
}

export function loadSave(rawJson?: string | null): SaveData {
  const def = defaultSave();
  let raw = rawJson;
  if (raw === undefined) {
    try {
      raw = localStorage.getItem(SAVE_KEY);
    } catch {
      raw = null;
    }
  }
  if (!raw) return def;

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return def;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return def;

  const obj = parsed as Record<string, unknown>;
  def.unlocked = posInt(obj.unlocked, 1, 1);
  def.deaths = posInt(obj.deaths, 0);
  def.muted = typeof obj.muted === 'boolean' ? obj.muted : false;

  if (obj.levelDeaths && typeof obj.levelDeaths === 'object' && !Array.isArray(obj.levelDeaths)) {
    for (const [k, v] of Object.entries(obj.levelDeaths as Record<string, unknown>)) {
      const n = posInt(v, -1);
      if (n >= 0) def.levelDeaths[k] = n;
    }
  }

  const prog = obj.progress && typeof obj.progress === 'object' && !Array.isArray(obj.progress)
    ? (obj.progress as Record<string, unknown>)
    : {};
  def.progress = {
    single: posInt(prog.single, def.unlocked, 1),
    multi: posInt(prog.multi, 1, 1),
    special: posInt(prog.special, 1, 1),
  };

  const sh = obj.shame && typeof obj.shame === 'object' && !Array.isArray(obj.shame)
    ? (obj.shame as Record<string, unknown>)
    : {};
  def.shame = {
    multi: pair(sh.multi),
    special: pair(sh.special),
  };

  return def;
}

export function persistSave(save: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* ignore */
  }
}

export function clearSaveStorage(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}
