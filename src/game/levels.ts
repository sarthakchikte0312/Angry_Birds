import { GROUND_Y as G } from './constants';
import type { BlockSpec, LevelDef, Material, PigSpec, Spec } from './types';

const T = 14; // post / beam thickness

/** A block whose bottom edge sits at `bottom`. */
const blk = (m: Material, x: number, bottom: number, w: number, h: number): BlockSpec =>
  ({ type: 'block', material: m, x, y: bottom - h / 2, w, h });

const pig = (x: number, bottom: number, r = 18, hp = 24): PigSpec =>
  ({ type: 'pig', x, y: bottom - r, r, hp });

/** Two posts and a beam, optionally with a pig inside. `top` is where the next floor sits. */
function shelter(cx: number, base: number, w: number, h: number, post: Material, beam: Material, pigR = 0, pigHp = 24) {
  const s: Spec[] = [
    blk(post, cx - w / 2 + T / 2, base, T, h),
    blk(post, cx + w / 2 - T / 2, base, T, h),
    blk(beam, cx, base - h, w, T),
  ];
  if (pigR) s.push(pig(cx, base, pigR, pigHp));
  return { s, top: base - h - T };
}

export const LEVELS: LevelDef[] = [
  {
    name: 'Hello, Piggies',
    hint: 'Pinch near the bird, pull back, then let go.',
    birds: ['red', 'red', 'red'],
    build: () => [
      ...shelter(800, G, 110, 70, 'wood', 'wood', 18).s,
      ...shelter(980, G, 110, 64, 'wood', 'wood', 18).s,
    ],
  },
  {
    name: 'Glass Houses',
    hint: 'Blue birds split into three. Pinch again mid-flight.',
    birds: ['red', 'red', 'blue', 'yellow'],
    build: () => {
      const a1 = shelter(800, G, 110, 80, 'glass', 'glass', 18);
      const a2 = shelter(800, a1.top, 90, 60, 'glass', 'wood', 18);
      const b = shelter(1000, G, 120, 80, 'wood', 'glass', 18);
      return [...a1.s, ...a2.s, ...b.s];
    },
  },
  {
    name: 'Rock Solid',
    hint: 'Yellow birds dash forward when you pinch again.',
    birds: ['red', 'yellow', 'blue', 'red', 'red'],
    build: () => {
      const a = shelter(790, G, 120, 100, 'stone', 'wood', 18);
      const b1 = shelter(960, G, 120, 90, 'stone', 'glass', 18);
      const b2 = shelter(960, b1.top, 90, 70, 'wood', 'wood', 18);
      return [...a.s, ...b1.s, ...b2.s, blk('stone', 1100, G, 18, 110), pig(1170, G)];
    },
  },
  {
    name: 'Boom Time',
    hint: 'Bombs explode after impact, or pinch again to blow them up.',
    birds: ['bomb', 'red', 'yellow', 'bomb', 'blue'],
    build: () => {
      const base = shelter(960, G, 220, 90, 'stone', 'wood');
      const s1 = shelter(915, base.top, 90, 60, 'glass', 'glass', 18);
      const s2 = shelter(1005, base.top, 90, 60, 'glass', 'glass', 18);
      const shield = [0, 1, 2].map((i) => blk('stone', 760, G - i * 44, 44, 44));
      return [...base.s, ...s1.s, ...s2.s, ...shield, pig(915, G), pig(1005, G)];
    },
  },
  {
    name: 'Twin Towers',
    hint: 'Topple a tower and let the bridge fall on the pigs.',
    birds: ['red', 'blue', 'yellow', 'bomb', 'red'],
    build: () => {
      const a1 = shelter(810, G, 110, 80, 'glass', 'wood', 18);
      const a2 = shelter(810, a1.top, 90, 70, 'wood', 'glass', 18);
      const b1 = shelter(1030, G, 110, 80, 'glass', 'wood', 18);
      const b2 = shelter(1030, b1.top, 90, 70, 'wood', 'glass');
      const bridgeBottom = a2.top;
      return [
        ...a1.s, ...a2.s, ...b1.s, ...b2.s,
        blk('wood', 920, bridgeBottom, 280, T),
        pig(920, bridgeBottom - T),
        pig(1030, b1.top),
      ];
    },
  },
  {
    name: 'Fort Oink',
    hint: 'Crack the fortress and take out the king.',
    birds: ['red', 'yellow', 'blue', 'bomb', 'bomb', 'red'],
    build: () => {
      const k = shelter(960, G, 150, 100, 'stone', 'stone', 28, 110);
      const t = shelter(960, k.top, 110, 60, 'wood', 'glass', 18);
      const wall = [0, 1, 2].map((i) => blk('stone', 820, G - i * 44, 44, 44));
      const r = shelter(1140, G, 100, 70, 'wood', 'glass', 18);
      return [...k.s, ...t.s, ...wall, blk('wood', 820, G - 132, 44, 44), ...r.s, pig(1230, G)];
    },
  },
];
