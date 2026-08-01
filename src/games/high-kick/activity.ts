// activity.ts — FA7 High Front Kick game engine · Level 3 (Angathari)
// Factory pattern — no DOM coupling, all UI updates via callbacks.
//
// Phase machine: leg1_play → switch_prompt → leg2_calib → leg2_play → [ayudhashala] → [armoury_rush] → complete
//
// Clinical channels:
//   greenBusts (X-axis, ceiling 8): orb busts count; higher kick = more orbs = higher X
//   redBusts   (Y-axis):            lean penalties; fewer = better Y
//
// Policy: CSS scaleX(-1) on canvas; draw landmark raw coords (lm.x * w, lm.y * h). No JS flip.

import type { NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback, PopEffect, PerLegData, GearDrop, RushPiece } from './types';
import type { CheckItem } from './types';
import {
  drawSkeleton, drawOrb, drawRedZone, drawRedZoneLabel,
  drawBallPop, drawScoreLabel, drawCalibrationInstruction,
  drawStandingGhost, drawKickGauge,
  drawKalariTint, drawLampFlare, drawGearDrop, drawRushPiece, drawAyudhashalaBanner,
  drawArmouryDoors,
  type OrbTarget,
} from './ui';
import {
  playGreen, playRed, playRepComplete,
  playLegSwitch, playCompleteChime, playCalibrationBeep,
  playRisingTone, playCountdownTick, speak, cancelAllSpeech,
  playAyudhashalaBell, playWarHorn,
} from './audio';

// ============================================================
// Constants (from spec Part A1 — use verbatim)
// ============================================================
const LM = {
  NOSE:0, L_SH:11, R_SH:12, L_EL:13, R_EL:14, L_WR:15, R_WR:16,
  L_HIP:23, R_HIP:24, L_KN:25, R_KN:26, L_ANK:27, R_ANK:28, L_FOOT:31, R_FOOT:32
};

// Level 3 (Angathari): belly height → forehead height. 5/10/20/25 per leg = 60 → 120 total.
const TIERS = [
  { key:'belly',    pts: 5, label:'Belly'    },
  { key:'chest',    pts:10, label:'Chest'    },
  { key:'shoulder', pts:20, label:'Shoulder' },
  { key:'forehead', pts:25, label:'Forehead' },
];

const GAME = {
  LEGS:            2,
  BALL_RADIUS_K:   0.55,
  LADDER_OFFSET_K: 0.0,
  FOOT_DOWN_NORM:  0.12,
  LEAN_THRESHOLD:  0.55,
};

// Time-boxed leg + mission-layer constants (§2.9)
const LEG_DURATION_MS    = 10000;
const ORBS_PER_LEG       = 4;
const TOTAL_ORBS         = 8;    // 4 per leg × 2 legs
const GEAR_WINDOW_MS     = 3000;
const GEAR_POINTS        = 5;
const GEAR_LABEL         = 'Titanium Helm';
const RUSH_WINDOW_MS     = 15000;
const RUSH_PIECE_COUNT   = 10;
const RUSH_PIECE_INTERVAL = 1500;    // 10 × 1500 = 15000 exactly
const RUSH_PIECE_POINTS  = 10;
const RUSH_X_OFFSET_K    = 0.9;      // × baseShoulderW, left/right of centre-line
                                     // SAFETY-RELEVANT — hard ceiling, do not raise (§5 rule 4)
const PERFECT_GAME_BONUS = 30;
const GEAR_DROP_SETTLE_MS = 400;
const BANNER_HOLD_MS      = 2500;
const LAMP_FLARE_RAMP_MS  = 800;
const DOOR_OPEN_MS        = 400;   // Ayudhashala doors sliding open — matches the rope descent
const DOOR_FLY_MS         = 250;   // Armoury Rush — doors flying fully back, faster than the helm drop
const RUSH_DOOR_SCALE     = 1.25;  // widen leaf travel during the rush so the opening reads fuller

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
function freshPerLeg(): PerLegData {
  return { g:0, r:0, peak:-1, orbsBurst:0, attempts:0, missedAttempts:0, cleanLadder:false, side:null, gearClaimed:false };
}

// ============================================================
// Callback interfaces
// ============================================================
export type GamePhase = 'idle' | 'leg1_play' | 'switch_prompt' | 'leg2_calib' | 'leg2_play' | 'ayudhashala' | 'armoury_rush' | 'complete';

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
  perLeg:     [PerLegData, PerLegData];
  legIndex:   number;

  // Mission-layer accumulators
  basePoints:          number;
  bonusPoints:         number;
  gearCollected:       number;
  helmsClaimed:        number;
  rushUnlocked:        boolean;
  rushPiecesPresented: number;
  rushPiecesSmashed:   number;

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

  // Timer (active time only — excludes switch + calib + gear/rush pauses)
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

  // Ayudhashala (helm drop)
  gearDrop:      GearDrop | null;
  gearAudioPlayed: boolean;
  gearBannerStart: number;
  gearNextPhase: GamePhase | null;

  // Armoury Rush
  rushStart:        number;
  rushPieces:       RushPiece[];
  rushCurrentIndex: number;
  rushAudioPlayed:  boolean;
  rushBannerStart:  number;
  rushCx:           number;
  rushHighY:        number;
  rushBaseShoulderW: number;

  // Pose lost
  isPoseLost:   boolean;
  lastPoseTime: number;

  // Pop effects
  popEffects: PopEffect[];

  // Last computed targets (for gauge display) and last-seen pose (for gear/rush anchoring)
  lastTargets:       OrbTarget[] | null;
  lastLandmarks:     NormalizedLandmark[] | null;
  lastStandingLeft:  boolean;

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

  const S: State = {
    running: false,
    phase: 'idle',
    greenBusts: 0,
    redBusts: 0,
    hudScore: 0,
    perLeg: [freshPerLeg(), freshPerLeg()],
    legIndex: 0,
    basePoints: 0,
    bonusPoints: 0,
    gearCollected: 0,
    helmsClaimed: 0,
    rushUnlocked: false,
    rushPiecesPresented: 0,
    rushPiecesSmashed: 0,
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
    gearDrop: null,
    gearAudioPlayed: false,
    gearBannerStart: 0,
    gearNextPhase: null,
    rushStart: 0,
    rushPieces: [],
    rushCurrentIndex: -1,
    rushAudioPlayed: false,
    rushBannerStart: 0,
    rushCx: 0,
    rushHighY: 0,
    rushBaseShoulderW: 0,
    isPoseLost: false,
    lastPoseTime: 0,
    popEffects: [],
    lastTargets: null,
    lastLandmarks: null,
    lastStandingLeft: false,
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
    const cx     = sc.hipMid.x + baseW * GAME.LADDER_OFFSET_K;

    // Level 3 (Angathari): belly height → forehead height
    const lowY   = sc.hipMid.y - 0.20 * sc.torso;   // bottom orb — belly (just above the hip line)
    const highY  = lm[LM.NOSE].y - 0.12 * sc.torso; // top orb — forehead (just above the nose)

    // Gap guarantee — clamp radius so adjacent orbs never overlap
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

    // Four evenly spaced orbs. smaller y = higher on screen, so highY < lowY.
    const orbs: OrbTarget[] = [0, 1, 2, 3].map(i => ({
      x: L.cx,
      y: L.lowY + (L.highY - L.lowY) * (i / 3),
      tier: i,
    }));

    // Red lean zone: standing-leg side at head height — stays live so a
    // shifting stance is never hidden behind a frozen zone.
    const baseW        = S.baseShoulderW || sc.shoulderW;
    const la = lm[LM.L_ANK], ra = lm[LM.R_ANK];
    const standingLeft = la.y >= ra.y;
    const sideSign     = standingLeft ? +1 : -1;
    const redZone      = { x: sc.hipMid.x + sideSign * baseW * 1.5, y: L.highY };

    return { orbs, redZone, radius: L.radius, sc, standingLeft, lowY: L.lowY, highY: L.highY };
  }

  // ============================================================
  // HUD update
  // ============================================================
  function _updateHUD(): void {
    const leg = S.legIndex;
    const now = performance.now();

    let legRemainMs = 0;
    if (S.phase === 'leg1_play' || S.phase === 'leg2_play') {
      legRemainMs = Math.max(0, LEG_DURATION_MS - (now - S.legStartTime));
    }

    let rushRemainMs = 0;
    if (S.phase === 'armoury_rush') {
      rushRemainMs = Math.max(0, RUSH_WINDOW_MS - (now - S.rushStart));
    }

    callbacks.onHUDUpdate({
      hudScore:     S.hudScore,
      legLabel:     'Leg ' + (leg + 1),
      orbsBurst:    S.perLeg[leg]?.orbsBurst ?? 0,
      orbsTotal:    ORBS_PER_LEG,
      greenBusts:   S.greenBusts,
      redBusts:     S.redBusts,
      gear:         S.gearCollected,
      legRemainMs,
      rushActive:   S.phase === 'armoury_rush',
      rushRemainMs,
      rushSmashed:  S.rushPiecesSmashed,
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
  function _registerGreen(tier: number, px: number, py: number, now: number): void {
    const leg = S.legIndex;
    S.greenBusts++;
    S.perLeg[leg].g++;
    S.perLeg[leg].orbsBurst++;
    S.basePoints += TIERS[tier].pts;
    S.hudScore += TIERS[tier].pts;
    S.burstsThisAttempt++;
    S.popEffects.push({ x: px, y: py, startTime: now, color: '#22C55E', label: '+' + TIERS[tier].pts });
    playGreen(tier);

    // Record kicking side once per leg, at the first orb burst of that leg
    if (S.perLeg[leg].side === null && S.lastTargets) {
      // standingLeft computed in _resolveTargets; kicking side is the opposite
      S.perLeg[leg].side = S.lastStandingLeft ? 'R' : 'L';
    }
  }

  // redBusts is the clinical Y-axis and must never be damaged by the Armoury Rush bonus round;
  // the lean cue and hudScore deduction still fire everywhere — only the redBusts counter is guarded (§5 rule 3).
  function _registerRed(px: number, py: number, now: number): void {
    const leg = S.legIndex;
    if (S.phase !== 'armoury_rush') { S.redBusts++; }
    S.perLeg[leg].r++;
    S.hudScore = Math.max(0, S.hudScore - 5);
    S.popEffects.push({ x: px, y: py, startTime: now, color: '#FF4D6A', label: 'LEAN!' });
    playRed();
    speak('Trunk upright — keep your torso straight!');
  }

  // ============================================================
  // Attempt tracking (down-transition of the kick cycle)
  // ============================================================
  function _completeAttempt(): void {
    const leg = S.legIndex;
    S.perLeg[leg].attempts++;
    if (S.burstsThisAttempt === 0) {
      S.perLeg[leg].missedAttempts++;
    }
    S.burstsThisAttempt = 0;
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
    S.kickEMA           = 0;
    S.redArmed          = true;
    S.legIndex          = 1;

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
    _updateHUD();
    speak('Leg 2 — go! Kick your other leg up through the orbs!', 'high');
  }

  // ============================================================
  // Leg completion — single path for timer-expiry and all-orbs-burst (§2.2)
  // ============================================================
  function _endLeg(now: number): void {
    const leg = S.legIndex;
    S.activeAccMs += now - S.legStartTime;
    S.ladder = null;

    S.perLeg[leg].cleanLadder =
      S.perLeg[leg].orbsBurst === ORBS_PER_LEG && S.perLeg[leg].missedAttempts === 0;

    if (leg === 0) {
      if (S.perLeg[0].cleanLadder) {
        _startAyudhashala(now, 'switch_prompt');
      } else {
        _transitionToSwitchPrompt(now);
      }
    } else {
      if (S.perLeg[1].cleanLadder) {
        const bothClean = S.perLeg[0].cleanLadder; // leg 2 is already known clean here
        _startAyudhashala(now, bothClean ? 'armoury_rush' : 'complete');
      } else {
        _finishToComplete();
      }
    }
  }

  // ============================================================
  // Ayudhashala helm drop (§2.6)
  // ============================================================
  function _startAyudhashala(now: number, nextPhase: GamePhase): void {
    S.phase          = 'ayudhashala';
    S.gearAudioPlayed = false;
    S.gearBannerStart = now;
    S.gearNextPhase   = nextPhase;

    const T = S.lastLandmarks ? _resolveTargets(S.lastLandmarks) : null;
    S.gearDrop = {
      x: T ? T.orbs[3].x : 0.5,
      y: T ? T.highY : 0.3,
      spawnT: now,
      settleMs: GEAR_DROP_SETTLE_MS,
      windowMs: GEAR_WINDOW_MS,
      claimed: false,
      resolved: false,
    };

    callbacks.onPhaseChange('ayudhashala');
  }

  function _handleAyudhashala(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    if (!S.gearAudioPlayed) {
      S.gearAudioPlayed = true;
      playAyudhashalaBell();
      speak('The Ayudhashala opens — claim your helm!', 'high');
    }

    let T: ReturnType<typeof _resolveTargets> | null = null;
    if (landmarks) {
      S.lastLandmarks = landmarks;
      T = _resolveTargets(landmarks);
    }

    const gear = S.gearDrop!;
    const settled = now - gear.spawnT >= gear.settleMs;

    if (!gear.resolved && settled && landmarks && T) {
      const la = landmarks[LM.L_ANK], ra = landmarks[LM.R_ANK];
      const kickAnkle = la.y < ra.y ? la : ra;
      const standAnkle = la.y < ra.y ? ra : la;
      const kickFoot   = la.y < ra.y ? landmarks[LM.L_FOOT] : landmarks[LM.R_FOOT];
      const legLen  = Math.max(0.05, dist(T.sc.hipMid, { x: standAnkle.x, y: standAnkle.y }));
      const kickNorm = clamp((standAnkle.y - kickAnkle.y) / legLen, 0, 1.3);

      if (kickNorm > GAME.FOOT_DOWN_NORM) {
        const footOk  = kickFoot && (kickFoot.visibility ?? 0) >= 0.2;
        const reachPt = (footOk && kickFoot.y < kickAnkle.y) ? kickFoot : kickAnkle;
        const X_WINDOW = T.radius * 2.8;
        const Y_TOL    = T.radius * 0.5;
        const reachedHeight = reachPt.y <= gear.y + Y_TOL;
        const inFront       = Math.abs(reachPt.x - gear.x) < X_WINDOW;
        if (reachedHeight && inFront) {
          gear.claimed  = true;
          gear.resolved = true;
          S.gearCollected++;
          S.helmsClaimed++;
          S.bonusPoints += GEAR_POINTS;
          S.perLeg[S.legIndex].gearClaimed = true;
          S.popEffects.push({ x: gear.x * w, y: gear.y * h, startTime: now, color: '#E2E8F0', label: GEAR_LABEL + ' +' + GEAR_POINTS });
          speak('Helm claimed!');
        }
      }
    }

    const windowElapsed = now - (gear.spawnT + gear.settleMs);
    if (!gear.resolved && settled && windowElapsed >= gear.windowMs) {
      gear.resolved = true; // expiry — silent, no penalty
    }

    // --- Render ---
    ctx.clearRect(0, 0, w, h);
    drawKalariTint(ctx, w, h);
    const doorOpenFrac = clamp((now - S.gearBannerStart) / DOOR_OPEN_MS, 0, 1);
    drawArmouryDoors(ctx, w, h, doorOpenFrac);
    if (landmarks) drawSkeleton(landmarks, ctx, w, h);

    if (!gear.resolved) {
      const ropeTopY       = gear.y - 0.15;
      const settleProgress = Math.min(1, (now - gear.spawnT) / gear.settleMs);
      const currentY        = ropeTopY + (gear.y - ropeTopY) * settleProgress; // descends into place over settleMs
      const radius = (S.lastTargets?.[0] ? Math.abs((S.lastTargets[1]?.y ?? 0) - S.lastTargets[0].y) / 2.2 : 0.05);
      drawGearDrop(ctx, gear.x * w, currentY * h, Math.max(radius, 0.035) * w, ropeTopY * h, gear.claimed);
    }

    _renderPops(ctx, now);

    const bannerElapsed = now - S.gearBannerStart;
    drawAyudhashalaBanner(ctx, w, h, 'THE AYUDHASHALA OPENS', bannerElapsed / BANNER_HOLD_MS);

    _updateHUD();

    if (gear.resolved && bannerElapsed >= BANNER_HOLD_MS) {
      const next = S.gearNextPhase!;
      S.gearDrop = null;
      if (next === 'switch_prompt') _transitionToSwitchPrompt(now);
      else if (next === 'armoury_rush') _startArmouryRush(now);
      else _finishToComplete();
    }
  }

  // ============================================================
  // Armoury Rush (§2.7)
  // ============================================================
  function _startArmouryRush(now: number): void {
    S.phase           = 'armoury_rush';
    S.rushStart       = now;
    S.rushPieces      = [];
    S.rushCurrentIndex = -1;
    S.rushAudioPlayed = false;
    S.rushBannerStart = now;
    S.rushUnlocked    = true;

    const T = S.lastLandmarks ? _resolveTargets(S.lastLandmarks) : null;
    S.rushCx    = T ? T.orbs[3].x : 0.5;
    S.rushHighY = T ? T.highY : 0.3;
    S.rushBaseShoulderW = S.baseShoulderW || (T ? T.sc.shoulderW : 0.1);

    callbacks.onPhaseChange('armoury_rush');
  }

  function _spawnRushPiece(index: number, now: number): void {
    // Each piece must be smashed before the next descends — the next spawning
    // deterministically expires whatever piece is still active (silent, no penalty).
    for (const p of S.rushPieces) { if (!p.resolved) p.resolved = true; }

    const x = S.rushCx + (index % 2 === 0 ? -1 : 1) * RUSH_X_OFFSET_K * S.rushBaseShoulderW;
    S.rushPieces.push({
      index,
      x,
      y: S.rushHighY,
      spawnT: now,
      windowMs: RUSH_PIECE_INTERVAL,
      smashed: false,
      resolved: false,
    });
    S.rushPiecesPresented++;
    S.rushCurrentIndex = index;
  }

  function _handleArmouryRush(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    if (!S.rushAudioPlayed) {
      S.rushAudioPlayed = true;
      playWarHorn();
      speak('The Ayudhashala is open! Alternate legs — take everything!', 'high');
    }

    const rushElapsed = now - S.rushStart;

    // Schedule pieces
    const dueIndex = Math.min(RUSH_PIECE_COUNT - 1, Math.floor(rushElapsed / RUSH_PIECE_INTERVAL));
    if (dueIndex > S.rushCurrentIndex && dueIndex < RUSH_PIECE_COUNT) {
      _spawnRushPiece(dueIndex, now);
    }

    const active = S.rushPieces.find(p => !p.resolved);

    if (landmarks) {
      const ls = landmarks[LM.L_SH], rs = landmarks[LM.R_SH];
      const lh = landmarks[LM.L_HIP], rh = landmarks[LM.R_HIP];
      const la = landmarks[LM.L_ANK], ra = landmarks[LM.R_ANK];

      if (ls && rs && lh && rh && la && ra) {
        const sc = _bodyScale(landmarks);
        const kickAnkle = la.y < ra.y ? la : ra;
        const standAnkle = la.y < ra.y ? ra : la;
        const kickFoot   = la.y < ra.y ? landmarks[LM.L_FOOT] : landmarks[LM.R_FOOT];
        const legLen  = Math.max(0.05, dist(sc.hipMid, { x: standAnkle.x, y: standAnkle.y }));
        const kickNorm = clamp((standAnkle.y - kickAnkle.y) / legLen, 0, 1.3);
        const radius  = Math.min(sc.shoulderW * GAME.BALL_RADIUS_K, 0.06);

        if (active && kickNorm > GAME.FOOT_DOWN_NORM) {
          const footOk  = kickFoot && (kickFoot.visibility ?? 0) >= 0.2;
          const reachPt = (footOk && kickFoot.y < kickAnkle.y) ? kickFoot : kickAnkle;
          const X_WINDOW = radius * 2.8;
          const Y_TOL    = radius * 0.5;
          const reachedHeight = reachPt.y <= active.y + Y_TOL;
          const inFront       = Math.abs(reachPt.x - active.x) < X_WINDOW;
          if (reachedHeight && inFront) {
            active.smashed  = true;
            active.resolved = true;
            S.rushPiecesSmashed++;
            S.gearCollected++;
            S.bonusPoints += RUSH_PIECE_POINTS;
            S.popEffects.push({ x: active.x * w, y: active.y * h, startTime: now, color: '#FFB547', label: '+' + RUSH_PIECE_POINTS });
          }
        }

        // Lean cue still fires for safety at forehead height; redBusts is guarded inside _registerRed (§5 rule 3)
        const lean      = Math.abs(sc.shoulderMid.x - sc.hipMid.x) / Math.max(sc.torso, 0.05);
        const sideSign  = (la.y >= ra.y) ? +1 : -1;
        const redZone   = { x: sc.hipMid.x + sideSign * (S.baseShoulderW || sc.shoulderW) * 1.5, y: S.rushHighY };
        if (kickNorm > 0.25 && lean > GAME.LEAN_THRESHOLD && S.redArmed) {
          S.redArmed = false;
          _registerRed(redZone.x * w, redZone.y * h, now);
        }
        if (lean < GAME.LEAN_THRESHOLD * 0.7) {
          S.redArmed = true;
        }
      }
    }

    // Expire the active piece when its window elapses (next descends over it)
    if (active && now - active.spawnT >= active.windowMs) {
      active.resolved = true; // expiry — silent, no penalty
    }

    // --- Render ---
    ctx.clearRect(0, 0, w, h);
    drawKalariTint(ctx, w, h);
    const flareProgress = Math.min(1, rushElapsed / LAMP_FLARE_RAMP_MS);
    drawLampFlare(ctx, w, h, flareProgress);
    const doorsPrevOpen  = clamp((now - S.gearBannerStart) / DOOR_OPEN_MS, 0, 1);
    const doorFlyProgress = clamp((now - S.rushStart) / DOOR_FLY_MS, 0, 1);
    const rushDoorOpenFrac = doorsPrevOpen + (1 - doorsPrevOpen) * doorFlyProgress;
    drawArmouryDoors(ctx, w, h, rushDoorOpenFrac * RUSH_DOOR_SCALE);
    if (landmarks) drawSkeleton(landmarks, ctx, w, h);

    const drawActive = S.rushPieces.find(p => !p.resolved);
    if (drawActive) {
      const radius = Math.max(0.035, S.rushBaseShoulderW * GAME.BALL_RADIUS_K * 0.7);
      drawRushPiece(ctx, drawActive.x * w, drawActive.y * h, radius * w, (drawActive.y - 0.15) * h);
    }

    _renderPops(ctx, now);

    const bannerElapsed = now - S.rushBannerStart;
    drawAyudhashalaBanner(ctx, w, h, 'THE AYUDHASHALA IS OPEN', bannerElapsed / BANNER_HOLD_MS);

    _updateHUD();

    const allResolved = S.rushPiecesPresented >= RUSH_PIECE_COUNT && S.rushPieces.every(p => p.resolved);
    if (rushElapsed >= RUSH_WINDOW_MS || allResolved) {
      _finishToComplete();
    }
  }

  // ============================================================
  // Play phase (shared for both legs)
  // ============================================================
  function _handlePlay(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
    let T: ReturnType<typeof _resolveTargets> | null = null;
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
        S.lastTargets = T.orbs;   // for gauge display
        S.lastLandmarks = landmarks;
        S.lastStandingLeft = T.standingLeft;

        const rNorm = T.radius;

        // Kicking ankle = higher (smaller Y); standing = lower
        const kickAnkle  = la.y < ra.y ? la : ra;
        const standAnkle = la.y < ra.y ? ra : la;
        const kickFoot   = la.y < ra.y ? landmarks[LM.L_FOOT] : landmarks[LM.R_FOOT];

        const legLen  = Math.max(0.05, dist(T.sc.hipMid, { x: standAnkle.x, y: standAnkle.y }));
        const kickNorm = clamp((standAnkle.y - kickAnkle.y) / legLen, 0, 1.3);
        S.kickEMA = ema(kickNorm, S.kickEMA, EMA_ALPHA);

        // --- Orb busting (height-threshold: bust every orb the foot has risen to/above,
        //     while the foot is roughly in front of the body. Robust to side-offset kicks,
        //     fast motion, and frame skips — and measures true hip-flexion ROM.) ---
        if (S.kickEMA > GAME.FOOT_DOWN_NORM) {
          S.repInProgress = true;

          // Reach point = the higher (smaller-Y) of foot/ankle; foot can be low-visibility mid-kick.
          const footOk  = kickFoot && (kickFoot.visibility ?? 0) >= 0.2;
          const reachPt = (footOk && kickFoot.y < kickAnkle.y) ? kickFoot : kickAnkle;
          const reachY  = reachPt.y;                 // smaller = higher on screen
          const reachX  = reachPt.x;
          const X_WINDOW = rNorm * 2.8;              // generous: a roughly-centred front kick counts
          const Y_TOL    = rNorm * 0.5;              // small tolerance so the foot needn't pass orb centre

          for (const orb of T.orbs) {
            if (S.repBusted[orb.tier]) continue;
            const reachedHeight = reachY <= orb.y + Y_TOL;            // foot rose to/above this orb
            const inFront       = Math.abs(reachX - orb.x) < X_WINDOW; // foot roughly in front of body
            if (reachedHeight && inFront) {
              S.repBusted[orb.tier] = true;
              S.repPeak = Math.max(S.repPeak, orb.tier);
              _registerGreen(orb.tier, orb.x * w, orb.y * h, now);
            }
          }

          if (DEBUG_LADDER) {
            debugLines = [
              `kickEMA=${S.kickEMA.toFixed(3)}`,
              `reachY=${reachY.toFixed(3)}`,
              ...T.orbs.map((o, i) => `orb[${i}].y=${o.y.toFixed(3)} dx=${Math.abs(reachX - o.x).toFixed(3)}`),
              `X_WINDOW=${X_WINDOW.toFixed(3)}`,
            ];
          }
        } else if (S.repInProgress) {
          // Foot returned down — attempt complete
          const leg = S.legIndex;
          if (S.repPeak >= 0) {
            S.perLeg[leg].peak = Math.max(S.perLeg[leg].peak, S.repPeak);
          }
          S.repPeak       = -1;
          S.repInProgress = false;
          _completeAttempt();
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

        // --- Leg completion: timer expiry or all four orbs burst (§2.2) ---
        const leg = S.legIndex;
        const legElapsed = now - S.legStartTime;
        if (S.perLeg[leg].orbsBurst >= ORBS_PER_LEG || legElapsed >= LEG_DURATION_MS) {
          _endLeg(now);
          return;
        }
      }
    }

    // --- Render ---
    ctx.clearRect(0, 0, w, h);
    drawKalariTint(ctx, w, h);

    if (landmarks) drawSkeleton(landmarks, ctx, w, h);

    if (T) {
      // Orb ladder — draw from bottom (belly) to top (forehead) so higher orbs render on top
      for (const orb of T.orbs) {
        drawOrb(ctx, orb.x * w, orb.y * h, T.radius * w, S.repBusted[orb.tier], orb.tier, 'metal');
      }
      // Red lean zone
      drawRedZone(ctx, T.redZone.x * w, T.redZone.y * h, T.radius * w);
      drawRedZoneLabel(ctx, T.redZone.x * w, T.redZone.y * h, w);
      // Kick gauge
      drawKickGauge(ctx, w, h, S.kickEMA / 1.3, TIERS, T.orbs);
    }

    // Pop effects
    _renderPops(ctx, now);
    _updateHUD();

    if (DEBUG_LADDER && debugLines) {
      ctx.save();
      ctx.font = '14px monospace';
      ctx.fillStyle = '#0F0';
      debugLines.forEach((line, i) => ctx.fillText(line, 10, 20 + i * 16));
      ctx.restore();
    }
  }

  // ============================================================
  // Also-timer check for leg-completion when landmarks are null
  // (the pose-lost path still allows a timeout to end the leg)
  // ============================================================
  function _checkLegTimeoutOnly(now: number): boolean {
    if (S.phase !== 'leg1_play' && S.phase !== 'leg2_play') return false;
    const legElapsed = now - S.legStartTime;
    if (legElapsed >= LEG_DURATION_MS) {
      _endLeg(now);
      return true;
    }
    return false;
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
      case 'leg1_play':
      case 'leg2_play':
        if (!landmarks && _checkLegTimeoutOnly(now)) break;
        _handlePlay(landmarks, ctx, w, h, now);
        break;
      case 'switch_prompt':  _handleSwitchPrompt(landmarks, ctx, w, h, now); break;
      case 'leg2_calib':     _handleLeg2Calib(landmarks, ctx, w, h, now); break;
      case 'ayudhashala':    _handleAyudhashala(landmarks, ctx, w, h, now); break;
      case 'armoury_rush':   _handleArmouryRush(landmarks, ctx, w, h, now); break;
      case 'complete':       _endGame(); break;
      default: break;
    }
  }

  // ============================================================
  // Route to completion (perfect-game bonus, then game end)
  // ============================================================
  function _finishToComplete(): void {
    if (S.perLeg[0].orbsBurst === ORBS_PER_LEG && S.perLeg[1].orbsBurst === ORBS_PER_LEG) {
      S.bonusPoints += PERFECT_GAME_BONUS;
    }
    S.phase = 'complete';
    callbacks.onPhaseChange('complete');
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
      basePoints:          S.basePoints,
      bonusPoints:         S.bonusPoints,
      gearCollected:       S.gearCollected,
      helmsClaimed:        S.helmsClaimed,
      rushUnlocked:        S.rushUnlocked,
      rushPiecesPresented: S.rushPiecesPresented,
      rushPiecesSmashed:   S.rushPiecesSmashed,
      leg1CleanLadder:     S.perLeg[0].cleanLadder,
      leg2CleanLadder:     S.perLeg[1].cleanLadder,
      leg1Side:            S.perLeg[0].side,
      leg2Side:            S.perLeg[1].side,
      leg1MissedAttempts:  S.perLeg[0].missedAttempts,
      leg2MissedAttempts:  S.perLeg[1].missedAttempts,
      perfectGame,
      orbsTotal:    TOTAL_ORBS,
      baseCeiling:  120,
      bonusCeiling: 140,
    };

    speak('Well done! Your high kick results are ready.');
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

      S.greenBusts = S.redBusts = S.hudScore = 0;
      S.perLeg     = [freshPerLeg(), freshPerLeg()];

      S.basePoints          = 0;
      S.bonusPoints         = 0;
      S.gearCollected       = 0;
      S.helmsClaimed        = 0;
      S.rushUnlocked        = false;
      S.rushPiecesPresented = 0;
      S.rushPiecesSmashed   = 0;

      S.repBusted         = [false, false, false, false];
      S.repPeak           = -1;
      S.repInProgress      = false;
      S.burstsThisAttempt = 0;
      S.kickEMA           = 0;
      S.redArmed          = true;

      S.switchAudioPlayed   = false;
      S.switchCountdownTick = -1;
      S.leg2CalibStart      = 0;
      S.leg2HoldStart       = 0;
      S.leg2IsHolding       = false;
      S.leg2RisingPlayed    = false;
      S.leg2SmoothYL        = null;
      S.leg2SmoothYR        = null;
      S.leg2EwmaW           = 0;

      S.gearDrop        = null;
      S.gearAudioPlayed = false;
      S.gearBannerStart = 0;
      S.gearNextPhase   = null;

      S.rushStart        = 0;
      S.rushPieces       = [];
      S.rushCurrentIndex = -1;
      S.rushAudioPlayed  = false;
      S.rushBannerStart  = 0;
      S.rushCx           = 0;
      S.rushHighY        = 0;
      S.rushBaseShoulderW = 0;

      S.isPoseLost   = false;
      S.lastPoseTime = performance.now();
      S.popEffects   = [];
      S.lastTargets  = null;
      S.lastLandmarks = null;
      S.lastStandingLeft = false;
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
