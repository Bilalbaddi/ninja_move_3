/**
 * sprite-kit.ts — builders that return plain `VectorSprite` DATA (arrays of ops).
 *
 * These are shape recipes, not game logic: a theme calls `figure({...})` or
 * `flame()` at module load and gets the same kind of object it could have
 * written by hand. Units: origin bottom-centre, y up is negative, nominal height 100.
 */
import type { ColorKey, SpriteOp, VectorSprite } from './types';

export type Hat = 'turban' | 'cap' | 'hood' | 'none' | 'cloth';
export type ArmPose = 'up' | 'down' | 'reach' | 'clap';

export interface FigureOpts {
  body: ColorKey;
  accent: ColorKey;
  head?: ColorKey;
  hat?: Hat;
  /** Arm attitude; the swinging arm follows the sprite's `bob` channel unless `strikeArm` is set. */
  arms?: ArmPose;
  /** The right arm holds a stick / reaches and is driven by `strike` (drummer) or `lunge` (defender). */
  strikeArm?: 'strike' | 'lunge' | null;
  /** A long skirt (lungi / kurta) instead of legs. */
  skirt?: boolean;
  /** Bent knees (raider / wrestler stance). */
  crouch?: boolean;
  /** Overall width multiplier (1 = slim). */
  broad?: number;
}

/** A person silhouette: head, hat, torso, arms, legs or skirt, and an accent sash. */
export function figure(o: FigureOpts): VectorSprite {
  const b = o.broad ?? 1;
  const head = o.head ?? o.body;
  const ops: SpriteOp[] = [];
  const top = o.crouch ? -84 : -92;
  // legs / skirt
  if (o.skirt) {
    ops.push({ t: 'poly', pts: [-13 * b, -44, 13 * b, -44, 19 * b, 0, -19 * b, 0], fill: o.body });
    ops.push({ t: 'rect', x: -12 * b, y: -48, w: 24 * b, h: 6, fill: o.accent });
  } else if (o.crouch) {
    ops.push({ t: 'poly', pts: [-10 * b, -42, -3, -42, -12 * b, -22, -20 * b, 0, -8 * b, 0, -4, -22], fill: o.body });
    ops.push({ t: 'poly', pts: [3, -42, 10 * b, -42, 20 * b, -22, 22 * b, 0, 10 * b, 0, 4, -22], fill: o.body });
  } else {
    ops.push({ t: 'rect', x: -10 * b, y: -46, w: 8 * b, h: 46, r: 3, fill: o.body });
    ops.push({ t: 'rect', x: 2 * b, y: -46, w: 8 * b, h: 46, r: 3, fill: o.body });
  }
  // torso + sash
  ops.push({ t: 'rect', x: -12 * b, y: top + 12, w: 24 * b, h: 38, r: 8, fill: o.body });
  ops.push({ t: 'poly', pts: [-12 * b, top + 20, -8 * b, top + 16, 12 * b, top + 44, 8 * b, top + 48], fill: o.accent, alpha: 0.9 });
  // arms
  const sh = top + 20;
  const leftDeg = o.arms === 'down' ? 6 : o.arms === 'reach' ? -10 : 28;
  const lx = o.arms === 'down' ? -14 * b : -28 * b;
  const ly = o.arms === 'down' ? sh + 30 : o.arms === 'clap' ? sh + 6 : sh - 22;
  ops.push({
    t: 'line', pts: [-11 * b, sh, lx, ly], stroke: o.body, width: 7,
    rot: { ch: 'bob', px: -11 * b, py: sh, deg: leftDeg },
  });
  const rx = o.arms === 'down' ? 14 * b : 28 * b;
  const ry = o.arms === 'down' ? sh + 30 : o.arms === 'clap' ? sh + 6 : sh - 22;
  ops.push({
    t: 'line', pts: [11 * b, sh, rx, ry], stroke: o.body, width: 7,
    rot: o.strikeArm
      ? { ch: o.strikeArm, px: 11 * b, py: sh, deg: o.strikeArm === 'strike' ? 62 : -70 }
      : { ch: 'bob', px: 11 * b, py: sh, deg: -28 },
  });
  if (o.strikeArm === 'strike') {
    // the stick
    ops.push({ t: 'line', pts: [rx, ry, rx + 12, ry - 12], stroke: o.accent, width: 4, rot: { ch: 'strike', px: 11 * b, py: sh, deg: 62 } });
  }
  // head + hat
  ops.push({ t: 'ell', cx: 0, cy: top + 4, rx: 9.5, ry: 10, fill: head });
  if (o.hat === 'turban') {
    ops.push({ t: 'ell', cx: 0, cy: top - 4, rx: 11.5, ry: 7, fill: o.accent });
    ops.push({ t: 'poly', pts: [8, top - 2, 16, top + 8, 10, top + 10], fill: o.accent });
  } else if (o.hat === 'cap') {
    ops.push({ t: 'poly', pts: [-10, top + 2, 10, top + 2, 9, top - 6, -9, top - 6], fill: o.accent });
  } else if (o.hat === 'hood') {
    ops.push({ t: 'ell', cx: 0, cy: top + 5, rx: 12.5, ry: 12, fill: o.accent, alpha: 0.9 });
    ops.push({ t: 'ell', cx: 0, cy: top + 7, rx: 8, ry: 8, fill: head });
  } else if (o.hat === 'cloth') {
    ops.push({ t: 'poly', pts: [-10, top + 4, 10, top + 4, 14, top + 20, -14, top + 20], fill: o.accent, alpha: 0.85 });
  }
  return { w: 60 * b, h: 100, ops };
}

/** A dhol: horizontal barrel drum with two skins and straps. */
export function dhol(body: ColorKey, skin: ColorKey, trim: ColorKey): VectorSprite {
  return {
    w: 80, h: 100,
    ops: [
      { t: 'rect', x: -34, y: -68, w: 68, h: 40, r: 18, fill: body },
      { t: 'ell', cx: -34, cy: -48, rx: 7, ry: 20, fill: skin },
      { t: 'ell', cx: 34, cy: -48, rx: 7, ry: 20, fill: skin },
      { t: 'line', pts: [-22, -66, -14, -30], stroke: trim, width: 3 },
      { t: 'line', pts: [-4, -68, 4, -28], stroke: trim, width: 3 },
      { t: 'line', pts: [14, -66, 22, -30], stroke: trim, width: 3 },
      { t: 'line', pts: [-34, -70, 0, -80, 34, -70], stroke: trim, width: 4 },
    ],
  };
}

/** A big round kettle drum (nagada) on short legs, top skin visible. */
export function kettleDrum(body: ColorKey, skin: ColorKey, trim: ColorKey): VectorSprite {
  return {
    w: 90, h: 100,
    ops: [
      { t: 'poly', pts: [-32, -30, -22, 0, -14, 0, -20, -30], fill: trim },
      { t: 'poly', pts: [32, -30, 22, 0, 14, 0, 20, -30], fill: trim },
      { t: 'ell', cx: 0, cy: -46, rx: 40, ry: 30, fill: body },
      { t: 'ell', cx: 0, cy: -70, rx: 40, ry: 12, fill: skin },
      { t: 'ell', cx: 0, cy: -70, rx: 40, ry: 12, fill: trim, alpha: 0.25 },
    ],
  };
}

/** A flame that leans with the `bob` channel. Layers: outer accent, mid glow, core light. */
export function flame(outer: ColorKey, mid: ColorKey, core: ColorKey): VectorSprite {
  return {
    w: 60, h: 100,
    ops: [
      { t: 'poly', pts: [0, -100, 18, -62, 26, -30, 14, 0, -14, 0, -26, -30, -16, -66], fill: outer, rot: { ch: 'bob', px: 0, py: 0, deg: 6 } },
      { t: 'poly', pts: [0, -78, 11, -52, 15, -26, 8, 0, -8, 0, -15, -26, -9, -54], fill: mid, rot: { ch: 'bob', px: 0, py: 0, deg: -5 } },
      { t: 'poly', pts: [0, -52, 6, -34, 7, -14, 0, 0, -7, -14, -6, -34], fill: core },
    ],
  };
}

/** A long boat: hull, prow, a bow drum (optional) and two rowers' heads. */
export function boat(hull: ColorKey, trim: ColorKey, crew: ColorKey, bowDrum: boolean): VectorSprite {
  const ops: SpriteOp[] = [
    { t: 'poly', pts: [-52, -26, 46, -26, 62, -44, 54, -18, 30, 0, -40, 0, -56, -14], fill: hull },
    { t: 'poly', pts: [-52, -26, 46, -26, 62, -44, 46, -32, -50, -32], fill: trim },
    { t: 'ell', cx: -22, cy: -46, rx: 7, ry: 7, fill: crew },
    { t: 'rect', x: -29, y: -40, w: 14, h: 16, r: 5, fill: crew },
    { t: 'ell', cx: 4, cy: -46, rx: 7, ry: 7, fill: crew },
    { t: 'rect', x: -3, y: -40, w: 14, h: 16, r: 5, fill: crew },
    { t: 'line', pts: [-22, -32, -34, -8], stroke: trim, width: 4, rot: { ch: 'bob', px: -22, py: -32, deg: 20 } },
    { t: 'line', pts: [4, -32, -8, -8], stroke: trim, width: 4, rot: { ch: 'bob', px: 4, py: -32, deg: 20 } },
  ];
  if (bowDrum) {
    ops.push({ t: 'ell', cx: 36, cy: -46, rx: 7, ry: 7, fill: crew });
    ops.push({ t: 'rect', x: 29, y: -40, w: 14, h: 16, r: 5, fill: crew });
    ops.push({ t: 'ell', cx: 46, cy: -40, rx: 9, ry: 7, fill: trim });
  }
  return { w: 130, h: 100, ops };
}

/** A faceted crystal / gem — a collectible. */
export function gem(main: ColorKey, edge: ColorKey): VectorSprite {
  return {
    w: 60, h: 100,
    ops: [
      { t: 'poly', pts: [0, -92, 26, -60, 16, -20, 0, -6, -16, -20, -26, -60], fill: main },
      { t: 'poly', pts: [0, -92, 12, -60, 0, -6, -12, -60], fill: edge, alpha: 0.6 },
      { t: 'line', pts: [-26, -60, 26, -60], stroke: edge, width: 2.5, alpha: 0.8 },
    ],
  };
}

/** A marigold-like flower head — petals ring + centre. */
export function marigold(petal: ColorKey, centre: ColorKey): VectorSprite {
  const ops: SpriteOp[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ops.push({ t: 'ell', cx: Math.cos(a) * 22, cy: -50 + Math.sin(a) * 22, rx: 13, ry: 9, fill: petal });
  }
  ops.push({ t: 'ell', cx: 0, cy: -50, rx: 14, ry: 14, fill: centre });
  return { w: 80, h: 100, ops };
}

/** A pennant flag on a pole — bunting / finish flags. */
export function flag(cloth: ColorKey, pole: ColorKey): VectorSprite {
  return {
    w: 50, h: 100,
    ops: [
      { t: 'line', pts: [-14, 0, -14, -92], stroke: pole, width: 4 },
      { t: 'poly', pts: [-12, -92, 26, -78, -12, -62], fill: cloth, rot: { ch: 'bob', px: -12, py: -92, deg: 8 } },
    ],
  };
}

/** A four-legged animal side-on (camel / fox): body, neck+head, legs. `hump` adds camel humps. */
export function animal(body: ColorKey, hump: boolean, tail: boolean): VectorSprite {
  const ops: SpriteOp[] = [
    { t: 'rect', x: -34, y: -58, w: 62, h: 26, r: 12, fill: body },
    { t: 'line', pts: [-24, -34, -26, 0], stroke: body, width: 6, rot: { ch: 'bob', px: -24, py: -34, deg: 10 } },
    { t: 'line', pts: [-10, -34, -8, 0], stroke: body, width: 6, rot: { ch: 'bob', px: -10, py: -34, deg: -10 } },
    { t: 'line', pts: [12, -34, 10, 0], stroke: body, width: 6, rot: { ch: 'bob', px: 12, py: -34, deg: 10 } },
    { t: 'line', pts: [24, -34, 26, 0], stroke: body, width: 6, rot: { ch: 'bob', px: 24, py: -34, deg: -10 } },
    { t: 'line', pts: [26, -54, 40, -82, 50, -80], stroke: body, width: 7 },
    { t: 'ell', cx: 52, cy: -80, rx: 8, ry: 5, fill: body },
  ];
  if (hump) {
    ops.push({ t: 'ell', cx: -12, cy: -66, rx: 12, ry: 13, fill: body });
    ops.push({ t: 'ell', cx: 12, cy: -66, rx: 11, ry: 11, fill: body });
  }
  if (tail) ops.push({ t: 'line', pts: [-34, -50, -50, -40], stroke: body, width: 5 });
  return { w: 110, h: 100, ops };
}

/** A tall pointed tower / minaret / lamp-post: pole + cap. */
export function tower(body: ColorKey, cap: ColorKey, crenels: boolean): VectorSprite {
  const ops: SpriteOp[] = [
    { t: 'rect', x: -16, y: -84, w: 32, h: 84, fill: body },
  ];
  if (crenels) for (let i = 0; i < 3; i++) ops.push({ t: 'rect', x: -16 + i * 12.5, y: -94, w: 7, h: 10, fill: body });
  else ops.push({ t: 'poly', pts: [-20, -84, 0, -104, 20, -84], fill: cap });
  return { w: 44, h: 100, ops };
}

/** A round lamp / torch head on a pole: used for torches, floodlights, lanterns. */
export function lamp(pole: ColorKey, glowKey: ColorKey): VectorSprite {
  return {
    w: 40, h: 100,
    ops: [
      { t: 'rect', x: -3, y: -78, w: 6, h: 78, fill: pole },
      { t: 'ell', cx: 0, cy: -86, rx: 14, ry: 13, fill: glowKey, alpha: 0.95 },
      { t: 'ell', cx: 0, cy: -86, rx: 7, ry: 7, fill: 'light' },
    ],
  };
}

/** A tuft / reed / wheat stalk cluster that sways. */
export function stalks(stem: ColorKey, head: ColorKey): VectorSprite {
  const ops: SpriteOp[] = [];
  for (let i = -2; i <= 2; i++) {
    ops.push({ t: 'line', pts: [i * 9, 0, i * 9 + i * 3, -70 - Math.abs(i) * -4], stroke: stem, width: 3, rot: { ch: 'sway', px: i * 9, py: 0, deg: 8 } });
    ops.push({ t: 'ell', cx: i * 9 + i * 3, cy: -76 + Math.abs(i) * 4, rx: 6, ry: 9, fill: head, rot: { ch: 'sway', px: i * 9, py: 0, deg: 8 } });
  }
  return { w: 60, h: 100, ops };
}

/** A kite diamond with a tail. */
export function kite(main: ColorKey, tailKey: ColorKey): VectorSprite {
  return {
    w: 60, h: 100,
    ops: [
      { t: 'line', pts: [0, -36, -6, -20, 6, -8, -4, 0], stroke: tailKey, width: 3, rot: { ch: 'bob', px: 0, py: -36, deg: 14 } },
      { t: 'poly', pts: [0, -100, 22, -66, 0, -34, -22, -66], fill: main },
      { t: 'line', pts: [0, -100, 0, -34], stroke: tailKey, width: 2, alpha: 0.8 },
      { t: 'line', pts: [-22, -66, 22, -66], stroke: tailKey, width: 2, alpha: 0.8 },
    ],
  };
}

/** A stall / cart: box on two wheels with an awning. */
export function cart(body: ColorKey, awning: ColorKey, wheel: ColorKey): VectorSprite {
  return {
    w: 90, h: 100,
    ops: [
      { t: 'rect', x: -34, y: -46, w: 68, h: 30, r: 3, fill: body },
      { t: 'poly', pts: [-40, -46, 40, -46, 30, -70, -30, -70], fill: awning },
      { t: 'ell', cx: -20, cy: -12, rx: 12, ry: 12, fill: wheel },
      { t: 'ell', cx: 20, cy: -12, rx: 12, ry: 12, fill: wheel },
    ],
  };
}

/** A peacock: body, fan of tail feathers. */
export function peacock(body: ColorKey, fan: ColorKey, eye: ColorKey): VectorSprite {
  const ops: SpriteOp[] = [];
  for (let i = -3; i <= 3; i++) {
    const a = -Math.PI / 2 + i * 0.32;
    ops.push({ t: 'line', pts: [0, -34, Math.cos(a) * 46, -34 + Math.sin(a) * 46], stroke: fan, width: 6, rot: { ch: 'sway', px: 0, py: -34, deg: 4 } });
    ops.push({ t: 'ell', cx: Math.cos(a) * 46, cy: -34 + Math.sin(a) * 46, rx: 5, ry: 5, fill: eye });
  }
  ops.push({ t: 'ell', cx: 0, cy: -28, rx: 15, ry: 12, fill: body });
  ops.push({ t: 'line', pts: [10, -32, 18, -50], stroke: body, width: 5 });
  ops.push({ t: 'ell', cx: 19, cy: -52, rx: 5, ry: 4, fill: body });
  return { w: 100, h: 100, ops };
}

/** A shooting star / streak with a bright head. */
export function streak(head: ColorKey, tailKey: ColorKey): VectorSprite {
  return {
    w: 80, h: 100,
    ops: [
      { t: 'poly', pts: [-40, -10, 8, -38, 6, -30], fill: tailKey, alpha: 0.6 },
      { t: 'ell', cx: 10, cy: -40, rx: 9, ry: 9, fill: head },
    ],
  };
}

/** A small tractor: cab, body, big rear wheel, front wheel, chimney. */
export function tractor(body: ColorKey, wheel: ColorKey, glass: ColorKey): VectorSprite {
  return {
    w: 100, h: 100,
    ops: [
      { t: 'rect', x: -10, y: -56, w: 46, h: 26, r: 4, fill: body },
      { t: 'rect', x: -38, y: -50, w: 32, h: 20, r: 4, fill: body },
      { t: 'rect', x: -6, y: -66, w: 28, h: 14, r: 3, fill: glass },
      { t: 'rect', x: -34, y: -66, w: 4, h: 18, fill: wheel },
      { t: 'ell', cx: 22, cy: -18, rx: 22, ry: 22, fill: wheel },
      { t: 'ell', cx: -26, cy: -10, rx: 12, ry: 12, fill: wheel },
    ],
  };
}

/** A tiny child figure copying a dancer. */
export function child(body: ColorKey, accent: ColorKey): VectorSprite {
  return figure({ body, accent, hat: 'cap', arms: 'up', skirt: false });
}
