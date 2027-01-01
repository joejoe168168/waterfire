// Canonical typed schema for Water Jac & Fire Jay levels and entities.
// Validated against runtime engine & all levels by check-invariants.cjs.
// Season 4's element entities are handled by season4-mechanics.js through Level.extend(),
// Season 5's by season5-mechanics.js in the same way.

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
  | 'roll';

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
  | { t: 'brazier'; x: number; y: number; id: string; lit?: boolean }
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
  /** The baby dragon. `egg`: hatches at a touch, or when a rolling egg in the room reaches its end. */
  | { t: 'pip'; x: number; y: number; egg?: boolean }
  /** `back`: seconds until a new one grows (6). */
  | { t: 'snack'; x: number; y: number; kind: 'fire' | 'dew'; back?: number }
  /** With an id it is also a switch that stays on once broken. */
  | { t: 'crack'; x: number; y: number; w?: number; h?: number; id?: string }
  /** The golden egg: one per room, never needed to finish. */
  | { t: 'egg'; x: number; y: number }
  /** Rolls along path (points may be fractional; y is the tile it rolls in). `start` waits for a switch;
      `id` turns on when it arrives. An egg waits at closed gates, a boulder breaks cracked stone and hurts. */
  | { t: 'roll'; path: TilePoint[]; speed?: number; kind?: 'egg' | 'boulder'; id?: string; start?: TriggerExpr };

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
