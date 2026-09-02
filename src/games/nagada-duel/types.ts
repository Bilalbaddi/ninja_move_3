/**
 * TypeScript types for the Nagada Duel (NG6 — Plank-Up Reaction) game engine.
 */

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface CheckItem {
  label: string;
  pass: boolean;
}

/** Captured once calibration locks in — used only to seed the activity engine. */
export interface CalibrationData {
  shoulderWidth: number;
  hipY: number;
  timestamp: number;
}

/** The two answerable plank positions, plus 'transition' for neither held cleanly. */
export type PlankPosition = 'hands' | 'forearms' | 'transition';

/** Low DHA (forearms), High TA (hands), or a decoy (do nothing). */
export type CueType = 'low' | 'high' | 'decoy';

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  liveCuesAnswered: number;       // out of 30, non-storm
  liveCuesMissed: number;
  decoysCorrectlyIgnored: number;
  decoysIncorrectlyActedOn: number;
  embersCollected: number;        // 0..6
  stormCuesAnswered: number;      // 0..14
  longestCleanStreak: number;
  consecutiveMissedEmberWindows: number; // longest run this session
  baseScore: number;              // liveCuesAnswered * 4, clamped [0,120]
  bonusScore: number;             // embersCollected*5 + stormCuesAnswered*6
}

/** HUD state surfaced to the React overlay during the live round. */
export interface HUDState {
  timerText: string;
  embersText: string;
  streakText: string;
  stormActive: boolean;
}

/** Calibration UI state surfaced to the React overlay. */
export interface CalibrationUIState {
  message: string;
  checklist: CheckItem[];
  progress: number;
  timerText: string;
  showTimeout: boolean;
}

/** Frame callback type used by the detection loop. */
export type FrameCallback = (
  lm: NormalizedLandmark[] | null,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) => void;
