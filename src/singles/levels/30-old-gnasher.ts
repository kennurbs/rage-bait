import { BOSSES } from '../../bosses';
import type { LevelRuntime } from '../../types';

// Old Gnasher, the boss of the Flooded Depths: src/bosses.ts
export default function build(L: LevelRuntime): void {
  BOSSES.gnasher.build(L);
}
