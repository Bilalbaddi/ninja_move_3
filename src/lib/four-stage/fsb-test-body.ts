/**
 * fsb-test-body.ts — a scripted player for the tests and the development
 * preview: 33 pose landmarks of a person standing in front of an upright
 * phone, who places their feet for each stance, sways a little and, when asked
 * to, steps out, reaches for the wall or leaves the picture. Never used with a
 * real camera.
 */
import { IDX, type Lm } from './fsb-geometry';
import type { FsbStage } from './fsb-round';
import type { StanceId } from './fsb-stances';

/** The frame the performer is drawn in (portrait, like the phone on its stand). */
export const DEMO_FRAME = Object.freeze({ w: 720, h: 1280 });

export interface PoseSpec {
  /** Hip centre x, share of frame width. */
  cx: number;
  /** Ankle height in the picture, share of frame height. */
  floorY: number;
  /** Standing height, frame-height units. */
  stature: number;
  /** Frame width / height. */
  aspect: number;
  /** Sideways gap between ankle centres, frame-height units. */
  feetGap: number;
  /** How far the front (right) foot is nearer the camera: it shows a little lower, frame-height units. */
  footFwd?: number;
  /** Sideways sway of the hips, frame-height units (an inverted pendulum about the ankles). */
  swayX?: number;
  swayY?: number;
  /** Lift of the right foot, frame-height units. */
  liftRight?: number;
  /** Sideways shift of the right foot, frame-height units. */
  shiftRight?: number;
  /** Sideways shift of the left foot, frame-height units. */
  shiftLeft?: number;
  /** The right knee and ankle hidden behind the other leg (low visibility). */
  hideRight?: boolean;
  /** A hand reaching out to the wall. */
  wall?: 'left' | 'right' | null;
  /** Arms crossed on the chest (Level 3); `rightDown` lets the right arm drop to the side. */
  arms?: 'crossed' | 'rightDown' | null;
  /** Crossed arms with the right wrist hidden behind the left forearm (very low visibility). */
  hideWrist?: boolean;
}

/** The left/right landmark pairs of the MediaPipe pose. */
const LR_PAIRS: readonly [number, number][] = [
  [1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22],
  [23, 24], [25, 26], [27, 28], [29, 30], [31, 32],
];

/** The same pose with left and right swapped (mirrored about `cx`): the left foot forward instead of the right. */
export function mirrorLandmarks(lm: readonly Lm[], cx: number): Lm[] {
  const out = lm.map(l => ({ ...l, x: 2 * cx - l.x }));
  for (const [a, b] of LR_PAIRS) {
    const t = out[a];
    out[a] = out[b];
    out[b] = t;
  }
  return out;
}

/** The landmarks of one standing pose. Anatomical left is image right for a player facing the camera. */
export function standingLandmarks(p: PoseSpec): Lm[] {
  const S = p.stature;
  const A = p.aspect;
  const out: Lm[] = Array.from({ length: 33 }, () => ({ x: p.cx, y: p.floorY, z: 0, visibility: 0.95 }));
  const hipH = 0.485 * S;
  // x in frame-height units relative to the centre; the player's left is +x in the raw (unmirrored) picture.
  const put = (i: number, dxH: number, yAboveAnkle: number) => {
    const sway = (p.swayX ?? 0) * (yAboveAnkle / hipH);
    const swayY = (p.swayY ?? 0) * (yAboveAnkle / hipH);
    out[i] = { x: p.cx + (dxH + sway) / A, y: p.floorY - yAboveAnkle + swayY, z: 0, visibility: 0.95 };
  };
  put(IDX.NOSE, 0, 0.881 * S);
  put(1, 0.012 * S, 0.9 * S);
  put(IDX.L_EYE, 0.022 * S, 0.9 * S);
  put(3, 0.032 * S, 0.9 * S);
  put(4, -0.012 * S, 0.9 * S);
  put(IDX.R_EYE, -0.022 * S, 0.9 * S);
  put(6, -0.032 * S, 0.9 * S);
  put(IDX.L_EAR, 0.045 * S, 0.89 * S);
  put(IDX.R_EAR, -0.045 * S, 0.89 * S);
  put(9, 0.012 * S, 0.86 * S);
  put(10, -0.012 * S, 0.86 * S);
  put(IDX.L_SHOULDER, 0.13 * S, 0.773 * S);
  put(IDX.R_SHOULDER, -0.13 * S, 0.773 * S);
  put(IDX.L_ELBOW, 0.15 * S, 0.585 * S);
  put(IDX.R_ELBOW, -0.15 * S, 0.585 * S);
  put(IDX.L_WRIST, 0.155 * S, 0.44 * S);
  put(IDX.R_WRIST, -0.155 * S, 0.44 * S);
  for (const [i, dx] of [[17, 0.16], [19, 0.158], [21, 0.15], [18, -0.16], [20, -0.158], [22, -0.15]] as const) put(i, dx * S, 0.41 * S);
  put(IDX.L_HIP, 0.09 * S, hipH);
  put(IDX.R_HIP, -0.09 * S, hipH);
  const half = p.feetGap / 2;
  put(IDX.L_KNEE, Math.max(0.045 * S, half), 0.24 * S);
  put(IDX.R_KNEE, -Math.max(0.045 * S, half) + (p.shiftRight ?? 0) * 0.5, 0.24 * S + (p.liftRight ?? 0) * 0.5);
  const fwd = p.footFwd ?? 0;
  const lift = p.liftRight ?? 0;
  const shift = p.shiftRight ?? 0;
  // The feet: ankles, heels and toes stand on the floor (no sway).
  const foot = (ankle: number, heel: number, toe: number, x: number, down: number, up: number) => {
    out[ankle] = { x: p.cx + x / A, y: p.floorY + down - up, z: 0, visibility: 0.95 };
    out[heel] = { x: p.cx + x / A, y: p.floorY + 0.03 * S + down - up, z: 0, visibility: 0.9 };
    out[toe] = { x: p.cx + (x + Math.sign(x || 1) * 0.01 * S) / A, y: p.floorY + 0.045 * S + down - up, z: 0, visibility: 0.9 };
  };
  foot(IDX.L_ANKLE, IDX.L_HEEL, IDX.L_TOE, half + (p.shiftLeft ?? 0), 0, 0);
  foot(IDX.R_ANKLE, IDX.R_HEEL, IDX.R_TOE, -half + shift, fwd, lift);
  if (p.shiftLeft) out[IDX.L_KNEE] = { ...out[IDX.L_KNEE], x: out[IDX.L_KNEE].x + (p.shiftLeft * 0.5) / A };
  if (p.hideRight) {
    for (const i of [IDX.R_KNEE, IDX.R_ANKLE, IDX.R_HEEL, IDX.R_TOE]) out[i] = { ...out[i], visibility: 0.22 };
  }
  if (p.arms === 'crossed' || p.arms === 'rightDown') {
    // Forearms folded across the chest: each wrist in front of the other side of the chest, elbows by the ribs.
    put(IDX.L_ELBOW, 0.14 * S, 0.62 * S);
    put(IDX.L_WRIST, -0.07 * S, 0.665 * S);
    for (const [i, dx] of [[17, -0.09], [19, -0.1], [21, -0.085]] as const) put(i, dx * S, 0.67 * S);
    if (p.arms === 'crossed') {
      put(IDX.R_ELBOW, -0.14 * S, 0.615 * S);
      put(IDX.R_WRIST, 0.07 * S, 0.675 * S);
      for (const [i, dx] of [[18, 0.09], [20, 0.1], [22, 0.085]] as const) put(i, dx * S, 0.68 * S);
      if (p.hideWrist) out[IDX.R_WRIST] = { ...out[IDX.R_WRIST], visibility: 0.08 };
    }
  }
  if (p.wall) {
    const sgn = p.wall === 'left' ? 1 : -1;
    const sh = p.wall === 'left' ? IDX.L_SHOULDER : IDX.R_SHOULDER;
    const el = p.wall === 'left' ? IDX.L_ELBOW : IDX.R_ELBOW;
    const wr = p.wall === 'left' ? IDX.L_WRIST : IDX.R_WRIST;
    const shx = (out[sh].x - p.cx) * A;
    const shy = out[sh].y;
    out[el] = { x: p.cx + (shx + sgn * 0.16 * S) / A, y: shy + 0.04 * S, z: 0, visibility: 0.9 };
    out[wr] = { x: p.cx + (shx + sgn * 0.3 * S) / A, y: shy + 0.07 * S, z: 0, visibility: 0.9 };
  }
  return out;
}

export interface FsbPerformerOptions {
  /** Frame aspect (w / h). Default portrait 720 × 1280. */
  aspect?: number;
  stature?: number;
  /** Peak sway of the hips while holding, frame-height units (default well inside the circle). */
  sway?: number;
  /** Sway frequency, Hz. */
  swayHz?: number;
  /** Step out of a stance this many ms into its hold (index by stance). */
  stepAt?: Partial<Record<StanceId, number>>;
  /** Reach for the wall this many ms into a stance's hold. */
  wallAt?: Partial<Record<StanceId, number>>;
  /** Leave the picture for this long, this many ms into a stance's hold. */
  leaveAt?: Partial<Record<StanceId, { at: number; ms: number }>>;
  /** Never bring the feet together. */
  neverSet?: boolean;
  /** One leg: the standing foot hops sideways this many ms into the hold. */
  hopAt?: number;
  /** Hide the right knee and ankle behind the other leg during these stances' holds. */
  hideRight?: readonly StanceId[];
  /** One leg: lift the foot only this high, frame-height units (default 0.06). */
  oneLegLift?: number;
  /** One leg: never lift a foot, stay heel to toe. */
  stayHeelToToe?: boolean;
  // ── Level 3 (the cue names the foot in front and the turn) ──
  /** Never cross the arms. */
  neverCross?: boolean;
  /** Crossed arms hide the right wrist. */
  hideWrist?: boolean;
  /** The right arm drops to the side this many ms into the hold of a turn (index by turn). */
  uncrossAt?: Partial<Record<number, number>>;
  /** Step out of the stance this many ms into the hold of a turn. */
  stepAtTurn?: Partial<Record<number, number>>;
  /** Reach for the wall this many ms into the hold of a turn. */
  wallAtTurn?: Partial<Record<number, number>>;
  /** Leave the picture for good from this many ms into the hold of a turn. */
  goneAtTurn?: Partial<Record<number, number>>;
}

export interface FsbCue {
  mode: 'calib' | 'play';
  stage: FsbStage | null;
  stance: StanceId | null;
  now: number;
  /** Level 3: the turn being played and the foot asked to be in front. */
  turn?: number;
  front?: 'left' | 'right' | null;
}

export interface FsbPerformer {
  frame: (cue: FsbCue) => Lm[] | null;
}

export function createFsbPerformer(opts: FsbPerformerOptions = {}): FsbPerformer {
  const aspect = opts.aspect ?? DEMO_FRAME.w / DEMO_FRAME.h;
  const S = opts.stature ?? 0.76;
  const cx = 0.5;
  const floorY = 0.89;
  const wideGap = 0.16 * S;
  const togetherGap = 0.065 * S;
  let lastKey = '';
  let since = 0;
  /** Level 3: heel to toe with the foot named in front, arms crossed, thirty beats. */
  const longTandem = (cue: FsbCue, t: number): Lm[] | null => {
    const turn = cue.turn ?? 0;
    const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
    const base: PoseSpec = { cx, floorY, stature: S, aspect, feetGap: togetherGap };
    const heel: PoseSpec = { ...base, footFwd: 0.035, shiftRight: togetherGap - 0.006 };
    const cross = opts.neverCross ? null : 'crossed';
    const finish = (p: PoseSpec) => {
      const lm = standingLandmarks(p);
      return cue.front === 'left' ? mirrorLandmarks(lm, cx) : lm;
    };
    if (cue.stage === 'intro') return standingLandmarks({ ...base, feetGap: wideGap });
    if (cue.stage === 'show' || cue.stage === 'broke' || cue.stage === 'ending') return standingLandmarks(base);
    if (cue.stage === 'set') {
      const u = ease(t / 1300);
      const lift = Math.sin(Math.PI * Math.min(1, t / 1300)) * 0.03;
      return finish({
        ...base,
        footFwd: (heel.footFwd as number) * u,
        shiftRight: (heel.shiftRight as number) * u,
        liftRight: lift,
        arms: t > 800 ? cross : null,
        hideWrist: opts.hideWrist,
      });
    }
    if (cue.stage === 'hold') {
      const gone = opts.goneAtTurn?.[turn];
      if (gone !== undefined && t >= gone) return null;
      const amp = opts.sway ?? 0.004;
      const hz = opts.swayHz ?? 0.35;
      const p: PoseSpec = { ...heel, arms: cross, hideWrist: opts.hideWrist };
      p.swayX = amp * Math.sin(2 * Math.PI * hz * (t / 1000));
      p.swayY = amp * 0.2 * Math.sin(2 * Math.PI * hz * 0.7 * (t / 1000));
      const step = opts.stepAtTurn?.[turn];
      if (step !== undefined && t >= step) {
        const u = ease((t - step) / 250);
        p.shiftRight = (p.shiftRight ?? 0) - 0.09 * S * u;
        p.liftRight = 0.03 * Math.sin(Math.PI * Math.min(1, (t - step) / 250));
      }
      const unc = opts.uncrossAt?.[turn];
      if (unc !== undefined && t >= unc && p.arms) p.arms = 'rightDown';
      const wall = opts.wallAtTurn?.[turn];
      if (wall !== undefined && t >= wall) {
        p.arms = 'rightDown';
        p.wall = 'right';
      }
      return finish(p);
    }
    return finish({ ...heel, arms: cross });
  };
  return {
    frame(cue) {
      const key = `${cue.mode}|${cue.stage}|${cue.stance}|${cue.turn ?? ''}`;
      if (key !== lastKey) {
        lastKey = key;
        since = cue.now;
      }
      const t = cue.now - since;
      const base: PoseSpec = { cx, floorY, stature: S, aspect, feetGap: wideGap };
      if (cue.mode === 'calib' || !cue.stage || !cue.stance) return standingLandmarks(base);
      if (cue.front) return longTandem(cue, t);
      const stance = cue.stance;
      const placedGap = opts.neverSet && stance === 'sideBySide' ? wideGap : togetherGap;
      const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
      // Heel to toe: the right foot a whole foot forward, in line with the left (it shows lower, nearer the camera).
      const heelFwd = 0.035;
      const heelShift = togetherGap - 0.006;
      const oneLift = opts.oneLegLift ?? 0.06;
      // Where the feet are for this stance once placed.
      const placed = (): PoseSpec => {
        if (stance === 'heelToToe') return { ...base, feetGap: togetherGap, footFwd: heelFwd, shiftRight: heelShift };
        if (stance === 'oneLeg' && opts.stayHeelToToe) return { ...base, feetGap: togetherGap, footFwd: heelFwd, shiftRight: heelShift };
        if (stance === 'oneLeg') return { ...base, feetGap: togetherGap, liftRight: oneLift };
        return { ...base, feetGap: placedGap, footFwd: stance === 'halfForward' ? 0.012 : 0, shiftRight: stance === 'halfForward' ? 0.012 : 0 };
      };
      if (cue.stage === 'intro' || cue.stage === 'show') {
        // Before the first stance the feet are apart; between stances they stay as they were.
        if (stance === 'sideBySide') return standingLandmarks(base);
        if (stance === 'oneLeg') return standingLandmarks({ ...base, feetGap: togetherGap, footFwd: heelFwd, shiftRight: heelShift });
        if (stance === 'heelToToe') return standingLandmarks({ ...base, feetGap: togetherGap, footFwd: 0.012, shiftRight: 0.012 });
        return standingLandmarks({ ...base, feetGap: togetherGap });
      }
      if (cue.stage === 'set') {
        if (stance === 'heelToToe') {
          // From half forward, the right foot lifts and goes a whole foot forward, in line.
          const u = ease(t / 1300);
          const lift = Math.sin(Math.PI * Math.min(1, t / 1300)) * 0.03;
          return standingLandmarks({ ...base, feetGap: togetherGap, footFwd: 0.012 + (heelFwd - 0.012) * u, shiftRight: 0.012 + (heelShift - 0.012) * u, liftRight: lift });
        }
        if (stance === 'oneLeg' && opts.stayHeelToToe) return standingLandmarks(placed());
        if (stance === 'oneLeg') {
          // From heel to toe, the right foot comes back beside the left and lifts.
          const u = ease(t / 1400);
          return standingLandmarks({ ...base, feetGap: togetherGap, footFwd: heelFwd * (1 - u), shiftRight: heelShift * (1 - u), liftRight: oneLift * u });
        }
        if (stance === 'sideBySide') {
          const u = ease(t / 1200);
          return standingLandmarks({ ...base, feetGap: wideGap + (placedGap - wideGap) * u });
        }
        // The right foot lifts a little and slides half forward.
        const u = ease(t / 1100);
        const lift = Math.sin(Math.PI * Math.min(1, t / 1100)) * 0.03;
        return standingLandmarks({ ...placed(), footFwd: 0.012 * u, shiftRight: 0.012 * u, liftRight: lift });
      }
      if (cue.stage === 'hold') {
        const amp = opts.sway ?? 0.004;
        const hz = opts.swayHz ?? 0.35;
        const p = placed();
        p.swayX = amp * Math.sin(2 * Math.PI * hz * (t / 1000));
        p.swayY = amp * 0.2 * Math.sin(2 * Math.PI * hz * 0.7 * (t / 1000));
        const leave = opts.leaveAt?.[stance];
        if (leave && t >= leave.at && t < leave.at + leave.ms) return null;
        if (opts.hideRight?.includes(stance)) p.hideRight = true;
        const step = opts.stepAt?.[stance];
        if (stance === 'oneLeg' && step !== undefined && t >= step) {
          // The raised foot comes back down beside the standing one.
          p.liftRight = oneLift * (1 - ease((t - step) / 250));
        } else if (step !== undefined && t >= step) {
          const u = ease((t - step) / 250);
          p.shiftRight = (p.shiftRight ?? 0) - 0.09 * S * u;
          p.liftRight = 0.03 * Math.sin(Math.PI * Math.min(1, (t - step) / 250));
        }
        if (stance === 'oneLeg' && opts.hopAt !== undefined && t >= opts.hopAt) {
          p.shiftLeft = 0.09 * S * ease((t - opts.hopAt) / 250);
        }
        const wall = opts.wallAt?.[stance];
        if (wall !== undefined && t >= wall) p.wall = 'right';
        return standingLandmarks(p);
      }
      if (cue.stage === 'broke') return standingLandmarks({ ...base });
      return standingLandmarks(placed());
    },
  };
}
