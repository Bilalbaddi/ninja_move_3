// activity.ts — Great Warrior · Level 2 game engine (Kolthari — four-orb, time-boxed variant)
// Factory pattern — no DOM coupling, all UI updates via callbacks.
//
// Phase machine: leg1_play → switch_prompt → leg2_calib → leg2_play → [ayudhashala] → complete
// The 'ayudhashala' phase is entered from _endLeg only when that leg's ladder was clean.
//
// Clinical channels:
//   greenBusts (X-axis, ceiling MAX_ORBS in scoring.ts): orb busts count
//   redBusts   (Y-axis):                   lean penalties; fewer = better Y
//
// Level 2: all four tiers (thigh → chest) are active, four orbs per leg, eight per level.
// Each leg is a 10-second window (LEG_DURATION_MS), ending early once all four orbs burst.
//
// Policy: CSS scaleX(-1) on canvas; draw landmark raw coords (lm.x * w, lm.y * h). No JS flip.

import type { NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback, PopEffect, PerLegData, GearDrop } from './types';
import type { CheckItem } from './types';
import {
  drawSkeleton, drawOrb, drawRedZone, drawRedZoneLabel,
  drawBallPop, drawScoreLabel, drawCalibrationInstruction,
  drawStandingGhost, drawKickGauge, drawKalariTint, drawGearDrop, drawAyudhashalaBanner,
  drawArmouryDoors,
  type OrbTarget,
} from './ui';
import {
  playGreen, playRed, playRepComplete,
  playLegSwitch, playCompleteChime, playCalibrationBeep,
  playRisingTone, playCountdownTick, playAyudhashalaBell, speak, cancelAllSpeech,
} from './audio';

// ============================================================
// Constants
// ============================================================
const LM = {
  NOSE:0, L_SH:11, R_SH:12, L_EL:13, R_EL:14, L_WR:15, R_WR:16,
  L_HIP:23, R_HIP:24, L_KN:25, R_KN:26, L_ANK:27, R_ANK:28, L_FOOT:31, R_FOOT:32
};

// Level 2 (Kolthari) point ladder — corrected weighting per the document's Appendix
// (the original 10/15/20/25 summed to 140/level, 17% over the 120 ceiling every other
// mission respects). 8 + 12 + 18 + 22 = 60/leg × 2 legs = 120.
const TIERS = [
  { key:'thigh', pts: 8, label:'Thigh' },
  { key:'low',   pts:12, label:'Low'   },
  { key:'mid',   pts:18, label:'Mid'   },
  { key:'chest', pts:22, label:'Chest' },
];

const GAME = {
  LEGS:            2,
  BALL_RADIUS_K:   0.55,
  LADDER_OFFSET_K: 0.0,
  FOOT_DOWN_NORM:  0.12,
  LEAN_THRESHOLD:  0.55,
};

const LEG_DURATION_MS    = 10000;   // per-leg time-box
const ORBS_PER_LEG       = 4;
const TOTAL_ORBS         = 8;       // 4 orbs × 2 legs
const GEAR_WINDOW_MS     = 3000;    // Ayudhashala hit window, additional time (not leg time)
const GEAR_SETTLE_MS     = 400;     // rope descent duration
const DOOR_OPEN_MS       = 400;     // Ayudhashala doors slide open in lockstep with the rope descent
const GEAR_POINTS        = 5;
const GEAR_LABEL         = 'Titanium Cuirass';
const PERFECT_GAME_BONUS = 30;      // 4 orbs on BOTH legs — independent of clean-ladder gate
const BASE_CEILING       = 120;
const BONUS_CEILING      = 40;

const EMA_ALPHA    = 0.4;    // kick EMA smoothing
const POSE_LOST_MS = 3000;

const DEBUG_LADDER = false;   // flip to true locally; MUST be false when you commit

// Leg-2 re-calibration thresholds
const LEG2_MIN_VIS      = 0.30;
const LEG2_MAX_FEET_GAP = 0.08;
const LEG2_MIN_TORSO    = 0.10;
const LEG2_CONFIRM_MS   = 300;
const LEG2_TIMEOUT_MS   = 25000;

const SWITCH_PROMPT_MS = 4000;

// ============================================================
// Helper math (local to this module)
// ============================================================
function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot((a.x - b.x), (a.y - b.y));
}
function ema(val: number, prev: number | null, alpha: number): number {
  return prev === null ? val : alpha * val + (1 - alpha) * prev;
}
function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
function midpt(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

// ============================================================
// Callback interfaces
// ============================================================
export type GamePhase = 'idle' | 'leg1_play' | 'switch_prompt' | 'leg2_calib' | 'leg2_play' | 'ayudhashala' | 'complete';

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onHUDUpdate:        (state: HUDState) => void;
  onPoseLost:         (lost: boolean) => void;
  onComplete:         (rawData: RawGameData) => void;
  onPhaseChange:      (phase: GamePhase) => void;
  onSwitchCountdown:  (n: number) => void;
  onLeg2CalibUpdate:  (msg: string, items: CheckItem[], progress: number, timerText: string) => void;
}

export interface ActivityEngine {
  start: (calData: CalibrationData) => void;
  stop:  () => void;
}

// ============================================================
// Internal state shape
// ============================================================
interface State {
  running:   boolean;
  phase:     GamePhase;

  // Clinical tracking
  greenBusts: number;
  redBusts:   number;
  hudScore:   number;
  basePoints:  number;   // orb points only — never reduced by lean penalty, ceiling 120
  bonusPoints: number;   // gear × 5, plus perfect-game 30 — ceiling 40
  gearCollected: number;
  perLeg:     [PerLegData, PerLegData];
  legIndex:   number;

  // Per-rep orb state
  repBusted:     [boolean, boolean, boolean, boolean];
  repPeak:       number;
  repInProgress: boolean;
  burstsThisAttempt: number;

  // Kick detection
  kickEMA: number;

  // Lean penalty
  redArmed: boolean;

  // Body scale (from calibration)
  baseShoulderW: number;

  // Timer (active time only — excludes switch + calib + gear-window pauses)
  legStartTime:      number;
  activeAccMs:       number;
  activeElapsedSec:  number;

  // Switch prompt
  switchStartTime:     number;
  switchAudioPlayed:   boolean;
  switchCountdownTick: number;

  // Leg-2 re-calibration
  leg2CalibStart:   number;
  leg2HoldStart:    number;
  leg2IsHolding:    boolean;
  leg2RisingPlayed: boolean;
  leg2SmoothYL:     number | null;
  leg2SmoothYR:     number | null;
  leg2EwmaW:        number;

  // Ayudhashala (gear drop)
  gearData:     GearDrop | null;
  gearPhaseLeg: number;

  // Pose lost
  isPoseLost:   boolean;
  lastPoseTime: number;

  // Pop effects
  popEffects: PopEffect[];

  // Last computed targets (for gauge display + gear anchor)
  lastTargets:     OrbTarget[] | null;
  lastRadiusNorm:  number;

  /**
   * Frozen orb ladder for the current leg. Captured once, on the first valid
   * standing frame after the leg begins, and held for that whole leg — see
   * _captureLadder(). Recomputing this per frame is what made the orbs track
   * the body and made the acceptance window collapse mid-kick.
   */
  ladder: { cx: number; lowY: number; highY: number; radius: number } | null;
}

// ============================================================
// Factory
// ============================================================
export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {

  function _freshLeg(): PerLegData {
    return { g:0, r:0, peak:-1, orbsBurst:0, attempts:0, missedAttempts:0, cleanLadder:false, side:null, gearClaimed:false };
  }

  const S: State = {
    running: false,
    phase: 'idle',
    greenBusts: 0,
    redBusts: 0,
    hudScore: 0,
    basePoints: 0,
    bonusPoints: 0,
    gearCollected: 0,
    perLeg: [_freshLeg(), _freshLeg()],
    legIndex: 0,
    repBusted: [false, false, false, false],
    repPeak: -1,
    repInProgress: false,
    burstsThisAttempt: 0,
    kickEMA: 0,
    redArmed: true,
    baseShoulderW: 0,
    legStartTime: 0,
    activeAccMs: 0,
    activeElapsedSec: 0,
    switchStartTime: 0,
    switchAudioPlayed: false,
    switchCountdownTick: -1,
    leg2CalibStart: 0,
    leg2HoldStart: 0,
    leg2IsHolding: false,
    leg2RisingPlayed: false,
    leg2SmoothYL: null,
    leg2SmoothYR: null,
    leg2EwmaW: 0,
    gearData: null,
    gearPhaseLeg: 0,
    isPoseLost: false,
    lastPoseTime: 0,
    popEffects: [],
    lastTargets: null,
    lastRadiusNorm: 0.06,
    ladder: null,
  };

  // ============================================================
  // Body scale helpers
  // ============================================================
  function _bodyScale(lm: NormalizedLandmark[]) {
    const ls = lm[LM.L_SH], rs = lm[LM.R_SH];
    const lh = lm[LM.L_HIP], rh = lm[LM.R_HIP];
    const shoulderW   = dist(ls, rs);
    const shoulderMid = midpt(ls, rs);
    const hipMid      = midpt(lh, rh);
    const torso       = dist(shoulderMid, hipMid);
    return { shoulderW, shoulderMid, hipMid, torso, ls, rs };
  }

  /**
   * Ladder geometry only — cx, lowY, highY, radius. Computed once per leg by
   * _captureLadder() and held; see _resolveTargets() for why.
   */
  function _measureLadder(lm: NormalizedLandmark[]): { cx: number; lowY: number; highY: number; radius: number } {
    const sc     = _bodyScale(lm);
    const baseW  = S.baseShoulderW || sc.shoulderW;
    const cx     = sc.shoulderMid.x + baseW * GAME.LADDER_OFFSET_K;

    // Level 2 (Kolthari): thigh height → chest height
    const lk = lm[LM.L_KN], rk = lm[LM.R_KN];
    const kneeVis = !!(lk && rk && (lk.visibility ?? 0) >= 0.2 && (rk.visibility ?? 0) >= 0.2);
    let lowY: number;
    if (kneeVis) {
      const kneeY = midpt(lk, rk).y;
      lowY = (kneeY + sc.hipMid.y) / 2;              // bottom orb ≈ thigh (midway knee–hip)
    } else {
      // Knees not visible — fall back to a hip-relative estimate rather than skip the frame.
      lowY = sc.hipMid.y + 0.28 * sc.torso;
    }
    const highY = (sc.shoulderMid.y + sc.hipMid.y) / 2; // top orb ≈ chest (midway shoulder–hip)

    // Gap guarantee — clamp radius so adjacent orbs never overlap.
    const spacing = Math.abs((lowY + (highY - lowY) / 3) - lowY);
    const radius  = Math.max(0.035, Math.min(sc.shoulderW * GAME.BALL_RADIUS_K, spacing / 2.2));

    return { cx, lowY, highY, radius };
  }

  /**
   * Freeze the ladder for the current leg. Called on the first frame of a leg
   * where the pose is valid and both feet are down — i.e. a genuine standing
   * reference pose, not a frame captured mid-kick.
   */
  function _captureLadder(lm: NormalizedLandmark[]): void {
    S.ladder = _measureLadder(lm);
  }

  /**
   * Per-frame targets. The orb ladder comes from the FROZEN snapshot
   * (S.ladder) so the balls stay put in the arena and the hit window can't
   * collapse while the player is mid-kick. Only the posture-dependent parts
   * — body scale, standing side, and the lean/red zone — are recomputed live.
   */
  function _resolveTargets(lm: NormalizedLandmark[]) {
    const sc = _bodyScale(lm);
    const L  = S.ladder ?? _measureLadder(lm);   // fallback: never render an empty ladder

    // Four evenly spaced orbs. Screen Y is inverted: smaller y = higher on screen,
    // so highY < lowY and tier 0 (bottom/thigh) sits at lowY, tier 3 (top/chest) at highY.
    const orbs: OrbTarget[] = [0, 1, 2, 3].map(i => ({
      x: L.cx,
      y: L.lowY + (L.highY - L.lowY) * (i / 3),
      tier: i,
    }));

    // Red lean zone: standing-leg side at head height — stays live so a
    // shifting stance is never hidden behind a frozen zone.
    const baseW        = S.baseShoulderW || sc.shoulderW;
    const noseY = lm[LM.NOSE].y;
    const la = lm[LM.L_ANK], ra = lm[LM.R_ANK];
    const standingLeft = la.y >= ra.y;
    const sideSign     = standingLeft ? +1 : -1;
    const redZone      = { x: sc.hipMid.x + sideSign * baseW * 1.5, y: noseY };

    return { orbs, redZone, radius: L.radius, sc, standingLeft };
  }

  // Shared kick-reach computation — used identically for orb busting and the gear hit test.
  function _computeKickReach(landmarks: NormalizedLandmark[], sc: ReturnType<typeof _bodyScale>): { reachX: number; reachY: number; kickNorm: number } {
    const la = landmarks[LM.L_ANK], ra = landmarks[LM.R_ANK];
    const kickAnkle  = la.y < ra.y ? la : ra;
    const standAnkle = la.y < ra.y ? ra : la;
    const kickFoot   = la.y < ra.y ? landmarks[LM.L_FOOT] : landmarks[LM.R_FOOT];

    const legLen   = Math.max(0.05, dist(sc.hipMid, { x: standAnkle.x, y: standAnkle.y }));
    const kickNorm = clamp((standAnkle.y - kickAnkle.y) / legLen, 0, 1.3);
    S.kickEMA = ema(kickNorm, S.kickEMA, EMA_ALPHA);

    const footOk  = kickFoot && (kickFoot.visibility ?? 0) >= 0.2;
    const reachPt = (footOk && kickFoot.y < kickAnkle.y) ? kickFoot : kickAnkle;
    return { reachX: reachPt.x, reachY: reachPt.y, kickNorm: S.kickEMA };
  }

  // ============================================================
  // HUD update
  // ============================================================
  function _updateHUD(now: number = performance.now()): void {
    const leg = S.legIndex;
    let legRemainMs = 0;
    if (S.phase === 'leg1_play' || S.phase === 'leg2_play') {
      legRemainMs = Math.max(0, LEG_DURATION_MS - (now - S.legStartTime));
    }
    callbacks.onHUDUpdate({
      hudScore:    S.hudScore,
      legLabel:    'Leg ' + (leg + 1),
      orbsBurst:   S.perLeg[leg].orbsBurst,
      orbsTotal:   ORBS_PER_LEG,
      greenBusts:  S.greenBusts,
      redBusts:    S.redBusts,
      gear:        S.gearCollected,
      legRemainMs,
    });
  }

  // ============================================================
  // Pop effects
  // ============================================================
  function _renderPops(ctx: CanvasRenderingContext2D, now: number): void {
    const POP_DURATION = 600;
    const alive: PopEffect[] = [];
    for (const pop of S.popEffects) {
      const age      = now - pop.startTime;
      if (age >= POP_DURATION) continue;
      const progress = age / POP_DURATION;
      drawBallPop(ctx, pop.x, pop.y, progress, pop.color);
      drawScoreLabel(ctx, pop.x, pop.y, progress, pop.label, pop.color);
      alive.push(pop);
    }
    S.popEffects = alive;
  }

  // ============================================================
  // Register green/red
  // ============================================================
  function _registerGreen(tier: number, px: number, py: number, now: number, side: 'L' | 'R'): void {
    const leg = S.legIndex;
    S.greenBusts++;
    S.perLeg[leg].g++;
    S.perLeg[leg].orbsBurst++;
    S.burstsThisAttempt++;
    S.basePoints += TIERS[tier].pts;
    S.hudScore   += TIERS[tier].pts;
    if (S.perLeg[leg].side === null) S.perLeg[leg].side = side;
    S.popEffects.push({ x: px, y: py, startTime: now, color: '#22C55E', label: '+' + TIERS[tier].pts });
    playGreen(tier);
  }

  function _registerRed(px: number, py: number, now: number): void {
    const leg = S.legIndex;
    S.redBusts++;
    S.perLeg[leg].r++;
    S.hudScore = Math.max(0, S.hudScore - 5);
    S.popEffects.push({ x: px, y: py, startTime: now, color: '#FF4D6A', label: 'LEAN!' });
    playRed();
    speak('Trunk upright — keep your torso straight!');
  }

  // ============================================================
  // Switch prompt phase
  // ============================================================
  function _transitionToSwitchPrompt(now: number): void {
    S.phase               = 'switch_prompt';
    S.switchStartTime     = now;
    S.switchAudioPlayed   = false;
    S.switchCountdownTick = -1;
    callbacks.onPhaseChange('switch_prompt');
  }

  function _handleSwitchPrompt(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    ctx.clearRect(0, 0, w, h);
    if (landmarks) drawSkeleton(landmarks, ctx, w, h);

    const elapsed   = now - S.switchStartTime;
    const remaining = Math.max(0, SWITCH_PROMPT_MS - elapsed);
    const secsLeft  = Math.ceil(remaining / 1000);

    if (!S.switchAudioPlayed) {
      S.switchAudioPlayed = true;
      playLegSwitch();
      speak('Great! Switch legs — stand with both feet down, then kick with the other leg.', 'high');
    }

    if (secsLeft <= 3 && secsLeft !== S.switchCountdownTick && secsLeft > 0) {
      S.switchCountdownTick = secsLeft;
      playCountdownTick();
    }

    callbacks.onSwitchCountdown(secsLeft > 0 ? secsLeft : 0);

    if (elapsed >= SWITCH_PROMPT_MS) {
      _transitionToLeg2Calib(now);
    }
  }

  // ============================================================
  // Leg-2 re-calibration (timer paused throughout)
  // ============================================================
  function _transitionToLeg2Calib(now: number): void {
    S.phase            = 'leg2_calib';
    S.leg2CalibStart   = now;
    S.leg2HoldStart    = 0;
    S.leg2IsHolding    = false;
    S.leg2RisingPlayed = false;
    S.leg2SmoothYL     = null;
    S.leg2SmoothYR     = null;
    S.leg2EwmaW        = 0;

    // Reset per-rep state for leg 2
    S.repBusted         = [false, false, false, false];
    S.repPeak           = -1;
    S.repInProgress      = false;
    S.burstsThisAttempt = 0;
    S.kickEMA            = 0;
    S.redArmed            = true;
    S.legIndex            = 1;

    callbacks.onPhaseChange('leg2_calib');
    callbacks.onLeg2CalibUpdate(
      'Stand straight — both feet flat on the floor',
      [
        { label: 'Full body visible', pass: false },
        { label: 'Feet level',        pass: false },
        { label: 'Ready to kick',     pass: false },
      ],
      0,
      '',
    );

    speak("Now stand with both feet flat on the floor, then we'll kick with your other leg.", 'high');
  }

  function _handleLeg2Calib(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    ctx.clearRect(0, 0, w, h);
    drawStandingGhost(ctx, w, h);
    if (landmarks) drawSkeleton(landmarks, ctx, w, h);

    const elapsed   = now - S.leg2CalibStart;
    const timerText = (elapsed / 1000).toFixed(0) + 's / 25s';

    if (elapsed > LEG2_TIMEOUT_MS) {
      _startLeg2Play(now);
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back into frame');
      callbacks.onLeg2CalibUpdate(
        'Step back into frame',
        [
          { label: 'Full body visible', pass: false },
          { label: 'Feet level',        pass: false },
          { label: 'Ready to kick',     pass: false },
        ],
        0,
        timerText,
      );
      S.leg2HoldStart = 0;
      S.leg2IsHolding = false;
      return;
    }

    const la = landmarks[LM.L_ANK], ra = landmarks[LM.R_ANK];
    const ls = landmarks[LM.L_SH],  rs = landmarks[LM.R_SH];
    const lh = landmarks[LM.L_HIP], rh = landmarks[LM.R_HIP];

    const coreVis   = !!(ls && rs && lh && rh &&
      (ls.visibility ?? 0) >= LEG2_MIN_VIS && (rs.visibility ?? 0) >= LEG2_MIN_VIS);
    const feetLevel = !!(la && ra && Math.abs(la.y - ra.y) < LEG2_MAX_FEET_GAP);

    let torso = 0;
    if (ls && rs && lh && rh) {
      torso = Math.abs(((ls.y + rs.y) / 2) - ((lh.y + rh.y) / 2));
    }
    const distOk = torso >= (S.leg2IsHolding ? LEG2_MIN_TORSO * 0.85 : LEG2_MIN_TORSO);

    const allPassed = coreVis && feetLevel && distOk;

    // Update shoulder width EMA
    if (ls && rs) {
      const sw = Math.abs(rs.x - ls.x);
      S.leg2EwmaW = S.leg2EwmaW === 0 ? sw : 0.1 * sw + 0.9 * S.leg2EwmaW;
    }

    let msg: string;
    if (!coreVis)       msg = 'Upper body must be visible';
    else if (!feetLevel) msg = 'Keep both feet flat on the floor';
    else if (!distOk)    msg = 'Step back a little';
    else                  msg = 'Hold still — ready for leg 2!';

    drawCalibrationInstruction(ctx, w, h, msg);

    const checklist: CheckItem[] = [
      { label: 'Full body visible', pass: !!coreVis },
      { label: 'Feet level',        pass: !!feetLevel },
      { label: 'Ready to kick',     pass: allPassed },
    ];

    if (allPassed) {
      if (!S.leg2IsHolding) {
        S.leg2HoldStart    = now;
        S.leg2IsHolding    = true;
        S.leg2RisingPlayed = false;
      }
      if (!S.leg2RisingPlayed) {
        playRisingTone(LEG2_CONFIRM_MS);
        S.leg2RisingPlayed = true;
      }
      const held     = now - S.leg2HoldStart;
      const fraction = Math.min(1, held / LEG2_CONFIRM_MS);
      callbacks.onLeg2CalibUpdate(msg, checklist, fraction, timerText);

      if (held >= LEG2_CONFIRM_MS) {
        // Update baseShoulderW from leg-2 calib if available
        if (S.leg2EwmaW > 0.03) S.baseShoulderW = S.leg2EwmaW;
        playCalibrationBeep();
        _startLeg2Play(now);
      }
    } else {
      S.leg2HoldStart    = 0;
      S.leg2IsHolding    = false;
      S.leg2RisingPlayed = false;
      callbacks.onLeg2CalibUpdate(msg, checklist, 0, timerText);
    }
  }

  function _startLeg2Play(now: number): void {
    S.phase        = 'leg2_play';
    S.legStartTime = now;
    callbacks.onPhaseChange('leg2_play');
    _updateHUD(now);
    speak('Leg 2 — go! Kick your other leg up through the orbs!', 'high');
  }

  // ============================================================
  // Play phase (shared for both legs)
  // ============================================================
  function _handlePlay(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    const leg = S.legIndex;
    let T: ReturnType<typeof _resolveTargets> | null = null;
    let legEnding = false;
    let debugLines: string[] | null = null;

    if (landmarks && !S.isPoseLost) {
      const ls = landmarks[LM.L_SH], rs = landmarks[LM.R_SH];
      const lh = landmarks[LM.L_HIP], rh = landmarks[LM.R_HIP];
      const la = landmarks[LM.L_ANK], ra = landmarks[LM.R_ANK];

      if (ls && rs && lh && rh && la && ra &&
          (ls.visibility ?? 0) >= 0.2 && (rs.visibility ?? 0) >= 0.2 &&
          (la.visibility ?? 0) >= 0.2 && (ra.visibility ?? 0) >= 0.2) {

        // Freeze the ladder once per leg, from a standing frame only.
        if (!S.ladder) {
          const la0 = landmarks[LM.L_ANK], ra0 = landmarks[LM.R_ANK];
          const feetLevel = Math.abs(la0.y - ra0.y) < 0.08;
          if (feetLevel) _captureLadder(landmarks);
        }

        T = _resolveTargets(landmarks);
        S.lastTargets    = T.orbs;   // for gauge display + gear anchor
        S.lastRadiusNorm = T.radius;

        const rNorm  = T.radius;
        const reach  = _computeKickReach(landmarks, T.sc);

        // --- Orb busting (height-threshold: bust every orb the foot has risen to/above,
        //     while the foot is roughly in front of the body. Robust to side-offset kicks,
        //     fast motion, and frame skips — and measures true hip-flexion ROM.) ---
        if (reach.kickNorm > GAME.FOOT_DOWN_NORM) {
          S.repInProgress = true;

          const X_WINDOW = rNorm * 2.8;              // generous: a roughly-centred front kick counts
          const Y_TOL    = rNorm * 0.5;              // small tolerance so the foot needn't pass orb centre
          const kickSide: 'L' | 'R' = T.standingLeft ? 'R' : 'L';

          for (const orb of T.orbs) {
            if (S.repBusted[orb.tier]) continue;
            const reachedHeight = reach.reachY <= orb.y + Y_TOL;            // foot rose to/above this orb
            const inFront       = Math.abs(reach.reachX - orb.x) < X_WINDOW; // foot roughly in front of body
            if (reachedHeight && inFront) {
              S.repBusted[orb.tier] = true;
              S.repPeak = Math.max(S.repPeak, orb.tier);
              _registerGreen(orb.tier, orb.x * w, orb.y * h, now, kickSide);
            }
          }

          if (DEBUG_LADDER) {
            debugLines = [
              `kickEMA=${reach.kickNorm.toFixed(3)}`,
              `reachY=${reach.reachY.toFixed(3)}`,
              ...T.orbs.map((o, i) => `orb[${i}].y=${o.y.toFixed(3)} dx=${Math.abs(reach.reachX - o.x).toFixed(3)}`),
              `X_WINDOW=${X_WINDOW.toFixed(3)}`,
            ];
          }

          if (S.perLeg[leg].orbsBurst >= ORBS_PER_LEG) legEnding = true;
        } else if (S.repInProgress) {
          // Foot returned down — one attempt complete
          if (S.repPeak >= 0) {
            S.perLeg[leg].peak = Math.max(S.perLeg[leg].peak, S.repPeak);
          }
          S.repPeak       = -1;
          S.repInProgress = false;

          S.perLeg[leg].attempts++;
          if (S.burstsThisAttempt === 0) S.perLeg[leg].missedAttempts++;
          S.burstsThisAttempt = 0;

          playRepComplete();
        }

        // --- Red lean penalty ---
        const lean      = Math.abs(T.sc.shoulderMid.x - T.sc.hipMid.x) / Math.max(T.sc.torso, 0.05);
        const headInRed = dist(landmarks[LM.NOSE], T.redZone) < rNorm * 1.3;

        if (S.kickEMA > 0.25 && (lean > GAME.LEAN_THRESHOLD || headInRed) && S.redArmed) {
          S.redArmed = false;
          _registerRed(T.redZone.x * w, T.redZone.y * h, now);
        }
        if (lean < GAME.LEAN_THRESHOLD * 0.7 && !headInRed) {
          S.redArmed = true;
        }
      }
    }

    if (!legEnding && (now - S.legStartTime) >= LEG_DURATION_MS) legEnding = true;

    // --- Render ---
    ctx.clearRect(0, 0, w, h);
    drawKalariTint(ctx, w, h);

    if (landmarks) drawSkeleton(landmarks, ctx, w, h);

    if (T) {
      // Orb ladder — draw from bottom (thigh) to top (chest) so higher orbs render on top
      for (const orb of T.orbs) {
        drawOrb(ctx, orb.x * w, orb.y * h, T.radius * w, S.repBusted[orb.tier], orb.tier, 'wood');
      }
      // Red lean zone
      drawRedZone(ctx, T.redZone.x * w, T.redZone.y * h, T.radius * w);
      drawRedZoneLabel(ctx, T.redZone.x * w, T.redZone.y * h, w);
      // Kick gauge
      drawKickGauge(ctx, w, h, S.kickEMA / 1.3, TIERS, T.orbs);
    }

    // Pop effects
    _renderPops(ctx, now);
    _updateHUD(now);

    if (DEBUG_LADDER && debugLines) {
      ctx.save();
      ctx.font = '14px monospace';
      ctx.fillStyle = '#0F0';
      debugLines.forEach((line, i) => ctx.fillText(line, 10, 20 + i * 16));
      ctx.restore();
    }

    if (legEnding) _endLeg(now);
  }

  // ============================================================
  // Leg completion — single path for timer-expiry and all-four-burst
  // ============================================================
  function _endLeg(now: number): void {
    const leg = S.legIndex;
    S.activeAccMs += now - S.legStartTime;
    S.ladder = null;

    S.perLeg[leg].cleanLadder = (S.perLeg[leg].orbsBurst === ORBS_PER_LEG) && (S.perLeg[leg].missedAttempts === 0);

    _updateHUD(now);

    if (S.perLeg[leg].cleanLadder) {
      _startAyudhashala(now, leg);
    } else {
      _afterLegResolved(leg, now);
    }
  }

  function _afterLegResolved(leg: number, now: number): void {
    if (leg === 0) {
      _transitionToSwitchPrompt(now);
    } else {
      S.phase = 'complete';
      callbacks.onPhaseChange('complete');
    }
  }

  // ============================================================
  // The Ayudhashala — clean-ladder bonus: one titanium cuirass drop at chest height
  // ============================================================
  function _startAyudhashala(now: number, leg: number): void {
    S.phase        = 'ayudhashala';
    S.gearPhaseLeg = leg;
    callbacks.onPhaseChange('ayudhashala');

    playAyudhashalaBell();
    speak('The Ayudhashala opens — claim your cuirass!', 'high');

    // Drops to chest height — the SAME anchor as the top orb (tier 3), not the bottom.
    const topOrb = S.lastTargets ? S.lastTargets[3] : null;
    S.gearData = {
      x: topOrb ? topOrb.x : 0.5,
      y: topOrb ? topOrb.y : 0.35,
      spawnT: now,
      settleMs: GEAR_SETTLE_MS,
      windowMs: GEAR_WINDOW_MS,
      claimed: false,
      resolved: false,
    };
  }

  function _handleAyudhashala(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    const gear = S.gearData;
    if (!gear) { _afterLegResolved(S.gearPhaseLeg, now); return; }

    const elapsed = now - gear.spawnT;
    const descend = Math.min(1, elapsed / gear.settleMs);
    const settled = elapsed >= gear.settleMs;
    const expired = settled && (elapsed - gear.settleMs) >= gear.windowMs;

    let T: ReturnType<typeof _resolveTargets> | null = null;

    if (landmarks && !S.isPoseLost && !gear.resolved) {
      const ls = landmarks[LM.L_SH], rs = landmarks[LM.R_SH];
      const lh = landmarks[LM.L_HIP], rh = landmarks[LM.R_HIP];
      const la = landmarks[LM.L_ANK], ra = landmarks[LM.R_ANK];

      if (ls && rs && lh && rh && la && ra &&
          (ls.visibility ?? 0) >= 0.2 && (rs.visibility ?? 0) >= 0.2 &&
          (la.visibility ?? 0) >= 0.2 && (ra.visibility ?? 0) >= 0.2) {
        T = _resolveTargets(landmarks);
        S.lastRadiusNorm = T.radius;

        if (settled && !expired) {
          // Same height-threshold hit test used for orbs — reused exactly, not reinvented.
          const reach    = _computeKickReach(landmarks, T.sc);
          const rNorm    = T.radius;
          const X_WINDOW = rNorm * 2.8;
          const Y_TOL    = rNorm * 0.5;
          const reachedHeight = reach.reachY <= gear.y + Y_TOL;
          const inFront       = Math.abs(reach.reachX - gear.x) < X_WINDOW;

          if (reachedHeight && inFront) {
            gear.claimed  = true;
            gear.resolved = true;
            S.gearCollected++;
            S.bonusPoints += GEAR_POINTS;
            S.perLeg[S.gearPhaseLeg].gearClaimed = true;
            S.popEffects.push({ x: gear.x * w, y: gear.y * h, startTime: now, color: '#CBD5E1', label: '+' + GEAR_POINTS + ' ' + GEAR_LABEL });
            playGreen(3);
            speak('Cuirass claimed!');
          }
        }
      }
    }

    // --- Render ---
    const doorOpenFrac = Math.min(1, elapsed / DOOR_OPEN_MS);

    ctx.clearRect(0, 0, w, h);
    drawKalariTint(ctx, w, h);
    drawArmouryDoors(ctx, w, h, doorOpenFrac);
    if (landmarks) drawSkeleton(landmarks, ctx, w, h);
    drawGearDrop(ctx, gear.x * w, gear.y * h, S.lastRadiusNorm * w, descend, (gear.y - 0.18) * h);
    if (!settled) drawAyudhashalaBanner(ctx, w, h);
    _renderPops(ctx, now);
    _updateHUD(now);

    if (expired && !gear.resolved) gear.resolved = true;   // withdraws silently — no penalty

    if (gear.resolved) {
      S.gearData = null;
      _afterLegResolved(S.gearPhaseLeg, now);
    }
  }

  // ============================================================
  // Per-frame callback
  // ============================================================
  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!S.running) return;

    const now = performance.now();

    // Pose-lost tracking
    if (landmarks) {
      S.lastPoseTime = now;
      if (S.isPoseLost) {
        S.isPoseLost = false;
        callbacks.onPoseLost(false);
      }
    } else {
      if (!S.isPoseLost && (now - S.lastPoseTime) >= POSE_LOST_MS) {
        S.isPoseLost = true;
        callbacks.onPoseLost(true);
      }
    }

    switch (S.phase) {
      case 'leg1_play':    _handlePlay(landmarks, ctx, w, h, now); break;
      case 'switch_prompt': _handleSwitchPrompt(landmarks, ctx, w, h, now); break;
      case 'leg2_calib':   _handleLeg2Calib(landmarks, ctx, w, h, now); break;
      case 'leg2_play':    _handlePlay(landmarks, ctx, w, h, now); break;
      case 'ayudhashala':  _handleAyudhashala(landmarks, ctx, w, h, now); break;
      case 'complete':     _endGame(); break;
      default: break;
    }
  }

  // ============================================================
  // Game end
  // ============================================================
  function _endGame(): void {
    S.running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();

    S.activeElapsedSec = S.activeAccMs / 1000;

    const perfectGame = S.perLeg[0].orbsBurst === ORBS_PER_LEG && S.perLeg[1].orbsBurst === ORBS_PER_LEG;
    if (perfectGame) S.bonusPoints += PERFECT_GAME_BONUS;

    const rawData: RawGameData = {
      testId:         'FA7',
      greenBusts:     S.greenBusts,
      redBusts:       S.redBusts,
      leg1Green:      S.perLeg[0].g,
      leg1Red:        S.perLeg[0].r,
      leg1PeakTier:   S.perLeg[0].peak,
      leg2Green:      S.perLeg[1].g,
      leg2Red:        S.perLeg[1].r,
      leg2PeakTier:   S.perLeg[1].peak,
      asymmetryTiers: Math.abs(S.perLeg[0].peak - S.perLeg[1].peak),
      elapsed:        S.activeElapsedSec,
      basePoints:         S.basePoints,
      bonusPoints:        S.bonusPoints,
      gearCollected:      S.gearCollected,
      leg1CleanLadder:    S.perLeg[0].cleanLadder,
      leg2CleanLadder:    S.perLeg[1].cleanLadder,
      leg1Side:           S.perLeg[0].side,
      leg2Side:           S.perLeg[1].side,
      leg1MissedAttempts: S.perLeg[0].missedAttempts,
      leg2MissedAttempts: S.perLeg[1].missedAttempts,
      perfectGame,
      orbsTotal:          TOTAL_ORBS,
      baseCeiling:        BASE_CEILING,
      bonusCeiling:       BONUS_CEILING,
    };

    speak('Well done! Your results are ready.');
    callbacks.onComplete(rawData);
  }

  // ============================================================
  // Public API
  // ============================================================
  return {
    start(calData: CalibrationData): void {
      S.baseShoulderW = calData.baseShoulderW || 0.10;

      S.running    = true;
      S.phase      = 'leg1_play';
      S.legIndex   = 0;
      S.legStartTime = performance.now();
      S.activeAccMs  = 0;

      S.greenBusts   = S.redBusts = S.hudScore = 0;
      S.basePoints   = 0;
      S.bonusPoints  = 0;
      S.gearCollected = 0;
      S.gearData      = null;
      S.gearPhaseLeg  = 0;
      S.perLeg        = [_freshLeg(), _freshLeg()];

      S.repBusted         = [false, false, false, false];
      S.repPeak           = -1;
      S.repInProgress      = false;
      S.burstsThisAttempt = 0;
      S.kickEMA            = 0;
      S.redArmed             = true;

      S.switchAudioPlayed   = false;
      S.switchCountdownTick = -1;
      S.leg2CalibStart      = 0;
      S.leg2HoldStart       = 0;
      S.leg2IsHolding       = false;
      S.leg2RisingPlayed    = false;
      S.leg2SmoothYL        = null;
      S.leg2SmoothYR        = null;
      S.leg2EwmaW           = 0;

      S.isPoseLost   = false;
      S.lastPoseTime = performance.now();
      S.popEffects   = [];
      S.lastTargets  = null;
      S.lastRadiusNorm = 0.06;
      S.ladder       = null;
      S.activeElapsedSec = 0;

      callbacks.onPhaseChange('leg1_play');
      _updateHUD();
      speak('Go! Kick your leg up to burst the orbs. Keep your trunk upright!', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      S.running = false;
      callbacks.stopDetectionLoop();
    },
  };
}
