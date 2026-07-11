import type { GameCategory, PoseMotion } from '@/components/move/pose-figure';

/**
 * Maps each real game config id (src/config/games) to its animated pose
 * figure variant on the redesigned Move grid. Unmapped games fall back to
 * their category's default motion.
 */
const GAME_MOTION_MAP: Record<string, PoseMotion> = {
  // Balance (BB)
  'balance-1': 'oneLeg',
  'balance-2': 'oneLeg',
  'balance-3': 'twinLeg',
  'balance-4': 'blindfold',
  // Reflex (NN)
  'reflex-1': 'catch',
  'reflex-2': 'catch',
  'reflex-3': 'catch',
  'reflex-4': 'tap',
  'reflex-5': 'crossTap',
  // ROM (FA)
  'shoulder-sunrise': 'shoulder',
  'backstitch': 'reach',
  'neck-compass': 'neck',
  'hip-hinge-arc': 'hinge',
  'windmill-reach': 'reach',
  'hand-swings': 'shoulder',
  // Mobility (KS)
  'mobility-1': 'reach',
  'mobility-2': 'hip',
  'mobility-3': 'hinge',
  'mobility-4': 'reach',
  'mobility-5': 'hip',
  'mobility-6': 'hip',
  // Posture
  'posture-1': 'posture',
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
