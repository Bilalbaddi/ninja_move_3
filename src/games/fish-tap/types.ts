/**
 * TypeScript types for NN6 Fish Tap game engine.
 */

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface CalibrationData {
  shoulderWidth: number;
  shoulderMidY: number;
  hipY: number;
  timestamp: number;
}

export interface CheckItem {
  label: string;
  pass: boolean;
}

export type FishColor = 'yellow' | 'green' | 'purple' | 'pink' | 'red' | 'orange';
export type Edge = 'top' | 'right' | 'bottom' | 'left';

export interface Fish {
  id: number;
  cx: number;
  cy: number;
  radius: number;
  tapped: boolean;
  alpha: number;
  fadeStart: number;
  window: number;
  vx: number;
  vy: number;
  color: FishColor;
}

export interface LargeFish {
  id: number;
  cx: number;
  cy: number;
  radius: number;
  tapped: boolean;
  alpha: number;
  fadeStart: number;
  vx: number;
  vy: number;
}

export interface BlackFish {
  id: number;
  cx: number;
  cy: number;
  radius: number;
  popped: boolean;
  alpha: number;
  fadeStart: number;
  vx: number;
  vy: number;
}

export interface Pearl {
  id: number;
  x0: number;
  y0: number;
  cxCtrl: number;
  cyCtrl: number;
  x1: number;
  y1: number;
  spawnTime: number;
  radius: number;
  tapped: boolean;
  alpha: number;
  fadeStart: number;
  cx: number;
  cy: number;
}

export interface PopEffect {
  cx: number;
  cy: number;
  radius: number;
  startTime: number;
}

export interface HUDState {
  totalPoints: number;
  remaining: number;
  gameWindow: number;
  hits: number;
  pearls: number;
  sangamActive: boolean;
}

export interface RawGameData {
  testId: string;
  level: number;
  w1Taps: number;
  w2Taps: number;
  w3Taps: number;
  spawnedW1: number;
  spawnedW2: number;
  spawnedW3: number;
  w1Points: number;
  w2Points: number;
  w3Points: number;
  sharkPenalties: number;
  totalPoints: number;
  hits: number;
  misses: number;
  missW1: number;
  missW2: number;
  missW3: number;
  elapsed: number;
  basePoints: number;
  bonusPoints: number;
  pearlsCollected: number;
  pearlsSpawned: number;
  largeFishSpawned: number;
  largeFishTapped: number;
  largeFishMissed: number;
  blackFishSpawned: number;
  headPops: number;
  baseCeiling: number;
  bonusCeiling: number;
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
