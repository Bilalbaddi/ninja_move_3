/**
 * TypeScript types for NN7 Chuvadukal Footwork game engine.
 */

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export type FrameCallback = (
  lm: NormalizedLandmark[] | null,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) => void;

export interface CalibrationData {
  baseShoulderW:  number;
  baseHomeX:      number;
  baseFloorY:     number;
  baseLegLength:  number;
  baseStepReachX: number;
  baseStepReachY: number;
  timestamp:      number;
}

export interface CheckItem {
  label: string;
  pass:  boolean;
}

export interface GreenTarget {
  id:               number;
  slotIndex:        number;
  slotMX:           number;
  slotMY:           number;
  spawnTX:          number;   // ORIGIN of the drift, not the current position
  spawnTY:          number;
  driftDX:          number;   // 45° unit vector, x component
  driftDY:          number;   // 45° unit vector, y component
  spawnT:           number;
  lifespan:         number;
  feetOutsideAtSpawn: { L: boolean; R: boolean };
  resolved:         boolean;
}

export interface RedTarget {
  id:               number;
  slotIndex:        number;
  slotMX:           number;
  slotMY:           number;
  spawnTX:          number;   // ORIGIN of the drift, not the current position
  spawnTY:          number;
  driftDX:          number;   // 45° unit vector, x component
  driftDY:          number;   // 45° unit vector, y component
  spawnT:           number;
  lifespan:         number;
  feetOutsideAtSpawn: { L: boolean; R: boolean };
  resolved:         boolean;
}

export interface TitaniumOrb {
  id:               number;
  slotIndex:        number;
  spawnTX:          number;   // ORIGIN of the drift, not the current position
  spawnTY:          number;
  driftDX:          number;
  driftDY:          number;
  spawnT:           number;
  lifespan:         number;
  feetOutsideAtSpawn: { L: boolean; R: boolean };
  resolved:         boolean;
}

export interface PopEffect {
  x:         number;
  y:         number;
  startTime: number;
  color:     string;
  label:     string;
}

export interface TierBanner {
  text:      string;
  showUntil: number;
  color:     string;
}

export interface HUDState {
  hudScore:      number;
  tierIndex:     number;      // reused as window index 0|1|2
  tierName:      string;      // 'Warm-up' | 'Build' | 'Surge'
  remainSeconds: number;
  greenBusts:    number;
  redBusts:      number;
  orbs:          number;
}

export interface RawGameData {
  testId:           string;
  greenBusts:       number;
  redBusts:         number;
  misses:           number;
  targetsPresented: number;
  hitsFirstHalf:    number;
  hitsSecondHalf:   number;
  avgReactionMs:    number | null;
  leftFootHits:     number;
  rightFootHits:    number;
  elapsed:          number;
  basePoints:       number;
  bonusPoints:      number;
  orbsCollected:    number;
  orbsSpawned:      number;
  bestStreak:       number;
  redsPresented:    number;
  baseCeiling:      number;
  bonusCeiling:     number;
}

export interface CalibrationUIState {
  message:     string;
  checklist:   CheckItem[];
  progress:    number;
  timerText:   string;
  showTimeout: boolean;
}
