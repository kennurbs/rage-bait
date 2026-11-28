import { BOSSES } from '../../bosses';
import type { LevelRuntime } from '../../types';

// The Undertaker, the boss of the Crypt: src/bosses.ts
export default function build(L: LevelRuntime): void {
  BOSSES.undertaker.build(L);
}
