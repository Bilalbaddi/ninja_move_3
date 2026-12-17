// walk-calibration.ts — the camera check every Walk Speed level uses.
//
// Nothing is set up in the room: no tape, no markers. The player tells the
// game their height once (in the game), then stands still anywhere near the
// middle of the picture. The camera measures how tall they look; with their
// real height that gives how many metres a share of the picture is at the
// distance they stand. The two lamp posts are then placed 2 m apart (the timed
// section, shortened from the spec's 4 m for a room at home: walk-geometry.ts),
// with a start mark 0.7 m before the first, all inside the picture. Line 1 is
// on the left of the screen, so the walk goes left to right; the lines sit a
// little right of the middle so the run-up has room on the left.
//
// Nose to ankle is 0.881 of standing height (the nose sits at about 0.92 of
// stature, the ankle point at about 0.04). Under a pinhole camera a sideways
// distance and a height at the same depth shrink alike, so the scale holds
// wherever the player stands; the round corrects for walking a little nearer
// or further than here (`depthScaledX`).
//
// The hold is the Stapu pattern: every check passing together for 1000 ms
// with a 250 ms grace, the mark the median over the hold, guidance spoken
// under the shared change-or-reprompt cadence. A body must also have a
// standing person's proportions, so someone sitting close to the camera
// (head and shoulders filling the picture, legs guessed) is never accepted.

import { HoldTracker } from '@/lib/game/calibration-hold';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import {
  FULL_FRAME, IDX, LandmarkSmoother, RUNOUT_METRES, RUNUP_METRES, TIMED_METRES, ankleMid, bestVis, bodyBox, bodyHeight, hipMid, median, shoulderMid,
  type BodyBox, type Lm, type Pt, type VisibleFrame,
} from './walk-geometry';

export const CALIB_HOLD_MS = 1000;
export const CALIB_GRACE_MS = 250;
/** How long the check may take before the retry is offered, ms. */
export const STATION_TIMEOUT_MS = 120000;
/** Visibility the nose, and the better of each left/right pair, needs. */
export const CALIB_VIS = 0.5;
/** The ankles need more: they are what the size is measured to. */
export const ANKLE_VIS = 0.6;
/** Nose and ankles inside the visible frame by this much (frame shares). */
const FRAME_MARGIN_Y = 0.015;
/** Nose to ankle at least this share of the frame height (smaller and the joints are too few pixels). */
export const MIN_BODY_H = 0.2;
/** Hip mid-point moved less than this (share of body height) over the stillness window. */
export const STILL_TOL_H = 0.045;
export const STILL_WINDOW_MS = 400;
/** Nose to ankle as a share of standing height. */
export const NOSE_ANKLE_SHARE = 0.881;
/** Half the timed section, metres. */
export const HALF_PATH_M = TIMED_METRES / 2;
/** Half a body's width, metres: room for the walker standing on the start mark. */
export const BODY_HALF_M = 0.25;
/** The timed section sits this far right of the middle of the picture (screen), so the run-up fits on the left, metres. */
export const PATH_SHIFT_M = (RUNUP_METRES + BODY_HALF_M - RUNOUT_METRES) / 2;
/** Room needed either side of the middle of the picture, metres: start mark to the end of the run-out. */
export const ROOM_HALF_M = HALF_PATH_M + PATH_SHIFT_M + RUNOUT_METRES;
/** Stand within this of the middle of the picture, metres. */
export const CENTRE_TOL_M = 0.6;
/** Heights the game accepts, cm. */
export const MIN_STATURE_CM = 100;
export const MAX_STATURE_CM = 220;
export const DEFAULT_STATURE_CM = 165;

/** A standing body's proportions, as shares of nose-to-ankle height. */
export const UPRIGHT = {
  noseToShoulder: [0.04, 0.24],
  shoulderToHip: [0.2, 0.42],
  hipToAnkle: [0.4, 0.66],
  /** Shoulder width at most this share (side-on it is far less). */
  shoulderWidthMax: 0.42,
} as const;

/** Stations are kept for the layer's sake; the check now has one. */
export type Station = 1 | 2;

export const MSG_POST1_FIND = 'Stand in the middle of the picture, facing the camera, with your whole body in view.';
export const MSG_CUT = 'Your head and feet must both be in the picture. Step back from the camera.';
export const MSG_UPRIGHT = 'Stand up straight, about three metres from the camera, so it sees you from head to feet.';
export const MSG_SMALL = 'You look very small to the camera. Come a little closer.';
export const MSG_ROOM = 'The path needs room either side of you. Step further back from the camera.';
export const MSG_CENTRE = 'Step to the middle of the picture.';
export const MSG_STILL = 'Stand still.';
export const MSG_HOLD = 'Hold still…';

export const STATION1_LABELS = ['Whole body in view', 'Standing upright', 'Room for the path', 'In the middle', 'Standing still'] as const;

export interface CheckItem {
  label: string;
  pass: boolean;
}

export type WalkFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** Where a lamp post stands, raw frame shares (on the floor where the player stood). */
export interface PostMark {
  hipX: number;
  hipY: number;
  ankleX: number;
  ankleY: number;
  noseY: number;
  shoulderY: number;
  /** Nose to ankle, frame-height units. */
  height: number;
}

/** What the camera check hands the round. */
export interface WalkCalibration {
  post1: PostMark;
  post2: PostMark;
  /** The hip mid-point x on each (virtual) line: where `s` is 0 and 1. */
  line1X: number;
  line2X: number;
  /** Frame width over height. */
  aspect: number;
  /** Metres along the path per raw x share, at the distance the player stood. */
  metresPerX: number;
  /** Kept for the raw data: the lines are measured at one distance, so always 1. */
  heightRatio: number;
  /** Kept for the raw data: always 0 (one stance). */
  floorTilt: number;
  /** The height the player gave, cm. */
  statureCm: number;
  /** The middle of the picture, raw x: the lines sit either side of it. */
  centreX: number;
  /** Nose to ankle where the player stood, frame-height units: the depth reference. */
  standHeight: number;
  /** The start mark, raw x. */
  startX: number;
  timestamp: number;
}

/** What the screen shows during the check, every frame. */
export interface CalibView {
  station: Station | null;
  /** The player's box, or null when nobody is seen. */
  box: BodyBox | null;
  /** The player's feet, raw shares. */
  feet: Pt | null;
  /** The player's nose-to-ankle height, frame-height units. */
  height: number;
  /** 0..1 through the hold. */
  progress: number;
  /** Where the two lamp posts would stand at this size, raw x; null until a standing body is seen. */
  lines: LinePlaces | null;
}

export interface WalkCalibrationCallbacks {
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (fraction: number) => void;
  onMessageUpdate: (message: string) => void;
  onStationChange: (station: Station) => void;
  /** A lamp post stands: both are planted, one after the other, when the check locks. */
  onPostPlanted: (station: Station, mark: PostMark) => void;
  /** The check is done. */
  onComplete: (cal: WalkCalibration) => void;
  onTimeout: () => void;
  onView?: (view: CalibView) => void;
  startDetectionLoop: (cb: WalkFrameCallback) => void;
  stopDetectionLoop: () => void;
}

export interface WalkCalibrationEngine {
  start: () => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface WalkCalibrationOptions {
  now?: () => number;
  speak?: (text: string) => boolean;
  beep?: () => void;
  /** The player's height, cm, read when the check locks. */
  statureCm?: () => number;
}

/** The result of the checks on one (smoothed) frame. */
export interface StationResult {
  checks: boolean[];
  message: string;
  /** Where the lines would go at this size, raw x, when a standing body is seen. */
  lines: LinePlaces | null;
}

/** Frame-height units per metre for a body `height` tall in the picture (nose to ankle). */
export function unitsPerMetre(height: number, statureCm: number): number {
  return height / (NOSE_ANKLE_SHARE * (statureCm / 100));
}

/** Where the lines and the start mark stand, raw x. */
export interface LinePlaces {
  x1: number;
  x2: number;
  /** The start mark, before line 1. */
  start: number;
}

/**
 * Raw x of the two lines and the start mark for a body `height` tall: the
 * timed section centred `PATH_SHIFT_M` right of `centreX` on the (mirrored)
 * screen, line 1 on the screen's left (raw right).
 */
export function linesFor(height: number, statureCm: number, aspect: number, centreX: number): LinePlaces {
  const k = unitsPerMetre(height, statureCm) / aspect;
  const mid = centreX - PATH_SHIFT_M * k;
  return { x1: mid + HALF_PATH_M * k, x2: mid - HALF_PATH_M * k, start: mid + (HALF_PATH_M + RUNUP_METRES) * k };
}

export function clampStature(cm: number): number {
  if (!Number.isFinite(cm)) return DEFAULT_STATURE_CM;
  return Math.max(MIN_STATURE_CM, Math.min(MAX_STATURE_CM, Math.round(cm)));
}

function insideY(l: Lm, vf: VisibleFrame): boolean {
  return l.y >= vf.y0 + FRAME_MARGIN_Y && l.y <= vf.y1 - FRAME_MARGIN_Y && l.x >= vf.x0 && l.x <= vf.x1;
}

/** Does this body have a standing person's proportions? Pure. */
export function looksUpright(lm: readonly Lm[], aspect: number): boolean {
  const H = bodyHeight(lm);
  if (H <= 0) return false;
  const nose = lm[IDX.NOSE].y;
  const sh = shoulderMid(lm).y;
  const hip = hipMid(lm).y;
  const ankle = Math.max(lm[IDX.L_ANKLE].y, lm[IDX.R_ANKLE].y);
  const knee = (lm[IDX.L_KNEE].y + lm[IDX.R_KNEE].y) / 2;
  const in_ = (v: number, r: readonly [number, number]) => v >= r[0] && v <= r[1];
  const shoulderW = Math.abs(lm[IDX.L_SHOULDER].x - lm[IDX.R_SHOULDER].x) * aspect;
  return in_((sh - nose) / H, UPRIGHT.noseToShoulder)
    && in_((hip - sh) / H, UPRIGHT.shoulderToHip)
    && in_((ankle - hip) / H, UPRIGHT.hipToAnkle)
    && knee > hip && knee < ankle
    && shoulderW / H <= UPRIGHT.shoulderWidthMax;
}

/**
 * Run the checks, in label order. Pure.
 *
 * @param still Whether the hip has been still over the stillness window (the engine tracks the history).
 */
export function evaluateStation(
  lm: readonly Lm[] | null,
  aspect: number,
  vf: VisibleFrame,
  still: boolean,
  statureCm: number,
): StationResult {
  const checks = [false, false, false, false, false];
  if (!lm || lm.length < 33) return { checks, message: MSG_POST1_FIND, lines: null };

  const pairs: Array<[number, number]> = [
    [IDX.L_SHOULDER, IDX.R_SHOULDER], [IDX.L_HIP, IDX.R_HIP], [IDX.L_KNEE, IDX.R_KNEE],
  ];
  const seen = (lm[IDX.NOSE].visibility ?? 1) >= CALIB_VIS
    && pairs.every(([a, b]) => bestVis(lm, a, b) >= CALIB_VIS)
    && bestVis(lm, IDX.L_ANKLE, IDX.R_ANKLE) >= ANKLE_VIS;
  const trunkSeen = bestVis(lm, IDX.L_HIP, IDX.R_HIP) >= CALIB_VIS && bestVis(lm, IDX.L_SHOULDER, IDX.R_SHOULDER) >= CALIB_VIS;
  const yIn = insideY(lm[IDX.NOSE], vf) && insideY(lm[IDX.L_ANKLE], vf) && insideY(lm[IDX.R_ANKLE], vf);
  checks[0] = seen && yIn;

  const h = bodyHeight(lm);
  const upright = looksUpright(lm, aspect);
  checks[1] = upright && h >= MIN_BODY_H;

  const u = unitsPerMetre(h, statureCm);
  const centreX = (vf.x0 + vf.x1) / 2;
  const halfVisible = ((vf.x1 - vf.x0) / 2) * aspect;
  checks[2] = halfVisible >= ROOM_HALF_M * u;
  const offM = (Math.abs(hipMid(lm).x - centreX) * aspect) / Math.max(1e-6, u);
  checks[3] = offM <= CENTRE_TOL_M;
  checks[4] = still;

  let message = MSG_HOLD;
  if (!trunkSeen) message = MSG_POST1_FIND;
  else if (!checks[0]) message = MSG_CUT;
  else if (!upright) message = MSG_UPRIGHT;
  else if (h < MIN_BODY_H) message = MSG_SMALL;
  else if (!checks[2]) message = MSG_ROOM;
  else if (!checks[3]) message = MSG_CENTRE;
  else if (!checks[4]) message = MSG_STILL;

  const lines = checks[0] && checks[1] ? linesFor(h, statureCm, aspect, centreX) : null;
  return { checks, message, lines };
}

export function createWalkCalibrationEngine(
  callbacks: WalkCalibrationCallbacks,
  options: WalkCalibrationOptions = {},
): WalkCalibrationEngine {
  const clock = options.now ?? (() => performance.now());
  const speak = options.speak ?? (() => false);
  const stature = () => clampStature(options.statureCm?.() ?? DEFAULT_STATURE_CM);
  const voice = createGuidanceVoice(text => speak(text));
  const hold = new HoldTracker(CALIB_HOLD_MS, CALIB_GRACE_MS);
  const smoother = new LandmarkSmoother();
  let vf: VisibleFrame = FULL_FRAME;
  let running = false;
  let startMs = 0;
  let lastMs = 0;
  let lastChecklist = '';
  let lastMessage = '';
  /** Hip history for stillness: t, x (frame-height units), y. */
  let hipHist: Array<{ t: number; x: number; y: number }> = [];
  let samples: PostMark[] = [];

  function emitChecklist(checks: boolean[]): void {
    const key = checks.map(c => (c ? 1 : 0)).join('');
    if (key === lastChecklist) return;
    lastChecklist = key;
    callbacks.onChecklistUpdate(STATION1_LABELS.map((label, i) => ({ label, pass: !!checks[i] })));
  }

  function emitMessage(msg: string, now: number): void {
    voice.say(msg === MSG_HOLD ? '' : msg, now);
    if (msg === lastMessage) return;
    lastMessage = msg;
    callbacks.onMessageUpdate(msg);
  }

  function isStill(now: number, height: number): boolean {
    const oldest = hipHist[0];
    if (!oldest || now - oldest.t < STILL_WINDOW_MS * 0.8) return false;
    const cur = hipHist[hipHist.length - 1];
    const tol = STILL_TOL_H * Math.max(0.1, height);
    return hipHist.every(p => Math.hypot(p.x - cur.x, p.y - cur.y) <= tol);
  }

  function markOf(list: PostMark[]): PostMark {
    const m = (k: keyof PostMark) => median(list.map(p => p[k])) as number;
    return {
      hipX: m('hipX'), hipY: m('hipY'), ankleX: m('ankleX'), ankleY: m('ankleY'),
      noseY: m('noseY'), shoulderY: m('shoulderY'), height: m('height'),
    };
  }

  const onFrame: WalkFrameCallback = (raw, ctx, w, h) => {
    if (!running) return;
    const now = clock();
    const dt = lastMs ? now - lastMs : 33;
    lastMs = now;
    const aspect = w / h;
    ctx.clearRect(0, 0, w, h);

    let lm: readonly Lm[] | null = null;
    if (raw && raw.length >= 33) lm = smoother.smooth(raw, dt);
    else smoother.reset();

    if (now - startMs > STATION_TIMEOUT_MS) {
      running = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      return;
    }

    const height = lm ? bodyHeight(lm) : 0;
    if (lm) {
      const hp = hipMid(lm);
      hipHist.push({ t: now, x: hp.x * aspect, y: hp.y });
      while (hipHist.length && hipHist[0].t < now - STILL_WINDOW_MS) hipHist.shift();
    } else {
      hipHist = [];
    }

    const cm = stature();
    const res = evaluateStation(lm, aspect, vf, lm ? isStill(now, height) : false, cm);
    emitChecklist(res.checks);
    emitMessage(res.message, now);

    const pass = res.checks.every(Boolean);
    const state = hold.update(now, pass);
    if (state.broke || !hold.holding) samples = [];
    if (pass && lm) {
      const hp = hipMid(lm);
      const an = ankleMid(lm);
      samples.push({
        hipX: hp.x, hipY: hp.y, ankleX: an.x, ankleY: an.y,
        noseY: lm[IDX.NOSE].y, shoulderY: shoulderMid(lm).y, height,
      });
    }
    callbacks.onProgressUpdate(state.frac);
    callbacks.onView?.({
      station: 1,
      box: lm ? bodyBox(lm) : null,
      feet: lm ? ankleMid(lm) : null,
      height,
      progress: state.frac,
      lines: res.lines,
    });

    if (state.done && samples.length > 0) {
      const stand = markOf(samples);
      const centreX = (vf.x0 + vf.x1) / 2;
      const { x1, x2, start } = linesFor(stand.height, cm, aspect, centreX);
      // Each post stands on the floor where the player stood, at its line.
      const post1: PostMark = { ...stand, hipX: x1, ankleX: x1 };
      const post2: PostMark = { ...stand, hipX: x2, ankleX: x2 };
      options.beep?.();
      callbacks.onProgressUpdate(1);
      callbacks.onPostPlanted(1, post1);
      callbacks.onPostPlanted(2, post2);
      running = false;
      callbacks.stopDetectionLoop();
      callbacks.onComplete({
        post1,
        post2,
        line1X: x1,
        line2X: x2,
        aspect,
        metresPerX: TIMED_METRES / Math.max(1e-6, Math.abs(x1 - x2)),
        heightRatio: 1,
        floorTilt: 0,
        statureCm: cm,
        centreX,
        standHeight: stand.height,
        startX: start,
        timestamp: Date.now(),
      });
    }
  };

  return {
    start() {
      running = true;
      lastMs = 0;
      hipHist = [];
      samples = [];
      smoother.reset();
      hold.reset();
      voice.reset();
      startMs = clock();
      lastChecklist = '';
      emitChecklist([false, false, false, false, false]);
      callbacks.onStationChange(1);
      callbacks.onProgressUpdate(0);
      lastMessage = MSG_POST1_FIND;
      callbacks.onMessageUpdate(MSG_POST1_FIND);
      voice.say(MSG_POST1_FIND, startMs);
      callbacks.startDetectionLoop(onFrame);
    },
    stop() {
      running = false;
      callbacks.stopDetectionLoop();
    },
    setVisibleFrame(next: VisibleFrame) {
      vf = next;
    },
  };
}
