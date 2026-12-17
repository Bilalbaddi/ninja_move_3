/**
 * hampi-landing.ts — the boulder-to-boulder landing machine every Boulders of
 * Hampi level runs. Pure: no DOM, no clock of its own. The engine steps it
 * once per smoothed frame on the play clock.
 *
 * Two boulders sit side by side on the sideways axis (`u`, LL, positive
 * toward the player's own left): `A` on the player's left, `B` a gap to their
 * right. A player on `A` stands on the left leg; stepping right they land on
 * the right foot only, on `B`, and the other way back. So every landing is on
 * the foot nearest the new boulder, and the landings alternate legs: five on
 * each in ten.
 *
 * One landing:
 *   place    (the first only) the left boulder glows: stand on it on the left
 *            leg, hands on hips. It then settles under the player's foot.
 *   lit      the other boulder glows. Step (or leap) onto it.
 *   landed   the landing foot is on the lit boulder, at the floor and still,
 *            and the other foot is off the floor: from this frame the time to
 *            steady is measured. In a step the trailing foot lifts after the
 *            landing foot is down; in a leap it is already up. Both are the
 *            same moment: the weight is on the landing leg alone.
 *   hold     three seconds on that leg, free foot off the rock. The rock
 *            turns gold once the hips and shoulders are still. A slide (free
 *            foot down, an extra hop, a stumble off the spot, hands off the
 *            hips) ends the hold at once.
 *   breath   a moment to look at the gold (or the splash) before the next
 *            rock lights.
 *
 * Which rock lights next is the one the player is NOT standing on, so a
 * missed landing simply asks for the same crossing again and the round can
 * never wait on a step the player has already made. Every number is a
 * starting value to tune on a phone.
 *
 * A leap (Levels 2 and 3): the same crossing, but the player pushes off so
 * both feet are briefly in the air. Mid-air the landing foot is already the
 * lower one and the trailing foot already up, so the landing also needs the
 * landing ankle back at the floor: a ground line the machine keeps from the
 * standing ankle (in the first stance and in every hold). The flight itself
 * is read two ways, and either is enough: both ankles above the ground line
 * at once, or, at the frame the landing foot touches the rock, a trailing
 * foot already off the floor. Only a clear step (the trailing foot still
 * planted when the landing foot touched, and no flight seen) files the
 * landing as stepped. A leap is never refused: a stepped landing still counts
 * as a landing, it is only reported as one.
 */
import { SettleMeter } from './hampi-settle';
import { LAND_ZONE_LL, PLACE_ZONE_LL, legFor, otherBoulder, type BoulderId, type LegSide } from './hampi-geometry';
import { FOOT_DOWN_LL, FOOT_UP_LL } from './hampi-geometry';

export const LANDING = {
  /** On the first boulder, on one leg, hands on hips, this long before it settles under the player. */
  PLACE_MS: 600,
  /** On the first boulder with the free foot down this long: "lift your right foot" (repeated as often). */
  PLACE_LIFT_CUE_MS: 5000,
  /** Away from the first boulder this long: its cue again. */
  PLACE_CUE_MS: 7000,
  /** Never on one leg on the first boulder after this long: it settles where the player is and the round goes on. */
  PLACE_GIVEUP_MS: 20000,
  /** The landing foot on the rock, the other off the floor, the landing foot still: this long is a landing. */
  LAND_MS: 100,
  /** "Still" for the landing foot: slower than this sideways and up or down, LL per second. */
  LAND_FOOT_SPEED: 0.9,
  /** The landing foot's speed is taken over this window, ms. */
  FOOT_SPEED_WINDOW_MS: 100,
  /** The lit rock waits this long for a landing before the crossing is filed as missed. Never a race. */
  STEP_WINDOW_MS: 12000,
  /** The landing foot down on the rock but the other foot still on the floor this long: "lift your … foot". */
  TWO_FEET_CUE_MS: 2500,
  /** The landing foot down and still OFF the rock this long: "onto the boulder". */
  ONTO_CUE_MS: 4000,
  /** Cues repeat no more often than this, ms. */
  CUE_REPEAT_MS: 5000,
  /** The wrong foot lifted this long (on the first boulder): "other leg". */
  OTHER_LEG_MS: 700,
  /** The hold after a landing, ms: the source's three seconds. */
  HOLD_MS: 3000,
  /** A landing not yet still at three seconds is given this long, from the landing, to become still. */
  HOLD_MAX_MS: 6500,
  /** The extra-hop and stumble rules wait this long after the landing (the landing itself still moves the ankle). */
  SLIDE_GRACE_MS: 250,
  /** The standing ankle risen this far above where it landed is an extra hop, LL. A heel rise stays under it. */
  HOP_LIFT_LL: 0.08,
  HOP_MS: 100,
  /** The standing ankle this far sideways from where it landed is a stumble off the spot, LL. */
  STUMBLE_SHIFT_LL: 0.15,
  STUMBLE_MS: 200,
  /** The pause after a filed landing before the next rock lights, ms. */
  BREATH_CLEAN_MS: 1100,
  BREATH_SLID_MS: 1800,
  BREATH_MISSED_MS: 900,
  /** A foot's lift (above the other ankle) must hold this long to count as up, and its return this long as down. */
  FOOT_UP_MS: 120,
  FOOT_DOWN_MS: 200,
  /** An unseen ankle (tucked behind the standing leg) counts as up after this long. */
  FOOT_UNSEEN_MS: 200,
  /** Leap: both ankles at least this far above the ground line at once is the flight, LL (about 3 cm). */
  FLIGHT_LL: 0.03,
  /** Leap: the landing ankle within this of the ground line is at the floor, for the landing itself, LL. */
  LAND_FLOOR_LL: 0.1,
  /** Leap: the landing ankle on the rock and within this of the ground line has touched down, LL. */
  TOUCH_LL: 0.04,
  /** Leap: the trailing ankle within this of the ground line at the touch-down had not left the floor (a step), LL. */
  TRAIL_DOWN_LL: 0.02,
  /** The ground line follows the standing ankle at this weight per frame... */
  GROUND_ALPHA: 0.12,
  /** ...from this long after a landing (the landing itself still moves the ankle), ms. */
  GROUND_AFTER_MS: 350,
} as const;

/** How a level crosses from rock to rock: a step (one foot always down) or a leap (both feet briefly in the air). */
export type CrossMode = 'step' | 'leap';

export type LandPhase = 'place' | 'lit' | 'hold' | 'breath' | 'done';
export type SlideType = 'footDown' | 'hop' | 'stumble' | 'handsOff';
export type LandOutcome = 'clean' | 'unsettled' | 'slid' | 'missed';
export type LandCue = 'place' | 'otherLeg' | 'liftFree' | 'onto' | 'hold';

export const SLIDE_TYPES: readonly SlideType[] = ['footDown', 'hop', 'stumble', 'handsOff'];

export interface LandFrame {
  /** Play clock, ms. */
  t: number;
  /** Each ankle, u (LL toward the player's left). */
  uL: number;
  uR: number;
  /** Each ankle's height above the OTHER ankle, LL. */
  liftL: number;
  liftR: number;
  /** Each ankle seen well enough to trust. */
  seenL: boolean;
  seenR: boolean;
  /** Each ankle's raw height, LL (y / LL: larger is lower), for the extra-hop rule. */
  yL: number;
  yR: number;
  /** Hip and shoulder mid-points, u. */
  hipU: number;
  shoulderU: number;
  /** Both wrists on the hips (the shared Stapu rule, judged by the engine). */
  handsOnHips: boolean;
}

export type LandEvent =
  | { kind: 'placed'; uA: number; uB: number }
  | { kind: 'lit'; target: BoulderId; leg: LegSide }
  | { kind: 'landed'; target: BoulderId; leg: LegSide; t0: number }
  | { kind: 'steady'; settleMs: number }
  /** `attempt` is the 0-based crossing it ended (already filed by the time the event is read). */
  | { kind: 'slide'; slide: SlideType; attempt: number; target: BoulderId; leg: LegSide }
  | { kind: 'cue'; cue: LandCue; foot?: LegSide }
  /** A leap: both feet left the floor (once per crossing). */
  | { kind: 'takeoff'; target: BoulderId; leg: LegSide }
  | {
    kind: 'outcome';
    outcome: LandOutcome;
    target: BoulderId;
    /** The leg landed on (or meant to be). */
    leg: LegSide;
    /** 0-based crossing number. */
    attempt: number;
    landed: boolean;
    /** Time to steady, ms; null unless the landing became still. */
    settleMs: number | null;
    slides: SlideType[];
    /** A leap level: the landing came from a leap (true) or a clear step (false); null when nothing landed or the level steps. */
    leapt: boolean | null;
  };

/** Up / down for one foot, from its lift above the other ankle, with hysteresis and timing. */
export class FootLift {
  private up = false;
  private upSince: number | null = null;
  private downSince: number | null = null;
  private unseenSince: number | null = null;

  reset(): void {
    this.up = false;
    this.upSince = null;
    this.downSince = null;
    this.unseenSince = null;
  }

  step(t: number, lift: number, seen: boolean): void {
    if (!seen) {
      this.unseenSince ??= t;
      this.downSince = null;
      if (t - this.unseenSince >= LANDING.FOOT_UNSEEN_MS) this.up = true;
      return;
    }
    this.unseenSince = null;
    if (lift >= FOOT_UP_LL) {
      this.downSince = null;
      this.upSince ??= t;
      if (t - this.upSince >= LANDING.FOOT_UP_MS) this.up = true;
    } else if (lift <= FOOT_DOWN_LL) {
      this.upSince = null;
      this.downSince ??= t;
      if (t - this.downSince >= LANDING.FOOT_DOWN_MS) this.up = false;
    } else {
      // Between the two lines: stay as it was.
      this.upSince = null;
      this.downSince = null;
    }
  }

  get isUp(): boolean {
    return this.up;
  }
}

export interface LandingOptions {
  /** Crossings in the round. */
  attempts: number;
  /** Centre-to-centre gap between the boulders, LL. */
  gapLL: number;
  /** The first boulder's centre before it settles under the player, u. */
  firstU: number;
  /** Where the first boulder may settle: the nearest centre to `want` that keeps both rocks in the frame, or null when none does. */
  fit?: (want: number) => number | null;
  holdMs?: number;
  holdMaxMs?: number;
  /** A step (Level 1) or a leap (Levels 2 and 3). Default step. */
  mode?: CrossMode;
  /** The floor under the ankles from the camera check, as `y / LL` (the units of `LandFrame.yL`). */
  groundY?: number;
}

export class HampiLandingMachine {
  readonly attempts: number;
  readonly gap: number;
  readonly holdMs: number;
  readonly holdMaxMs: number;
  readonly mode: CrossMode;
  fit: (want: number) => number | null;
  readonly settle = new SettleMeter();
  readonly footL = new FootLift();
  readonly footR = new FootLift();

  phase: LandPhase = 'place';
  uA: number;
  uB: number;
  placed = false;
  /** Filed crossings so far. */
  attemptIndex = 0;
  /** The lit (or held) boulder, and the leg to land on. */
  target: BoulderId = 'B';
  /** The landing time of the open crossing, or null. */
  t0: number | null = null;
  settleMs: number | null = null;
  /** The last frame wanted a first boulder the frame cannot fit. */
  needsRoom = false;
  /** The boulder the player stands on now (nearest the hips), once placed. */
  standingOn: BoulderId = 'A';
  /** The floor line under the standing ankle, `y / LL`; null when unknown. */
  groundY: number | null;
  /** This crossing: both feet were seen in the air together (a leap). */
  airborne = false;

  private readonly events: LandEvent[] = [];
  private readonly slides: Record<SlideType, boolean> = { footDown: false, hop: false, stumble: false, handsOff: false };
  private placeStart: number | null = null;
  private placeSince: number | null = null;
  private placeCueAt = -1e9;
  private liftCueAt = -1e9;
  private wrongSince: number | null = null;
  private otherLegAt = -1e9;
  private litAt = 0;
  private landSince: number | null = null;
  private twoFeetSince: number | null = null;
  private offRockSince: number | null = null;
  private landU = 0;
  private landY = 0;
  private hopSince: number | null = null;
  private stumbleSince: number | null = null;
  private steadyEmitted = false;
  private landed = false;
  private breathUntil = 0;
  private lastOutcome: LandOutcome | null = null;
  /** Leap: the landing foot has touched the lit rock, and whether the trailing foot was still planted then. */
  private touchSeen = false;
  private trailDownAtTouch = false;
  /** Landing-foot samples for its speed: time, u, y. */
  private readonly ft: number[] = [];
  private readonly fu: number[] = [];
  private readonly fy: number[] = [];

  constructor(opts: LandingOptions) {
    this.attempts = opts.attempts;
    this.gap = opts.gapLL;
    this.holdMs = opts.holdMs ?? LANDING.HOLD_MS;
    this.holdMaxMs = Math.max(this.holdMs, opts.holdMaxMs ?? LANDING.HOLD_MAX_MS);
    this.mode = opts.mode ?? 'step';
    this.groundY = typeof opts.groundY === 'number' && Number.isFinite(opts.groundY) ? opts.groundY : null;
    this.fit = opts.fit ?? (w => w);
    this.uA = opts.firstU;
    this.uB = opts.firstU - opts.gapLL;
  }

  get done(): boolean {
    return this.phase === 'done';
  }

  /** The landing leg of the lit (or held) boulder. */
  get leg(): LegSide {
    return legFor(this.target);
  }

  /** The leg that must come off the floor for the landing. */
  get freeLeg(): LegSide {
    return this.leg === 'left' ? 'right' : 'left';
  }

  uOf(b: BoulderId): number {
    return b === 'A' ? this.uA : this.uB;
  }

  /** The open crossing's slides so far. */
  get slid(): boolean {
    return this.slides.footDown || this.slides.hop || this.slides.stumble || this.slides.handsOff;
  }

  /** Share of the hold elapsed at `t`, 0..1; null outside the hold. */
  holdProgress(t: number): number | null {
    if (this.phase !== 'hold' || this.t0 === null) return null;
    return Math.max(0, Math.min(1, (t - this.t0) / this.holdMs));
  }

  /** After a rest card (or any gap in stepping): forget the feet and the timers that ran on frames not seen. */
  rearm(t: number): void {
    this.footL.reset();
    this.footR.reset();
    this.ft.length = this.fu.length = this.fy.length = 0;
    this.landSince = null;
    this.twoFeetSince = null;
    this.offRockSince = null;
    this.placeSince = null;
    this.wrongSince = null;
    if (this.phase === 'breath') this.breathUntil = Math.min(this.breathUntil, t);
    if (this.phase === 'lit') this.litAt = t;
    if (this.phase === 'place' && this.placeStart !== null) this.placeStart = t;
  }

  /** A slide the engine detected (the hands-off rule). Counts only in the hold. */
  addSlide(slide: SlideType, t: number): readonly LandEvent[] {
    this.events.length = 0;
    this.slide(slide, t);
    return this.events;
  }

  step(f: LandFrame): readonly LandEvent[] {
    this.events.length = 0;
    const t = f.t;
    this.footL.step(t, f.liftL, f.seenL);
    this.footR.step(t, f.liftR, f.seenR);
    this.settle.push(t, f.hipU, f.shoulderU);
    if (this.placed) this.standingOn = Math.abs(f.hipU - this.uA) <= Math.abs(f.hipU - this.uB) ? 'A' : 'B';

    switch (this.phase) {
      case 'place':
        this.stepPlace(f);
        break;
      case 'lit':
        this.stepLit(f);
        break;
      case 'hold':
        this.stepHold(f);
        break;
      case 'breath':
        if (t >= this.breathUntil) this.light(t, f);
        break;
      case 'done':
        break;
    }
    return this.events;
  }

  // -------------------------------------------------------------------------

  private stepPlace(f: LandFrame): void {
    const t = f.t;
    this.placeStart ??= t;
    const inZone = Math.abs(f.uL - this.uA) <= PLACE_ZONE_LL;
    const leftUp = this.footL.isUp;
    const rightUp = this.footR.isUp;

    // The wrong leg: standing on the right with the left foot up.
    if (leftUp && !rightUp) {
      this.wrongSince ??= t;
      if (t - this.wrongSince >= LANDING.OTHER_LEG_MS && t - this.otherLegAt >= LANDING.CUE_REPEAT_MS) {
        this.otherLegAt = t;
        this.events.push({ kind: 'cue', cue: 'otherLeg', foot: 'left' });
      }
    } else this.wrongSince = null;

    const ready = inZone && rightUp && !leftUp && f.handsOnHips;
    // On the left leg on the first rock: the left ankle is on the floor.
    if (inZone && rightUp && !leftUp && f.seenL) this.followGround(f.yL);
    if (ready) {
      this.placeSince ??= t;
      if (t - this.placeSince >= LANDING.PLACE_MS) {
        this.place(f.uL, t, f);
        return;
      }
    } else this.placeSince = null;

    if (inZone && !rightUp && !leftUp && t - this.placeStart >= LANDING.PLACE_LIFT_CUE_MS && t - this.liftCueAt >= LANDING.PLACE_LIFT_CUE_MS) {
      this.liftCueAt = t;
      this.events.push({ kind: 'cue', cue: 'liftFree', foot: 'right' });
    }
    if (!inZone && t - this.placeCueAt >= LANDING.PLACE_CUE_MS && t - this.placeStart >= 1500) {
      this.placeCueAt = t;
      this.events.push({ kind: 'cue', cue: 'place', foot: 'left' });
    }
    if (t - this.placeStart >= LANDING.PLACE_GIVEUP_MS) {
      // Never on one leg up there: the rock settles where the player's left foot is, and the round goes on.
      this.place(inZone ? f.uL : this.uA, t, f);
    }
  }

  private place(want: number, t: number, f: LandFrame): void {
    const at = this.fit(want);
    if (at === null) {
      this.needsRoom = true;
      return;
    }
    this.needsRoom = false;
    this.uA = at;
    this.uB = at - this.gap;
    this.placed = true;
    this.standingOn = 'A';
    this.events.push({ kind: 'placed', uA: this.uA, uB: this.uB });
    this.light(t, f);
  }

  /** Light the rock the player is not standing on. */
  private light(t: number, f: LandFrame): void {
    if (this.attemptIndex >= this.attempts) {
      this.phase = 'done';
      return;
    }
    const on = Math.abs(f.hipU - this.uA) <= Math.abs(f.hipU - this.uB) ? 'A' : 'B';
    this.standingOn = on;
    this.target = otherBoulder(on);
    this.phase = 'lit';
    this.litAt = t;
    this.landSince = null;
    this.twoFeetSince = null;
    this.offRockSince = null;
    this.liftCueAt = -1e9;
    this.placeCueAt = -1e9;
    this.clearCrossing();
    this.events.push({ kind: 'lit', target: this.target, leg: this.leg });
  }

  private footSpeed(t: number, u: number, y: number): number | null {
    this.ft.push(t);
    this.fu.push(u);
    this.fy.push(y);
    while (this.ft.length > 2 && this.ft[0] < t - 400) {
      this.ft.shift();
      this.fu.shift();
      this.fy.shift();
    }
    const i = this.ft.length - 1;
    let j = -1;
    for (let k = i - 1; k >= 0; k--) {
      if (this.ft[k] <= t - LANDING.FOOT_SPEED_WINDOW_MS) {
        j = k;
        break;
      }
    }
    if (j < 0) return null;
    const dt = t - this.ft[j];
    if (dt <= 0) return null;
    return (Math.hypot(this.fu[i] - this.fu[j], this.fy[i] - this.fy[j]) / dt) * 1000;
  }

  private stepLit(f: LandFrame): void {
    const t = f.t;
    const leg = this.leg;
    const uT = this.uOf(this.target);
    const uS = this.uOf(otherBoulder(this.target));
    const landFoot = leg === 'left' ? this.footL : this.footR;
    const freeFoot = leg === 'left' ? this.footR : this.footL;
    const uFoot = leg === 'left' ? f.uL : f.uR;
    const yFoot = leg === 'left' ? f.yL : f.yR;
    const speed = this.footSpeed(t, uFoot, yFoot);

    const onRock = Math.abs(uFoot - uT) <= LAND_ZONE_LL;
    const mid = (uT + uS) / 2;
    const hipOver = (f.hipU - mid) * Math.sign(uT - uS) > 0;
    const footDown = !landFoot.isUp;
    const still = speed !== null && speed < LANDING.LAND_FOOT_SPEED;
    let atFloor = true;

    if (this.mode === 'leap' && this.groundY !== null) {
      const g = this.groundY;
      const landSeen = leg === 'left' ? f.seenL : f.seenR;
      const trailSeen = leg === 'left' ? f.seenR : f.seenL;
      const yTrail = leg === 'left' ? f.yR : f.yL;
      // The flight: both ankles above the ground line in the same frame.
      if (!this.airborne && f.seenL && f.seenR && g - f.yL >= LANDING.FLIGHT_LL && g - f.yR >= LANDING.FLIGHT_LL) {
        this.airborne = true;
        this.events.push({ kind: 'takeoff', target: this.target, leg });
      }
      // The touch-down: the first frame the landing foot is on the rock at the floor. Was the trailing foot still planted?
      if (!this.touchSeen && landSeen && onRock && g - yFoot <= LANDING.TOUCH_LL) {
        this.touchSeen = true;
        this.trailDownAtTouch = trailSeen && g - yTrail <= LANDING.TRAIL_DOWN_LL;
      }
      atFloor = g - yFoot <= LANDING.LAND_FLOOR_LL;
    }

    if (onRock && footDown && atFloor && hipOver && freeFoot.isUp && still) {
      this.landSince ??= t;
      if (t - this.landSince >= LANDING.LAND_MS) {
        this.t0 = this.landSince;
        this.landU = uFoot;
        this.landY = yFoot;
        this.landed = true;
        this.phase = 'hold';
        this.settle.arm(this.t0);
        this.events.push({ kind: 'landed', target: this.target, leg, t0: this.t0 }, { kind: 'cue', cue: 'hold' });
        return;
      }
    } else this.landSince = null;

    // On the rock on both feet: lift the other foot.
    if (onRock && footDown && !freeFoot.isUp) {
      this.twoFeetSince ??= t;
      if (t - this.twoFeetSince >= LANDING.TWO_FEET_CUE_MS && t - this.liftCueAt >= LANDING.CUE_REPEAT_MS) {
        this.liftCueAt = t;
        this.events.push({ kind: 'cue', cue: 'liftFree', foot: this.freeLeg });
      }
    } else this.twoFeetSince = null;

    // Down and still, but short of the rock: onto it.
    if (!onRock && footDown && still && Math.abs(uFoot - uS) > LAND_ZONE_LL) {
      this.offRockSince ??= t;
      if (t - this.offRockSince >= LANDING.ONTO_CUE_MS && t - this.placeCueAt >= LANDING.CUE_REPEAT_MS) {
        this.placeCueAt = t;
        this.events.push({ kind: 'cue', cue: 'onto', foot: leg });
      }
    } else this.offRockSince = null;

    if (t - this.litAt >= LANDING.STEP_WINDOW_MS) this.file('missed', t);
  }

  private stepHold(f: LandFrame): void {
    const t = f.t;
    const t0 = this.t0 as number;
    const leg = this.leg;
    const freeFoot = leg === 'left' ? this.footR : this.footL;
    const freeSeen = leg === 'left' ? f.seenR : f.seenL;
    const uFoot = leg === 'left' ? f.uL : f.uR;
    const yFoot = leg === 'left' ? f.yL : f.yR;

    if (freeSeen && !freeFoot.isUp) {
      this.slide('footDown', t);
      if (this.phase !== 'hold') return;
    }
    const standSeen = leg === 'left' ? f.seenL : f.seenR;
    if (standSeen && t - t0 >= LANDING.GROUND_AFTER_MS) this.followGround(yFoot);

    if (t - t0 >= LANDING.SLIDE_GRACE_MS) {
      if (this.landY - yFoot >= LANDING.HOP_LIFT_LL) {
        this.hopSince ??= t;
        if (t - this.hopSince >= LANDING.HOP_MS) this.slide('hop', t);
      } else this.hopSince = null;
      if (this.phase !== 'hold') return;
      if (Math.abs(uFoot - this.landU) >= LANDING.STUMBLE_SHIFT_LL) {
        this.stumbleSince ??= t;
        if (t - this.stumbleSince >= LANDING.STUMBLE_MS) this.slide('stumble', t);
      } else this.stumbleSince = null;
      if (this.phase !== 'hold') return;
    }

    const confirmed = this.settle.confirmedAt;
    const at = this.settle.steadyAt;
    if (!this.steadyEmitted && confirmed !== null && at !== null && confirmed <= t) {
      this.steadyEmitted = true;
      this.settleMs = Math.max(0, at - t0);
      this.events.push({ kind: 'steady', settleMs: this.settleMs });
    }

    if (this.steadyEmitted && t - t0 >= this.holdMs) {
      this.file('clean', t);
      return;
    }
    if (t - t0 >= this.holdMaxMs) this.file('unsettled', t);
  }

  private slide(slide: SlideType, t: number): void {
    if (this.phase !== 'hold' || this.slides[slide]) return;
    this.slides[slide] = true;
    this.events.push({ kind: 'slide', slide, attempt: this.attemptIndex, target: this.target, leg: this.leg });
    this.file('slid', t);
  }

  private file(outcome: LandOutcome, t: number): void {
    this.events.push({
      kind: 'outcome',
      outcome,
      target: this.target,
      leg: this.leg,
      attempt: this.attemptIndex,
      landed: this.landed,
      settleMs: this.steadyEmitted ? this.settleMs : null,
      slides: SLIDE_TYPES.filter(k => this.slides[k]),
      leapt: this.mode === 'leap' && this.landed ? this.leaptNow : null,
    });
    this.lastOutcome = outcome;
    this.attemptIndex++;
    this.settle.disarm();
    this.phase = this.attemptIndex >= this.attempts ? 'done' : 'breath';
    const breath = outcome === 'clean' || outcome === 'unsettled'
      ? LANDING.BREATH_CLEAN_MS
      : outcome === 'slid' ? LANDING.BREATH_SLID_MS : LANDING.BREATH_MISSED_MS;
    this.breathUntil = t + breath;
  }

  /**
   * Leap: was the open crossing a leap? Yes when the flight was seen, or
   * whenever it was not a clear step: the benefit of the doubt goes to the
   * player, so a lost frame or a hidden ankle never turns a leap into a step.
   */
  get leaptNow(): boolean {
    return this.airborne || !(this.touchSeen && this.trailDownAtTouch);
  }

  /** The ground line follows the standing ankle (the player may drift a little nearer the phone or farther from it). */
  private followGround(y: number): void {
    if (!Number.isFinite(y)) return;
    this.groundY = this.groundY === null ? y : this.groundY + (y - this.groundY) * LANDING.GROUND_ALPHA;
  }

  /** The outcome most recently filed, or null before the first. */
  get previousOutcome(): LandOutcome | null {
    return this.lastOutcome;
  }

  private clearCrossing(): void {
    for (const k of SLIDE_TYPES) this.slides[k] = false;
    this.t0 = null;
    this.settleMs = null;
    this.steadyEmitted = false;
    this.landed = false;
    this.hopSince = null;
    this.stumbleSince = null;
    this.airborne = false;
    this.touchSeen = false;
    this.trailDownAtTouch = false;
    this.settle.disarm();
    this.ft.length = this.fu.length = this.fy.length = 0;
  }
}
