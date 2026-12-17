/**
 * ghat-paint.ts — the painted evening on the ghats, for every Walk Speed level.
 *
 * Varanasi at sunset, seen from the stone path along the Ganga: the sky going
 * from indigo through rose to saffron, the sun sinking behind the crescent of
 * ghats across the water (palaces with their chhatris, temple spires with
 * saffron flags, the long flights of steps and the bamboo umbrellas), the
 * river carrying the sky and a column of gold, the steps down to the water,
 * and the sandstone path the player walks, laid in flagstones that recede to
 * the horizon. Two great bamboo umbrellas frame the scene, a brass aarti lamp
 * burns in one corner and clay pots and marigolds sit in the other.
 *
 * Everything is painted once onto a canvas (and again only when the screen or
 * the measured body changes); what moves is laid over it as DOM by
 * `ghat-world.tsx`. The painting is fitted to the body: the feet line is the
 * path, the horizon sits at the walker's waist, sizes scale with their height
 * in the picture. Deterministic: a seeded random, so the same screen always
 * paints the same evening. Pure apart from the canvas it is handed.
 *
 * Two moods. 'sunset' (Level 1, First Look at the Ghat): the sun half sunk
 * behind the far ghats and a road of gold on the water. 'aarti' (Level 2, The
 * Lamp Lighter's Walk): a few minutes later, the sun just gone, the sky deep
 * violet over a last band of rose, the far ghats lit lamp by lamp for the
 * evening aarti, and their flames standing in the river as long reflections.
 * 'conch' (Level 3, Before the Bells Ring): the blue hour. The conch has
 * sounded and the aarti is about to begin: a full moon rising over the far
 * bank and laying a silver road on the water, the stone wet and shining, and
 * the priests' great lamps still dark on the far steps (`ghat-conch.tsx`
 * lights them, and the brass lamp in the near corner, as the walks are read).
 */
import {
  BRASS, BRASS_DEEP, BRASS_LIGHT, CLAY, CLAY_DEEP, FLAME, MARIGOLD, SAFFRON, TEMPLE, TEMPLE_DEEP, VERMILION, rgba,
} from './ghat-palette';

/** The hour of the evening the ghat is painted at. */
export type GhatMood = 'sunset' | 'aarti' | 'conch';

/** Where everything goes on a screen of `w` × `h` CSS pixels. */
export interface GhatGeo {
  w: number;
  h: number;
  /** The feet line: the path the walker walks on. */
  floorY: number;
  /** Nose to ankle of the walker on this screen, px. */
  bodyH: number;
  /** The far waterline, where the ghats across the river meet the water. */
  horizonY: number;
  /** The near edge of the river, at the foot of the steps. */
  waterNearY: number;
  /** The back edge of the path, at the top of the steps. */
  pathBackY: number;
  /** The two lamp posts, px. */
  post1X: number;
  post2X: number;
  /** The sun. */
  sunX: number;
  sunY: number;
  sunR: number;
  /** The hour: 'sunset' unless a level asks for the aarti or the conch. */
  mood: GhatMood;
  /** The moon: a thin crescent high up, or at the conch a full moon rising over the far bank. */
  moonX: number;
  moonY: number;
  moonR: number;
}

/** What the camera check measured, already on the screen. */
export interface ScreenMarks {
  floorY: number;
  bodyH: number;
  post1X: number;
  post2X: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The scene's layout. With no marks yet, a typical walker 3.75 m away. */
export function ghatGeo(w: number, h: number, marks: ScreenMarks | null, mood: GhatMood = 'sunset'): GhatGeo {
  const floorY = clamp(marks?.floorY ?? h * 0.86, h * 0.55, h * 0.98);
  const bodyH = clamp(marks?.bodyH ?? h * 0.5, h * 0.22, h * 0.85);
  const pathBackY = floorY - 0.1 * bodyH;
  const waterNearY = pathBackY - 0.07 * bodyH;
  const horizonY = clamp(floorY - 0.6 * bodyH, h * 0.28, waterNearY - h * 0.08);
  const post1X = marks?.post1X ?? w * 0.2;
  const post2X = marks?.post2X ?? w * 0.8;
  // The sun sits off the middle of the walk, so the player walks past it and not always across it.
  const sunX = w * 0.63;
  const sunR = Math.max(10, h * 0.048);
  // Half sunk behind the low parapet of the far ghat, in the gap the bank leaves for it.
  // At the aarti the sun has gone: only its afterglow stands over the far bank.
  // At the conch it is further below the skyline still.
  const sunY = mood === 'conch' ? horizonY + h * 0.06 : mood === 'aarti' ? horizonY + h * 0.03 : horizonY - h * 0.05;
  const conch = mood === 'conch';
  const moonX = conch ? w * 0.27 : w * 0.16;
  const moonY = conch ? horizonY - Math.max(h * 0.11, (horizonY - h * 0.2) * 0.38) : horizonY * 0.2;
  const moonR = conch ? Math.max(12, h * 0.042) : Math.max(6, h * 0.022);
  return { w, h, floorY, bodyH, horizonY, waterNearY, pathBackY, post1X, post2X, sunX, sunY, sunR, mood, moonX, moonY, moonR };
}

/** A small, fast seeded random (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;

// ───────────────────────────────────────────────────────────────────────────
// Sky
// ───────────────────────────────────────────────────────────────────────────

function skyGradient(ctx: Ctx, g: GhatGeo): CanvasGradient {
  const gr = ctx.createLinearGradient(0, 0, 0, g.horizonY);
  if (g.mood === 'aarti') {
    gr.addColorStop(0, '#0A0A24');
    gr.addColorStop(0.28, '#191A44');
    gr.addColorStop(0.5, '#33295E');
    gr.addColorStop(0.68, '#5E3670');
    gr.addColorStop(0.82, '#A24A6C');
    gr.addColorStop(0.93, '#E27657');
    gr.addColorStop(1, '#FFB26E');
    return gr;
  }
  gr.addColorStop(0, '#131232');
  gr.addColorStop(0.22, '#2A2254');
  gr.addColorStop(0.42, '#5B3570');
  gr.addColorStop(0.6, '#A84868');
  gr.addColorStop(0.76, '#E5734F');
  gr.addColorStop(0.9, '#FBAE5C');
  gr.addColorStop(1, '#FFD98F');
  return gr;
}

function paintSky(ctx: Ctx, g: GhatGeo, rnd: () => number): void {
  if (g.mood === 'conch') {
    paintSkyConch(ctx, g, rnd);
    return;
  }
  const sky = skyGradient(ctx, g);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, g.w, g.horizonY + 2);

  // Stars in the indigo at the top (more of them once the sun has gone).
  const aarti = g.mood === 'aarti';
  const starReach = aarti ? 0.6 : 0.42;
  for (let i = 0; i < (aarti ? 150 : 70); i++) {
    const x = rnd() * g.w;
    const y = Math.pow(rnd(), 1.8) * g.horizonY * starReach;
    const a = 0.15 + rnd() * (aarti ? 0.75 : 0.6) * (1 - y / (g.horizonY * starReach));
    ctx.fillStyle = `rgba(255, 246, 228, ${a.toFixed(3)})`;
    const r = 0.4 + rnd() * 0.9;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // A new crescent moon over the far side.
  const mx = g.w * 0.16;
  const my = g.horizonY * 0.2;
  const mr = Math.max(6, g.h * 0.022);
  ctx.save();
  const moonGlow = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 5);
  moonGlow.addColorStop(0, 'rgba(255, 240, 210, 0.28)');
  moonGlow.addColorStop(1, 'rgba(255, 240, 210, 0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
  ctx.fillStyle = '#FFF2D4';
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = sky;
  ctx.beginPath();
  ctx.arc(mx + mr * 0.42, my - mr * 0.22, mr * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The glow of the setting sun, spread wide along the horizon.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const wide = ctx.createRadialGradient(g.sunX, g.horizonY, 0, g.sunX, g.horizonY, g.w * (aarti ? 0.55 : 0.75));
  wide.addColorStop(0, aarti ? 'rgba(255, 150, 90, 0.34)' : 'rgba(255, 170, 90, 0.42)');
  wide.addColorStop(0.35, aarti ? 'rgba(220, 90, 100, 0.12)' : 'rgba(255, 120, 80, 0.16)');
  wide.addColorStop(1, 'rgba(255, 100, 80, 0)');
  ctx.fillStyle = wide;
  ctx.fillRect(0, 0, g.w, g.horizonY);
  ctx.restore();

  // Long evening clouds, lit from below on the sun's side.
  for (let i = 0; i < 9; i++) {
    const cy = g.horizonY * (0.18 + rnd() * 0.55);
    const cx = rnd() * g.w;
    const cw = g.w * (0.12 + rnd() * 0.28);
    const ch = Math.max(3, g.h * (0.008 + rnd() * 0.014));
    const near = 1 - Math.min(1, Math.abs(cx - g.sunX) / (g.w * 0.6));
    const lowness = cy / g.horizonY;
    for (let k = 0; k < 5; k++) {
      const ox = (rnd() - 0.5) * cw * 0.5;
      const oy = (rnd() - 0.5) * ch * 1.6;
      const rw = cw * (0.35 + rnd() * 0.45);
      const rh = ch * (0.6 + rnd() * 0.7);
      const grad = ctx.createLinearGradient(0, cy + oy - rh, 0, cy + oy + rh);
      const top = lowness > 0.5 ? `rgba(120, 60, 110, ${0.28 + lowness * 0.2})` : `rgba(70, 50, 110, 0.32)`;
      const lit = aarti
        ? `rgba(240, ${Math.round(110 + 40 * near)}, ${Math.round(120 + 20 * near)}, ${(0.12 + 0.34 * near * lowness).toFixed(3)})`
        : `rgba(255, ${Math.round(140 + 60 * near)}, ${Math.round(110 + 30 * near)}, ${(0.18 + 0.5 * near * lowness).toFixed(3)})`;
      grad.addColorStop(0, top);
      grad.addColorStop(1, lit);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (aarti) {
    // The sun has gone: a last thin band of fire along the far skyline.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const band = ctx.createLinearGradient(0, g.horizonY - g.h * 0.08, 0, g.horizonY);
    band.addColorStop(0, 'rgba(255, 150, 90, 0)');
    band.addColorStop(1, 'rgba(255, 170, 100, 0.32)');
    ctx.fillStyle = band;
    ctx.fillRect(0, g.horizonY - g.h * 0.08, g.w, g.h * 0.08);
    const ember = ctx.createRadialGradient(g.sunX, g.horizonY, 0, g.sunX, g.horizonY, g.sunR * 6);
    ember.addColorStop(0, 'rgba(255, 210, 140, 0.55)');
    ember.addColorStop(1, 'rgba(255, 140, 80, 0)');
    ctx.fillStyle = ember;
    ctx.fillRect(g.sunX - g.sunR * 6, g.horizonY - g.sunR * 6, g.sunR * 12, g.sunR * 6);
    ctx.restore();
    return;
  }

  // The sun, half sunk behind the ghats.
  ctx.save();
  const halo = ctx.createRadialGradient(g.sunX, g.sunY, g.sunR * 0.6, g.sunX, g.sunY, g.sunR * 4.2);
  halo.addColorStop(0, 'rgba(255, 232, 170, 0.9)');
  halo.addColorStop(0.3, 'rgba(255, 190, 110, 0.45)');
  halo.addColorStop(1, 'rgba(255, 150, 90, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(g.sunX, g.sunY, g.sunR * 4.2, 0, Math.PI * 2);
  ctx.fill();
  const disc = ctx.createRadialGradient(g.sunX, g.sunY - g.sunR * 0.3, 0, g.sunX, g.sunY, g.sunR);
  disc.addColorStop(0, '#FFFBEA');
  disc.addColorStop(0.7, '#FFE3A1');
  disc.addColorStop(1, '#FFC46E');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(g.sunX, g.sunY, g.sunR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * The blue hour: the sky deep sapphire to the zenith, a last dusty rose along
 * the far skyline where the sun went, and a full moon rising over the far
 * bank with a cold halo.
 */
function paintSkyConch(ctx: Ctx, g: GhatGeo, rnd: () => number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, g.horizonY);
  sky.addColorStop(0, '#040920');
  sky.addColorStop(0.26, '#0B173E');
  sky.addColorStop(0.5, '#1A2F62');
  sky.addColorStop(0.68, '#2F4580');
  sky.addColorStop(0.82, '#5A5E94');
  sky.addColorStop(0.92, '#A7778F');
  sky.addColorStop(1, '#E39A7A');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, g.w, g.horizonY + 2);

  // Stars: many, and brighter towards the top.
  for (let i = 0; i < 230; i++) {
    const x = rnd() * g.w;
    const y = Math.pow(rnd(), 1.6) * g.horizonY * 0.72;
    const a = 0.12 + rnd() * 0.8 * (1 - y / (g.horizonY * 0.72));
    const r = 0.35 + rnd() * 0.95;
    ctx.fillStyle = `rgba(${rnd() < 0.2 ? '255, 236, 210' : '226, 236, 255'}, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 1.15 && a > 0.6) {
      // A few bright ones with a small cross of light.
      ctx.fillStyle = `rgba(230, 240, 255, ${(a * 0.35).toFixed(3)})`;
      ctx.fillRect(x - r * 3, y - 0.3, r * 6, 0.6);
      ctx.fillRect(x - 0.3, y - r * 3, 0.6, r * 6);
    }
  }

  // The last of the sunset: a dusty rose glow low on the sun's side.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ember = ctx.createRadialGradient(g.sunX, g.horizonY, 0, g.sunX, g.horizonY, g.w * 0.45);
  ember.addColorStop(0, 'rgba(255, 150, 110, 0.26)');
  ember.addColorStop(0.4, 'rgba(200, 100, 120, 0.08)');
  ember.addColorStop(1, 'rgba(160, 80, 120, 0)');
  ctx.fillStyle = ember;
  ctx.fillRect(0, 0, g.w, g.horizonY);
  ctx.restore();

  // Thin long clouds, silvered on the moon's side.
  for (let i = 0; i < 8; i++) {
    const cy = g.horizonY * (0.2 + rnd() * 0.58);
    const cx = rnd() * g.w;
    const cw = g.w * (0.12 + rnd() * 0.3);
    const ch = Math.max(2.5, g.h * (0.006 + rnd() * 0.011));
    const near = 1 - Math.min(1, Math.hypot(cx - g.moonX, (cy - g.moonY) * 2) / (g.w * 0.45));
    for (let k = 0; k < 5; k++) {
      const ox = (rnd() - 0.5) * cw * 0.5;
      const oy = (rnd() - 0.5) * ch * 1.6;
      const rw = cw * (0.35 + rnd() * 0.45);
      const rh = ch * (0.6 + rnd() * 0.7);
      const grad = ctx.createLinearGradient(0, cy + oy - rh, 0, cy + oy + rh);
      grad.addColorStop(0, `rgba(${Math.round(150 + 80 * near)}, ${Math.round(165 + 75 * near)}, ${Math.round(210 + 40 * near)}, ${(0.1 + 0.32 * near).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(14, 22, 58, 0.42)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The full moon, rising: a wide cold halo, then the disc with its seas.
  const { moonX: mx, moonY: my, moonR: mr } = g;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 9);
  halo.addColorStop(0, 'rgba(210, 225, 255, 0.34)');
  halo.addColorStop(0.25, 'rgba(160, 185, 240, 0.12)');
  halo.addColorStop(1, 'rgba(120, 150, 230, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - mr * 9, my - mr * 9, mr * 18, mr * 18);
  ctx.restore();
  ctx.save();
  const disc = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.35, mr * 0.1, mx, my, mr);
  disc.addColorStop(0, '#FFFDF4');
  disc.addColorStop(0.7, '#F3EDD9');
  disc.addColorStop(1, '#D9D2BE');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  // The moon's seas, soft grey patches.
  const seas: Array<[number, number, number]> = [[-0.32, -0.2, 0.34], [0.12, -0.36, 0.22], [0.28, 0.06, 0.3], [-0.06, 0.3, 0.26], [-0.42, 0.22, 0.16]];
  for (const [dx, dy, r] of seas) {
    const sea = ctx.createRadialGradient(mx + dx * mr, my + dy * mr, 0, mx + dx * mr, my + dy * mr, r * mr);
    sea.addColorStop(0, 'rgba(150, 150, 150, 0.32)');
    sea.addColorStop(1, 'rgba(150, 150, 150, 0)');
    ctx.fillStyle = sea;
    ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  }
  ctx.restore();
}


// ───────────────────────────────────────────────────────────────────────────
// The ghats across the river
// ───────────────────────────────────────────────────────────────────────────

interface Rect { x: number; y: number; w: number; h: number }

/** One layer of the far bank as a path, plus the building bodies for window lights. */
function skylinePath(g: GhatGeo, rnd: () => number, scale: number, baseY: number): { path: Path2D; bodies: Rect[]; spires: Array<{ x: number; y: number }> } {
  const p = new Path2D();
  const bodies: Rect[] = [];
  const spires: Array<{ x: number; y: number }> = [];
  const u = g.h * 0.01 * scale;
  let x = -u * 4;
  while (x < g.w + u * 4) {
    const kind = rnd();
    if (Math.abs(x - g.sunX) < g.w * 0.075) {
      // Where the sun goes down the bank is open: only the steps and a low parapet.
      const bw = u * (3 + rnd() * 3);
      const bh = u * (0.8 + rnd() * 1.2);
      p.rect(x, baseY - bh, bw, bh);
      x += bw;
    } else if (kind < 0.42) {
      // A palace front: a block, a cornice, and chhatris on the roof.
      const bw = u * (6 + rnd() * 10);
      const bh = u * (5 + rnd() * 7);
      const top = baseY - bh;
      p.rect(x, top, bw, bh);
      p.rect(x - u * 0.3, top - u * 0.35, bw + u * 0.6, u * 0.45);
      bodies.push({ x, y: top, w: bw, h: bh });
      const n = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const cx = x + bw * ((i + 1) / (n + 1));
        const r = u * (0.8 + rnd() * 0.6);
        const ct = top - u * 0.35;
        p.rect(cx - r, ct - r * 1.1, r * 0.25, r * 1.1);
        p.rect(cx + r * 0.75, ct - r * 1.1, r * 0.25, r * 1.1);
        p.moveTo(cx - r * 1.15, ct - r * 1.1);
        p.quadraticCurveTo(cx, ct - r * 3.1, cx + r * 1.15, ct - r * 1.1);
        p.closePath();
        p.rect(cx - u * 0.06, ct - r * 2.65, u * 0.12, r * 0.6);
      }
      x += bw + u * (rnd() * 1.2);
    } else if (kind < 0.7) {
      // A temple: a hall and a curving spire (shikhara) with its kalash and a flag.
      const bw = u * (4 + rnd() * 4);
      const hall = u * (3 + rnd() * 3);
      const spireH = u * (7 + rnd() * 9);
      const top = baseY - hall;
      p.rect(x, top, bw, hall);
      bodies.push({ x, y: top, w: bw, h: hall });
      const cx = x + bw / 2;
      const sw = bw * 0.82;
      const x0 = cx - sw / 2;
      const x1 = cx + sw / 2;
      p.moveTo(x0, top);
      p.lineTo(x0, top - spireH * 0.18);
      p.quadraticCurveTo(x0 + sw * 0.04, top - spireH * 0.86, cx, top - spireH);
      p.quadraticCurveTo(x1 - sw * 0.04, top - spireH * 0.86, x1, top - spireH * 0.18);
      p.lineTo(x1, top);
      p.closePath();
      p.moveTo(cx + u * 0.55, top - spireH - u * 0.25);
      p.arc(cx, top - spireH - u * 0.25, u * 0.55, 0, Math.PI * 2);
      p.rect(cx - u * 0.08, top - spireH - u * 1.9, u * 0.16, u * 1.4);
      spires.push({ x: cx, y: top - spireH - u * 1.9 });
      // Smaller spires either side.
      if (rnd() < 0.7) {
        for (const side of [-1, 1]) {
          const sx = cx + side * sw * 0.48;
          const sh = spireH * 0.45;
          p.moveTo(sx - sw * 0.2, top);
          p.quadraticCurveTo(sx - sw * 0.18, top - sh * 0.85, sx, top - sh);
          p.quadraticCurveTo(sx + sw * 0.18, top - sh * 0.85, sx + sw * 0.2, top);
          p.closePath();
        }
      }
      x += bw + u * (0.5 + rnd() * 1.5);
    } else if (kind < 0.85) {
      // A tall narrow tower-house with a jharokha balcony.
      const bw = u * (2.5 + rnd() * 3);
      const bh = u * (9 + rnd() * 6);
      const top = baseY - bh;
      p.rect(x, top, bw, bh);
      p.rect(x - u * 0.4, top + bh * 0.3, bw + u * 0.8, u * 0.9);
      p.moveTo(x - u * 0.2, top);
      p.quadraticCurveTo(x + bw / 2, top - u * 2.2, x + bw + u * 0.2, top);
      p.closePath();
      bodies.push({ x, y: top, w: bw, h: bh });
      x += bw + u * (rnd() * 0.8);
    } else {
      // A low wall and trees.
      const bw = u * (4 + rnd() * 6);
      const bh = u * (2 + rnd() * 2);
      p.rect(x, baseY - bh, bw, bh);
      const trees = 1 + Math.floor(rnd() * 2);
      for (let i = 0; i < trees; i++) {
        const tx = x + bw * (0.25 + 0.5 * rnd());
        const tr = u * (1.6 + rnd() * 1.8);
        p.moveTo(tx + tr, baseY - bh - tr);
        p.arc(tx, baseY - bh - tr, tr, 0, Math.PI * 2);
        p.moveTo(tx + tr * 0.8, baseY - bh - tr * 1.6);
        p.arc(tx + tr * 0.2, baseY - bh - tr * 1.6, tr * 0.8, 0, Math.PI * 2);
      }
      x += bw;
    }
  }
  // The long flights of steps down to the water.
  p.rect(-u * 4, baseY, g.w + u * 8, g.horizonY - baseY + 1);
  return { path: p, bodies, spires };
}

function paintFarBank(ctx: Ctx, g: GhatGeo, rnd: () => number): void {
  const stepsTop = g.horizonY - g.h * 0.018;

  // The farther ghats, in the haze.
  const conch = g.mood === 'conch';
  const far = skylinePath(g, rnd, 0.62, stepsTop - g.h * 0.004);
  ctx.save();
  const farFill = ctx.createLinearGradient(0, stepsTop - g.h * 0.12, 0, g.horizonY);
  farFill.addColorStop(0, conch ? 'rgba(64, 76, 128, 0.85)' : 'rgba(150, 82, 120, 0.85)');
  farFill.addColorStop(1, conch ? 'rgba(112, 100, 146, 0.9)' : 'rgba(210, 120, 120, 0.9)');
  ctx.fillStyle = farFill;
  ctx.fill(far.path);
  ctx.restore();

  // The near ghats: a rim of sunset light on every top edge, then the dark body.
  const aarti = g.mood === 'aarti';
  const near = skylinePath(g, rnd, 1, stepsTop);
  ctx.save();
  ctx.translate(0, -1.4);
  ctx.fillStyle = conch ? 'rgba(178, 192, 240, 0.6)' : aarti ? 'rgba(236, 120, 110, 0.7)' : 'rgba(255, 168, 96, 0.95)';
  ctx.fill(near.path);
  ctx.restore();
  const body = ctx.createLinearGradient(0, stepsTop - g.h * 0.2, 0, g.horizonY);
  body.addColorStop(0, conch ? '#0B1030' : TEMPLE_DEEP);
  body.addColorStop(0.75, conch ? '#181C44' : TEMPLE);
  body.addColorStop(1, conch ? '#2C2A56' : '#5A2A44');
  ctx.fillStyle = body;
  ctx.fill(near.path);

  // Saffron flags on the spires.
  for (const s of near.spires) {
    const fw = g.h * 0.016;
    ctx.fillStyle = conch ? '#C8742E' : SAFFRON;
    ctx.beginPath();
    ctx.moveTo(s.x + 0.5, s.y);
    ctx.lineTo(s.x + fw, s.y + fw * 0.32);
    ctx.lineTo(s.x + 0.5, s.y + fw * 0.62);
    ctx.closePath();
    ctx.fill();
  }

  // The steps, catching the last light: thin bands across the bank.
  for (let i = 0; i < 5; i++) {
    const y = stepsTop + ((g.horizonY - stepsTop) * (i + 0.5)) / 5;
    ctx.fillStyle = conch ? `rgba(170, 190, 255, ${(0.06 + i * 0.025).toFixed(3)})` : `rgba(255, 190, 140, ${(0.08 + i * 0.03).toFixed(3)})`;
    ctx.fillRect(0, y, g.w, 0.8);
  }

  // Bamboo umbrellas along the far steps, and the people under them.
  const ur = g.h * 0.008;
  for (let x = rnd() * g.w * 0.04; x < g.w; x += g.w * (0.02 + rnd() * 0.05)) {
    if (rnd() < 0.35) continue;
    const y = g.horizonY - g.h * 0.006;
    ctx.fillStyle = 'rgba(40, 18, 34, 0.95)';
    ctx.beginPath();
    ctx.moveTo(x - ur * 1.4, y - ur * 1.2);
    ctx.lineTo(x, y - ur * 1.9);
    ctx.lineTo(x + ur * 1.4, y - ur * 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x - 0.4, y - ur * 1.2, 0.8, ur * 1.2);
    ctx.fillStyle = conch ? 'rgba(170, 190, 255, 0.4)' : 'rgba(255, 190, 120, 0.5)';
    ctx.fillRect(x - ur * 1.4, y - ur * 1.25, ur * 2.8, 0.6);
  }

  // Lamps in the windows, and the aarti fires on the far steps.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of near.bodies) {
    const n = Math.floor((b.w * b.h) / (g.h * g.h * 0.00035));
    for (let i = 0; i < Math.min(aarti ? 7 : 4, n); i++) {
      if (rnd() < (aarti ? 0.25 : conch ? 0.6 : 0.5)) continue;
      const wx = b.x + b.w * (0.15 + rnd() * 0.7);
      const wy = b.y + b.h * (0.2 + rnd() * 0.6);
      const r = g.h * 0.0032;
      const glow = ctx.createRadialGradient(wx, wy, 0, wx, wy, r * 3);
      glow.addColorStop(0, 'rgba(255, 220, 150, 0.85)');
      glow.addColorStop(0.35, 'rgba(255, 170, 80, 0.25)');
      glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(wx - r * 3, wy - r * 3, r * 6, r * 6);
      // The window itself: a small lit arch.
      ctx.fillStyle = 'rgba(255, 210, 130, 0.9)';
      ctx.fillRect(wx - r * 0.5, wy - r * 0.7, r, r * 1.4);
    }
  }
  if (aarti) {
    paintAartiFires(ctx, g);
    ctx.restore();
    return;
  }
  if (conch) {
    ctx.restore();
    paintDarkLampStands(ctx, g);
    return;
  }
  for (let i = 0; i < 7; i++) {
    const fx = g.w * (0.05 + rnd() * 0.9);
    const fy = g.horizonY - g.h * 0.006;
    const r = g.h * 0.012;
    const glow = ctx.createRadialGradient(fx, fy, 0, fx, fy, r * 3);
    glow.addColorStop(0, 'rgba(255, 220, 150, 0.95)');
    glow.addColorStop(0.25, 'rgba(255, 150, 60, 0.5)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - r * 3, fy - r * 3, r * 6, r * 6);
  }
  ctx.restore();
}

/**
 * Where the aarti burns on the far steps: the great tiered lamps of the
 * priests, and between them the little lamps set along the water. Both the
 * bank and the river use these, so every flame has its reflection.
 */
export function aartiFires(g: GhatGeo): { big: Array<{ x: number; r: number }>; small: number[] } {
  const rnd = seeded(4021);
  const big: Array<{ x: number; r: number }> = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    big.push({ x: g.w * ((i + 0.5) / n) + (rnd() - 0.5) * g.w * 0.06, r: g.h * (0.012 + rnd() * 0.007) });
  }
  const small: number[] = [];
  for (let x = rnd() * g.w * 0.01; x < g.w; x += g.w * (0.006 + rnd() * 0.014)) {
    if (rnd() < 0.18) continue;
    small.push(x);
  }
  return { big, small };
}

function paintAartiFires(ctx: Ctx, g: GhatGeo): void {
  const { big, small } = aartiFires(g);
  const fy = g.horizonY - g.h * 0.006;
  for (const x of small) {
    const r = g.h * 0.004;
    const glow = ctx.createRadialGradient(x, fy, 0, x, fy, r * 3);
    glow.addColorStop(0, 'rgba(255, 226, 160, 0.95)');
    glow.addColorStop(0.4, 'rgba(255, 170, 80, 0.35)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r * 3, fy - r * 3, r * 6, r * 6);
  }
  for (const f of big) {
    const y = fy - g.h * 0.006;
    const glow = ctx.createRadialGradient(f.x, y, 0, f.x, y, f.r * 4);
    glow.addColorStop(0, 'rgba(255, 236, 170, 1)');
    glow.addColorStop(0.2, 'rgba(255, 180, 80, 0.6)');
    glow.addColorStop(0.55, 'rgba(255, 120, 50, 0.18)');
    glow.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(f.x - f.r * 4, y - f.r * 4, f.r * 8, f.r * 8);
    // The tiered lamp itself: a little cone of flames.
    ctx.fillStyle = 'rgba(255, 246, 214, 0.95)';
    ctx.beginPath();
    ctx.moveTo(f.x, y - f.r * 1.3);
    ctx.lineTo(f.x + f.r * 0.45, y + f.r * 0.15);
    ctx.lineTo(f.x - f.r * 0.45, y + f.r * 0.15);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * At the conch the aarti has not begun: each great lamp stands dark on its
 * platform with the priest beside it, waiting; a few of the little lamps
 * along the water are already lit. (`ghat-conch.tsx` lights the great lamps.)
 */
function paintDarkLampStands(ctx: Ctx, g: GhatGeo): void {
  const { big, small } = aartiFires(g);
  const fy = g.horizonY - g.h * 0.006;
  const rnd = seeded(733);
  for (const f of big) {
    const y = fy - g.h * 0.006;
    // The platform, a low dark block catching the moon on its top edge.
    const pw = f.r * 3.4;
    ctx.fillStyle = '#0C0F28';
    ctx.fillRect(f.x - pw / 2, y + f.r * 0.2, pw, f.r * 0.55);
    ctx.fillStyle = 'rgba(180, 196, 255, 0.35)';
    ctx.fillRect(f.x - pw / 2, y + f.r * 0.2, pw, 0.6);
    // The tiered brass lamp, unlit: a narrow stem and three dark tiers.
    ctx.fillStyle = 'rgba(120, 100, 60, 0.85)';
    ctx.fillRect(f.x - f.r * 0.05, y - f.r * 1.1, f.r * 0.1, f.r * 1.3);
    for (let k = 0; k < 3; k++) {
      const ty = y - f.r * (0.2 + k * 0.38);
      const tw = f.r * (0.62 - k * 0.16);
      ctx.fillStyle = 'rgba(150, 126, 72, 0.9)';
      ctx.fillRect(f.x - tw, ty, tw * 2, Math.max(0.8, f.r * 0.1));
    }
    // The priest beside it, a dark figure with a saffron shawl edge.
    const side = rnd() < 0.5 ? -1 : 1;
    const px = f.x + side * f.r * 1.05;
    const ph = f.r * 2.1;
    const foot = y + f.r * 0.2;
    ctx.fillStyle = '#080A1E';
    ctx.beginPath();
    ctx.moveTo(px - ph * 0.14, foot);
    ctx.lineTo(px - ph * 0.1, foot - ph * 0.72);
    ctx.lineTo(px + ph * 0.1, foot - ph * 0.72);
    ctx.lineTo(px + ph * 0.14, foot);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, foot - ph * 0.8, ph * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(232, 150, 80, 0.55)';
    ctx.fillRect(px - ph * 0.1, foot - ph * 0.66, ph * 0.2, Math.max(0.6, ph * 0.04));
  }
  // A few little lamps along the water are already lit.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const x of small) {
    if (rnd() < 0.72) continue;
    const r = g.h * 0.0035;
    const glow = ctx.createRadialGradient(x, fy, 0, x, fy, r * 3);
    glow.addColorStop(0, 'rgba(255, 220, 150, 0.9)');
    glow.addColorStop(0.4, 'rgba(255, 160, 80, 0.3)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r * 3, fy - r * 3, r * 6, r * 6);
  }
  ctx.restore();
}


// ───────────────────────────────────────────────────────────────────────────
// The river
// ───────────────────────────────────────────────────────────────────────────

function paintRiver(ctx: Ctx, g: GhatGeo, rnd: () => number, bank: HTMLCanvasElement | null, dpr: number): void {
  const top = g.horizonY;
  const bot = g.waterNearY;
  if (g.mood === 'aarti') {
    paintRiverAarti(ctx, g, rnd, bank, dpr);
    return;
  }
  if (g.mood === 'conch') {
    paintRiverConch(ctx, g, rnd, bank, dpr);
    return;
  }
  const water = ctx.createLinearGradient(0, top, 0, bot);
  water.addColorStop(0, '#F2A464');
  water.addColorStop(0.12, '#D9786A');
  water.addColorStop(0.38, '#8A4A6E');
  water.addColorStop(0.7, '#43305E');
  water.addColorStop(1, '#231F40');
  ctx.fillStyle = water;
  ctx.fillRect(0, top, g.w, bot - top);

  // The far bank, reflected and broken by the current.
  if (bank) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, g.w, bot - top);
    ctx.clip();
    ctx.globalAlpha = 0.22;
    for (const dx of [-2, 0, 2]) {
      ctx.save();
      ctx.translate(dx, top * 2);
      ctx.scale(1, -1);
      ctx.drawImage(bank, 0, 0, bank.width / dpr, bank.height / dpr);
      ctx.restore();
    }
    ctx.restore();
  }

  // The gold road of the sun on the water.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const n = 160;
  for (let i = 0; i < n; i++) {
    const d = Math.pow(rnd(), 1.35);
    const y = top + 1 + d * (bot - top - 2);
    const spread = g.sunR * (0.9 + d * 2.6);
    const x = g.sunX + (rnd() - 0.5) * 2 * spread * (0.4 + rnd() * 0.6);
    const len = g.sunR * (0.4 + rnd() * 1.6) * (1 + d * 1.2);
    const th = 0.6 + d * 2.2;
    const a = (1 - d) * 0.55 + 0.08;
    ctx.fillStyle = d < 0.35 ? `rgba(255, 236, 180, ${a.toFixed(3)})` : `rgba(255, ${Math.round(190 - d * 70)}, ${Math.round(110 - d * 40)}, ${(a * 0.8).toFixed(3)})`;
    ctx.fillRect(x - len / 2, y, len, th);
  }
  ctx.restore();

  // Ripple lines across the river, light and dark.
  for (let i = 0; i < 110; i++) {
    const d = rnd();
    const y = top + 2 + d * (bot - top - 3);
    const x = rnd() * g.w;
    const len = g.w * (0.01 + rnd() * 0.05) * (0.5 + d);
    const light = rnd() < 0.55;
    ctx.fillStyle = light ? `rgba(255, 200, 170, ${(0.04 + rnd() * 0.1).toFixed(3)})` : `rgba(20, 12, 40, ${(0.08 + rnd() * 0.14).toFixed(3)})`;
    ctx.fillRect(x, y, len, 0.6 + d * 1.2);
  }

  // A brighter band where the river meets the far bank.
  const sheen = ctx.createLinearGradient(0, top, 0, top + (bot - top) * 0.18);
  sheen.addColorStop(0, 'rgba(255, 220, 160, 0.4)');
  sheen.addColorStop(1, 'rgba(255, 220, 160, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, top, g.w, (bot - top) * 0.18);
}

/** The river at the aarti: dark water carrying the far bank's flames as long, broken columns of light. */
function paintRiverAarti(ctx: Ctx, g: GhatGeo, rnd: () => number, bank: HTMLCanvasElement | null, dpr: number): void {
  const top = g.horizonY;
  const bot = g.waterNearY;
  const water = ctx.createLinearGradient(0, top, 0, bot);
  water.addColorStop(0, '#C9705E');
  water.addColorStop(0.1, '#8A4766');
  water.addColorStop(0.36, '#452E5E');
  water.addColorStop(0.7, '#241D42');
  water.addColorStop(1, '#14112A');
  ctx.fillStyle = water;
  ctx.fillRect(0, top, g.w, bot - top);

  if (bank) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, g.w, bot - top);
    ctx.clip();
    ctx.globalAlpha = 0.18;
    for (const dx of [-2, 0, 2]) {
      ctx.save();
      ctx.translate(dx, top * 2);
      ctx.scale(1, -1);
      ctx.drawImage(bank, 0, 0, bank.width / dpr, bank.height / dpr);
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // The afterglow, a faint rose road where the sun went down.
  for (let i = 0; i < 50; i++) {
    const d = Math.pow(rnd(), 1.6);
    const y = top + 1 + d * (bot - top) * 0.6;
    const x = g.sunX + (rnd() - 0.5) * g.sunR * (2 + d * 4);
    const len = g.sunR * (0.4 + rnd() * 1.2);
    ctx.fillStyle = `rgba(255, 150, 120, ${((1 - d) * 0.22).toFixed(3)})`;
    ctx.fillRect(x - len / 2, y, len, 0.6 + d * 1.4);
  }
  // Every great lamp stands in the water as a column of broken gold.
  const { big, small } = aartiFires(g);
  for (const f of big) {
    const reach = (bot - top) * (0.55 + rnd() * 0.35);
    const n = 26;
    for (let k = 0; k < n; k++) {
      const d = k / n;
      const y = top + 2 + d * reach;
      const spread = f.r * (0.5 + d * 1.6);
      const x = f.x + (rnd() - 0.5) * spread;
      const len = f.r * (0.6 + rnd() * 1.5) * (1 + d);
      const a = (1 - d) * 0.6 + 0.05;
      ctx.fillStyle = d < 0.3 ? `rgba(255, 228, 160, ${a.toFixed(3)})` : `rgba(255, ${Math.round(180 - d * 60)}, ${Math.round(90 - d * 30)}, ${(a * 0.85).toFixed(3)})`;
      ctx.fillRect(x - len / 2, y, len, 0.7 + d * 1.8);
    }
  }
  // The little lamps along the steps: short flecks just below the bank.
  for (const x of small) {
    for (let k = 0; k < 3; k++) {
      const y = top + 2 + k * (bot - top) * 0.03 + rnd() * 2;
      ctx.fillStyle = `rgba(255, 200, 120, ${(0.3 - k * 0.08).toFixed(3)})`;
      ctx.fillRect(x - 1.5, y, 3, 0.8);
    }
  }
  ctx.restore();

  for (let i = 0; i < 120; i++) {
    const d = rnd();
    const y = top + 2 + d * (bot - top - 3);
    const x = rnd() * g.w;
    const len = g.w * (0.01 + rnd() * 0.05) * (0.5 + d);
    const light = rnd() < 0.4;
    ctx.fillStyle = light ? `rgba(220, 170, 200, ${(0.03 + rnd() * 0.07).toFixed(3)})` : `rgba(8, 6, 24, ${(0.1 + rnd() * 0.16).toFixed(3)})`;
    ctx.fillRect(x, y, len, 0.6 + d * 1.2);
  }

  const sheen = ctx.createLinearGradient(0, top, 0, top + (bot - top) * 0.14);
  sheen.addColorStop(0, 'rgba(255, 190, 150, 0.3)');
  sheen.addColorStop(1, 'rgba(255, 190, 150, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, top, g.w, (bot - top) * 0.14);
}

/** The river at the blue hour: deep sapphire water and the moon's silver road, broken by the current. */
function paintRiverConch(ctx: Ctx, g: GhatGeo, rnd: () => number, bank: HTMLCanvasElement | null, dpr: number): void {
  const top = g.horizonY;
  const bot = g.waterNearY;
  const water = ctx.createLinearGradient(0, top, 0, bot);
  water.addColorStop(0, '#6A6A98');
  water.addColorStop(0.1, '#3E4A82');
  water.addColorStop(0.38, '#213060');
  water.addColorStop(0.72, '#121C42');
  water.addColorStop(1, '#0A1130');
  ctx.fillStyle = water;
  ctx.fillRect(0, top, g.w, bot - top);

  if (bank) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, g.w, bot - top);
    ctx.clip();
    ctx.globalAlpha = 0.2;
    for (const dx of [-2, 0, 2]) {
      ctx.save();
      ctx.translate(dx, top * 2);
      ctx.scale(1, -1);
      ctx.drawImage(bank, 0, 0, bank.width / dpr, bank.height / dpr);
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // The moon's road: silver flecks under the moon, widening towards the near bank.
  for (let i = 0; i < 190; i++) {
    const d = Math.pow(rnd(), 1.25);
    const y = top + 1 + d * (bot - top - 2);
    const spread = g.moonR * (0.7 + d * 2.4);
    const x = g.moonX + (rnd() - 0.5) * 2 * spread * (0.4 + rnd() * 0.6);
    const len = g.moonR * (0.3 + rnd() * 1.3) * (1 + d * 1.1);
    const th = 0.6 + d * 2;
    const a = (1 - d) * 0.5 + 0.08;
    ctx.fillStyle = d < 0.35 ? `rgba(240, 244, 255, ${a.toFixed(3)})` : `rgba(${Math.round(190 - d * 50)}, ${Math.round(205 - d * 40)}, 255, ${(a * 0.8).toFixed(3)})`;
    ctx.fillRect(x - len / 2, y, len, th);
  }
  // The rose of the sky's last light, faint under where the sun went.
  for (let i = 0; i < 40; i++) {
    const d = Math.pow(rnd(), 1.6);
    const y = top + 1 + d * (bot - top) * 0.5;
    const x = g.sunX + (rnd() - 0.5) * g.sunR * (2 + d * 4);
    const len = g.sunR * (0.4 + rnd() * 1.1);
    ctx.fillStyle = `rgba(230, 140, 140, ${((1 - d) * 0.16).toFixed(3)})`;
    ctx.fillRect(x - len / 2, y, len, 0.6 + d * 1.2);
  }
  ctx.restore();

  for (let i = 0; i < 130; i++) {
    const d = rnd();
    const y = top + 2 + d * (bot - top - 3);
    const x = rnd() * g.w;
    const len = g.w * (0.01 + rnd() * 0.05) * (0.5 + d);
    const light = rnd() < 0.45;
    ctx.fillStyle = light ? `rgba(170, 190, 250, ${(0.03 + rnd() * 0.08).toFixed(3)})` : `rgba(2, 4, 20, ${(0.1 + rnd() * 0.16).toFixed(3)})`;
    ctx.fillRect(x, y, len, 0.6 + d * 1.2);
  }

  const sheen = ctx.createLinearGradient(0, top, 0, top + (bot - top) * 0.15);
  sheen.addColorStop(0, 'rgba(200, 190, 230, 0.28)');
  sheen.addColorStop(1, 'rgba(200, 190, 230, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, top, g.w, (bot - top) * 0.15);
}


// ───────────────────────────────────────────────────────────────────────────
// The steps and the path
// ───────────────────────────────────────────────────────────────────────────

function paintSteps(ctx: Ctx, g: GhatGeo): void {
  const top = g.waterNearY;
  const bot = g.pathBackY;
  const n = 3;
  const band = (bot - top) / n;
  const aarti = g.mood === 'aarti';
  const conch = g.mood === 'conch';
  for (let i = 0; i < n; i++) {
    const y = top + i * band;
    const face = band * 0.48;
    const tread = ctx.createLinearGradient(0, y, 0, y + face);
    tread.addColorStop(0, conch ? '#6A6C92' : aarti ? '#9C6A5E' : '#C98E6A');
    tread.addColorStop(1, conch ? '#4C4E74' : aarti ? '#7C5049' : '#A87055');
    ctx.fillStyle = tread;
    ctx.fillRect(0, y, g.w, face);
    const riser = ctx.createLinearGradient(0, y + face, 0, y + band);
    riser.addColorStop(0, conch ? '#2E3052' : '#6E3F37');
    riser.addColorStop(1, conch ? '#1C1E38' : '#4E2B2C');
    ctx.fillStyle = riser;
    ctx.fillRect(0, y + face, g.w, band - face);
    ctx.fillStyle = conch ? 'rgba(196, 210, 255, 0.4)' : 'rgba(255, 214, 170, 0.35)';
    ctx.fillRect(0, y, g.w, 0.9);
  }
  // Wet foam where the river laps the lowest step.
  ctx.fillStyle = 'rgba(255, 230, 210, 0.28)';
  ctx.fillRect(0, top - 0.8, g.w, 1.4);
}

function paintPath(ctx: Ctx, g: GhatGeo, rnd: () => number): void {
  const top = g.pathBackY;
  const bot = g.h;
  const base = ctx.createLinearGradient(0, top, 0, bot);
  if (g.mood === 'aarti') {
    base.addColorStop(0, '#9A6A5A');
    base.addColorStop(0.35, '#7E5244');
    base.addColorStop(1, '#3A2226');
  } else if (g.mood === 'conch') {
    base.addColorStop(0, '#6E6884');
    base.addColorStop(0.35, '#55506C');
    base.addColorStop(1, '#1E1B2C');
  } else {
    base.addColorStop(0, '#C38A68');
    base.addColorStop(0.35, '#A9714F');
    base.addColorStop(1, '#5A372B');
  }
  ctx.fillStyle = base;
  ctx.fillRect(0, top, g.w, bot - top);

  // Flagstones in perspective. The ground maps as y = horizon + C / Z, with
  // the walker's feet 3.75 m away; flagstones 0.6 m square in a running bond.
  const C = (g.floorY - g.horizonY) * 3.75;
  const yAt = (Z: number) => g.horizonY + C / Z;
  const zAt = (y: number) => C / Math.max(1e-3, y - g.horizonY);
  const pxPerM = g.bodyH / 1.52;
  const f = pxPerM * 3.75;
  const xAt = (X: number, Z: number) => g.w / 2 + (X * f) / Z;
  const zBack = zAt(top);
  const zFront = zAt(bot);
  const slab = 0.6;
  const rows: number[] = [];
  for (let Z = zBack; Z > zFront - slab; Z -= slab) rows.push(Z);
  for (let r = 0; r < rows.length; r++) {
    const z1 = rows[r];
    const z2 = Math.max(zFront * 0.98, z1 - slab);
    const y1 = Math.max(top, yAt(z1));
    const y2 = Math.min(bot, yAt(z2));
    if (y2 <= y1) continue;
    const halfW = ((g.w / 2) * z2) / f + slab * 2;
    const offset = (r % 2) * slab * 0.5;
    for (let X = -halfW - offset; X < halfW; X += slab) {
      const a = xAt(X, z1);
      const b = xAt(X + slab, z1);
      const c = xAt(X + slab, z2);
      const d = xAt(X, z2);
      // Each slab its own shade.
      const tint = rnd();
      ctx.fillStyle = tint < 0.5 ? `rgba(255, 225, 190, ${(tint * 0.12).toFixed(3)})` : `rgba(40, 18, 14, ${((tint - 0.5) * 0.16).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(a, y1);
      ctx.lineTo(b, y1);
      ctx.lineTo(c, y2);
      ctx.lineTo(d, y2);
      ctx.closePath();
      ctx.fill();
      // The joint down the slab's left side.
      ctx.strokeStyle = 'rgba(46, 22, 18, 0.38)';
      ctx.lineWidth = 0.8 + (y2 - top) / (bot - top);
      ctx.beginPath();
      ctx.moveTo(a, y1);
      ctx.lineTo(d, y2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(46, 22, 18, 0.42)';
    ctx.fillRect(0, y2 - 0.6, g.w, 0.6 + (y2 - top) / (bot - top) * 1.4);
    ctx.fillStyle = 'rgba(255, 220, 180, 0.09)';
    ctx.fillRect(0, y2 + 0.8, g.w, 0.8);
  }

  // Worn stone: speckles.
  for (let i = 0; i < 900; i++) {
    const x = rnd() * g.w;
    const y = top + rnd() * (bot - top);
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255, 230, 200, 0.06)' : 'rgba(30, 12, 8, 0.08)';
    ctx.fillRect(x, y, 1 + rnd() * 1.5, 1 + rnd());
  }

  // The sunset's warmth on the stone, strongest on the sun's side.
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  const warmX = g.mood === 'sunset' ? g.sunX : (g.post1X + g.post2X) / 2;
  const warm = ctx.createRadialGradient(warmX, top, 0, warmX, top, g.w * 0.7);
  warm.addColorStop(0, g.mood === 'conch' ? 'rgba(255, 150, 90, 0.22)' : g.mood === 'aarti' ? 'rgba(255, 160, 90, 0.4)' : 'rgba(255, 170, 90, 0.55)');
  warm.addColorStop(1, 'rgba(255, 170, 90, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, top, g.w, bot - top);
  ctx.restore();

  if (g.mood === 'conch') paintWetStone(ctx, g, rnd, zAt, xAt);

  // Marigold and rose petals scattered from the morning's offerings.
  for (let i = 0; i < 70; i++) {
    const y = top + Math.pow(rnd(), 0.8) * (bot - top);
    const x = rnd() * g.w;
    const s = 1.2 + ((y - top) / (bot - top)) * 3.2;
    ctx.fillStyle = rnd() < 0.7 ? (rnd() < 0.5 ? MARIGOLD : SAFFRON) : '#D8475A';
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.55, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * The wet steps of the story ("never run on the wet steps"): a cold sheen on
 * the stone, puddles lying in the worn hollows of the flagstones, each holding
 * a piece of the sky, and the moon itself in one of them.
 */
function paintWetStone(
  ctx: Ctx, g: GhatGeo, rnd: () => number,
  zAt: (y: number) => number, xAt: (X: number, Z: number) => number,
): void {
  const top = g.pathBackY;
  const bot = g.h;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const sheen = ctx.createLinearGradient(0, top, 0, bot);
  sheen.addColorStop(0, 'rgba(130, 150, 220, 0.22)');
  sheen.addColorStop(0.5, 'rgba(90, 110, 190, 0.08)');
  sheen.addColorStop(1, 'rgba(60, 80, 160, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, top, g.w, bot - top);
  ctx.restore();

  // Puddles: flat ellipses in perspective, the sky in them.
  const f = (g.bodyH / 1.52) * 3.75;
  for (let i = 0; i < 16; i++) {
    const y = top + Math.pow(rnd(), 0.75) * (bot - top) * 0.96 + 2;
    const Z = zAt(y);
    const X = (rnd() - 0.5) * 2 * ((g.w / 2) * Z) / f;
    const x = xAt(X, Z);
    const near = (y - top) / (bot - top);
    const rw = g.bodyH * (0.05 + rnd() * 0.12) * (0.4 + near * 1.1);
    const rh = rw * (0.12 + near * 0.12);
    const grad = ctx.createLinearGradient(0, y - rh, 0, y + rh);
    grad.addColorStop(0, 'rgba(46, 62, 120, 0.55)');
    grad.addColorStop(0.5, 'rgba(120, 140, 210, 0.42)');
    grad.addColorStop(1, 'rgba(30, 40, 90, 0.5)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200, 214, 255, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }

  // The moon in the water on the stone, below where it hangs.
  const py = top + (bot - top) * 0.62;
  const pw = g.bodyH * 0.2;
  const ph = pw * 0.2;
  const pool = ctx.createLinearGradient(0, py - ph, 0, py + ph);
  pool.addColorStop(0, 'rgba(40, 56, 116, 0.65)');
  pool.addColorStop(1, 'rgba(22, 30, 76, 0.65)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(g.moonX, py, pw, ph, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(g.moonX, py, pw, ph, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 9; k++) {
    const yy = py - ph * 0.6 + (k / 8) * ph * 1.3;
    const len = g.moonR * (1.1 - Math.abs(k - 3) * 0.1) * (0.8 + rnd() * 0.4);
    ctx.fillStyle = `rgba(236, 242, 255, ${(0.55 - k * 0.05).toFixed(3)})`;
    ctx.fillRect(g.moonX - len / 2 + (rnd() - 0.5) * 3, yy, len, 0.9);
  }
  ctx.restore();
}


// ───────────────────────────────────────────────────────────────────────────
// What frames the scene
// ───────────────────────────────────────────────────────────────────────────

/** The two great umbrellas that frame the scene: centre as a share of the width, and size. */
export const UMBRELLAS: ReadonlyArray<{ at: number; scale: number }> = Object.freeze([
  { at: 0.055, scale: 1.05 },
  { at: 0.955, scale: 0.95 },
]);

/** Where an umbrella's canopy is on screen: its apex and the rim either side, px. */
export function umbrellaTop(g: GhatGeo, cx: number, scale: number): { x: number; apexY: number; rimY: number; R: number } {
  const baseY = g.pathBackY + g.bodyH * 0.02;
  const R = g.bodyH * 0.42 * scale;
  const poleH = g.bodyH * 0.92 * scale;
  const apexY = baseY - poleH - R * 0.18;
  return { x: cx, apexY, rimY: apexY + R * 0.3, R };
}

/** A great bamboo umbrella of the ghats, with the wooden platform under it. */
function paintUmbrella(ctx: Ctx, g: GhatGeo, cx: number, scale: number): void {
  const baseY = g.pathBackY + g.bodyH * 0.02;
  const { R, apexY, rimY } = umbrellaTop(g, cx, scale);
  const poleH = g.bodyH * 0.92 * scale;

  // The chowki: a low wooden platform.
  const pw = R * 1.1;
  const ph = g.bodyH * 0.07 * scale;
  ctx.fillStyle = '#4A2A20';
  ctx.fillRect(cx - pw / 2, baseY - ph, pw, ph * 0.35);
  ctx.fillStyle = '#2E1914';
  ctx.fillRect(cx - pw / 2 + 2, baseY - ph * 0.65, 3, ph * 0.65);
  ctx.fillRect(cx + pw / 2 - 5, baseY - ph * 0.65, 3, ph * 0.65);
  ctx.fillStyle = 'rgba(255, 190, 130, 0.35)';
  ctx.fillRect(cx - pw / 2, baseY - ph, pw, 1);

  // The bamboo pole, with its nodes.
  ctx.fillStyle = '#6B4A2A';
  ctx.fillRect(cx - 1.6 * scale, apexY, 3.2 * scale, baseY - ph - apexY);
  ctx.fillStyle = '#3E2914';
  for (let y = apexY + R * 0.4; y < baseY - ph; y += poleH * 0.18) ctx.fillRect(cx - 2 * scale, y, 4 * scale, 1.2);

  // The canopy: woven cane, lit from behind and below by the sunset.
  const can = new Path2D();
  can.moveTo(cx - R, rimY);
  can.quadraticCurveTo(cx - R * 0.45, apexY + R * 0.04, cx, apexY);
  can.quadraticCurveTo(cx + R * 0.45, apexY + R * 0.04, cx + R, rimY);
  // A scalloped rim.
  const scallops = 9;
  for (let i = scallops; i > 0; i--) {
    const x0 = cx - R + (2 * R * i) / scallops;
    const x1 = cx - R + (2 * R * (i - 1)) / scallops;
    can.quadraticCurveTo((x0 + x1) / 2, rimY + R * 0.07, x1, rimY);
  }
  can.closePath();
  const cane = ctx.createLinearGradient(cx - R, apexY, cx + R, rimY);
  const blue = g.mood === 'conch';
  cane.addColorStop(0, blue ? '#2A2436' : '#5A3A2A');
  cane.addColorStop(0.55, blue ? '#4E4258' : '#8E6440');
  cane.addColorStop(1, blue ? '#76627A' : '#C48A50');
  ctx.fillStyle = cane;
  ctx.fill(can);
  ctx.save();
  ctx.clip(can);
  ctx.strokeStyle = 'rgba(40, 22, 12, 0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    ctx.beginPath();
    ctx.moveTo(cx, apexY);
    ctx.lineTo(cx - R + 2 * R * t, rimY + R * 0.06);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 200, 140, 0.16)';
  for (let k = 1; k < 5; k++) {
    ctx.beginPath();
    ctx.ellipse(cx, apexY + (rimY - apexY) * 0.1, R * (k / 5), (rimY - apexY) * (k / 5), 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = blue ? 'rgba(190, 205, 255, 0.45)' : 'rgba(255, 190, 120, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke(can);
}

/** Where the near corner's aarti lamp stands: its centre as a share of the width. */
export const NEAR_LAMP_AT = 0.05;

/** The flames of the near corner's brass lamp, screen px, and their size. Same layout as `paintAartiLamp`. */
export function aartiLampFlames(g: GhatGeo, cx = g.w * NEAR_LAMP_AT): { flames: Array<{ x: number; y: number }>; size: number } {
  const base = g.h + g.bodyH * 0.02;
  const H = g.bodyH * 0.42;
  const flames: Array<{ x: number; y: number }> = [];
  [0.32, 0.58, 0.82].forEach((t, i) => {
    const y = base - H * t;
    const r = H * (0.2 - i * 0.05);
    const n = 5 - i;
    for (let k = 0; k < n; k++) flames.push({ x: cx - r + (2 * r * (k + 0.5)) / n, y: y - r * 0.2 });
  });
  flames.push({ x: cx, y: base - H * 1.02 });
  return { flames, size: H * 0.03 };
}

/** A brass aarti lamp with its tiers of flames, in the near corner (at the conch, still unlit). */
function paintAartiLamp(ctx: Ctx, g: GhatGeo, cx: number): void {
  const base = g.h + g.bodyH * 0.02;
  const H = g.bodyH * 0.42;
  const brass = ctx.createLinearGradient(cx - H * 0.2, 0, cx + H * 0.2, 0);
  brass.addColorStop(0, BRASS_DEEP);
  brass.addColorStop(0.45, BRASS_LIGHT);
  brass.addColorStop(1, BRASS_DEEP);
  ctx.fillStyle = brass;
  // Foot, stem and the three tiers.
  ctx.beginPath();
  ctx.ellipse(cx, base - H * 0.04, H * 0.2, H * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - H * 0.025, base - H, H * 0.05, H);
  const tiers = [0.32, 0.58, 0.82];
  const flames: Array<{ x: number; y: number }> = [];
  tiers.forEach((t, i) => {
    const y = base - H * t;
    const r = H * (0.2 - i * 0.05);
    ctx.fillStyle = brass;
    ctx.beginPath();
    ctx.ellipse(cx, y, r, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 230, 160, 0.5)';
    ctx.fillRect(cx - r, y - 0.5, r * 2, 1);
    const n = 5 - i;
    for (let k = 0; k < n; k++) flames.push({ x: cx - r + (2 * r * (k + 0.5)) / n, y: y - r * 0.2 });
  });
  flames.push({ x: cx, y: base - H * 1.02 });
  if (g.mood === 'conch') {
    // Unlit: only the wicks, dark against the brass.
    ctx.fillStyle = '#1A1208';
    for (const f of flames) ctx.fillRect(f.x - 0.6, f.y - H * 0.03, 1.2, H * 0.03);
    return;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of flames) {
    const fr = H * 0.03;
    const glow = ctx.createRadialGradient(f.x, f.y - fr, 0, f.x, f.y - fr, fr * 3.2);
    glow.addColorStop(0, 'rgba(255, 200, 110, 0.38)');
    glow.addColorStop(1, 'rgba(255, 140, 50, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(f.x - fr * 3.2, f.y - fr * 4.2, fr * 6.4, fr * 6.4);
    ctx.fillStyle = FLAME;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - fr * 2.6);
    ctx.quadraticCurveTo(f.x + fr, f.y - fr * 0.6, f.x, f.y);
    ctx.quadraticCurveTo(f.x - fr, f.y - fr * 0.6, f.x, f.y - fr * 2.6);
    ctx.fill();
  }
  ctx.restore();
}

/** Clay pots and a heap of marigold garlands, in the other near corner. */
function paintPots(ctx: Ctx, g: GhatGeo, cx: number, rnd: () => number): void {
  const base = g.h + g.bodyH * 0.03;
  const r = g.bodyH * 0.12;
  const pots = [{ x: cx - r * 1.1, s: 1 }, { x: cx + r * 0.9, s: 0.8 }, { x: cx - r * 0.05, s: 0.62, up: r * 1.25 }];
  for (const p of pots) {
    const pr = r * p.s;
    const py = base - pr - (p.up ?? 0);
    const clay = ctx.createRadialGradient(p.x - pr * 0.35, py - pr * 0.3, pr * 0.1, p.x, py, pr * 1.1);
    clay.addColorStop(0, '#D9784A');
    clay.addColorStop(0.6, CLAY);
    clay.addColorStop(1, CLAY_DEEP);
    ctx.fillStyle = clay;
    ctx.beginPath();
    ctx.ellipse(p.x, py, pr, pr * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CLAY_DEEP;
    ctx.fillRect(p.x - pr * 0.42, py - pr * 1.08, pr * 0.84, pr * 0.22);
    ctx.fillStyle = 'rgba(255, 220, 180, 0.35)';
    ctx.fillRect(p.x - pr * 0.42, py - pr * 1.08, pr * 0.84, 1);
    ctx.strokeStyle = 'rgba(255, 236, 200, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(p.x, py - pr * 0.1, pr * 0.92, pr * 0.3, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  // Marigold garlands heaped in front.
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI;
    const d = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * r * 2.2 * d;
    const y = base - Math.sin(a) * r * 0.75 * d;
    const s = r * (0.09 + rnd() * 0.06);
    ctx.fillStyle = rnd() < 0.55 ? MARIGOLD : rnd() < 0.6 ? SAFFRON : VERMILION;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 180, 0.35)';
    ctx.beginPath();
    ctx.arc(x - s * 0.3, y - s * 0.3, s * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A soft dark edge round the whole painting, so the eye goes to the path. */
function paintVignette(ctx: Ctx, g: GhatGeo): void {
  const v = ctx.createRadialGradient(g.w / 2, g.h * 0.55, Math.min(g.w, g.h) * 0.35, g.w / 2, g.h * 0.55, Math.max(g.w, g.h) * 0.78);
  v.addColorStop(0, 'rgba(10, 6, 20, 0)');
  v.addColorStop(1, g.mood === 'conch' ? 'rgba(2, 4, 18, 0.66)' : g.mood === 'aarti' ? 'rgba(6, 4, 16, 0.62)' : 'rgba(10, 6, 20, 0.5)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, g.w, g.h);
}

/** A faint paper grain over everything. */
function paintGrain(ctx: Ctx, g: GhatGeo, rnd: () => number): void {
  for (let i = 0; i < Math.round((g.w * g.h) / 260); i++) {
    const x = rnd() * g.w;
    const y = rnd() * g.h;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255, 245, 230, 0.035)' : 'rgba(0, 0, 0, 0.04)';
    ctx.fillRect(x, y, 1, 1);
  }
}

/**
 * Paint the whole evening onto `canvas`, sized for `g` at `dpr`.
 * Returns nothing; safe to call again on resize.
 */
export function paintGhat(canvas: HTMLCanvasElement, g: GhatGeo, dpr: number, seed = 1791): void {
  const W = Math.max(1, Math.round(g.w * dpr));
  const H = Math.max(1, Math.round(g.h * dpr));
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, g.w, g.h);
  const rnd = seeded(seed);

  paintSky(ctx, g, rnd);

  // The far bank is painted on its own canvas first, so the river can reflect it.
  let bank: HTMLCanvasElement | null = null;
  if (typeof document !== 'undefined') {
    bank = document.createElement('canvas');
    bank.width = W;
    bank.height = H;
    const bctx = bank.getContext('2d');
    if (bctx) {
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintFarBank(bctx, g, seeded(seed + 7));
      ctx.drawImage(bank, 0, 0, g.w, g.h);
    } else {
      bank = null;
    }
  }
  paintRiver(ctx, g, rnd, bank, dpr);
  paintSteps(ctx, g);
  paintPath(ctx, g, rnd);
  for (const u of UMBRELLAS) paintUmbrella(ctx, g, g.w * u.at, u.scale);
  paintAartiLamp(ctx, g, g.w * NEAR_LAMP_AT);
  paintPots(ctx, g, g.w * 0.95, rnd);
  paintVignette(ctx, g);
  paintGrain(ctx, g, rnd);
  // The brass glints along the path edge.
  ctx.fillStyle = g.mood === 'conch' ? 'rgba(190, 205, 255, 0.2)' : rgba(BRASS, 0.18);
  ctx.fillRect(0, g.pathBackY, g.w, 1);
}
