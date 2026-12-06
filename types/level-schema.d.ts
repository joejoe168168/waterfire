// Canonical typed schema for Water Jac & Fire Jay levels and entities.
// Validated against runtime engine & all levels by check-invariants.cjs.

export type SeasonId = 1 | 2 | 3;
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
  | 'phase';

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
  | { t: 'phase'; x: number; y: number; w?: number; h?: number; id: TriggerExpr; state?: 0 | 1 };

export interface LevelDef {
  name: string;
  par: number;
  hint: string;
  /** 20 rows of 32 TileChar characters (`32x20`). */
  map: string[];
  ents: EntityDef[];
  dark?: number;
}
