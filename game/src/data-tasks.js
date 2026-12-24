// Bellward Atlas — thirty-six tasks: a nine-bell story chain (ring every district mini-bell so
// the city can hold still), plus deliveries, checkpoint races, gear collecting, escorting and
// repairs offered around the landmarks. Landmarks are named by index into LANDMARKS.

const ring = (district, giver, line) => ({
  kind: 'ring', district, giver, title: `Ring the ${['Lanternfall', 'Canalworks', 'Kitehill', 'Gearwright', 'Bellward', 'Inkwell', 'Saltmarsh', 'Kilnspire', 'Moonmoth'][district]} mini-bell`,
  brief: 'Reach the district shrine and ring its mini-bell (E). The district settles until the next toll.',
  reward: 60, story: true, line,
});
const deliver = (from, to, cargo, giver, reward) => ({
  kind: 'deliver', from, to, cargo, giver, reward, story: false,
  title: `Deliver the ${cargo}`,
  brief: `Pick up the ${cargo}, then carry it across the atlas. Watch the ribbon after every toll.`,
});
const race = (name, stops, giver, reward) => ({
  kind: 'race', stops, giver, reward, story: false, title: name,
  brief: 'Hit every checkpoint in order, on foot or by vehicle. A toll mid-race redraws your route.',
});
const collect = (district, count, giver, reward) => ({
  kind: 'collect', district, count, giver, reward, story: false,
  title: `Gather ${count} loose gears`,
  brief: 'Brass gears scattered through the district. Walk over them to gather each one.',
});
const escort = (from, to, who, giver, reward) => ({
  kind: 'escort', from, to, who, giver, reward, story: false,
  title: `Escort ${who}`,
  brief: `${who} follows you. Lead them to the marked landmark; if a toll turns a district, wait for them.`,
});
const repair = (district, what, giver, reward) => ({
  kind: 'repair', district, what, giver, reward, story: false,
  title: `Repair the ${what}`,
  brief: `Three broken ${what} markers in the district. Stand close and hold E to mend each.`,
});

export const TASKS = [
  // The story chain: nine mini-bells, one per district, in walking order from the heart.
  ring(4, 'Bellkeeper Odo', 'Start with our own bell, atlas-keeper. Feel how the city exhales.'),
  ring(0, 'Mira of the Lanterns', 'Our lanterns sway when the district turns. Ring us steady, please.'),
  ring(1, 'Lockkeeper Sora', 'The canal sloshes over the towpath at every toll. Settle us.'),
  ring(2, 'Kite-master Pell', 'Kites tangle when Kitehill turns. One ring, and the wind behaves.'),
  ring(3, 'Gearwright Bram', 'Our gears mesh best when the Row holds still. Ring it true.'),
  ring(5, 'Librarian Ines', 'The shelves lean after a toll. Ring, and the books forgive us.'),
  ring(6, 'Crane-hand Yuki', 'Boats swing on the crane when we turn. Steady the docks.'),
  ring(7, 'Kiln-mother Rhea', 'Wet clay cracks if the yards jolt. Ring gently, keeper.'),
  ring(8, 'Moth-keeper Sana', 'The moths scatter at every toll. Ring them home.'),
  // Deliveries between landmarks (indices into LANDMARKS).
  deliver(2, 13, 'noodle broth flask', 'Stall-keeper Fenn', 45),
  deliver(10, 22, 'glaze sample crate', 'Smith Cas', 55),
  deliver(15, 4, 'waterproof star charts', 'Librarian Ines', 50),
  deliver(19, 0, 'pearl string', 'Pearl-sorter Aya', 65),
  deliver(6, 25, 'moonmoth silk kite', 'Kite-master Pell', 60),
  deliver(21, 9, 'bell-bronze ingot', 'Kiln-mother Rhea', 70),
  deliver(14, 17, 'fresh bell-key blanks', 'Key-cutter Nils', 55),
  deliver(8, 23, 'orchard pear basket', 'Orchardist Lena', 45),
  deliver(26, 12, 'night lamp oil', 'Moth-keeper Sana', 75),
  // Checkpoint races across districts.
  race('Lantern Dash', [0, 12, 15], 'Courier Kip', 80),
  race('Canal Circuit', [3, 18, 21], 'Boat-hand Ruth', 90),
  race('Nine Gates Sprint', [9, 12, 24, 6], 'Courier Kip', 120),
  race('Kiln to Kite Run', [21, 12, 6], 'Glider Alba', 95),
  race('Ink and Salt Relay', [15, 12, 18], 'Scribe Veda', 85),
  race('Moonmoth Night Loop', [24, 26, 12, 0], 'Moth-keeper Sana', 130),
  // Gear collecting, one sweep per flavour of district.
  collect(3, 6, 'Gearwright Bram', 50),
  collect(0, 5, 'Mira of the Lanterns', 40),
  collect(7, 6, 'Kiln-mother Rhea', 50),
  collect(1, 5, 'Lockkeeper Sora', 45),
  collect(8, 5, 'Moth-keeper Sana', 45),
  collect(5, 5, 'Librarian Ines', 45),
  // Escorts.
  escort(13, 15, 'Archivist Emric', 'Archivist Emric', 70),
  escort(1, 19, 'Fisher Hana', 'Fisher Hana', 75),
  escort(25, 6, 'Songster Orin', 'Songster Orin', 80),
  // Repairs.
  repair(0, 'lantern posts', 'Mira of the Lanterns', 55),
  repair(6, 'dock winches', 'Crane-hand Yuki', 60),
  repair(2, 'kite winches', 'Kite-master Pell', 55),
];

export const STORY_INTRO = [
  'Bellkeeper Odo: "Atlas-keeper, the Great Bell tolls every ninety seconds, and one district turns a quarter-turn with it. Streets reconnect, gates move, and every route in the city redraws itself."',
  'Odo: "Ring the mini-bell in each of the nine districts and the city will hold still at last. Follow the golden ribbon — it re-routes itself after every toll."',
  'Odo: "Walk with WASD, sprint with Shift, interact with E, drive with F. Press M for the atlas, Q to spend a bell-key and toll early. Now — the bell is already counting."',
];

export const STORY_ENDING = [
  'The ninth mini-bell rings, and the Great Bell answers — once, softly, like a held breath released.',
  'For the first time in living memory, no district turns. Lanternfall faces the canal. The atlas stays drawn.',
  'Bellkeeper Odo hangs your ribbon in the Archive: the first route that never needed redrawing.',
  'You may keep wandering the still city, finishing tasks, or start a new atlas from the pause menu.',
];

export const HELP_LINES = [
  ['WASD / Arrows', 'Walk (or steer your vehicle)'],
  ['Shift', 'Sprint (drains stamina)'],
  ['E', 'Talk, pick up, ring, repair (hold)'],
  ['F', 'Enter / leave the nearest vehicle'],
  ['M or Tab', 'Open the full atlas map'],
  ['Q', 'Spend a bell-key: toll the Great Bell now'],
  ['Mouse wheel', 'Camera zoom'],
  ['Click', 'Set a custom route pin on the atlas'],
  ['P / Esc', 'Pause'],
  ['N', 'Toggle music'],
];
