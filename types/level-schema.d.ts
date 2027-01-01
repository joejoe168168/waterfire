// Canonical typed schema for Water Jac & Fire Jay levels and entities.
// Validated against runtime engine & all levels by check-invariants.cjs.
// Season 4's element entities are handled by season4-mechanics.js through Level.extend(),
// Season 5's by season5-mechanics.js, -2.js, -3.js and -4.js in the same way.

export type SeasonId = 1 | 2 | 3 | 4 | 5;
export type HeroKind = 'fire' | 'water';
export type TileChar = '#' | '.' | 'x' | 'i' | 'L' | '~' | 'G' | 'F' | 'W' | 'f' | 'w' | 'r' | 'b' | '*';

/** Boolean trigger expression over producer IDs (`A`, `A&B`, `A|B`). */
export type TriggerExpr = string;

export interface TilePoint {
  x: number;
  y: number;
}

export interface PulleyArm extends TilePoint {
  w: number;
}

export type EntityType =
  | 'plat'
  | 'lever'
  | 'button'
  | 'box'
  | 'pulley'
  | 'timer'
  | 'fan'
  | 'portal'
  | 'emitter'
  | 'mirror'
  | 'sensor'
  | 'frost'
  | 'fairy'
  | 'ring'
  | 'spring'
  | 'bridge'
  | 'belt'
  | 'gpad'
  | 'cannon'
  | 'current'
  | 'barrier'
  | 'phase'
  | 'bramble'
  | 'plant'
  | 'brazier'
  | 'iceblock'
  | 'basin'
  | 'crust'
  | 'kettle'
  | 'rod'
  | 'coil'
  | 'orb'
  | 'jelly'
  | 'vine'
  | 'pip'
  | 'snack'
  | 'crack'
  | 'egg'
  | 'roll'
  | 'gust'
  | 'seesaw'
  | 'bell'
  | 'mill'
  | 'sway'
  | 'target'
  | 'storm'
  | 'baron'
  | 'echo'
  | 'cart'
  | 'glow'
  | 'copycat'
  | 'chime'
  | 'song'
  | 'beat'
  | 'shift'
  | 'pour'
  | 'heart'
  | 'sneeze'
  | 'mother'
  | 'mole';


export type EntityDef =
  | { t: 'plat'; x: number; y: number; w?: number; h?: number; to?: TilePoint; id?: TriggerExpr; auto?: boolean; speed?: number; pause?: number }
  | { t: 'lever'; x: number; y: number; id: string; flip?: boolean; only?: HeroKind; ceil?: boolean }
  | { t: 'button'; x: number; y: number; id: string; only?: HeroKind; ceil?: boolean }
  | { t: 'box'; x: number; y: number; mirror?: '/' | '\\' }
  | { t: 'pulley'; a: PulleyArm; b: PulleyArm; dy: number }
  | { t: 'timer'; x: number; y: number; id: string; dur?: number; only?: HeroKind }
  | { t: 'fan'; x: number; y: number; w?: number; h?: number; id?: TriggerExpr }
  | { t: 'portal'; a: TilePoint; b: TilePoint }
  | { t: 'emitter'; x: number; y: number; dir: 'r' | 'l' | 'u' | 'd'; id?: TriggerExpr }
  | { t: 'mirror'; x: number; y: number; a: '/' | '\\'; id?: TriggerExpr }
  | { t: 'sensor'; x: number; y: number; id: string }
  | { t: 'frost'; x: number; y: number; w?: number; h?: number; id: TriggerExpr; flip?: boolean }
  | { t: 'fairy'; x: number; y: number }
  | { t: 'ring'; x: number; y: number; id: string }
  | { t: 'spring'; x: number; y: number; power?: number; vx?: number; id?: TriggerExpr; only?: HeroKind }
  | { t: 'bridge'; x: number; y: number; w?: number; id?: TriggerExpr; flip?: boolean; elem?: HeroKind | 'both' }
  | { t: 'belt'; x: number; y: number; w?: number; dir?: 1 | -1; speed?: number; id?: TriggerExpr }
  | { t: 'gpad'; x: number; y: number; dir?: -1 | 0 | 1; id?: TriggerExpr; only?: HeroKind; ceil?: boolean }
  | { t: 'cannon'; x: number; y: number; vx?: number; vy?: number; hold?: number; id?: TriggerExpr; only?: HeroKind }
  | { t: 'current'; x: number; y: number; w?: number; h?: number; fx?: number; fy?: number; id?: TriggerExpr; rev?: boolean; only?: HeroKind }
  | { t: 'barrier'; x: number; y: number; w?: number; h?: number; elem?: HeroKind | 'box' | 'solid'; id?: TriggerExpr; flip?: boolean }
  | { t: 'phase'; x: number; y: number; w?: number; h?: number; id: TriggerExpr; state?: 0 | 1 }
  /** Thorns Fire Jay burns by touch; `seed` marks the bulb (or bulbs) Water Jac wakes to regrow them. */
  | { t: 'bramble'; x: number; y: number; w?: number; h?: number; seed?: TilePoint | TilePoint[] }
  /** Pot whose leaf (w tiles wide) rises h tiles when watered; `id` also powers other things while grown. */
  | { t: 'plant'; x: number; y: number; w?: number; h?: number; id?: string; grown?: boolean; speed?: number }
  | { t: 'brazier'; x: number; y: number; id: string; lit?: boolean; keep?: boolean }
  /** `back`: seconds until a melted block freezes again. */
  | { t: 'iceblock'; x: number; y: number; w?: number; h?: number; id?: string; back?: number }
  | { t: 'basin'; x: number; y: number; w: number; h: number; id: TriggerExpr; flip?: boolean }
  /** Covers lava tiles; hard while powered. */
  | { t: 'crust'; x: number; y: number; w: number; h?: number; id: TriggerExpr; flip?: boolean }
  | { t: 'kettle'; x: number; y: number; id: string; dur?: number }
  /** `relay`: carries the storm on but does not start it. */
  | { t: 'rod'; x: number; y: number; id?: TriggerExpr; relay?: boolean }
  | { t: 'coil'; x: number; y: number; id: string }
  | { t: 'orb'; x: number; y: number }
  /* Season 5, Realm I: rooms with `powers: true`. */
  /** Mushroom cap w tiles wide (2); y is the tile above the ground it stands on. */
  | { t: 'jelly'; x: number; y: number; w?: number }
  /** Hangs len tiles down from the top edge of its tile. */
  | { t: 'vine'; x: number; y: number; len: number }
  /** The baby dragon. `egg`: hatches at a touch, or when a rolling egg in the room reaches its end. `hide`: waits behind cracked stone. */
  | { t: 'pip'; x: number; y: number; egg?: boolean; hide?: boolean; grown?: boolean }
  /** `back`: seconds until a new one grows (6). */
  | { t: 'snack'; x: number; y: number; kind: 'fire' | 'dew'; back?: number }
  /** With an id it is also a switch that stays on once broken. */
  | { t: 'crack'; x: number; y: number; w?: number; h?: number; id?: string }
  /** The golden egg: one per room, never needed to finish. */
  | { t: 'egg'; x: number; y: number }
  /** Rolls along path (points may be fractional; y is the tile it rolls in). `start` waits for a switch;
      `id` turns on when it arrives. An egg waits at closed gates, a boulder breaks cracked stone and hurts. */
  | { t: 'roll'; path: TilePoint[]; speed?: number; kind?: 'egg' | 'boulder'; id?: string; start?: TriggerExpr }
  /** Grumble the mole. x,y: the left of his two columns and the row he stands in. Powers the id `mole` after his third hat. */
  | { t: 'mole'; x: number; y: number }
  /* Season 5, Realm II. */
  /** Box of wind, top left x, y. Calm for `off` s (the last 0.6 s warn), then wind for `on` s; off: 0 blows always. force 2: nobody walks against it. */
  | { t: 'gust'; x: number; y: number; w: number; h: number; dir?: 'left' | 'right' | 'up'; on?: number; off?: number; phase?: number; force?: 1 | 2; when?: TriggerExpr; until?: TriggerExpr; crates?: number }
  /** Pivot in cell x, y on its floor, plank w tiles wide (7). `low`: the end that starts down (left). */
  | { t: 'seesaw'; x: number; y: number; w?: number; low?: 'left' | 'right' }
  /** Hangs len tiles down from the top edge of cell x, y. A strong swing turns id on for 3 s. */
  | { t: 'bell'; x: number; y: number; len: number; id?: string }
  /** Hub in cell x, y; r: tiles to the platforms; sec: one turn. */
  | { t: 'mill'; x: number; y: number; r: number; arms?: number; sec?: number; dir?: 1 | -1; when?: TriggerExpr }
  /** Rope bridge from x to x + w - 1, level with the top edge of row y. */
  | { t: 'sway'; x: number; y: number; w: number }
  | { t: 'target'; x: number; y: number; id?: string }
  /** Deadly wall coming from the left. Without `start` it waits until a hero has moved. */
  | { t: 'storm'; from?: number; speed?: number; start?: TriggerExpr }
  /** Baron Bluster (season5-baron.js). x: the middle he changes sides around. Needs one bell. Powers his id after the third hit. */
  | { t: 'baron'; x: number; id?: string }
  /* Season 5, Realm III. */
  /** Clock plate: records the hero who steps on it for sec s (6), then an echo of that hero does the same once. */
  | { t: 'echo'; x: number; y: number; sec?: number; who?: HeroKind }
  /** Points are the cells the cart stands in; the rail lies on their floor. `id` is true while it waits at the far end
      (loop: after the first round), alt.id at the end of the branch taken at point number `at` while `when` is true. */
  | { t: 'cart'; path: TilePoint[]; speed?: number; loop?: boolean; id?: string; alt?: { at: number; path: TilePoint[]; when: TriggerExpr; id?: string } }
  /** Solid only while lit. h: 1 is a thin floor, more is a full block. `when`: can be lit only while that switch is on. */
  | { t: 'glow'; x: number; y: number; w: number; sec?: number; h?: number; when?: TriggerExpr }
  | { t: 'chime'; x: number; y: number; note: 1 | 2 | 3 | 4 | 5 }
  /** True for good once the chimes rang in this order. x, y: cell of an optional board that shows the tune. */
  | { t: 'song'; notes: (1 | 2 | 3 | 4 | 5)[]; id: string; x?: number; y?: number }
  /** The Copycat: x, y is the cell of its stage. Plate `phase` 1 works in round 1, 2 in round 2 (only while `on` is true), both in round 3. `id` stays true after the third hit. */
  | { t: 'copycat'; x: number; y: number; id: string; plates: { x: number; y: number; phase: 1 | 2; on?: TriggerExpr }[] }
  /* Season 5, Realm IV. `pip` with grown: true breathes fire by itself and flies with a hero who jumps on its back. */
  /** Two sets taking turns, each solid for `beats` beats of level time; phase 0 begins. */
  | { t: 'beat'; x: number; y: number; w: number; h?: number; phase: 0 | 1; bpm?: number; beats?: number }
  /** Slabs at their `to` while the trigger (`id` or `when`) is true, or back and forth every `every` s. They rumble for 1 s first. */
  | { t: 'shift'; id?: TriggerExpr; when?: TriggerExpr; every?: number; blocks: { x: number; y: number; w: number; h: number; to: TilePoint }[] }
  /** Water from the top edge of cell x, y down h tiles; on lava it makes clouds. */
  | { t: 'pour'; x: number; y: number; h: number; when?: TriggerExpr }
  | { t: 'heart'; x: number; y: number; id: string }
  /** Like storm; once both heroes are past column `end` (24) it throws each to the own door. */
  | { t: 'sneeze'; from?: number; speed?: number; start?: TriggerExpr; end?: number; warn?: number; hurry?: number }
  | { t: 'mother'; x: number; y: number; id: string; back: { x: number; y: number; w: number } };

export interface LevelDef {
  name: string;
  par: number;
  hint: string;
  /** 20 rows of 32 TileChar characters (`32x20`). */
  map: string[];
  ents: EntityDef[];
  dark?: number;
  /** Season 5: dash, glide, steam hop and bubble rescue. */
  powers?: boolean;
  /** Season 5: room number 1 to 60, which fixes its place on the map and in the save. */
  no?: number;
}
