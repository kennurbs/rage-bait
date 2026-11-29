// Death messages, one pool per way of dying (see Level.deathKind). {o} = the other player in 2-player modes.
// The bosses add theirs (bosses.ts: lines, killers).
export const DEATH: Record<string, string[]> = {
  spikes: ['spikes. the pointy end is the bad end.', 'you found the spikes. face first.', 'those spikes were right there.', 'walked onto spikes. on purpose?'],
  ceiling: ['ceiling spikes. you jumped right in.', 'look up. the spikes were.', 'headbutted the spikes. spikes won.'],
  popped: ['those spikes were not there a second ago.', 'the floor grew teeth.', 'surprise spikes!', 'hidden spikes. trust no tile.'],
  saw: ['walked into a saw. it was just sitting there.', 'the saw did not even have to move.', 'you hugged a saw blade.'],
  sawMoving: ['the saw came for you.', 'outrun by a saw blade.', 'that saw had somewhere to be. so did you.'],
  sawBuried: ['the saw was hiding in the wall.', 'it came out of the wall. walls do that here.'],
  laser: ['that laser was already on.', 'walked into a glowing beam. bold.', 'the beam was on. it is still on.'],
  laserOn: ['the laser switched on. you were in it.', 'watch the beam blink. then go.', 'bad timing. well done, knight.'],
  fell: ['the pit was not a shortcut.', 'you jumped into a hole.', 'gravity: 1, you: 0', 'missed the ledge. by a lot.'],
  fellUp: ['you fell UP. impressive.', 'gravity flipped. you did not.', 'off into the sky. bye.'],
  fakeFloor: ['that floor was fake.', 'not every block is a block.', 'you stood on a floor that was not there.'],
  crumble: ['the floor dropped out from under you.', 'that ledge gave up before you did.', 'the floor left. you followed.'],
  other: ['the level got you.', 'that one was mean. sorry. (not sorry)'],
  crushFall: ['a block fell on you. look up next time.', 'flattened by falling stone.', 'the ceiling came down. on you.'],
  crushGate: ['the gate closed on you.', 'caught in the gate. the gate won.'],
  crusher: ['you stood under the big heavy thing.', 'the crusher crushed. as advertised.', 'flattened. pancake knight.'],
  crushCrate: ['squished by a crate. a CRATE.', 'crate: 1, knight: 0'],
  crushed: ['squished between the walls.', 'the walls closed in. so did you.', 'pinned between two blocks.'],
  mimic: ['that was not a crate.', 'the crate bit you.', 'you touched a mimic. it touched back.'],
  pickup: ['that heart had teeth.', 'free life. sure.', 'it was bait. it is always bait.'],
  redLight: ['you moved on red.', 'red means stop.', 'it said stop. it SAW that.'],
  restart: ['pressed R. respect.', 'self-destruct. clean.', 'starting over. wise.'],
  chainFell: ['you both went down. together.', 'til death do you part. so, now.', 'chained to dead weight.'],
  chainDropped: ['{o} could not hold you.', '{o} let you dangle. then drop.'],
  slime: ['dissolved by a slime. jump on its head.', 'the slime won. you are supposed to step on it.', 'hugged a green blob. bold strategy.'],
  goblin: ['stabbed by a goblin. stomp, do not hug.', 'a goblin got you. jump on its head next time.', 'outplayed by a three-foot goblin.'],
  archer: ['ran straight into the goblin archer.', 'stomp the archer, do not kiss the bow.'],
  goblinArrow: ['shot by a goblin archer. the red line was a hint.', 'arrow to the helmet. dodge or stomp the archer.', 'goblin archery: surprisingly accurate.'],
};
// what the streak line calls each killer, when the same thing gets you 3+ times in a row
export const KILLER: Record<string, string> = {
  spikes: 'spikes', ceiling: 'ceiling spikes', popped: 'hidden spikes', saw: 'saw', sawMoving: 'saw', sawBuried: 'saw',
  laser: 'laser', laserOn: 'laser', fell: 'pit', fellUp: 'sky', fakeFloor: 'fake floor', crumble: 'falling floor',
  crushFall: 'falling block', crushGate: 'gate', crusher: 'crusher', crushCrate: 'crate', crushed: 'walls', mimic: 'mimic', pickup: 'fake heart', redLight: 'red light',
  chainFell: 'chain', chainDropped: 'chain', slime: 'slime', goblin: 'goblin', archer: 'goblin archer', goblinArrow: 'goblin arrow',
};
export const MOCK_LINES = [
  '{l} died {n} times. {w} did the work.', '{w} carried. {l} was luggage.', '{l}: {n} deaths. legendary.',
  '{l} should hold the controller the right way up.', '{w} would like a refund on {l}.',
];
export const WIN_LINES = ['NICE', 'OKAY FINE', 'LUCKY', 'HMPH'];
