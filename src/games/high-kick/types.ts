/**
 * TypeScript types for FA7 High Front Kick game engine.
 */

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface CalibrationData {
  baseShoulderW: number;
  timestamp: number;
}

export interface CheckItem {
  label: string;
  pass: boolean;
}

export interface PopEffect {
  x: number;
  y: number;
  startTime: number;
  color: string;
  label: string;
}

export interface PerLegData {
  g: number;
  r: number;
  peak: number;
  orbsBurst:      number;   // 0..4
  attempts:       number;
  missedAttempts: number;
  cleanLadder:    boolean;
  side:           'L' | 'R' | null;  // which leg actually kicked
  gearClaimed:    boolean;
}

export interface GearDrop {
  x: number;
  y: number;
  spawnT: number;
  settleMs: number;
  windowMs: number;      // 3000
  claimed: boolean;
  resolved: boolean;
}

export interface RushPiece {
  index:    number;      // 0..9
  x:        number;      // cx ± RUSH_X_OFFSET_K * baseShoulderW, strictly alternating
  y:        number;      // forehead height
  spawnT:   number;
  windowMs: number;      // 1500
  smashed:  boolean;
  resolved: boolean;
}

export interface HUDState {
  hudScore:     number;
  legLabel:     string;
  orbsBurst:    number;    // replaces repsDone
  orbsTotal:    number;    // replaces repsTotal (always 4)
  greenBusts:   number;
  redBusts:     number;
  gear:         number;
  legRemainMs:  number;
  rushActive:   boolean;
  rushRemainMs: number;
  rushSmashed:  number;    // 0..10
}

export interface RawGameData {
  testId: string;
  greenBusts: number;
  redBusts: number;
  leg1Green: number;
  leg1Red: number;
  leg1PeakTier: number;
  leg2Green: number;
  leg2Red: number;
  leg2PeakTier: number;
  asymmetryTiers: number;
  elapsed: number;
  // ── mission-layer fields ──
  basePoints:          number;
  bonusPoints:         number;
  gearCollected:       number;
  helmsClaimed:        number;
  rushUnlocked:        boolean;
  rushPiecesPresented: number;
  rushPiecesSmashed:   number;
  leg1CleanLadder:     boolean;
  leg2CleanLadder:     boolean;
  leg1Side:            'L' | 'R' | null;
  leg2Side:            'L' | 'R' | null;
  leg1MissedAttempts:  number;
  leg2MissedAttempts:  number;
  perfectGame:         boolean;
  orbsTotal:           number;   // literal 8
  baseCeiling:         number;   // literal 120
  bonusCeiling:        number;   // literal 140
}

export interface CalibrationUIState {
  message: string;
  checklist: CheckItem[];
  progress: number;
  timerText: string;
  showTimeout: boolean;
}

export type FrameCallback = (
  lm: NormalizedLandmark[] | null,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) => void;
