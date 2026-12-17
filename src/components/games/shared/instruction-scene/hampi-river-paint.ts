/**
 * hampi-river-paint — the canvases the Boulders of Hampi demonstration room
 * (`hampi-river-room.ts`) is drawn with: the small tiles and sprites its 3D
 * river bank is textured with (river-worn granite, the river's ripples, the
 * langurs, the coracle, palms and banana clumps, birds, the sun, the temple
 * bells' glow and rings). The far bank itself is the game's own painting
 * (`src/lib/hampi/hampi-paint.ts`), laid out by the room.
 *
 * The langur, the coracle and the birds are the game's own drawings
 * (`shared/hampi-backdrop.tsx`), the same SVG paths painted onto canvases so
 * the demonstration and the playing screen show the same animals and boat.
 *
 * Every painter is seeded, so the same bank always paints the same way, and
 * every one is guarded by its caller (`painted` in `tea-garden-paint.ts`): no
 * document (server render, tests) or no 2D context gives null, and the room
 * draws plain colours instead.
 */

import { rand } from '@/lib/tea-garden/tea-paint';
import { bananas, palm } from '@/lib/hampi/hampi-paint';

// ───────────────────────────── tiles ─────────────────────────────

/** Draw `draw` at (x, y) and at its wrapped copies across an `S` x `S` tile that are near enough to show. */
function wrapped(S: number, x: number, y: number, r: number, draw: (x: number, y: number) => void): void {
  for (const ox of [-S, 0, S]) {
    for (const oy of [-S, 0, S]) {
      const px = x + ox;
      const py = y + oy;
      if (px < -r || px > S + r || py < -r || py > S + r) continue;
      draw(px, py);
    }
  }
}

/**
 * River-worn Deccan granite, a tile that repeats both ways, in near-greys (the
 * room's shaders give the hue and the light): pink feldspar, milky quartz and
 * black mica in a fine speckle, soft weathering blotches, a few hairline
 * cracks. Its mean is about 0.82.
 */
export function paintGraniteTile(g: CanvasRenderingContext2D, S: number): void {
  g.fillStyle = 'rgb(206, 206, 206)';
  g.fillRect(0, 0, S, S);
  const r = rand(4711);
  // Soft blotches of weathering, lighter and darker.
  for (let i = 0; i < 26; i += 1) {
    const x = r() * S;
    const y = r() * S;
    const rr = S * (0.06 + r() * 0.12);
    const dark = r() < 0.55;
    const a = 0.06 + r() * 0.08;
    wrapped(S, x, y, rr, (px, py) => {
      const gr = g.createRadialGradient(px, py, 0, px, py, rr);
      gr.addColorStop(0, dark ? `rgba(70, 70, 70, ${a})` : `rgba(255, 255, 255, ${a})`);
      gr.addColorStop(1, 'rgba(128, 128, 128, 0)');
      g.fillStyle = gr;
      g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    });
  }
  // The speckle: feldspar, quartz, mica.
  const n = Math.round(9000 * (S / 512) * (S / 512));
  for (let i = 0; i < n; i += 1) {
    const x = r() * S;
    const y = r() * S;
    const k = r();
    const s = (0.6 + r() * 1.6) * (S / 512);
    g.fillStyle = k < 0.42 ? `rgba(255, 255, 255, ${0.2 + r() * 0.3})` : k < 0.8 ? `rgba(40, 40, 40, ${0.15 + r() * 0.25})` : `rgba(10, 10, 10, ${0.35 + r() * 0.3})`;
    wrapped(S, x, y, s, (px, py) => g.fillRect(px, py, s, s * (0.7 + r() * 0.6)));
  }
  // Hairline cracks.
  g.lineCap = 'round';
  for (let i = 0; i < 5; i += 1) {
    let x = r() * S;
    let y = r() * S;
    const pts: [number, number][] = [[x, y]];
    const ang = r() * Math.PI * 2;
    for (let j = 0; j < 7; j += 1) {
      x += Math.cos(ang + (r() - 0.5) * 1.2) * S * 0.04;
      y += Math.sin(ang + (r() - 0.5) * 1.2) * S * 0.04;
      pts.push([x, y]);
    }
    g.strokeStyle = `rgba(30, 30, 30, ${0.18 + r() * 0.14})`;
    g.lineWidth = (0.8 + r() * 0.8) * (S / 512);
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        g.beginPath();
        pts.forEach(([px, py], j) => (j ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy)));
        g.stroke();
      }
    }
  }
}

/**
 * The river's ripples, a tile that repeats both ways around mid-grey (128):
 * short, slightly bowed strokes lying across the current, the bright ones the
 * crests catching the sky, the dark ones their troughs. The water shader reads
 * it twice, drifting two ways, and lights the crests under the sun.
 */
export function paintRippleTile(g: CanvasRenderingContext2D, S: number): void {
  g.fillStyle = 'rgb(128, 128, 128)';
  g.fillRect(0, 0, S, S);
  const r = rand(808);
  const n = Math.round(1500 * (S / 512) * (S / 512));
  g.lineCap = 'round';
  for (let i = 0; i < n; i += 1) {
    const x = r() * S;
    const y = r() * S;
    const len = S * (0.025 + r() * 0.09);
    const bright = r() < 0.55;
    const a = bright ? 0.25 + r() * 0.45 : 0.18 + r() * 0.3;
    const bow = (r() - 0.5) * len * 0.25;
    g.strokeStyle = bright ? `rgba(255, 255, 255, ${a})` : `rgba(0, 0, 0, ${a})`;
    g.lineWidth = (1 + r() * 2.2) * (S / 512);
    wrapped(S, x, y, len, (px, py) => {
      g.beginPath();
      g.moveTo(px - len / 2, py);
      g.quadraticCurveTo(px, py + bow, px + len / 2, py);
      g.stroke();
    });
  }
}

// ───────────────────────────── sprites ─────────────────────────────

/** A soft round glow, white at its heart, for the bells' light and the sun's halo (tinted by the material). */
export function paintGlowSprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gr.addColorStop(0.25, 'rgba(255, 255, 255, 0.55)');
  gr.addColorStop(0.6, 'rgba(255, 255, 255, 0.14)');
  gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
}

/** The game's sun (`hampi-backdrop.tsx`): a white-gold disc in a warm halo; the disc's radius is a sixth of the sprite. */
export function paintSunSprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255, 252, 235, 1)');
  gr.addColorStop(1 / 6, 'rgba(255, 238, 180, 1)');
  gr.addColorStop(1 / 4.6, 'rgba(255, 196, 110, 0.6)');
  gr.addColorStop(0.42, 'rgba(255, 160, 90, 0.2)');
  gr.addColorStop(0.7, 'rgba(255, 160, 90, 0)');
  gr.addColorStop(1, 'rgba(255, 160, 90, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
}

/** A ring of sound spreading from the temple (the game's `hp-ring`), white, tinted by the material. */
export function paintRingSprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  const c = w / 2;
  for (const [lw, a] of [[w * 0.05, 0.25], [w * 0.022, 0.9]] as const) {
    g.strokeStyle = `rgba(255, 255, 255, ${a})`;
    g.lineWidth = lw;
    g.beginPath();
    g.arc(c, h / 2, c - w * 0.04, 0, Math.PI * 2);
    g.stroke();
  }
}

/** A star of light on the water: a bright point with four soft spikes. */
export function paintGlintSprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  const c = w / 2;
  const gr = g.createRadialGradient(c, h / 2, 0, c, h / 2, c * 0.45);
  gr.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255, 255, 255, 0.8)';
  for (const [sx, sy] of [[1, 0.09], [0.09, 0.6]] as const) {
    g.beginPath();
    g.ellipse(c, h / 2, c * sx, c * sy, 0, 0, Math.PI * 2);
    g.fill();
  }
}

/** One bird in flight, the game's stroke (`M0 6 Q 4 0 8 5 Q 12 0 16 6`), on a 16 x 8 card scaled up. */
export function paintBirdSprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  const s = w / 18;
  g.save();
  g.translate(s, s);
  g.scale(s, s);
  g.strokeStyle = 'rgba(44, 30, 40, 0.85)';
  g.lineWidth = 1.6;
  g.lineCap = 'round';
  g.stroke(new Path2D('M0 6 Q 4 0 8 5 Q 12 0 16 6'));
  g.restore();
  void h;
}

/**
 * The game's langur (`hampi-backdrop.tsx` `Langur`), on its 60 x 80 card:
 * `part` picks the body (everything but the head and the tail), the head or
 * the tail, each on a full card so they line up; the room turns the head and
 * swings the tail about their pivots (`LANGUR_PIVOTS`).
 */
export type LangurPart = 'body' | 'head' | 'tail';
export const LANGUR_CARD = Object.freeze({ w: 60, h: 80 });
/** In card units: where the head turns (its neck) and where the tail swings (its root), and where it sits (the rock under it). */
export const LANGUR_PIVOTS = Object.freeze({ head: { x: 28, y: 28.6 }, tail: { x: 15, y: 54 }, seat: { x: 26, y: 60 } });

export function paintLangurSprite(g: CanvasRenderingContext2D, w: number, h: number, part: LangurPart): void {
  const s = w / LANGUR_CARD.w;
  g.save();
  g.scale(s, s);
  const fill = (d: string, c: string | CanvasGradient): void => {
    g.fillStyle = c;
    g.fill(new Path2D(d));
  };
  const line = (d: string, c: string, lw: number, alpha = 1): void => {
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = c;
    g.lineWidth = lw;
    g.lineCap = 'round';
    g.stroke(new Path2D(d));
    g.restore();
  };
  const ell = (cx: number, cy: number, rx: number, ry: number, c: string): void => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  if (part === 'tail') {
    line('M15 54 C 8 61, 6 70, 9 78 C 11 84, 18 86, 21 81', '#958C80', 3.2);
  } else if (part === 'body') {
    const fur = g.createLinearGradient(15, 30, 32, 61);
    fur.addColorStop(0, '#E2DAC9');
    fur.addColorStop(0.55, '#B5AC9C');
    fur.addColorStop(1, '#7C7366');
    fill('M19 30 C 12 34, 10 46, 13 54 C 17 61, 30 61, 34 55 C 37 49, 35 37, 29 31 Z', fur);
    line('M16 36 C 13 42, 13 50, 16 55', '#8B8275', 2, 0.6);
    fill('M24 51 C 29 44, 38 44, 41 50 C 43 56, 37 59, 30 58 Z', '#CBC2B2');
    line('M38 52 L 39 61', '#9E9587', 3.4);
    ell(42, 62, 4.4, 1.9, '#1C1816');
    line('M27 34 C 32 39, 36 43, 38.5 48', '#B9B0A1', 3.2);
    ell(39, 49.5, 2.2, 1.8, '#1C1816');
  } else {
    g.fillStyle = '#E6DECF';
    g.beginPath();
    g.arc(31, 23, 7.6, 0, Math.PI * 2);
    g.fill();
    line('M24.5 20 C 26 13.5, 36 13, 38 19', '#F3EDE1', 2.4);
    ell(34, 24.6, 4.4, 5.3, '#1A1614');
    line('M30.6 21.4 C 32.6 20.2, 35.6 20.2, 37.2 21.6', '#2E2824', 1.3);
    ell(35.4, 23.3, 0.8, 0.8, '#F2E3BE');
    ell(32.6, 23.4, 0.7, 0.7, '#F2E3BE');
    ell(25.4, 23.6, 1.5, 2, '#3A322C');
  }
  g.restore();
  void h;
}

/** The game's coracle (`hampi-backdrop.tsx` `Coracle`): a round woven boat with its boatman paddling, on an 84 x 50 card. */
export const CORACLE_CARD = Object.freeze({ w: 84, h: 50 });

export function paintCoracleSprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  const s = w / CORACLE_CARD.w;
  g.save();
  g.scale(s, s);
  const fill = (d: string, c: string): void => {
    g.fillStyle = c;
    g.fill(new Path2D(d));
  };
  const line = (d: string, c: string, lw: number): void => {
    g.strokeStyle = c;
    g.lineWidth = lw;
    g.lineCap = 'round';
    g.stroke(new Path2D(d));
  };
  g.fillStyle = 'rgba(20, 20, 40, 0.28)';
  g.beginPath();
  g.ellipse(42, 40, 34, 5, 0, 0, Math.PI * 2);
  g.fill();
  fill('M44 32 L 46 16 C 46 13, 52 13, 52 16 L 53 32 Z', '#3A2622');
  g.fillStyle = '#7A4A32';
  g.beginPath();
  g.arc(49, 11, 4, 0, Math.PI * 2);
  g.fill();
  fill('M44.6 9.5 C 46 5.5, 52 5.5, 53.4 9.5 Z', '#F2EADB');
  line('M38 6 L 60 40', '#5B3A22', 1.8);
  fill('M58 36 L 64 46 L 61 47 Z', '#5B3A22');
  fill('M10 26 C 10 42, 74 42, 74 26 Z', '#6B4A2E');
  line('M10 26 C 10 42, 74 42, 74 26', '#3E2A1A', 1.4);
  for (const x of [18, 28, 38, 48, 58, 68]) line(`M${x} 27 C ${x - 2} 33, ${x - 1} 37, ${x + 2} 39`, 'rgba(30, 18, 10, 0.5)', 0.9);
  line('M14 32 C 30 35, 54 35, 70 32', 'rgba(30, 18, 10, 0.5)', 0.9);
  g.fillStyle = '#8A6440';
  g.beginPath();
  g.ellipse(42, 26, 32, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#3E2A1A';
  g.lineWidth = 1.4;
  g.stroke();
  g.fillStyle = '#4A3220';
  g.beginPath();
  g.ellipse(42, 26.5, 27, 3.4, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  void h;
}

/**
 * A coconut palm by the game's own painter (`palm`), on a card `w` x `h` with
 * its foot at the bottom middle: white, so the material gives the dawn's
 * plum-black or the morning's deep green; a paler stroke down the sun side of
 * the trunk and fronds (the sun is low on the left, behind).
 */
export function paintPalmSprite(g: CanvasRenderingContext2D, w: number, h: number, seed: number, lean: number): void {
  const ph = h * 0.86;
  const x = w / 2 - lean * ph * 0.3;
  palm(g, x, h - 2, ph, lean, 'rgb(150, 150, 150)', seed);
  // Light catching the fronds' upper edges and the trunk's sun side.
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const lit = g.createLinearGradient(0, 0, w, h * 0.4);
  lit.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  lit.addColorStop(0.45, 'rgba(255, 255, 255, 0.15)');
  lit.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = lit;
  g.fillRect(0, 0, w, h);
  const foot = g.createLinearGradient(0, h * 0.5, 0, h);
  foot.addColorStop(0, 'rgba(0, 0, 0, 0)');
  foot.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
  g.fillStyle = foot;
  g.fillRect(0, 0, w, h);
  g.restore();
}

/** A clump of banana plants by the game's painter (`bananas`), its foot along the card's bottom, grey-white for the material to tint. */
export function paintBananaSprite(g: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const hh = h * 0.62;
  bananas(g, w * 0.26, w * 0.74, h - 1, hh, 'rgb(170, 170, 170)', seed);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const lit = g.createLinearGradient(0, 0, w * 0.7, h);
  lit.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
  lit.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
  lit.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  g.fillStyle = lit;
  g.fillRect(0, 0, w, h);
  g.restore();
}

/** A soft dark oval, for a stone's reflection lying on the water toward the reader. */
export function paintShadowSprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.save();
  g.translate(w / 2, h / 2);
  g.scale(w / 2, h / 2);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, 'rgba(0, 0, 0, 0.9)');
  gr.addColorStop(0.6, 'rgba(0, 0, 0, 0.45)');
  gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = gr;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}
