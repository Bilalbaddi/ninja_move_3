/**
 * five-report-model.ts — what the detailed report shows for the five
 * activities, in the shape the reference result screen
 * (kriya-v3-main/src/components/isotropy/screens/report.tsx) needs.
 *
 * The reference reads this from its catalogue; the five are not in that
 * catalogue, so their entries live here. `ht` (body regions coloured on the
 * map) and `reads` are PROPOSALS written from each activity's own config —
 * have them clinically reviewed before release.
 *
 * Every measured row is an engine count, with the same totals the previous
 * report printed.
 */
import type { Param } from '@/config/isotropy/five-activities';

/** The reference's ten body regions (catalogue REGIONS). */
export type BodyRegion =
  | 'Neck & Head'
  | 'Shoulder'
  | 'Chest'
  | 'Upper Arm'
  | 'Forearm & Hand'
  | 'Back'
  | 'Core & Abdomen'
  | 'Hip & Glutes'
  | 'Thigh'
  | 'Lower Leg & Foot';

export interface FiveReportEntry {
  /** Regions the reading colours. Empty for a reaction-time reading. */
  ht: BodyRegion[];
  /** True when the activity measures response time, not a muscle. */
  responseOnly: boolean;
  /** "What this reads", in whole sentences. */
  reads: string;
}

export const FIVE_REPORT_ENTRIES: Readonly<Record<string, FiveReportEntry>> = Object.freeze({
  'nagada-duel': {
    ht: [],
    responseOnly: true,
    reads: 'How fast your body answers a beat you have just heard or seen, and how well you hold still when the beat is a decoy.',
  },
  'living-root-bridge': {
    ht: ['Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How steadily you place each heel-down, toes-up step and hold it before the next one.',
  },
  'mallakhamb-pole': {
    ht: ['Hip & Glutes', 'Core & Abdomen', 'Shoulder'],
    responseOnly: false,
    reads: 'How steadily you lift your hips to the line and keep them level through each hold.',
  },
  'kabaddi-raiders-haryana': {
    ht: ['Core & Abdomen', 'Hip & Glutes'],
    responseOnly: false,
    reads: 'How far and how cleanly your hips curl your knees up, with your shoulders staying flat.',
  },
  'bhangra-kickback': {
    ht: ['Hip & Glutes', 'Thigh'],
    responseOnly: false,
    reads: 'How far your leg travels back behind you, and how well you control it on the way down.',
  },
});

export interface MeasuredRow {
  label: string;
  value: string;
}

function n(raw: Record<string, unknown>, key: string): number {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

/**
 * The "What we measured" rows for one run, from the engine's own counts.
 *
 * @param gameId The route game id.
 * @param raw The run's rawData.
 */
export function measuredRowsFor(gameId: string, raw: Record<string, unknown>): MeasuredRow[] {
  switch (gameId) {
    case 'nagada-duel':
      return [
        { label: 'Live cues answered', value: `${n(raw, 'liveCuesAnswered')} of 30` },
        { label: 'Storm cues answered', value: `${n(raw, 'stormCuesAnswered')} of 14` },
        { label: 'Decoys held', value: String(n(raw, 'decoysCorrectlyIgnored')) },
        { label: 'Embers collected', value: `${n(raw, 'embersCollected')} of 6` },
      ];
    case 'living-root-bridge':
      return [
        { label: 'Clean steps', value: `${n(raw, 'cleanStepsCompleted')} of 24` },
        { label: 'Wet-root faults', value: String(n(raw, 'wetRootMarksSteppedOn')) },
        { label: 'Longest clean streak', value: String(n(raw, 'longestCleanStreak')) },
        { label: 'Rain pearls', value: `${n(raw, 'rainPearlsCollected')} of 4` },
      ];
    case 'mallakhamb-pole':
      return [
        { label: 'Clean table holds', value: `${n(raw, 'cleanHoldsCompleted')} of 15` },
        { label: 'Exhibition holds', value: `${n(raw, 'exhibitionHoldsCompleted')} of 3` },
        { label: 'Sag faults', value: String(n(raw, 'sagFaults')) },
        { label: 'Rope knots', value: `${n(raw, 'ropeKnotsCollected')} of 3` },
      ];
    case 'kabaddi-raiders-haryana':
      return [
        { label: 'Clean tucks', value: `${n(raw, 'cleanTucksCompleted')} of 8` },
        { label: 'Final Raid tucks', value: `${n(raw, 'finalRaidTucksCompleted')} of 5` },
        { label: 'Rocked or unfinished', value: String(n(raw, 'tucksIncompleteOrMomentumAssisted')) },
        { label: 'Raid points', value: `${n(raw, 'raidPointsCollected')} of 4` },
      ];
    case 'bhangra-kickback':
      return [
        { label: 'Clean kickbacks', value: `${n(raw, 'cleanKicksCompleted')} of 10` },
        { label: 'Baisakhi Beat kicks', value: `${n(raw, 'baisakhiBeatKicksCompleted')} of 5` },
        { label: 'Unfinished kicks', value: String(n(raw, 'kicksIncomplete')) },
        { label: 'Dhol beats', value: `${n(raw, 'dholBeatsCollected')} of 4` },
      ];
    default:
      return [];
  }
}

/** The six directions, in the reference's order for the "one of six" strip. */
export const SIX_DIRECTIONS: readonly Param[] = Object.freeze([
  'Balance',
  'Reflex',
  'Mobility',
  'Flexibility',
  'Posture',
  'Strength',
]);
