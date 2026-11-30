import { BOSS_ART } from '../draw';
import type { Level } from '../level';
import { DEATH, KILLER } from '../lines';
import { B } from './shared';
import './warden';
import './undertaker';
import './gnasher';
import './mimic';

export const BOSSES: Record<string, { build(L: Level): void }> = B;
// the bosses' death lines and streak names join the rest; their art is drawn by draw.ts
Object.assign(DEATH, B.lines);
Object.assign(KILLER, B.killers);
for (const k of Object.keys(B)) if (B[k].draw) BOSS_ART[k] = B[k];
