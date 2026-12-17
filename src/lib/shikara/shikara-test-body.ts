/**
 * shikara-test-body.ts — a synthetic seated, front-view body for the tests and
 * the dev preview, and a scripted performer that paddles the shikara by
 * reacting to what the engine asks for.
 *
 * Raw, unmirrored coordinates, as the camera sees a player facing it: the
 * player's anatomical left is at the LARGER x. The hands are placed in the
 * body frame (u shoulder widths toward the player's left of the hip mid-point,
 * v from the shoulder line, 0, to the hip line, 1).
 *
 * Level 3 has no chair: `standingPose` gives the same body standing tall or
 * sunk into the held sit (the knees stay put, the hips drop toward them).
 */
import type { Lm, Side } from './shikara-geometry';
import type { ShikaraHudState } from './shikara-hud';

export interface SeatedPose {
  hipX: number;
  hipY: number;
  /** Shoulder width and trunk height, frame-height units. */
  SW: number;
  TRv: number;
  aspect: number;
  /** The wrists' mid-point (body frame) and the gap between them, SW. */
  mu: number;
  mv: number;
  gap: number;
  /** Trunk tip (the shoulders dip toward the player's left, degrees) and lean (toward the left, degrees). */
  tipDeg: number;
  leanDeg: number;
  /** The whole body shifted sideways, SW (toward the player's left). */
  shiftU: number;
  /** Feet lifted off the floor, trunk heights (each foot can be set on its own). */
  feetLift: number;
  feetLiftL?: number;
  feetLiftR?: number;
  /** The knees under the hips, and the ankles under the knees, trunk heights (seated: 0.08 and 0.87). */
  thighDrop?: number;
  shin?: number;
  visibility?: Partial<Record<number, number>>;
}

export const DEFAULT_SEATED: SeatedPose = {
  hipX: 0.5, hipY: 0.6, SW: 0.1, TRv: 0.17, aspect: 720 / 1280,
  mu: 0, mv: 0.36, gap: 0.16, tipDeg: 0, leanDeg: 0, shiftU: 0, feetLift: 0,
};

/** All 33 landmarks for a seated pose. */
export function seatedFrame(p: Partial<SeatedPose> = {}): Lm[] {
  const o: SeatedPose = { ...DEFAULT_SEATED, ...p };
  const ax = (dSW: number) => (dSW * o.SW) / o.aspect; // SW -> raw x
  const hx = o.hipX + ax(o.shiftU);
  const hy = o.hipY;
  const lean = (o.leanDeg * Math.PI) / 180;
  const smx = hx + (Math.tan(lean) * o.TRv) / o.aspect;
  const smy = hy - o.TRv;
  const tip = (o.tipDeg * Math.PI) / 180;
  // The shoulders dip toward the left: the left one lower.
  const dy = Math.sin(tip) * o.SW * 0.5;
  const pts: Lm[] = Array.from({ length: 33 }, () => ({ x: hx, y: smy, z: 0, visibility: 0.95 }));
  const set = (i: number, x: number, y: number) => { pts[i] = { x, y, z: 0, visibility: 0.95 }; };

  const noseY = smy - 0.42 * o.TRv;
  set(0, smx, noseY);
  set(2, smx + ax(0.08), noseY - 0.04 * o.TRv);
  set(5, smx - ax(0.08), noseY - 0.04 * o.TRv);
  set(7, smx + ax(0.17), noseY);
  set(8, smx - ax(0.17), noseY);
  set(9, smx + ax(0.05), noseY + 0.1 * o.TRv);
  set(10, smx - ax(0.05), noseY + 0.1 * o.TRv);
  set(11, smx + ax(0.5 * Math.cos(tip)), smy + dy);
  set(12, smx - ax(0.5 * Math.cos(tip)), smy - dy);
  set(23, hx + ax(0.36), hy);
  set(24, hx - ax(0.36), hy);
  const liftL = o.feetLiftL ?? o.feetLift;
  const liftR = o.feetLiftR ?? o.feetLift;
  const thigh = o.thighDrop ?? 0.08;
  const shin = o.shin ?? 0.87;
  const kneeL = hy + thigh * o.TRv - liftL * 0.4 * o.TRv;
  const kneeR = hy + thigh * o.TRv - liftR * 0.4 * o.TRv;
  set(25, hx + ax(0.45), kneeL);
  set(26, hx - ax(0.45), kneeR);
  const ankleL = hy + (thigh + shin) * o.TRv - liftL * o.TRv;
  const ankleR = hy + (thigh + shin) * o.TRv - liftR * o.TRv;
  set(27, hx + ax(0.42), ankleL);
  set(28, hx - ax(0.42), ankleR);
  set(29, hx + ax(0.42), ankleL + 0.04 * o.TRv);
  set(30, hx - ax(0.42), ankleR + 0.04 * o.TRv);
  set(31, hx + ax(0.46), ankleL + 0.08 * o.TRv);
  set(32, hx - ax(0.46), ankleR + 0.08 * o.TRv);

  // The hands, in the body frame anchored on the live hips.
  const wy = smy + o.mv * o.TRv;
  const wl = { x: hx + ax(o.mu + o.gap / 2), y: wy };
  const wr = { x: hx + ax(o.mu - o.gap / 2), y: wy };
  set(15, wl.x, wl.y);
  set(16, wr.x, wr.y);
  set(13, (pts[11].x + wl.x) / 2 + ax(0.18), (pts[11].y + wl.y) / 2 + 0.05 * o.TRv);
  set(14, (pts[12].x + wr.x) / 2 - ax(0.18), (pts[12].y + wr.y) / 2 + 0.05 * o.TRv);
  for (const [i, w] of [[17, wl], [19, wl], [21, wl], [18, wr], [20, wr], [22, wr]] as const) set(i, w.x, w.y + 0.04 * o.TRv);

  if (o.visibility) {
    for (const [k, v] of Object.entries(o.visibility)) pts[Number(k)].visibility = v;
  }
  return pts;
}

/** The standing thigh and shin, trunk heights. */
export const STAND_THIGH = 0.9;
export const STAND_SHIN = 0.9;

/**
 * Level 3: the body standing tall (`depth` 0) or sunk into the held sit
 * (`depth` 1: the hips at knee height). The feet stay planted; the knees drop
 * a little as the shins tilt; the hips (and everything above them) drop
 * toward the knees. `standHipY` is where the hips are when standing tall.
 */
export function standingPose(depth: number, standHipY: number, TRv: number): Pick<SeatedPose, 'hipY'> & { thighDrop: number; shin: number } {
  const d = Math.max(0, Math.min(1.1, depth));
  const kneeY = standHipY + STAND_THIGH * TRv + 0.05 * d * TRv;
  const ankleY = standHipY + (STAND_THIGH + STAND_SHIN) * TRv;
  const hipY = kneeY - STAND_THIGH * TRv * (1 - d);
  return { hipY, thighDrop: (kneeY - hipY) / TRv, shin: (ankleY - kneeY) / TRv };
}

// ---------------------------------------------------------------------------
// The scripted performer
// ---------------------------------------------------------------------------

export interface PerformerOptions {
  base?: Partial<SeatedPose>;
  /** Stroke numbers (1-based, of all strokes) to let pass without paddling. */
  miss?: number[];
  /** Stroke numbers to sweep the other side first, then the right one. */
  wrongFirst?: number[];
  /** Peak trunk tip toward the stroke side on a stroke, degrees (default 4); per stroke overrides. */
  tipDeg?: number;
  tipFor?: Partial<Record<number, number>>;
  /** How long after the call the hands start down, ms (default 420). */
  reactMs?: number;
  /** How long the sweep down, and the return, each take, ms (default 520). */
  sweepMs?: number;
  /** Down past the hip, how far sideways (SW) and down (default 0.78, 0.95). */
  dipU?: number;
  dipV?: number;
  /** No landmarks at all between these play times, ms. */
  gap?: { from: number; to: number };
  /** The hands stay at the chest between strokes (default) or rest low on the lap. */
  restLow?: boolean;
  /** Level 2: how high the feet are held through each ready stage and stretch, TRv (0, the default: flat on the floor). */
  feetLift?: number;
  /** Level 2: in each ready stage, the feet come up only this long after the stage starts, ms. */
  liftAfterMs?: number;
  /** Level 2: strokes (1-based) on which a foot is put down for `footDownMs` after the call, and which foot. */
  footDownAt?: number[];
  footDownFoot?: 'left' | 'right' | 'both';
  footDownMs?: number;
  /**
   * Level 3: no chair. The performer stands tall for the camera check, the
   * intro and the rests, and sinks into the held sit (to `depth`) in each
   * ready stage (after `sinkAfterMs`) and through each stretch.
   */
  sit?: {
    depth: number;
    /** Where the hips are standing tall (raw y); the default puts a standing body in a portrait frame. */
    standHipY?: number;
    sinkAfterMs?: number;
    /** Strokes (1-based) on which the performer stands up for `standMs` after the call, then sinks again. */
    standAt?: number[];
    standMs?: number;
    /** Strokes on which the hands rest on the thighs for `thighsMs` after the call (then the stroke is paddled). */
    thighsAt?: number[];
    thighsMs?: number;
  };
}

export interface PerformerInput {
  phase: 'calib' | 'play';
  hud: ShikaraHudState;
  now: number;
}

export interface Performer {
  frame(i: PerformerInput): Lm[] | null;
}

interface Sweep {
  side: Side;
  start: number;
  tip: number;
  then: Side | null;
}

const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

export function createPerformer(opts: PerformerOptions = {}): Performer {
  const base = opts.base ?? {};
  const react = opts.reactMs ?? 420;
  const sweepMs = opts.sweepMs ?? 520;
  const holdMs = 160;
  const dipU = opts.dipU ?? 0.78;
  const dipV = opts.dipV ?? 0.95;
  let seenCue = 0;
  let plannedAt = 0;
  let plannedSide: Side | null = null;
  let plannedN = 0;
  let sweep: Sweep | null = null;
  const home = { mu: 0, mv: 0.36, gap: 0.16 };
  const lap = { mu: 0, mv: 1.05, gap: 0.62 };
  const lift = opts.feetLift ?? 0;
  let readySince: number | null = null;
  let downCue = 0;
  let downUntil = 0;
  const sit = opts.sit;
  const TRv = base.TRv ?? DEFAULT_SEATED.TRv;
  const standHipY = sit?.standHipY ?? 0.48;
  let sitReadySince: number | null = null;
  let standCue = 0;
  let standUntil = 0;
  let thighsCue = 0;
  let thighsUntil = 0;
  const thighs = { mu: 0, mv: 1.02, gap: 0.92 };

  /** Level 3: the legs for this frame (standing, or sunk to the sit's depth). */
  function legsFor(hud: ShikaraHudState, now: number, phase: 'calib' | 'play'): Partial<SeatedPose> {
    if (!sit) return {};
    const stand = standingPose(0, standHipY, TRv);
    if (phase === 'calib' || hud.stage === 'intro' || hud.stage === 'rest' || hud.stage === 'ending') {
      sitReadySince = null;
      return stand;
    }
    if (hud.stage === 'ready') {
      sitReadySince ??= now;
      return now - sitReadySince >= (sit.sinkAfterMs ?? 600) ? standingPose(sit.depth, standHipY, TRv) : stand;
    }
    sitReadySince = null;
    if (hud.cueState === 'pending' && hud.cueN !== standCue && (sit.standAt ?? []).includes(hud.cueN)) {
      standCue = hud.cueN;
      standUntil = now + (sit.standMs ?? 1600);
    }
    return now < standUntil ? stand : standingPose(sit.depth, standHipY, TRv);
  }

  /** The feet for this frame: lifted through ready (after `liftAfterMs`) and the stretch, down otherwise. */
  function feetFor(hud: ShikaraHudState, now: number): Partial<SeatedPose> {
    if (lift <= 0) return {};
    if (hud.stage === 'ready') {
      readySince ??= now;
      return { feetLift: now - readySince >= (opts.liftAfterMs ?? 0) ? lift : 0 };
    }
    readySince = null;
    if (hud.stage !== 'stretch') return { feetLift: 0 };
    if (hud.cueState === 'pending' && hud.cueN !== downCue && (opts.footDownAt ?? []).includes(hud.cueN)) {
      downCue = hud.cueN;
      downUntil = now + 250 + (opts.footDownMs ?? 900);
    }
    if (now < downUntil && now >= downUntil - (opts.footDownMs ?? 900)) {
      const which = opts.footDownFoot ?? 'left';
      return {
        feetLift: lift,
        ...(which === 'left' || which === 'both' ? { feetLiftL: 0 } : {}),
        ...(which === 'right' || which === 'both' ? { feetLiftR: 0 } : {}),
      };
    }
    return { feetLift: lift };
  }

  return {
    frame({ phase, hud, now }) {
      if (opts.gap && phase === 'play' && now >= opts.gap.from && now < opts.gap.to) return null;
      if (phase === 'calib') return seatedFrame({ ...base, ...home, ...legsFor(hud, now, phase) });
      const feet = { ...feetFor(hud, now), ...legsFor(hud, now, phase) };
      if (hud.stage === 'rest') {
        sweep = null;
        plannedSide = null;
        return seatedFrame({ ...base, ...lap, ...feet });
      }
      if (hud.stage !== 'stretch') {
        sweep = null;
        return seatedFrame({ ...base, ...home, ...feet });
      }
      // A new call: paddle on that side shortly (or let it pass).
      if (hud.cueKey !== seenCue && hud.cueState === 'pending' && hud.cueSide) {
        seenCue = hud.cueKey;
        // Level 3: the hands rest on the thighs first, then the stroke is paddled.
        let wait = 0;
        if (sit && hud.cueN !== thighsCue && (sit.thighsAt ?? []).includes(hud.cueN)) {
          thighsCue = hud.cueN;
          thighsUntil = now + (sit.thighsMs ?? 1300);
          wait = sit.thighsMs ?? 1300;
        }
        if (!(opts.miss ?? []).includes(hud.cueN)) {
          plannedAt = now + react + wait;
          plannedSide = hud.cueSide;
          plannedN = hud.cueN;
        } else plannedSide = null;
      }
      if (now < thighsUntil) return seatedFrame({ ...base, ...thighs, ...feet });
      if (plannedSide && !sweep && now >= plannedAt) {
        const wrong = (opts.wrongFirst ?? []).includes(plannedN);
        const tip = opts.tipFor?.[plannedN] ?? opts.tipDeg ?? 4;
        sweep = wrong
          ? { side: plannedSide === 'left' ? 'right' : 'left', start: now, tip, then: plannedSide }
          : { side: plannedSide, start: now, tip, then: null };
        plannedSide = null;
      }
      let pose = { ...home, tipDeg: 0 };
      if (sweep) {
        const e = now - sweep.start;
        const k = sweep.side === 'left' ? 1 : -1;
        let f: number;
        if (e < sweepMs) f = ease(e / sweepMs);
        else if (e < sweepMs + holdMs) f = 1;
        else if (e < 2 * sweepMs + holdMs) f = 1 - ease((e - sweepMs - holdMs) / sweepMs);
        else {
          f = 0;
          const next = sweep.then;
          sweep = next ? { side: next, start: now + 120, tip: sweep.tip, then: null } : null;
        }
        pose = {
          mu: home.mu + (k * dipU - home.mu) * f,
          mv: home.mv + (dipV - home.mv) * f,
          gap: home.gap + 0.04 * f,
          tipDeg: k * (sweep?.tip ?? 0) * f,
        };
      }
      return seatedFrame({ ...base, ...pose, ...feet });
    },
  };
}
