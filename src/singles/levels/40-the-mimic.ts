import { BOSSES } from '../../bosses';
import type { LevelRuntime } from '../../types';

// The Mimic, the boss of the Molten Core: src/bosses.ts
export default function build(L: LevelRuntime): void {
  BOSSES.mimicBoss.build(L);
}
