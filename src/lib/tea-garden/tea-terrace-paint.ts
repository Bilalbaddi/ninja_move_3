/**
 * tea-terrace-paint.ts — the Steep Terrace (Tea Garden Level 2), painted once
 * onto canvases, fitted to the player the camera check measured.
 *
 * The story: "The ground falls away on one side." The player stands on a
 * narrow terrace cut into a steep hillside, high above a Darjeeling valley.
 *
 *   sky     a high, clear mountain sky, deeper blue than the lower slope's,
 *           the sun standing over the valley; it ends above the head
 *   peaks   Kanchenjunga, shown only after a clean level (the shared art)
 *   land    the far blue ranges; across the valley a long ridge with a hill
 *           town strung along its crest (white walls, coloured tin roofs, a
 *           monastery's gold finial) and its own tea combed down the slope;
 *           the valley falling away beneath it into a sea of cloud, a river
 *           glinting at the bottom, shafts of sun slanting into the gorge;
 *           and on the uphill side the hillside the player stands on, so
 *           steep its rows of tea run downhill like stairs, each terrace held
 *           up by a dry-stone wall, a stone path zig-zagging up through it,
 *           silver oaks leaning off it. The same soft "bell" round the player
 *           as the lower slope is wiped clear, so the head and the reaching
 *           hand are never painted over.
 *   rows    on the uphill side the bushes step down toward the camera as on
 *           the lower slope; on the downhill side only the bush beside the
 *           player stands, and below it the terrace's stone lip, and past the
 *           lip nothing: the slope dropping away to the far-below rows in the
 *           mist.
 *
 * Every random choice is seeded, so a layout always paints the same terrace.
 * Shapes are in screen pixels from `terraceGeo`, which the moving overlay
 * (cloud, kites, flags, the train, the plucker) reads too.
 */
import {
  clamp, clumpSprite, crestAt, eraseSoft, farRange, fern, gardenGeo, gompa, grain, hillPath, paintBush, rand, silverOak, smoothPoly,
  type BushSpec, type GardenGeo, type Paper, type Pt,
} from './tea-paint';
import type { ScreenRig } from './tea-rig';

// ---------------------------------------------------------------------------
// Geometry (pure)
// ---------------------------------------------------------------------------

export interface TerraceGeo extends GardenGeo {
  /** The hillside the player stands on, its crest climbing to the upper left (the same as `hillL`). */
  slope: Pt[];
  /** The ridge across the valley (the same as `hillR`). */
  ridge: Pt[];
  /** The valley under the far ridge: where its mist lies, and the river at the bottom. */
  valleyTop: number;
  river: Pt[];
  /** The hill town's houses along the far ridge (x, the ridge's y there, scale, roof colour index). */
  town: { x: number; y: number; s: number; roof: number }[];
  /** Where the sun stands, and the shafts it sends into the valley. */
  sun: Pt;
  /** The terrace's stone lip on the downhill side, from the path down to the bottom of the screen. */
  lip: Pt[];
  /** The kites' circling centres over the valley, below eye level. */
  kites: { x: number; y: number; r: number }[];
  /** The cloud banks lying in the valley (centre, half width, half height). */
  clouds: { x: number; y: number; rx: number; ry: number }[];
}

/** The terrace's layout for a measured player on this screen. Pure. */
export function terraceGeo(rig: ScreenRig): TerraceGeo {
  const base = gardenGeo(rig);
  const { W, H, k, cx, horizonY, arm, tr } = base;
  const v = (fx: number) => cx + (fx - 0.5) * W;
  // The hillside the player stands on: steep, climbing to the upper left, falling away below the terrace on the right.
  const slope: Pt[] = [
    { x: -30, y: horizonY - H * 0.17 },
    { x: v(0.1), y: horizonY - H * 0.125 },
    { x: v(0.24), y: horizonY - H * 0.04 },
    { x: v(0.38), y: horizonY + H * 0.07 },
    { x: v(0.54), y: horizonY + H * 0.2 },
    { x: v(0.72), y: horizonY + H * 0.34 },
    { x: W + 30, y: horizonY + H * 0.5 },
  ];
  // The long ridge across the valley, higher on the right, the town along its crest.
  const ridge: Pt[] = [
    { x: W + 30, y: horizonY - H * 0.006 },
    { x: v(0.86), y: horizonY - H * 0.018 },
    { x: v(0.7), y: horizonY + H * 0.004 },
    { x: v(0.52), y: horizonY + H * 0.03 },
    { x: v(0.3), y: horizonY + H * 0.055 },
    { x: -30, y: horizonY + H * 0.08 },
  ];
  const valleyTop = horizonY + H * 0.1;
  const riverY = horizonY + H * 0.24;
  const river: Pt[] = [
    { x: v(0.42), y: riverY + H * 0.02 },
    { x: v(0.6), y: riverY - H * 0.006 },
    { x: v(0.76), y: riverY + H * 0.01 },
    { x: v(0.92), y: riverY - H * 0.012 },
    { x: W + 30, y: riverY },
  ];
  const r = rand(919);
  const town: TerraceGeo['town'] = [];
  const n = Math.max(7, Math.min(22, Math.round(W / (22 * Math.min(k, 1.3)))));
  for (let i = 0; i < n; i++) {
    const x = v(0.5) + (i / (n - 1)) * (W * 0.5 + 10) + (r() - 0.5) * 8 * k;
    if (x < 0 || x > W + 10) continue;
    town.push({ x, y: crestAt(ridge, x) + (2 + r() * 4) * k, s: (0.38 + r() * 0.22) * Math.min(k, 1.3), roof: Math.floor(r() * 4) });
  }
  const short = Math.min(W, H);
  const sun = { x: W * 0.78, y: Math.max(H * 0.04, horizonY * 0.38) };
  // The stone lip: from the path's edge beside the feet, out and down to the bottom of the screen.
  const feetY = Math.max(base.bushTopY + tr * 0.4, base.ankleY);
  const lip: Pt[] = [
    { x: cx + arm * 0.92, y: feetY + tr * 0.12 },
    { x: cx + arm * 1.18, y: feetY + tr * 0.5 },
    { x: cx + arm * 1.42, y: H + 30 },
  ];
  const kites = [
    { x: v(0.74), y: horizonY + H * 0.12, r: short * 0.07 },
    { x: v(0.9), y: horizonY + H * 0.2, r: short * 0.05 },
  ];
  const clouds = [
    { x: v(0.66), y: valleyTop + H * 0.04, rx: W * 0.32, ry: H * 0.028 },
    { x: v(0.92), y: valleyTop + H * 0.075, rx: W * 0.28, ry: H * 0.03 },
    { x: v(0.78), y: horizonY + H * 0.2, rx: W * 0.3, ry: H * 0.035 },
    { x: v(0.6), y: horizonY + H * 0.29, rx: W * 0.26, ry: H * 0.03 },
  ];
  // The great silver oak stands uphill on the left; the flags run from it out over the drop to a bamboo pole on the edge.
  const oak = { x: Math.max(W * 0.05, Math.min(W * 0.1, cx - arm * 1.9)), top: horizonY - H * 0.2, crown: short * 0.12 };
  const pole = { x: W - Math.max(14 * k, W * 0.05), top: horizonY - H * 0.05, bottom: rig.bushTopY + tr * 0.1 };
  const flagsA = { x: oak.x + oak.crown * 0.55, y: horizonY - H * 0.09 };
  const flagsB = { x: pole.x, y: pole.top + H * 0.008 };
  // The toy train's road along the far ridge, under the town.
  // It starts clear of the head, so the little train never runs across the player's face.
  const roadX0 = Math.min(W * 0.92, Math.max(v(0.64), cx + arm * 1.05));
  const road = { x0: roadX0, y0: crestAt(ridge, roadX0) + H * 0.03, x1: W + 30, y1: crestAt(ridge, W) + H * 0.018 };
  const chimney = town.length > 2 ? town[Math.floor(town.length / 2)] : { x: v(0.8), y: horizonY, s: 0.7 * k, roof: 0 };
  const bungalow = { x: chimney.x, y: chimney.y, s: chimney.s };
  const gompaAt = { x: v(0.64), y: crestAt(ridge, v(0.64)) + 1 * k, s: 0.9 * k };
  // A plucker on the terrace above, uphill on the left, facing the middle.
  const pluckerX = clamp(cx - arm * 1.0 - W * 0.07, 18 * k, cx - arm * 0.9);
  const plucker = { x: pluckerX, y: rig.shoulderY - tr * 0.28, s: (tr * 0.5) / 64 };
  return {
    ...base,
    hillL: slope,
    hillR: ridge,
    slope,
    ridge,
    valleyTop,
    river,
    town,
    sun,
    lip,
    kites,
    clouds,
    oak,
    pole,
    flagsA,
    flagsB,
    flagSag: H * 0.07,
    road,
    bungalow,
    gompa: gompaAt,
    plucker,
  };
}

// ---------------------------------------------------------------------------
// The sky
// ---------------------------------------------------------------------------

export function paintTerraceSky(p: Paper, g: TerraceGeo): void {
  const { ctx } = p;
  const { W, horizonY, skyFade, skyEnd, k, sun } = g;
  const sky = ctx.createLinearGradient(0, 0, 0, skyEnd);
  sky.addColorStop(0, '#5E95C6');
  sky.addColorStop(0.42, '#A9CBE2');
  sky.addColorStop(0.8, '#EEE6CF');
  sky.addColorStop(1, '#F8EFD9');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, skyEnd);
  // The sun over the valley, and its wide warm bloom.
  const bloom = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, Math.max(W, horizonY) * 0.7);
  bloom.addColorStop(0, 'rgba(255, 252, 236, 1)');
  bloom.addColorStop(0.06, 'rgba(255, 244, 205, 0.85)');
  bloom.addColorStop(0.22, 'rgba(255, 230, 175, 0.35)');
  bloom.addColorStop(0.6, 'rgba(255, 224, 170, 0.08)');
  bloom.addColorStop(1, 'rgba(255, 224, 170, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, W, skyEnd);
  // High wisps of cirrus, brushed thin, and a few small fair-weather clouds lower down.
  const r = rand(4711);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < Math.max(4, Math.round(W / (90 * k))); i++) {
    const x0 = r() * W;
    const y0 = horizonY * (0.12 + r() * 0.3);
    const len = (70 + r() * 120) * k;
    for (let j = 0; j < 5; j++) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.16 + r() * 0.18})`;
      ctx.lineWidth = (1.2 + r() * 2.4) * k;
      ctx.beginPath();
      const yy = y0 + j * 3 * k + (r() - 0.5) * 3 * k;
      ctx.moveTo(x0 + j * 6 * k, yy);
      ctx.quadraticCurveTo(x0 + len * 0.5, yy - 6 * k, x0 + len, yy - (r() * 8) * k);
      ctx.stroke();
    }
  }
  ctx.restore();
  const n = Math.max(2, Math.round(W / (180 * k)));
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.2 + r() * 0.6) * (W / n);
    const cy = horizonY * (0.5 + r() * 0.25);
    const s = (16 + r() * 18) * k;
    for (let j = 0; j < 6; j++) {
      const x = cx + (r() - 0.5) * s * 2.2;
      const y = cy + (r() - 0.6) * s * 0.5;
      const rr = s * (0.45 + r() * 0.5);
      const cg = ctx.createRadialGradient(x, y - rr * 0.25, 0, x, y, rr);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      cg.addColorStop(0.6, 'rgba(240, 246, 252, 0.45)');
      cg.addColorStop(1, 'rgba(230, 240, 250, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The sky ends above the head: fade its foot away.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const fade = ctx.createLinearGradient(0, skyFade, 0, skyEnd);
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, skyFade, W, skyEnd - skyFade + 2);
  ctx.restore();
  grain(p, W, skyEnd, 0.035);
}

// ---------------------------------------------------------------------------
// The land
// ---------------------------------------------------------------------------

/** A little hill-town house: whitewashed walls, a coloured tin roof, a lit window or two. */
function house(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, roof: number, seed: number): void {
  const r = rand(seed);
  const ROOFS = ['#B33A2E', '#3F7A5A', '#3E6A9C', '#8C4A8A'];
  const w = (12 + r() * 10) * s;
  const h = (8 + r() * 8) * s;
  const storeys = r() < 0.4 ? 2 : 1;
  const hh = h * storeys;
  ctx.save();
  ctx.translate(x, y);
  // Built down the slope on stilts: a darker footing beneath.
  ctx.fillStyle = 'rgba(60, 70, 72, 0.55)';
  ctx.fillRect(-w / 2 + 1 * s, 0, w - 2 * s, 5 * s);
  const wall = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  wall.addColorStop(0, '#F4F1EA');
  wall.addColorStop(1, '#C9C6BE');
  ctx.fillStyle = wall;
  ctx.fillRect(-w / 2, -hh, w, hh);
  ctx.fillStyle = ROOFS[roof % ROOFS.length];
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 2 * s, -hh);
  ctx.lineTo(-w / 2 + 3 * s, -hh - 5 * s);
  ctx.lineTo(w / 2 - 3 * s, -hh - 5 * s);
  ctx.lineTo(w / 2 + 2 * s, -hh);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 52, 60, 0.75)';
  for (let f = 0; f < storeys; f++) {
    for (let wx = -w / 2 + 3 * s; wx < w / 2 - 3 * s; wx += 5 * s) ctx.fillRect(wx, -hh + f * h + 2.5 * s, 2.2 * s, 2.6 * s);
  }
  ctx.restore();
}

/**
 * A band of dry-stone wall along a line (the face of a terrace), `h` tall:
 * courses of flat, irregular stones `course` high (two courses by default),
 * each lit from above with a dark joint beneath, moss in the cracks.
 */
export function stoneBand(
  ctx: CanvasRenderingContext2D, from: number, to: number, yAt: (x: number) => number, h: number, seed: number, haze: number, course?: number,
): void {
  const r = rand(seed);
  const rows = Math.max(1, Math.round(h / Math.max(1.5, course ?? h / 2)));
  const ch = h / rows;
  const step = Math.max(3, ch * 1.2);
  ctx.save();
  // The wall's shadowed body: the joints between the stones.
  const shade = Math.round(48 + haze * 110);
  ctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade - 4}, 0.96)`;
  ctx.beginPath();
  for (let x = from; x <= to + step; x += step) {
    const y = yAt(x);
    if (x === from) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let x = to + step; x >= from; x -= step) ctx.lineTo(x, yAt(x) + h);
  ctx.closePath();
  ctx.fill();
  const tones = haze > 0.3
    ? [[190, 196, 190], [172, 178, 174], [204, 208, 200]]
    : [[168, 160, 142], [146, 139, 124], [184, 176, 158], [128, 122, 108], [158, 150, 128]];
  for (let row = 0; row < rows; row++) {
    let x = from - r() * step;
    while (x <= to) {
      const ww = step * (1.1 + r() * 0.9);
      const hh = ch * (0.74 + r() * 0.16);
      const cx = x + ww / 2;
      const y = yAt(cx) + row * ch + (ch - hh) / 2;
      const [cr, cg, cb] = tones[Math.floor(r() * tones.length)];
      const lift = haze > 0.3 ? 0 : (r() - 0.5) * 18;
      const g = ctx.createLinearGradient(0, y, 0, y + hh);
      g.addColorStop(0, `rgb(${Math.round(cr + 26 + lift)}, ${Math.round(cg + 26 + lift)}, ${Math.round(cb + 22 + lift)})`);
      g.addColorStop(0.45, `rgb(${Math.round(cr + lift)}, ${Math.round(cg + lift)}, ${Math.round(cb + lift)})`);
      g.addColorStop(1, `rgb(${Math.round(cr * 0.62)}, ${Math.round(cg * 0.62)}, ${Math.round(cb * 0.6)})`);
      ctx.fillStyle = g;
      // A flat stone with softened, uneven corners.
      const rad = Math.min(hh * 0.45, ww * 0.25) * (0.6 + r() * 0.5);
      const x0 = x + step * 0.06;
      const x1 = x + ww - step * 0.06;
      const sk = (r() - 0.5) * hh * 0.25;
      ctx.beginPath();
      ctx.moveTo(x0 + rad, y + sk);
      ctx.lineTo(x1 - rad, y - sk);
      ctx.quadraticCurveTo(x1, y - sk, x1, y + rad);
      ctx.lineTo(x1, y + hh - rad);
      ctx.quadraticCurveTo(x1, y + hh, x1 - rad, y + hh);
      ctx.lineTo(x0 + rad, y + hh);
      ctx.quadraticCurveTo(x0, y + hh, x0, y + hh - rad);
      ctx.lineTo(x0, y + rad);
      ctx.quadraticCurveTo(x0, y + sk, x0 + rad, y + sk);
      ctx.fill();
      if (haze < 0.3 && r() < 0.18) {
        ctx.fillStyle = r() < 0.5 ? 'rgba(98, 132, 62, 0.75)' : 'rgba(126, 156, 76, 0.65)';
        ctx.beginPath();
        ctx.ellipse(x1 - ww * 0.12, y + hh * 0.85, ww * 0.18, hh * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      x += ww;
    }
  }
  ctx.restore();
}

/**
 * The hillside the player stands on: so steep its rows of tea run down it
 * like a staircase, each row held up by a dry-stone wall, rows small and hazy
 * up the hill and big toward the viewer.
 */
function steepTerraces(ctx: CanvasRenderingContext2D, g: TerraceGeo, seed: number): void {
  const r = rand(seed);
  const { W, H, k, slope } = g;
  const top = Math.min(...slope.map(q => q.y));
  const depth = H + 30 - top;
  let off = 2 * k;
  let row = 0;
  while (off < depth && row < 110) {
    const u = off / depth;
    const ch = (3.5 + 28 * Math.pow(u, 1.2)) * k;
    const cw = ch * 1.5;
    const tone = u < 0.12 ? 3 : u < 0.38 ? (row % 2 ? 1 : 2) : 0;
    const sprite = clumpSprite(tone);
    const wav = r() * Math.PI * 2;
    const yAt = (x: number) => crestAt(slope, x) + off + Math.sin(x / (70 * k) + wav) * ch * 0.18;
    // The wall under the row: grey stone, hazier up the hill.
    if (u > 0.06) stoneBand(ctx, -20, W + 20, x => yAt(x) + ch * 0.32, Math.max(1.5, ch * 0.34), seed * 31 + row, u < 0.2 ? 0.5 : u < 0.4 ? 0.25 : 0);
    else {
      ctx.strokeStyle = 'rgba(40, 80, 64, 0.35)';
      ctx.lineWidth = Math.max(1, ch * 0.3);
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += cw * 0.8) {
        if (x === -20) ctx.moveTo(x, yAt(x) + ch * 0.4);
        else ctx.lineTo(x, yAt(x) + ch * 0.4);
      }
      ctx.stroke();
    }
    if (sprite) {
      for (let x = -20 + r() * cw * 0.5; x <= W + 20; x += cw * (0.76 + r() * 0.12)) {
        const w = cw * (0.9 + r() * 0.25);
        const h = ch * (0.95 + r() * 0.2);
        ctx.drawImage(sprite, x - w / 2, yAt(x) - h * 0.6, w, h);
      }
    }
    row++;
    off += ch * (1.05 + 0.1 * u);
  }
  // Haze up the hill, shade toward the viewer.
  const hz = ctx.createLinearGradient(0, top, 0, H);
  hz.addColorStop(0, 'rgba(214, 228, 232, 0.5)');
  hz.addColorStop(0.16, 'rgba(214, 228, 232, 0.16)');
  hz.addColorStop(0.4, 'rgba(214, 228, 232, 0)');
  hz.addColorStop(1, 'rgba(6, 24, 14, 0.38)');
  ctx.fillStyle = hz;
  ctx.fillRect(0, top, W, H - top);
}

/** A stone path climbing the hillside in zig-zags, its steps catching the light. */
function zigzagPath(ctx: CanvasRenderingContext2D, g: TerraceGeo): void {
  const { W, H, k, slope } = g;
  const r = rand(77);
  const legs = 6;
  let x = W * 0.06;
  let y = Math.min(H * 0.98, crestAt(slope, x) + H * 0.32);
  const topY = crestAt(slope, W * 0.2) + H * 0.02;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pts: Pt[] = [{ x, y }];
  for (let i = 0; i < legs; i++) {
    const nx = i % 2 ? W * (0.05 + r() * 0.04) : W * (0.24 + r() * 0.06);
    const ny = y - (y - topY) / (legs - i) ;
    x = nx;
    y = Math.max(crestAt(slope, nx) + 6 * k, ny);
    pts.push({ x, y });
  }
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const q of pts.slice(1)) ctx.lineTo(q.x, q.y);
  };
  // The cut in the slope, its shadowed edge, then the worn stone of the steps.
  trace();
  ctx.strokeStyle = 'rgba(30, 44, 30, 0.45)';
  ctx.lineWidth = 4.2 * k;
  ctx.stroke();
  trace();
  ctx.strokeStyle = 'rgba(206, 192, 160, 0.9)';
  ctx.lineWidth = 2.8 * k;
  ctx.stroke();
  trace();
  ctx.strokeStyle = 'rgba(110, 94, 70, 0.6)';
  ctx.lineWidth = 2.8 * k;
  ctx.lineCap = 'butt';
  ctx.setLineDash([0.7 * k, 2.6 * k]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

export function paintTerraceLand(p: Paper, g: TerraceGeo): void {
  const { ctx } = p;
  const { W, H, k, horizonY, farTop, ridge, slope, valleyTop, river, sun } = g;
  // The far ranges of Sikkim, bluer and lower than from the lower slope: the terrace stands higher.
  farRange(ctx, W, horizonY + H * 0.02, farTop + H * 0.01, 13, '#A3BBCD', '#CBD9E1', k);
  farRange(ctx, W, horizonY + H * 0.03, farTop + H * 0.04, 29, '#86A3B6', '#AFC4CE', k);
  farRange(ctx, W, horizonY + H * 0.045, farTop + H * 0.06, 41, '#6D8FA0', '#97B2B8', k);

  // The ridge across the valley, its town along the crest.
  ctx.save();
  hillPath(ctx, ridge, H);
  const rb = ctx.createLinearGradient(0, Math.min(...ridge.map(q => q.y)), 0, valleyTop + H * 0.1);
  rb.addColorStop(0, '#6E9378');
  rb.addColorStop(0.5, '#4C7A5E');
  rb.addColorStop(1, '#88A8AC');
  ctx.fillStyle = rb;
  ctx.fill();
  ctx.clip();
  // Its own tea, combed down the slope in fine rows, and dark patches of forest.
  const r = rand(2024);
  for (let i = 0; i < 26; i++) {
    const off = (i + 1) * 4.2 * k;
    ctx.strokeStyle = `rgba(${i % 2 ? '58, 102, 70' : '92, 138, 92'}, ${0.5 - i * 0.012})`;
    ctx.lineWidth = 1.6 * k;
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 6 * k) {
      const y = crestAt(ridge, x) + off + Math.sin(x / (40 * k) + i) * 1.4 * k;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < Math.round(W / (16 * k)); i++) {
    const x = r() * W;
    const y = crestAt(ridge, x) + (6 + r() * 60) * k;
    const s = (3 + r() * 5) * k;
    ctx.fillStyle = r() < 0.5 ? 'rgba(38, 74, 52, 0.75)' : 'rgba(52, 92, 62, 0.7)';
    ctx.beginPath();
    ctx.ellipse(x, y, s * 1.4, s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The road the toy train takes, cut along the ridge.
  ctx.strokeStyle = 'rgba(208, 192, 160, 0.85)';
  ctx.lineWidth = 2 * k;
  ctx.beginPath();
  ctx.moveTo(g.road.x0, g.road.y0);
  ctx.quadraticCurveTo((g.road.x0 + g.road.x1) / 2, (g.road.y0 + g.road.y1) / 2 - 5 * k, g.road.x1, g.road.y1);
  ctx.stroke();
  ctx.restore();
  // The town, house by house along the crest, and the monastery among them.
  g.town.forEach((h, i) => house(ctx, h.x, h.y, h.s, h.roof, 300 + i));
  gompa(ctx, g.gompa.x, g.gompa.y, g.gompa.s);
  // A soft light along the ridge's crest.
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 240, 214, 0.45)';
  ctx.lineWidth = 1.4 * k;
  ctx.beginPath();
  smoothPoly(ctx, [...ridge].reverse(), false);
  ctx.stroke();
  ctx.restore();

  // The valley falling away under the ridge: deepening blue haze down to the river.
  const vg = ctx.createLinearGradient(0, valleyTop - H * 0.06, 0, river[0].y + H * 0.06);
  vg.addColorStop(0, 'rgba(176, 202, 212, 0)');
  vg.addColorStop(0.35, 'rgba(150, 182, 196, 0.85)');
  vg.addColorStop(0.75, 'rgba(96, 132, 140, 0.95)');
  vg.addColorStop(1, 'rgba(62, 98, 102, 1)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, valleyTop - H * 0.06, W, H - valleyTop + H * 0.06);
  // Folds of the lower hills down in the gorge.
  for (let i = 0; i < 4; i++) {
    const base = valleyTop + H * (0.03 + i * 0.045);
    farRange(ctx, W, base + H * 0.06, base, 500 + i * 7, `rgba(${98 - i * 8}, ${136 - i * 8}, ${142 - i * 8}, 0.75)`, `rgba(${120 - i * 8}, ${152 - i * 8}, ${158 - i * 8}, 0.4)`, k);
  }
  // The river at the bottom of the gorge, glinting.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(214, 236, 240, 0.75)';
  ctx.lineWidth = 2.2 * k;
  ctx.beginPath();
  smoothPoly(ctx, river, false);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 250, 230, 0.9)';
  ctx.lineWidth = 0.9 * k;
  ctx.setLineDash([3 * k, 7 * k]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // The sea of cloud lying in the valley.
  for (const c of g.clouds) {
    for (let j = 0; j < 7; j++) {
      const x = c.x + (j - 3) * c.rx * 0.32 + Math.sin(j * 2.1) * c.rx * 0.05;
      const y = c.y + Math.cos(j * 1.7) * c.ry * 0.25;
      const rr = c.ry * (1.4 + (j % 3) * 0.35);
      const cg = ctx.createRadialGradient(x, y - rr * 0.3, 0, x, y, rr * 1.6);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      cg.addColorStop(0.5, 'rgba(242, 246, 248, 0.55)');
      cg.addColorStop(1, 'rgba(232, 240, 244, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(x, y, rr * 1.6, rr, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shafts of sun slanting down into the gorge.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 4; i++) {
    const a = 0.08 + i * 0.07;
    const x0 = sun.x + (i - 1.5) * W * 0.04;
    const x1 = sun.x - W * (0.25 + i * 0.08);
    const y1 = river[0].y + H * 0.05;
    const sg = ctx.createLinearGradient(0, sun.y, 0, y1);
    sg.addColorStop(0, 'rgba(255, 244, 210, 0)');
    sg.addColorStop(0.35, `rgba(255, 240, 200, ${a})`);
    sg.addColorStop(1, 'rgba(255, 240, 200, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(x0 - W * 0.01, sun.y);
    ctx.lineTo(x0 + W * 0.01, sun.y);
    ctx.lineTo(x1 + W * 0.06, y1);
    ctx.lineTo(x1 - W * 0.02, y1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // The hillside the player stands on.
  ctx.save();
  hillPath(ctx, slope, H);
  const sb = ctx.createLinearGradient(0, Math.min(...slope.map(q => q.y)), 0, H);
  sb.addColorStop(0, '#5F8C66');
  sb.addColorStop(0.35, '#2A5E3C');
  sb.addColorStop(1, '#0D2C1B');
  ctx.fillStyle = sb;
  ctx.fill();
  ctx.clip();
  steepTerraces(ctx, g, 91);
  zigzagPath(ctx, g);
  ctx.restore();
  // The hillside's edge against the valley: a rim of light, and a shadow falling off it.
  ctx.save();
  const pts = slope[0].x <= slope[slope.length - 1].x ? slope : [...slope].reverse();
  ctx.strokeStyle = 'rgba(222, 240, 196, 0.5)';
  ctx.lineWidth = 1.8 * k;
  ctx.beginPath();
  smoothPoly(ctx, pts, false);
  ctx.stroke();
  ctx.restore();
  // Silver oaks leaning out from the hillside.
  const ro = rand(707);
  for (let i = 0; i < Math.max(3, Math.round(W / (95 * k))); i++) {
    const x = ro() * W * 0.7;
    const top = crestAt(slope, x);
    if (top > H * 0.9) continue;
    const y = top + (16 + ro() * 80) * k;
    const hh = (26 + ro() * 22) * k;
    silverOak(ctx, x, y, y - hh, hh * 0.3, 800 + i, 0.15);
  }

  // The bamboo pole on the terrace's edge for the prayer flags.
  ctx.save();
  ctx.lineCap = 'round';
  const pg = ctx.createLinearGradient(g.pole.x - 3 * k, 0, g.pole.x + 3 * k, 0);
  pg.addColorStop(0, '#9C7A40');
  pg.addColorStop(0.5, '#D8B878');
  pg.addColorStop(1, '#8C6A34');
  ctx.strokeStyle = pg;
  ctx.lineWidth = 4.4 * k;
  ctx.beginPath();
  ctx.moveTo(g.pole.x, g.pole.bottom);
  ctx.lineTo(g.pole.x - 4 * k, g.pole.top);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 60, 20, 0.6)';
  ctx.lineWidth = 4.6 * k;
  ctx.setLineDash([1.2 * k, 22 * k]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // The great silver oak uphill on the left, its crown against the sky.
  silverOak(ctx, g.oak.x, H + 20, g.oak.top, g.oak.crown, 9, 0);

  grain(p, W, H, 0.045);
  eraseSoft(p, g.clear, g.feather * 1.6, 0.7);
  eraseSoft(p, g.core, g.feather, 1);
}

// ---------------------------------------------------------------------------
// The near rows and the drop
// ---------------------------------------------------------------------------

/** Past the terrace's lip: nothing but the slope falling away, the rows far below small and blue in the mist. */
function paintDrop(p: Paper, g: TerraceGeo): void {
  const { ctx } = p;
  const { W, H, k, lip, tr } = g;
  const top = lip[0].y - tr * 0.05;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lip[0].x, top);
  smoothPoly(ctx, lip, false, false);
  ctx.lineTo(W + 40, H + 40);
  ctx.lineTo(W + 40, top);
  ctx.closePath();
  ctx.clip();
  // The air below: pale where the mist is, deepening to the valley's blue-green.
  const air = ctx.createLinearGradient(0, top, 0, H);
  air.addColorStop(0, 'rgba(208, 224, 228, 0.96)');
  air.addColorStop(0.4, 'rgba(150, 184, 186, 0.96)');
  air.addColorStop(1, 'rgba(70, 108, 104, 0.98)');
  ctx.fillStyle = air;
  ctx.fillRect(lip[0].x - 20, top, W - lip[0].x + 60, H - top + 40);
  // The rows far below, curving round the hillside, small and hazy.
  const r = rand(4040);
  const sprite = clumpSprite(3);
  for (let i = 0; i < 9; i++) {
    const y = top + (i + 0.8) * (H - top) * 0.11 + i * i * 0.6 * k;
    const ch = (3 + i * 1.1) * k;
    const cw = ch * 1.5;
    const tilt = 0.25 + i * 0.02;
    if (sprite) {
      for (let x = lip[0].x - 10 + r() * cw; x <= W + 20; x += cw * 0.8) {
        ctx.globalAlpha = 0.45 + i * 0.05;
        ctx.drawImage(sprite, x - cw / 2, y + (x - lip[0].x) * tilt - ch * 0.6, cw, ch);
      }
    }
    ctx.globalAlpha = 1;
  }
  // Mist rising up out of the drop.
  const m = ctx.createLinearGradient(0, top, 0, H);
  m.addColorStop(0, 'rgba(244, 248, 246, 0.85)');
  m.addColorStop(0.35, 'rgba(244, 248, 246, 0.35)');
  m.addColorStop(1, 'rgba(244, 248, 246, 0)');
  ctx.fillStyle = m;
  ctx.fillRect(lip[0].x - 20, top, W - lip[0].x + 60, H - top + 40);
  ctx.restore();
  // The stone lip itself: a row of rounded stones along the edge, grass and a fern spilling over.
  ctx.save();
  const n = 14;
  const rs = rand(818);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = u < 0.5 ? lip[0] : lip[1];
    const b = u < 0.5 ? lip[1] : lip[2];
    const t2 = u < 0.5 ? u * 2 : (u - 0.5) * 2;
    const x = a.x + (b.x - a.x) * t2;
    const y = a.y + (b.y - a.y) * t2;
    const s = tr * (0.06 + u * 0.12) * (0.85 + rs() * 0.3);
    const sg = ctx.createLinearGradient(x, y - s, x, y + s);
    sg.addColorStop(0, '#C9C2B1');
    sg.addColorStop(0.5, '#958E7E');
    sg.addColorStop(1, '#5E584C');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(x, y, s * 1.25, s * 0.85, 0.5 + (rs() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 36, 30, 0.45)';
    ctx.lineWidth = Math.max(0.6, s * 0.06);
    ctx.stroke();
    if (rs() < 0.6) {
      ctx.strokeStyle = rs() < 0.5 ? '#6E9A44' : '#8DB257';
      ctx.lineWidth = Math.max(0.8, s * 0.08);
      for (let j = 0; j < 4; j++) {
        ctx.beginPath();
        ctx.moveTo(x + (rs() - 0.5) * s, y - s * 0.6);
        ctx.quadraticCurveTo(x + (rs() - 0.2) * s, y - s * 1.3, x + (rs() + 0.2) * s * 1.2, y - s * (1.3 + rs() * 0.6));
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  fern(ctx, lip[1].x + tr * 0.05, lip[1].y + tr * 0.05, Math.min(W * 0.26, tr * 1.1), -0.2, false, 13);
}

/** A dry-stone retaining wall rising on the uphill side, its terrace's bushes above it (only where it is clear of the reach). */
function uphillWall(p: Paper, g: TerraceGeo): void {
  const { cx, arm, tr } = g;
  const right = cx - arm * 1.75;
  if (right < 24) return;
  const top = g.shoulderY - tr * 0.35;
  const bottom = g.bushTopY + tr * 0.2;
  const yAt = (x: number) => top + (right - x) * 0.04;
  stoneBand(p.ctx, -20, right, yAt, bottom - top, 61, 0, tr * 0.11);
  // The wall's foot sinks into the shade of the bushes in front.
  const foot = p.ctx.createLinearGradient(0, bottom - (bottom - top) * 0.35, 0, bottom);
  foot.addColorStop(0, 'rgba(8, 26, 16, 0)');
  foot.addColorStop(1, 'rgba(8, 26, 16, 0.55)');
  p.ctx.fillStyle = foot;
  p.ctx.fillRect(-20, bottom - (bottom - top) * 0.35, right + 20, (bottom - top) * 0.35 + 2);
  // Its terrace's bushes above.
  const spec: BushSpec = { inner: right, top: top - tr * 0.4, foot: top + tr * 0.06, footInner: right - arm * 0.05, tone: 1, seed: 211 };
  paintBush(p, g, spec, false);
}

export function paintTerraceRows(p: Paper, g: TerraceGeo): void {
  const { ctx } = p;
  const { cx, arm, tr, H, W } = g;
  const inner = cx - arm * 0.66;
  const feet = Math.max(g.bushTopY + tr * 0.4, g.ankleY);
  uphillWall(p, g);
  // Uphill (the screen's left): the bushes step down toward the camera as on the lower slope.
  const specs: BushSpec[] = [
    { inner, top: g.bushTopY, foot: feet + tr * 0.02, footInner: inner - arm * 0.22, tone: 0, seed: 101 },
    { inner: inner - arm * 0.36, top: g.bushTopY + tr * 0.36, foot: H + tr * 0.3, footInner: inner - arm * 0.8, tone: 1, seed: 131 },
    { inner: inner - arm * 0.9, top: g.bushTopY + tr * 1.0, foot: H + tr * 0.6, footInner: inner - arm * 1.5, tone: 2, seed: 171 },
  ];
  for (const b of specs) if (b.inner > -20) paintBush(p, g, b, false);
  // Downhill (the screen's right): the drop first, then the one bush beside the player, standing on the lip.
  paintDrop(p, g);
  if (2 * cx - inner < W + 20) {
    paintBush(p, g, { inner, top: g.bushTopY, foot: feet + tr * 0.06, footInner: inner - arm * 0.18, tone: 0, seed: 1101 }, true);
  }
  // Ferns in the uphill corner.
  const fl = Math.min(W * 0.34, tr * 1.6);
  fern(ctx, -tr * 0.1, H + tr * 0.05, fl, -0.66, false, 3);
  fern(ctx, -tr * 0.05, H + tr * 0.2, fl * 0.8, -1.08, false, 5);
  grain(p, W, H, 0.04);
}
