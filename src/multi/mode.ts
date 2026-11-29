import { registerMode } from '../helpers';
import type { GameMode, LevelBuild } from '../types';

const loaders = import.meta.glob<{ default: LevelBuild }>('./levels/*.ts');

export const multiMode: GameMode = {
  id: 'multi',
  name: 'MULTIPLAYER',
  sub: '2P · one keyboard',
  players: 2,
  hint: 'P1: A/D move, W jump   ·   P2: ←/→ move, ↑ jump',
  endSub: 'together. somehow.',
  loaders,
  levels: [
    ['01-hold-the-door.ts', 'Hold The Door'],
    ['02-boost.ts', 'Boost'],
    ['03-angry-plate.ts', 'Angry Plate'],
    ['04-two-keys.ts', 'Two Keys'],
    ['05-going-up.ts', 'Going Up'],
    ['06-two-lanes.ts', 'Two Lanes'],
    ['07-weight-limit.ts', 'Weight Limit'],
    ['08-swap-meet.ts', 'Swap Meet'],
    ['09-crate-expectations.ts', 'Crate Expectations'],
    ['10-trust-issues.ts', 'Trust Issues'],
    ['11-hot-potato.ts', 'Hot Potato'],
    ['12-switcheroo.ts', 'Switcheroo'],
    ['13-chain-reaction.ts', 'Chain Reaction'],
    ['14-gravity-split.ts', 'Gravity Split'],
    ['15-detonator.ts', 'Detonator'],
    ['16-the-see-saw.ts', 'The See-Saw'],
    ['17-mimic-city.ts', 'Mimic City'],
    ['18-rope-a-dope.ts', 'Rope-a-Dope'],
    ['19-the-big-push.ts', 'The Big Push'],
    ['20-no-way-out.ts', 'No Way Out'],
    ['21-laser-gate.ts', 'Laser Gate'],
    ['22-ladder-boost.ts', 'Ladder Boost'],
    ['23-crate-relay.ts', 'Crate Relay'],
    ['24-double-lift.ts', 'Double Lift'],
    ['25-speed-trap.ts', 'Speed Trap'],
    ['26-mirror-twins.ts', 'Mirror Twins'],
    ['27-ceiling-walk.ts', 'Ceiling Walk'],
    ['28-false-floor.ts', 'False Floor'],
    ['29-crusher-tag.ts', 'Crusher Tag'],
    ['30-red-light-duo.ts', 'Red Light Duo'],
    ['31-swap-elevator.ts', 'Swap Elevator'],
    ['32-mimic-gauntlet.ts', 'Mimic Gauntlet'],
    ['33-headstack-hotel.ts', 'Headstack Hotel'],
    ['34-lag-swap.ts', 'Lag Swap'],
    ['35-split-lanes-ii.ts', 'Split Lanes II'],
    ['36-bridge-collapse.ts', 'Bridge Collapse'],
    ['37-trapdoor-relay.ts', 'Trapdoor Relay'],
    ['38-fakeout-plaza.ts', 'Fakeout Plaza'],
    ['39-twin-saws.ts', 'Twin Saws'],
    ['40-co-op-finale.ts', 'Co-op Finale'],
  ],
};

export function registerMultiMode(): void {
  registerMode(multiMode);
}
