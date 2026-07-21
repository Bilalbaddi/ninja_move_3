import type { GameCategory, PoseMotion } from '@/components/move/pose-figure';

/**
 * Maps each real game config id (src/config/games) to its animated pose
 * figure variant on the redesigned Move grid. Unmapped games fall back to
 * their category's default motion.
 */
const GAME_MOTION_MAP: Record<string, PoseMotion> = {
  // Reflex
  'fish-tap-l1': 'fishTapL1',
  'fish-tap-l2': 'fishTapL2',
  'fish-tap': 'fishTapL3',
  'fish-tap-l4': 'fishTapL4',
  'chuvadukal-footwork-l1': 'stepTargetL1',
  'chuvadukal-footwork-l2': 'stepTargetL2',
  'chuvadukal-footwork': 'stepTargetL3',
  'snake-strike-l1': 'snakeStrikeL1',
  'snake-strike-l2': 'snakeStrikeL2',
  'snake-strike': 'snakeStrikeL3',
  // Balance
  'cat-stance': 'catStance',
  'peacock-stance': 'peacockStance',
  // Mobility
  'flamingo-shoulder-sunrise': 'flamingoSunrise',
  'great-warrior-l1': 'warriorKickL1',
  'great-warrior-l2': 'warriorKickL2',
  'high-kick': 'warriorKickL3',
  'horse-stance-sidebend': 'horseSideBend',
  'elephant-stance': 'elephantStance',
  'meipayattu-bodywave': 'bodyWaveVertical',
  'wave-sweep-l2': 'waveSweepH',
  'wave-sweep-l3': 'waveSweepUD',
  'wave-sweep-l4': 'waveSweepCompass',
  'snake-coil': 'spinalCoil',
  'ankle-rocker': 'ankleRocker',
  'standing-hip-opener': 'hipAbduction',
  'reach-and-rise': 'reachRise',
  'cross-body-reach': 'crossBodyReach',
};

const CATEGORY_DEFAULT_MOTION: Record<GameCategory, PoseMotion> = {
  balance: 'oneLeg',
  reflex: 'catch',
  rom: 'shoulder',
  mobility: 'hip',
  posture: 'posture',
};

/** Resolve the pose motion for a game id + category. */
export function getGameMotion(gameId: string, category: GameCategory): PoseMotion {
  return GAME_MOTION_MAP[gameId] ?? CATEGORY_DEFAULT_MOTION[category] ?? 'posture';
}
