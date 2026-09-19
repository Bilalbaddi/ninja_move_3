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
import {
  GAME as KABADDI, REACHABLE_RAID_POINTS, REP_OPPORTUNITIES_TOTAL as KABADDI_REPS, creditedRepsTotal as kabaddiCredited,
} from '@/games/kabaddi-raiders-haryana/activity';
import {
  GAME as BHANGRA, REACHABLE_DHOL_BEATS, REP_OPPORTUNITIES_TOTAL as BHANGRA_REPS, creditedRepsTotal as bhangraCredited,
} from '@/games/bhangra-kickback/activity';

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
  /**
   * For activities that DO read left and right separately: the note shown in
   * place of "One combined reading". Absent = the combined-reading note.
   */
  sidesNote?: string;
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
  'ghat-akhada': {
    ht: ['Chest', 'Upper Arm', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How deep you press on every rep, and how steadily your body keeps its line on the way back up.',
  },
  'sonmarg-snow-signal': {
    ht: ['Shoulder', 'Upper Arm', 'Back'],
    responseOnly: false,
    reads: 'How far your arms travel overhead, and how completely you trace the arc back down.',
  },
  'flamingo-watch-rann': {
    ht: ['Hip & Glutes', 'Lower Leg & Foot', 'Back'],
    responseOnly: false,
    reads: 'How steadily you stand on one leg while you hinge down to a mark and rise again, each leg on its own.',
    sidesNote: 'Your right leg and left leg are listed separately under What we measured.',
  },
  'pugmark-trail': {
    ht: ['Core & Abdomen', 'Back', 'Hip & Glutes'],
    responseOnly: false,
    reads: 'How still your trunk and hips stay while one arm and the opposite leg reach out and hold.',
    sidesNote: 'Your left and right holds are listed separately under What we measured.',
  },
  'konark-wheel': {
    ht: ['Hip & Glutes', 'Thigh', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How freely your hips and knees switch from side to side while your upper body stays still.',
  },
  'jasmine-stringers-madurai': {
    ht: ['Forearm & Hand'],
    responseOnly: false,
    reads: 'How fully your fingers spread wide and close into a fist, catch after catch.',
  },
  'ras-lila-manipur': {
    ht: ['Neck & Head', 'Shoulder'],
    responseOnly: false,
    reads: 'How smoothly your neck glides forward and back while your head stays level and facing ahead.',
  },
  'baisakhi-harvest': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot'],
    responseOnly: false,
    reads: 'How low and evenly your hips, knees and ankles let you slide from side to side while your upper body stays still.',
  },
  'bihu-boat-race': {
    ht: ['Shoulder', 'Back', 'Upper Arm'],
    responseOnly: false,
    reads: 'How far your arms reach forward while lying face down, and how fully your upper back draws the elbows back.',
  },
  'net-haulers-neil-island': {
    ht: ['Shoulder', 'Back', 'Upper Arm'],
    responseOnly: false,
    reads: 'How far your shoulders draw the elbows back, and how fully your arms reach forward to reset.',
  },
  'zanskar-ice-crossing': {
    ht: ['Hip & Glutes', 'Core & Abdomen', 'Back'],
    responseOnly: false,
    reads: 'How steadily your hips and trunk hold a raised bridge while each leg lifts in turn.',
  },
  'mango-orchards-andhra': {
    ht: ['Shoulder', 'Upper Arm', 'Back'],
    responseOnly: false,
    reads: 'How far your arms and shoulder blades carry forward on a full reach, and how cleanly they return.',
  },
  'yakshagana-count': {
    ht: ['Forearm & Hand'],
    responseOnly: false,
    reads: 'How quickly and precisely your thumb meets each fingertip in turn, the fine control behind grip and dexterity.',
  },
  'gaur-dance-bastar': {
    ht: ['Hip & Glutes', 'Thigh', 'Back'],
    responseOnly: false,
    reads: 'How far your straight leg extends back and up from the hip, and how well you control it on the way down.',
  },
  'kandi-bearers-kedarnath': {
    ht: ['Shoulder', 'Neck & Head', 'Back'],
    responseOnly: false,
    reads: 'How fully your shoulders lift toward your ears and settle back down, with the arms kept still.',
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
 * A number inside a nested per-side object of rawData, or 0.
 *
 * @param raw The run's rawData.
 * @param part The nested object's key, e.g. `rightLeg` or `leftSide`.
 * @param key The number's key inside that object.
 */
export function sideCount(raw: Record<string, unknown>, part: string, key: string): number {
  const v = raw[part];
  return v !== null && typeof v === 'object' ? n(v as Record<string, unknown>, key) : 0;
}

/**
 * A true/false flag inside a nested per-side object of rawData (false when absent).
 *
 * @param raw The run's rawData.
 * @param part The nested object's key, e.g. `leftSide`.
 * @param key The flag's key inside that object.
 */
export function sideFlag(raw: Record<string, unknown>, part: string, key: string): boolean {
  const v = raw[part];
  return v !== null && typeof v === 'object' && (v as Record<string, unknown>)[key] === true;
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
        {
          label: 'Clean tucks',
          value: `${kabaddiCredited({ cleanTucksCompleted: n(raw, 'cleanTucksCompleted'), finalRaidTucksCompleted: n(raw, 'finalRaidTucksCompleted') })} of ${KABADDI_REPS}`,
        },
        { label: 'Final Raid tucks', value: `${n(raw, 'finalRaidTucksCompleted')} of ${KABADDI.FINAL_RAID_TUCK_COUNT}` },
        { label: 'Rocked or unfinished', value: String(n(raw, 'tucksIncompleteOrMomentumAssisted')) },
        // The reachable number, not the nominal cap: the HUD and the report
        // adapter already say "of 1"; this screen used to say "of 4".
        { label: 'Raid points', value: `${n(raw, 'raidPointsCollected')} of ${REACHABLE_RAID_POINTS}` },
      ];
    case 'bhangra-kickback':
      return [
        {
          label: 'Clean kickbacks',
          value: `${bhangraCredited({ cleanKicksCompleted: n(raw, 'cleanKicksCompleted'), baisakhiBeatKicksCompleted: n(raw, 'baisakhiBeatKicksCompleted') })} of ${BHANGRA_REPS}`,
        },
        { label: 'Baisakhi Beat kicks', value: `${n(raw, 'baisakhiBeatKicksCompleted')} of ${BHANGRA.BAISAKHI_KICK_COUNT}` },
        { label: 'Unfinished kicks', value: String(n(raw, 'kicksIncomplete')) },
        { label: 'Dhol beats', value: `${n(raw, 'dholBeatsCollected')} of ${REACHABLE_DHOL_BEATS}` },
      ];
    case 'ghat-akhada':
      return [
        { label: 'Full-depth reps', value: `${n(raw, 'realPrintsHit')} of 20` },
        { label: 'Decoy prints skipped', value: String(n(raw, 'decoysCorrectlyIgnored')) },
        { label: 'Decoy prints pressed', value: String(n(raw, 'decoysIncorrectlyPressed')) },
        { label: 'Mitti tokens', value: `${n(raw, 'mittiTokensCollected')} of 4` },
        {
          label: "Guru's Challenge",
          value: raw.guruChallengeAllSixClean === true ? 'All six clean' : raw.guruChallengeAttempted === true ? 'Reached' : 'Not reached',
        },
      ];
    case 'sonmarg-snow-signal':
      return [
        { label: 'Full sweeps', value: `${n(raw, 'realSweepsCompleted')} of 15` },
        { label: 'Snowstorm Rush sweeps', value: `${n(raw, 'rushSweepsCompleted')} of 7` },
        { label: 'Half arcs traced', value: String(n(raw, 'decoysIncorrectlyTraced')) },
        { label: 'Frost threads', value: `${n(raw, 'frostThreadsCollected')} of 3` },
      ];
    case 'flamingo-watch-rann':
      return [
        { label: 'Right leg marks', value: `${sideCount(raw, 'rightLeg', 'marksReached')} of 4` },
        { label: 'Left leg marks', value: `${sideCount(raw, 'leftLeg', 'marksReached')} of 4` },
        {
          label: 'Foot-downs (right · left)',
          value: `${sideCount(raw, 'rightLeg', 'footDownFaults')} · ${sideCount(raw, 'leftLeg', 'footDownFaults')}`,
        },
        {
          label: 'Standing-foot shifts (right · left)',
          value: `${sideCount(raw, 'rightLeg', 'standingFootShiftFaults')} · ${sideCount(raw, 'leftLeg', 'standingFootShiftFaults')}`,
        },
      ];
    case 'pugmark-trail':
      return [
        { label: 'Clean holds, left', value: String(sideCount(raw, 'leftSide', 'cleanHolds')) },
        { label: 'Clean holds, right', value: String(sideCount(raw, 'rightSide', 'cleanHolds')) },
        {
          label: 'Wobbles (left · right)',
          value: `${sideCount(raw, 'leftSide', 'wobbleFaults')} · ${sideCount(raw, 'rightSide', 'wobbleFaults')}`,
        },
        {
          label: 'Hip faults (left · right)',
          value: `${sideCount(raw, 'leftSide', 'hipRotationOrSagFaults')} · ${sideCount(raw, 'rightSide', 'hipRotationOrSagFaults')}`,
        },
        {
          label: 'Startle reactions',
          value: String(sideCount(raw, 'leftSide', 'startleReactionFaults') + sideCount(raw, 'rightSide', 'startleReactionFaults')),
        },
        {
          label: 'Pugmark casts',
          value: `${(sideFlag(raw, 'leftSide', 'castEarned') ? 1 : 0) + (sideFlag(raw, 'rightSide', 'castEarned') ? 1 : 0)} of 2`,
        },
      ];
    case 'konark-wheel':
      return [
        { label: 'Clean switches', value: `${n(raw, 'cleanSwitchesCompleted')} of 20` },
        { label: 'Utsav double-switches', value: `${n(raw, 'utsavDoubleSwitchesCompleted')} of 8` },
        { label: 'Missed or wobbled', value: String(n(raw, 'switchesMissedOrWobbled')) },
        { label: 'Ghungroo bells', value: `${n(raw, 'ghungroBellsCollected')} of 4` },
      ];
    case 'jasmine-stringers-madurai':
      return [
        { label: 'Clean catches', value: `${n(raw, 'freshCatchesCompleted')} of 20` },
        { label: 'Thousand-Petal Rush catches', value: `${n(raw, 'rushCatchesCompleted')} of 11` },
        { label: 'Wilted buds caught', value: String(n(raw, 'wiltedBudsIncorrectlyCaught')) },
        { label: 'Jasmine buds', value: `${n(raw, 'jasmineBudsCollected')} of 4` },
        {
          label: 'Hands tracked',
          value: n(raw, 'handsDetected') === 2 ? 'Both hands' : n(raw, 'handsDetected') === 1 ? 'One hand' : 'Not recorded',
        },
      ];
    case 'ras-lila-manipur':
      return [
        { label: 'Clean glides', value: `${n(raw, 'cleanGlidesCompleted')} of 20` },
        { label: 'Ras Lila Finale glides', value: `${n(raw, 'finaleGlidesCompleted')} of 10` },
        { label: 'Missed or off-centre', value: String(n(raw, 'glidesMissedOrOffCentre')) },
        { label: 'Tilt or turn faults', value: String(n(raw, 'tiltOrTurnFaults')) },
        { label: 'Firefly lamps', value: `${n(raw, 'fireflyLampsCollected')} of 4` },
      ];
    case 'baisakhi-harvest':
      return [
        { label: 'Full-depth slides', value: `${n(raw, 'fullDepthRepsCompleted')} of 20` },
        { label: 'Golden Harvest Rush double-reps', value: `${n(raw, 'rushDoubleRepsCompleted')} of 8` },
        { label: 'Missed or shallow', value: String(n(raw, 'repsMissedOrShallow')) },
        { label: 'Decoy marks slid to', value: String(n(raw, 'decoysIncorrectlySlidTo')) },
        { label: 'Wheat sheaves', value: `${n(raw, 'wheatSheavesCollected')} of 4` },
      ];
    case 'bihu-boat-race':
      return [
        { label: 'Clean strokes', value: `${n(raw, 'cleanStrokesCompleted')} of 15` },
        { label: 'Final Stretch strokes', value: `${n(raw, 'finalStretchStrokesCompleted')} of 6` },
        { label: 'Early or late strokes', value: String(n(raw, 'strokesEarlyOrLate')) },
        { label: 'River reeds', value: `${n(raw, 'riverReedsCollected')} of 3` },
      ];
    case 'net-haulers-neil-island':
      return [
        { label: 'Clean pulls', value: `${n(raw, 'cleanPullsCompleted')} of 20` },
        { label: 'Tide Turn heaves', value: `${n(raw, 'tideTurnHeavesCompleted')} of 8` },
        { label: 'Missed or unfinished', value: String(n(raw, 'pullsMissedOrIncomplete')) },
        { label: 'Shell beads', value: `${n(raw, 'shellBeadsCollected')} of 4` },
      ];
    case 'zanskar-ice-crossing':
      return [
        { label: 'Clean marches', value: `${n(raw, 'cleanMarchesCompleted')} of 20` },
        { label: 'Frozen Crossing marches', value: `${n(raw, 'frozenCrossingMarchesCompleted')} of 8` },
        { label: 'Hip sags', value: String(n(raw, 'hipSagFaults')) },
        { label: 'Ice crystals', value: `${n(raw, 'iceCrystalsCollected')} of 4` },
      ];
    case 'mango-orchards-andhra':
      return [
        { label: 'Full-reach picks', value: `${n(raw, 'cleanPicksCompleted')} of 15` },
        { label: 'Monsoon Rush catches', value: `${n(raw, 'monsoonRushCatchesCompleted')} of 6` },
        { label: 'Missed or rushed', value: String(n(raw, 'picksMissedOrRushed')) },
        { label: 'Ripe mangoes', value: `${n(raw, 'ripeMangoesCollected')} of 3` },
      ];
    case 'yakshagana-count':
      return [
        { label: 'Clean touches', value: `${n(raw, 'correctTouchesCompleted')} of 24` },
        { label: 'Performance beat touches', value: `${n(raw, 'performanceBeatTouchesCompleted')} of 11` },
        { label: 'Skipped or out of order', value: String(n(raw, 'touchesSkippedOrOutOfOrder')) },
        { label: 'Full sequences', value: String(n(raw, 'fullSequencesCompleted')) },
        { label: 'Beat counts', value: `${n(raw, 'beatCountsCollected')} of 4` },
      ];
    case 'gaur-dance-bastar':
      return [
        { label: 'Clean kicks', value: `${n(raw, 'cleanKicksCompleted')} of 20` },
        { label: 'Festival Circle kicks', value: `${n(raw, 'festivalCircleKicksCompleted')} of 8` },
        { label: 'Bent-knee or low kicks', value: String(n(raw, 'kicksBentKneeOrLowHeight')) },
        { label: 'Feather beads', value: `${n(raw, 'featherBeadsCollected')} of 4` },
      ];
    case 'kandi-bearers-kedarnath':
      return [
        { label: 'Clean shrugs', value: `${n(raw, 'cleanShrugsCompleted')} of 24` },
        { label: 'Final Ascent shrugs', value: `${n(raw, 'finalAscentShrugsCompleted')} of 10` },
        { label: 'Half shrugs or arm swings', value: String(n(raw, 'shrugsHalfEffortOrArmSwing')) },
        { label: 'Prayer flags', value: `${n(raw, 'prayerFlagsCollected')} of 4` },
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
