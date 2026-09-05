/**
 * Game configuration types — mirrors Kriya V3 src/config/games/types.ts
 */

export type GameCategory = 'balance' | 'reflex' | 'rom' | 'mobility' | 'posture';

export type ScoringMetric =
  | 'duration_seconds'
  | 'rep_count'
  | 'angle_degrees'
  | 'reaction_time_ms'
  | 'sway_area_cm2'
  | 'hold_duration_seconds'
  | 'accuracy_percent'
  | 'distance_cm'
  | 'tap_score';

export interface ScoringBand {
  ageMin: number;
  ageMax: number;
  gender: 'male' | 'female' | 'all';
  excellent: number;
  good: number;
  fair: number;
  poor: number;
}

export interface GameBasicInfo {
  tagline: string;
  outcome: string;
  heroImage: string;
  highlights?: string[];
  durationLabel?: string;
  posture?: 'standing' | 'seated' | 'any';
}

/** One row of the points table shown on the "The game" tab. */
export interface MissionScoreRow {
  /** What the player did, e.g. "Green target popped". */
  label: string;
  /** What it is worth, e.g. "2 points". */
  value: string;
}

/**
 * Great Warrior Mission content for the tabbed pre-game screen.
 *
 * Present ONLY on the 9 Great Warrior Mission games. Its presence is what
 * switches GameShell from <BasicInfoLayer> to <MissionBasicInfoLayer>, so
 * adding it to any other game will change that game's intro screen.
 */
export interface GameMissionInfo {
  /** Tab 1 — what this level is and how it works. Plain-English bullets. */
  about: string[];
  /** Tab 1 — the points table, rendered under the About bullets. */
  scoring: MissionScoreRow[];
  /** Tab 2 — what the player physically does, in order. */
  howToPlay: string[];
  /** Tab 3 — the mission and the level story. */
  story: {
    /** Eyebrow line, e.g. "The Great Warrior Mission · Mission 1 of 5 · Reflex". */
    missionLine: string;
    /** Mission name, e.g. "Pearl Spot Hunt". */
    missionTitle: string;
    /** Mission-level story paragraphs. */
    missionParas: string[];
    /** What this mission collects. */
    collects: string;
    /** What those collectibles forge. */
    forges: string;
    /** Level heading, e.g. "Level 1 — Shallow Backwaters". */
    levelTitle: string;
    /** Level-level story paragraphs. */
    levelParas: string[];
  };
}

export interface InstructionSlide {
  image: string;
  caption: string;
  stepTag?: string;
}

export interface DetailedInstructions {
  title: string;
  subtitle: string;
  quickSteps: string[];
  safetyNotice: string;
  imageSteps?: Array<{
    image: string;
    caption: string;
    stepTag?: string;
  }>;
}

/** One selectable-card pill tag on the level-confirm card, e.g. "30 SECONDS". */
export interface IsotropyLevelTag {
  label: string;
}

/**
 * Content for the reskinned pre-game flow shared by the isotropy-styled
 * "New Games" batch (Nagada Duel and its siblings). Present ONLY on games
 * that also set `usesIsotropySetup: true` — its presence/absence does not
 * change anything for a game that doesn't opt in.
 */
export interface IsotropySetupContent {
  poster: {
    /** Full-bleed hero image behind the mission-poster screen. */
    heroImage: string;
    /** Two-to-three line hook shown under the title. */
    hook: string;
    /** Primary CTA label, e.g. "Enter the Duel". */
    ctaLabel: string;
    /**
     * How the hero image fills the poster screen. `top-blend` — for a
     * landscape source whose subject sits at the left/right edges — pins the
     * image at the top at its natural aspect ratio and dissolves it into the
     * base background; `cover` — for a portrait source — fills the screen
     * edge to edge. Defaults to `top-blend` when unset.
     */
    heroFit?: 'cover' | 'top-blend';
    /** `object-position` for the hero image when `heroFit` is `cover`. */
    heroObjectPosition?: string;
  };
  briefing: {
    /** Eyebrow line, e.g. "ONE RUN · 30 SECONDS". */
    runLabel: string;
    /** Scene card image. */
    sceneImage: string;
    /** One sentence placing the player in the world, over the scene image. */
    sceneCaption: string;
    /** The two "what you do" tile labels, short caps. */
    doTiles: [string, string];
    /** One plain sentence describing the movement + that the camera does the work. */
    movementSentence: string;
    /** Which score + Muscle Age line, read from the real category. */
    outcomeLine: string;
    /** CTA label, e.g. "Continue". */
    ctaLabel: string;
  };
  levelCard: {
    /** Image band for the single level-confirm card. */
    cardImage: string;
    /** One-line story sentence on the card. */
    storyLine: string;
    /** Pill tags on the card — real duration + one real mechanic. */
    tags: IsotropyLevelTag[];
  };
}

export interface GameConfig {
  id: string;
  name: string;
  category: GameCategory;
  difficulty: 1 | 2 | 3;
  durationSeconds: number;
  isKriya360: boolean;
  isVisible?: boolean;
  /**
   * Opts this game into the reskinned isotropy-styled pre-game flow (mission
   * poster → briefing → single-level confirm + about-you → camera consent
   * gate) instead of the standard age_gender → basic_info → instructions
   * sequence. Present ONLY on the five "New Games" batch reskin activities.
   * Requires `isotropySetup` to also be set. Absent/false ⇒ zero behaviour
   * change — the game keeps today's standard flow.
   */
  usesIsotropySetup?: boolean;
  /** Content for the reskinned flow. Only read when `usesIsotropySetup` is true. */
  isotropySetup?: IsotropySetupContent;
  /**
   * Marks this game as one of the 9 Great Warrior Mission games (Pearl Spot
   * Hunt, Smash of a Soldier, Boots on Ground — 3 levels each). Present ONLY
   * on those 9 configs. Drives the dedicated "MISSION" filter tab on the
   * Movement Play launcher (`src/components/move/game-catalog.tsx`) — it does
   * not affect scoring, motion selection, or anything else that still reads
   * `category`.
   */
  isGreatWarriorMission?: boolean;
  /**
   * Marks this game as part of the "New Games" batch — the 30 games added
   * after the original Kriya V3 port. Drives the dedicated "NEW GAMES"
   * filter tab on the Movement Play launcher
   * (`src/components/move/game-catalog.tsx`) purely for discoverability; it
   * does not remove the game from its normal `category` tab and does not
   * affect scoring, motion selection, or anything else.
   */
  isNewGame?: boolean;
  sortOrder: number;
  description: string;
  basicInfo?: GameBasicInfo;
  missionInfo?: GameMissionInfo;
  swipeSlides?: InstructionSlide[];
  detailedInstructions?: DetailedInstructions;
  instructions: Array<{
    image: string;
    text: string;
  }>;
  calibration: {
    requiredLandmarks: string[];
    confidenceThreshold: number;
    instruction: string;
    requireDistanceBand?: boolean;
    requireStandingStraight?: boolean;
    requireArmsRelaxed?: boolean;
  };
  scoring: {
    metric: ScoringMetric;
    higherIsBetter: boolean;
    bands: ScoringBand[];
  };
}
