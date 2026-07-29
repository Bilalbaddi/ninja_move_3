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
  id:                 number;
  slotIndex:          number;
  slotMX:             number;
  slotMY:             number;
  spawnTX:            number;
  spawnTY:            number;
  spawnT:             number;
  lifespan:           number;
  feetOutsideAtSpawn: { L: boolean; R: boolean };
  resolved:           boolean;
}

export interface RedTarget {
  id:                 number;
  slotIndex:          number;
  slotMX:             number;
  slotMY:             number;
  spawnTX:            number;
  spawnTY:            number;
  spawnT:             number;
  lifespan:           number;
  feetOutsideAtSpawn: { L: boolean; R: boolean };
  resolved:           boolean;
}

export interface TitaniumOrb {
  id:                 number;
  slotIndex:          number;
  spawnTX:            number;
  spawnTY:            number;
  spawnT:             number;
  lifespan:           number;
  feetOutsideAtSpawn: { L: boolean; R: boolean };
  resolved:           boolean;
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
  targetsPresented: number;   // 60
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
  redsPresented:    number;   // literal 12
  baseCeiling:      number;   // literal 120
  bonusCeiling:     number;   // literal 60
}

export interface CalibrationUIState {
  message:     string;
  checklist:   CheckItem[];
  progress:    number;
  timerText:   string;
  showTimeout: boolean;
}
