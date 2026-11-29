import { BOSSES } from '../../bosses';
import type { LevelRuntime } from '../../types';

// The Warden, the boss of the Upper Halls: src/bosses.ts
export default function build(L: LevelRuntime): void {
  BOSSES.warden.build(L);
}
