/**
 * stapu-hops.ts — Level 3's hop court, attempt state machine, landing and
 * time-to-steady detector. Pure: no DOM, no clock of its own. The engine steps
 * it once per smoothed frame on the play clock.
 *
 * Positions are in LL along one axis: positive toward the free leg's own side.
 * The engine converts a raw landmark x to `x * aspect * own / LL`, so the court
 * centre, the hopping ankle and the hip mid-point share one unit.
 *
 * One attempt: ready (on one leg at the centre, steady) → the box lights →
 * flight (the hopping ankle leaves the centre zone) → landed (in the lit box at
 * floor level) → a 2-second hold → back (at the centre again). Slips count from
 * take-off until back at the centre. Every number is a starting value to tune
 * on a phone.
 */
import { COURT_X_MARGIN, CORE_MIN_VIS, IDX, SIDE_IDX, WRIST_MIN_VIS, vis, type LegSide, type Lm, type VisibleFrame } from './stapu-geometry';

// ---------------------------------------------------------------------------
// The court
// ---------------------------------------------------------------------------

/** Box centre distance from the centre mark, LL. */
export const HOP_BOX_LL = 0.5; // the Level 1 distance, about half a leg: one comfortable hop
/** Landing-zone half-width around a box centre, LL. */
export const HOP_ZONE_HALF_LL = 0.18; // a landing foot lands anywhere in the 0.36 LL box drawn on the floor (big enough to see from 3 m)
/** Centre-zone half-width around the centre mark, LL. */
export const HOP_CENTRE_HALF_LL = 0.15; // the same size as a box, so home is as easy to find
/** A box's far edge from the centre mark, LL: what must fit the visible frame. */
export const HOP_COURT_HALF_LL = HOP_BOX_LL + HOP_ZONE_HALF_LL;
/** The court's slide when it re-centres under the player, ms (drawing only). */
export const HOP_SLIDE_MS = 300; // quick enough to follow, slow enough to be seen

// ---------------------------------------------------------------------------
// Attempt timing
// ---------------------------------------------------------------------------

/** On one leg at the centre, hands on hips, this long before the box lights. */
export const HOP_READY_MS = 400; // settled, not just passing through the stance
/** The lit box waits this long for a landing. */
export const HOP_WINDOW_MS = 6000; // time to gather and hop, never a race
/** The hopping ankle within this height of the ankle floor line counts as landed, LL. */
export const HOP_LAND_FLOOR_LL = 0.05; // tighter than the floor test: the foot is planted, not skimming
/** ...for this long. */
export const HOP_LAND_MS = 80; // two to three frames, so one noisy frame is not a landing
/** The hold after a landing, ms. */
export const HOP_HOLD_MS = 2000; // the source document's two-second hold
/** Back in the centre zone at floor level this long ends the attempt. */
export const HOP_BACK_MS = 500; // a real stop at home, not a bounce through it
/** In flight, the hopping foot at floor level outside the box this long is a miss. */
export const HOP_MISS_REST_MS = 300; // the foot has come to rest, it is not passing over the floor

// ---------------------------------------------------------------------------
// Which foot is up
// ---------------------------------------------------------------------------

/** A foot off floor level this long is lifted. */
export const FOOT_LIFTED_MS = 150; // a deliberate lift, not a heel flicker
/** A foot at floor level this long is down. */
export const FOOT_DOWN_MS = 100; // three frames on the floor
/** A free ankle seen less than this counts as lifted (tucked behind the standing leg). */
export const FREE_UNSEEN_VIS = 0.4; // in a front view a foot on the floor is always visible

// ---------------------------------------------------------------------------
// Rules that stop the round hanging
// ---------------------------------------------------------------------------

/** In ready with the free foot down this long: cue the lift. */
export const LIFT_CUE_MS = 6000; // a rest between hops is fine; this long is a missed cue
/** ...this long: the attempt is filed as missed. */
export const LIFT_GIVEUP_MS = 15000; // the round moves on rather than waiting forever
/** "Other leg." is repeated this often while the wrong foot is up. */
export const OTHER_LEG_REPEAT_MS = 3000;
/** On one leg, steady, outside the centre zone this long (before the box lights): the court slides under the player. */
export const RECENTRE_MS = 1500; // the player has settled somewhere new
/** In back this long: cue "Hop back to the middle." */
export const BACK_CUE_MS = 6000;
/** ...this long: the court re-centres on the player and the next attempt readies. */
export const BACK_GIVEUP_MS = 10000;

// ---------------------------------------------------------------------------
// Slips during the hold
// ---------------------------------------------------------------------------

/** The extra-hop rule waits this long after landing. */
export const EXTRA_HOP_GRACE_MS = 250; // the landing itself still settles the ankle
/** The hopping ankle above the ankle floor line by this much is a second hop, LL. */
export const EXTRA_HOP_LIFT_LL = 0.08; // a heel rise stays under this; a hop clears it
/** ...for this long. */
export const EXTRA_HOP_LIFT_MS = 80;
/** The hopping ankle this far sideways from where it landed is a second hop, LL. */
export const EXTRA_HOP_SHIFT_LL = 0.1; // a foot pivot or shuffle, beyond ankle tracking noise
/** ...for this long. */
export const EXTRA_HOP_SHIFT_MS = 150;

// ---------------------------------------------------------------------------
// Time to steady
// ---------------------------------------------------------------------------

/** Hip mid-point sideways speed under this is still, LL per second. */
export const STEADY_SPEED_LL_S = 0.2; // a settled stance sways slower than this
/** The speed is measured over this window, ms. */
export const STEADY_SPEED_WINDOW_MS = 100;
/** The hip stays within this of where it was when it became still, LL. */
export const STEADY_DRIFT_LL = 0.04; // a slow drift is not steadiness either
/** Both conditions hold this long for the landing to count as steady. */
export const STEADY_HOLD_MS = 400; // still, not a pause in a sway

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type HopBox = 'free' | 'stand';
export type HopPhase = 'place' | 'ready' | 'lit' | 'flight' | 'hold' | 'back' | 'done';
export type HopSlip = 'footDown' | 'hop' | 'handsOff';
export type HopOutcome = 'clean' | 'slipped' | 'unsettled' | 'missed';
export type HopCue = 'liftFree' | 'otherLeg' | 'hold' | 'hopBack' | 'hopBackMiddle';

/** The signed court position (LL) of a box centre. */
export function hopBoxP(box: HopBox): number {
  return box === 'free' ? HOP_BOX_LL : -HOP_BOX_LL;
}

/** Attempt `i` (0-based) of a leg: each round is the free-side box, then the standing-side box. */
export function hopBoxFor(i: number): HopBox {
  return i % 2 === 0 ? 'free' : 'stand';
}

export interface HopFrame {
  /** Play clock, ms. */
  t: number;
  /** Hopping ankle, LL along the free side's axis. */
  hopX: number;
  /** Hopping ankle height above the ankle floor line, LL. */
  hopLift: number;
  /** The shared floor-level test on the hopping foot. */
  hopAtFloor: boolean;
  /** The shared floor-level test on the free foot. */
  freeAtFloor: boolean;
  /** Free ankle visibility. */
  freeVis: number;
  /** Hip mid-point, LL along the same axis. */
  hipX: number;
  /** Both wrists inside the shared hands-off limit. */
  handsOnHips: boolean;
}

export type HopEvent =
  | { kind: 'placed'; centre: number }
  | { kind: 'slide'; from: number; to: number }
  | { kind: 'lit'; box: HopBox }
  | { kind: 'unlit' }
  | { kind: 'takeoff'; box: HopBox }
  | { kind: 'landed'; box: HopBox }
  | { kind: 'steady'; settleMs: number }
  | { kind: 'holdEnd'; steady: boolean }
  | { kind: 'slip'; slip: HopSlip }
  | { kind: 'cue'; cue: HopCue }
  | {
    kind: 'outcome';
    outcome: HopOutcome;
    box: HopBox;
    /** 0-based attempt index within the leg. */
    attempt: number;
    landed: boolean;
    /** Time to steady, ms; null unless the landing became steady inside the hold. */
    settleMs: number | null;
    /** The slip types of this attempt. */
    slips: HopSlip[];
  };

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

/** Lifted / down timing for one foot, on top of the shared floor-level test. */
export class FootState {
  private floorSince: number | null = null;
  private offSince: number | null = null;

  reset(): void {
    this.floorSince = null;
    this.offSince = null;
  }

  step(t: number, atFloor: boolean): void {
    if (atFloor) {
      this.floorSince ??= t;
      this.offSince = null;
    } else {
      this.offSince ??= t;
      this.floorSince = null;
    }
  }

  down(t: number): boolean {
    return this.floorSince !== null && t - this.floorSince >= FOOT_DOWN_MS;
  }

  lifted(t: number): boolean {
    return this.offSince !== null && t - this.offSince >= FOOT_LIFTED_MS;
  }
}

/** Hip samples kept this long, so a landing confirmed late is still measured from its first frame. */
const STEADY_KEEP_MS = 1000;

/**
 * Time to steady: the first moment from which the hip's sideways speed stays
 * under the limit and its position within the drift of that moment's, for a
 * continuous `STEADY_HOLD_MS`. It records every hip sample and, once armed at
 * a landing time, tests the samples from that time on.
 */
export class SteadyDetector {
  private readonly ts: number[] = [];
  private readonly xs: number[] = [];
  private from: number | null = null;
  private candT: number | null = null;
  private candX = 0;
  private foundAt: number | null = null;

  /** Forget every sample (a new leg). */
  reset(): void {
    this.ts.length = 0;
    this.xs.length = 0;
    this.disarm();
  }

  /** Measure from `t0`, replaying the samples already recorded since then. */
  arm(t0: number): void {
    this.from = t0;
    this.candT = null;
    this.foundAt = null;
    for (let i = 0; i < this.ts.length; i++) if (this.ts[i] >= t0) this.test(i);
  }

  disarm(): void {
    this.from = null;
    this.candT = null;
    this.foundAt = null;
  }

  /** Record a hip sample; test it when armed. */
  push(t: number, x: number): void {
    this.ts.push(t);
    this.xs.push(x);
    while (this.ts.length > 2 && this.ts[0] < t - STEADY_KEEP_MS) {
      this.ts.shift();
      this.xs.shift();
    }
    if (this.from !== null && t >= this.from) this.test(this.ts.length - 1);
  }

  /** The moment it became steady, or null. */
  get steadyAt(): number | null {
    return this.foundAt;
  }

  private test(i: number): void {
    if (this.foundAt !== null) return;
    const t = this.ts[i];
    const x = this.xs[i];
    // The speed over the last window: from the newest sample at least a window old.
    let j = 0;
    for (let k = i - 1; k >= 0; k--) {
      if (this.ts[k] <= t - STEADY_SPEED_WINDOW_MS) {
        j = k;
        break;
      }
    }
    const dt = t - this.ts[j];
    const still = dt >= STEADY_SPEED_WINDOW_MS * 0.5 && (Math.abs(x - this.xs[j]) / dt) * 1000 < STEADY_SPEED_LL_S;
    if (!still) {
      this.candT = null;
      return;
    }
    if (this.candT === null || Math.abs(x - this.candX) > STEADY_DRIFT_LL) {
      this.candT = t;
      this.candX = x;
    }
    if (t - this.candT >= STEADY_HOLD_MS) this.foundAt = this.candT;
  }
}

/** Do both boxes' far edges fit the visible frame, with the shared margin, around this centre? */
export function hopCourtFits(centre: number, own: 1 | -1, aspect: number, LL: number, vf: VisibleFrame): boolean {
  for (const p of [-HOP_COURT_HALF_LL, HOP_COURT_HALF_LL]) {
    const x = ((centre + p) * LL) / (aspect * own);
    if (x < vf.x0 + COURT_X_MARGIN || x > vf.x1 - COURT_X_MARGIN) return false;
  }
  return true;
}

/** Level 3's unsure test: shoulders, hips, both knees, the hopping ankle and the wrists. The free ankle is not required. */
export function hopTrackingUnsure(lm: readonly Lm[] | null | undefined, hopLeg: LegSide): boolean {
  if (!lm || lm.length < 33) return true;
  const core = [IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP, IDX.L_KNEE, IDX.R_KNEE, SIDE_IDX[hopLeg].ankle];
  for (const i of core) if (vis(lm[i]) < CORE_MIN_VIS) return true;
  return vis(lm[IDX.L_WRIST]) < WRIST_MIN_VIS || vis(lm[IDX.R_WRIST]) < WRIST_MIN_VIS;
}

// ---------------------------------------------------------------------------
// The machine
// ---------------------------------------------------------------------------

export interface HopMachineOptions {
  /** Attempts per leg. */
  attempts?: number;
  /** Does a court around this centre fit the visible frame? Default: always. */
  fits?: (centre: number) => boolean;
}

export class StapuHopMachine {
  readonly attempts: number;
  fits: (centre: number) => boolean;
  readonly hop = new FootState();
  readonly free = new FootState();
  readonly steady = new SteadyDetector();
  readonly flags: Record<HopSlip, boolean> = { footDown: false, hop: false, handsOff: false };

  phase: HopPhase = 'place';
  centre: number | null = null;
  attemptIndex = 0;
  /** The landing time of the open attempt, or null. */
  t0: number | null = null;
  settleMs: number | null = null;
  /** The last frame wanted a court that does not fit. */
  needsRoom = false;

  private readonly events: HopEvent[] = [];
  private readySince: number | null = null;
  private freeDownSince: number | null = null;
  private liftCued = false;
  private otherLegAt = -1e9;
  private offCentreSince: number | null = null;
  private litAt = 0;
  private landSince: number | null = null;
  private restOutSince: number | null = null;
  private landX = 0;
  private liftSince: number | null = null;
  private shiftSince: number | null = null;
  private backSince = 0;
  private homeSince: number | null = null;
  private backCued = false;
  private landed = false;
  private wasSteady = false;

  constructor(opts: HopMachineOptions = {}) {
    this.attempts = opts.attempts ?? 10;
    this.fits = opts.fits ?? (() => true);
  }

  /** The box of the open (or next) attempt. */
  get box(): HopBox {
    return hopBoxFor(this.attemptIndex);
  }

  /** From take-off until back at the centre: slips count. */
  get inAttempt(): boolean {
    return this.phase === 'flight' || this.phase === 'hold' || this.phase === 'back';
  }

  get lit(): boolean {
    return this.phase === 'lit' || this.phase === 'flight';
  }

  get slipped(): boolean {
    return this.flags.footDown || this.flags.hop || this.flags.handsOff;
  }

  get done(): boolean {
    return this.phase === 'done';
  }

  /** Share of the hold elapsed at `t`, 0..1; null outside the hold. */
  holdProgress(t: number): number | null {
    if (this.phase !== 'hold' || this.t0 === null) return null;
    return Math.max(0, Math.min(1, (t - this.t0) / HOP_HOLD_MS));
  }

  /** A fresh leg: the court will be placed where the hopping ankle stands. */
  startLeg(): void {
    this.phase = 'place';
    this.centre = null;
    this.attemptIndex = 0;
    this.needsRoom = false;
    this.hop.reset();
    this.free.reset();
    this.steady.reset();
    this.clearAttempt();
    this.clearReady();
  }

  /** After a card (switch or rest): forget the ready timers and the feet, keep the court. */
  rearm(): void {
    this.hop.reset();
    this.free.reset();
    this.clearReady();
  }

  /** A slip the engine detected (hands off hips, by the shared rule). */
  addSlip(slip: HopSlip, t: number): readonly HopEvent[] {
    this.events.length = 0;
    this.slip(slip, t);
    return this.events;
  }

  step(f: HopFrame): readonly HopEvent[] {
    this.events.length = 0;
    const t = f.t;
    this.hop.step(t, f.hopAtFloor);
    const freeSeen = f.freeVis >= FREE_UNSEEN_VIS;
    this.free.step(t, freeSeen && f.freeAtFloor);
    const freeLifted = !freeSeen || this.free.lifted(t);
    const freeDown = freeSeen && this.free.down(t);
    this.steady.push(t, f.hipX);

    if (this.phase === 'done') return this.events;

    if (this.phase === 'place') {
      this.needsRoom = !this.fits(f.hopX);
      if (!this.needsRoom) {
        this.centre = f.hopX;
        this.phase = 'ready';
        this.clearReady();
        this.events.push({ kind: 'placed', centre: f.hopX });
      }
      return this.events;
    }
    this.needsRoom = false;

    const p = f.hopX - (this.centre as number);
    const inCentre = Math.abs(p) <= HOP_CENTRE_HALF_LL;
    const oneLeg = freeLifted && this.hop.down(t);
    const wrongLeg = this.hop.lifted(t) && freeDown;

    switch (this.phase) {
      case 'ready':
      case 'lit':
        this.stepReady(f, p, inCentre, oneLeg, wrongLeg, freeDown);
        break;
      case 'flight':
        this.stepFlight(f, p, freeDown);
        break;
      case 'hold':
        this.stepHold(f, freeDown);
        break;
      case 'back':
        this.stepBack(f, inCentre, freeDown);
        break;
    }
    return this.events;
  }

  private stepReady(f: HopFrame, p: number, inCentre: boolean, oneLeg: boolean, wrongLeg: boolean, freeDown: boolean): void {
    const t = f.t;
    if (wrongLeg) {
      if (t - this.otherLegAt >= OTHER_LEG_REPEAT_MS) {
        this.otherLegAt = t;
        this.events.push({ kind: 'cue', cue: 'otherLeg' });
      }
      if (this.phase === 'lit') {
        this.phase = 'ready';
        this.events.push({ kind: 'unlit' });
      }
      this.readySince = null;
      this.offCentreSince = null;
      return;
    }
    this.otherLegAt = -1e9;

    // The free foot resting on the floor: allowed, with a cue and then a move-on.
    if (freeDown) {
      this.freeDownSince ??= t;
      const down = t - this.freeDownSince;
      if (down >= LIFT_GIVEUP_MS) {
        this.fileMissedInReady();
        return;
      }
      if (down >= LIFT_CUE_MS && !this.liftCued) {
        this.liftCued = true;
        this.events.push({ kind: 'cue', cue: 'liftFree' });
      }
    } else {
      this.freeDownSince = null;
      this.liftCued = false;
    }

    if (this.phase === 'lit') {
      if (t - this.litAt >= HOP_WINDOW_MS) {
        // No take-off at all: nothing was attempted from the centre, so no back phase.
        this.fileMissedInReady();
        return;
      }
      if (!inCentre) {
        this.phase = 'flight';
        this.clearAttempt();
        this.events.push({ kind: 'takeoff', box: this.box });
        this.stepFlight(f, p, freeDown);
      }
      return;
    }

    // Unlit: re-centre a player settled outside the centre zone.
    if (oneLeg && f.hopAtFloor && !inCentre) {
      this.offCentreSince ??= t;
      if (t - this.offCentreSince >= RECENTRE_MS) {
        this.offCentreSince = null;
        this.recentre(f.hopX);
      }
    } else this.offCentreSince = null;

    if (oneLeg && inCentre && f.hopAtFloor && f.handsOnHips) {
      this.readySince ??= t;
      if (t - this.readySince >= HOP_READY_MS) {
        this.phase = 'lit';
        this.litAt = t;
        this.events.push({ kind: 'lit', box: this.box });
      }
    } else this.readySince = null;
  }

  private stepFlight(f: HopFrame, p: number, freeDown: boolean): void {
    const t = f.t;
    if (freeDown) this.slip('footDown', t);
    if (this.phase !== 'flight') return;

    const inZone = Math.abs(p - hopBoxP(this.box)) <= HOP_ZONE_HALF_LL;
    const planted = f.hopLift <= HOP_LAND_FLOOR_LL;
    if (inZone && planted) {
      this.landSince ??= t;
      if (t - this.landSince >= HOP_LAND_MS) {
        this.t0 = this.landSince;
        this.landX = f.hopX;
        this.landed = true;
        this.phase = 'hold';
        this.steady.arm(this.t0);
        this.events.push({ kind: 'landed', box: this.box }, { kind: 'cue', cue: 'hold' });
        return;
      }
    } else this.landSince = null;

    if (f.hopAtFloor && !inZone) {
      this.restOutSince ??= t;
      if (t - this.restOutSince >= HOP_MISS_REST_MS) {
        this.toBack(t, true);
        return;
      }
    } else this.restOutSince = null;

    if (t - this.litAt >= HOP_WINDOW_MS) this.toBack(t, true);
  }

  private stepHold(f: HopFrame, freeDown: boolean): void {
    const t = f.t;
    const t0 = this.t0 as number;
    if (freeDown) this.slip('footDown', t);
    if (this.phase !== 'hold') return;

    if (t - t0 >= EXTRA_HOP_GRACE_MS) {
      if (f.hopLift > EXTRA_HOP_LIFT_LL) {
        this.liftSince ??= t;
        if (t - this.liftSince >= EXTRA_HOP_LIFT_MS) this.slip('hop', t);
      } else this.liftSince = null;
      if (this.phase !== 'hold') return;
      if (Math.abs(f.hopX - this.landX) > EXTRA_HOP_SHIFT_LL) {
        this.shiftSince ??= t;
        if (t - this.shiftSince >= EXTRA_HOP_SHIFT_MS) this.slip('hop', t);
      } else this.shiftSince = null;
      if (this.phase !== 'hold') return;
    }

    const at = this.steady.steadyAt;
    if (at !== null && !this.wasSteady && at + STEADY_HOLD_MS <= t0 + HOP_HOLD_MS) {
      this.wasSteady = true;
      this.settleMs = Math.max(0, at - t0);
      this.events.push({ kind: 'steady', settleMs: this.settleMs });
    }

    if (t - t0 >= HOP_HOLD_MS) {
      this.events.push({ kind: 'holdEnd', steady: this.wasSteady });
      this.toBack(t, true);
    }
  }

  private stepBack(f: HopFrame, inCentre: boolean, freeDown: boolean): void {
    const t = f.t;
    if (freeDown) this.slip('footDown', t);

    if (inCentre && f.hopAtFloor) {
      this.homeSince ??= t;
      if (t - this.homeSince >= HOP_BACK_MS) {
        this.fileOutcome();
        return;
      }
    } else this.homeSince = null;

    const away = t - this.backSince;
    if (away >= BACK_GIVEUP_MS) {
      this.fileOutcome();
      if (this.phase === 'ready') this.recentre(f.hopX);
      return;
    }
    if (away >= BACK_CUE_MS && !this.backCued) {
      this.backCued = true;
      this.events.push({ kind: 'cue', cue: 'hopBackMiddle' });
    }
  }

  private slip(slip: HopSlip, t: number): void {
    if (!this.inAttempt || this.flags[slip]) return;
    this.flags[slip] = true;
    this.events.push({ kind: 'slip', slip });
    // A slip ends the flight or the hold at once; back still watches the rest.
    if (this.phase === 'flight' || this.phase === 'hold') this.toBack(t, false);
  }

  private toBack(t: number, cue: boolean): void {
    this.phase = 'back';
    this.steady.disarm();
    this.backSince = t;
    this.homeSince = null;
    this.backCued = false;
    if (cue && !this.slipped) this.events.push({ kind: 'cue', cue: 'hopBack' });
  }

  private recentre(x: number): void {
    if (this.centre !== null && x === this.centre) return;
    // A placed court keeps fitting: one that would not fit around the player stays where it is.
    if (!this.fits(x)) return;
    const from = this.centre as number;
    this.centre = x;
    this.events.push({ kind: 'slide', from, to: x });
  }

  private fileOutcome(): void {
    let outcome: HopOutcome;
    if (this.slipped) outcome = 'slipped';
    else if (!this.landed) outcome = 'missed';
    else if (this.wasSteady) outcome = 'clean';
    else outcome = 'unsettled';
    this.events.push({
      kind: 'outcome', outcome, box: this.box, attempt: this.attemptIndex, landed: this.landed,
      settleMs: this.wasSteady ? this.settleMs : null,
      slips: (Object.keys(this.flags) as HopSlip[]).filter(k => this.flags[k]),
    });
    this.next();
  }

  private fileMissedInReady(): void {
    if (this.phase === 'lit') this.events.push({ kind: 'unlit' });
    this.events.push({ kind: 'outcome', outcome: 'missed', box: this.box, attempt: this.attemptIndex, landed: false, settleMs: null, slips: [] });
    this.next();
  }

  private next(): void {
    this.attemptIndex++;
    this.clearAttempt();
    this.clearReady();
    this.phase = this.attemptIndex >= this.attempts ? 'done' : 'ready';
  }

  private clearAttempt(): void {
    this.steady.disarm();
    this.flags.footDown = this.flags.hop = this.flags.handsOff = false;
    this.t0 = null;
    this.settleMs = null;
    this.landed = false;
    this.wasSteady = false;
    this.landSince = null;
    this.restOutSince = null;
    this.liftSince = null;
    this.shiftSince = null;
    this.homeSince = null;
    this.backCued = false;
  }

  private clearReady(): void {
    this.readySince = null;
    this.freeDownSince = null;
    this.liftCued = false;
    this.offCentreSince = null;
    this.otherLegAt = -1e9;
  }
}
