export interface Pt { x: number; y: number }
export type Material = 'wood' | 'glass' | 'stone';
export type BirdKind = 'red' | 'blue' | 'yellow' | 'bomb';

export interface BlockSpec { type: 'block'; material: Material; x: number; y: number; w: number; h: number }
export interface PigSpec { type: 'pig'; x: number; y: number; r: number; hp: number }
export type Spec = BlockSpec | PigSpec;

export interface LevelDef {
  name: string;
  hint: string;
  birds: BirdKind[];
  build: () => Spec[];
}
