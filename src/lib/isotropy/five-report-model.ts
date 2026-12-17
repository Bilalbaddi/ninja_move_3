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
import { stapuMeasuredRows } from '@/lib/stapu/stapu-report';
import { kathakMeasuredRows } from '@/lib/kathak/kathak-report';
import { mangoMeasuredRows } from '@/lib/mango-season/mango-report';
import { marchMeasuredRows } from '@/lib/monsoon-lane/monsoon-march-report';
import { shikaraMeasuredRows } from '@/lib/shikara/shikara-report';
import { teaMeasuredRows } from '@/lib/tea-garden/tea-report';
import { hampiMeasuredRows } from '@/lib/hampi/hampi-report';
import { walkL2MeasuredRows, walkL3MeasuredRows, walkMeasuredRows, walkPracticeVerdict, type PracticeVerdict } from '@/lib/walk-speed/walk-report';
import { fsbL1MeasuredRows, fsbL2MeasuredRows, fsbL3MeasuredRows } from '@/lib/four-stage/fsb-report';
import { curlL1MeasuredRows, curlPracticeVerdict, curlResultVerdict, curlScoredMeasuredRows } from '@/lib/arm-curl/curl-report';
import {
  fullMeasuredRows, fullResultVerdict, kneeMeasuredRows, kneeResultVerdict, wallMeasuredRows, wallResultVerdict,
} from '@/lib/push-up/pu-report';

export type { PracticeVerdict };

/**
 * The result a scored level shows while its Isotropy is "coming soon" (Build
 * Spec A9: Strength shows no number until launched): the result in plain
 * units with its band, the published range for the player's age, and each
 * side. Shown in place of the Muscle Age card and the score.
 */
export interface ResultVerdict {
  /** "16.5 curls." or why nothing was measured. */
  headline: string;
  /** The typical range, or the band, and how the sides compared. */
  line: string;
  /** The label beside it ("Strength score · coming soon"). */
  band: string;
  /** The big number, or null when nothing was measured. */
  figure: { value: string; unit: string; caption: string } | null;
  /** Each side read, in the order read. */
  sides: { label: string; value: number }[];
  /** The published typical range for the player's age, when there is one. */
  range: { lo: number; hi: number; label: string } | null;
}

/** The result verdict for a level whose Isotropy is coming soon, or null for every other level. */
export function resultVerdictFor(gameId: string, raw: Record<string, unknown>): ResultVerdict | null {
  if (gameId === 'arm-curl-l2') return curlResultVerdict(raw, 2);
  if (gameId === 'arm-curl-l3') return curlResultVerdict(raw, 3);
  if (gameId === 'push-up-test-l1') return wallResultVerdict(raw);
  if (gameId === 'push-up-test-l2') return kneeResultVerdict(raw);
  if (gameId === 'push-up-test-l3') return fullResultVerdict(raw);
  return null;
}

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
  /**
   * A practice level (Build Spec A6): recorded, not scored, feeds nothing.
   * The report shows "Practice done." in place of a score.
   */
  practice?: boolean;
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
  'stapu-champion-l1': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How steady your standing leg stays while your other foot reaches out to tap, each leg on its own.',
    sidesNote: 'Each row names the leg you were standing on. Left and right are listed separately under What we measured.',
  },
  'stapu-champion-l2': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How far your free foot can reach to the side and across the front while your standing leg stays steady, each leg on its own.',
    sidesNote: 'Each row names the leg you were standing on. Left and right are listed separately under What we measured.',
  },
  'stapu-champion-l3': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How cleanly you land a one-leg hop, and how quickly each leg becomes still after it.',
    sidesNote: 'Each row names the leg you were standing on. Left and right are listed separately under What we measured.',
  },
  'kathak-chakkar-l1': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How steadily you turn on the spot, and how quickly you become still after the turn, turning each way.',
    sidesNote: 'Turns that started to your left and to your right are listed separately under What we measured.',
  },
  'kathak-chakkar-l2': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How steadily you turn all the way round, and how quickly you become still after, turning each way.',
    sidesNote: 'Turns that started to your left and to your right are listed separately under What we measured.',
  },
  'kathak-chakkar-l3': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How steadily you turn all the way round one way and straight back the other, and how quickly you become still after.',
    sidesNote: 'Each stage turn goes both ways: turn times and steps are listed for each direction, and settling by the direction of the last turn.',
  },
  'mango-season-l1': {
    ht: ['Thigh', 'Hip & Glutes', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How steadily you land a two-footed jump and become still, and how low and evenly you squat under control.',
    sidesNote: 'The knee line on landing is listed for each leg under What we measured.',
  },
  'mango-season-l2': {
    ht: ['Thigh', 'Hip & Glutes', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How steadily you land a two-footed jump and become still, how low and evenly you squat, and whether that control lasts from the first mango to the fifth.',
    sidesNote: 'The knee line on landing is listed for each leg under What we measured. First mango versus last shows whether control held up.',
  },
  'mango-season-l3': {
    ht: ['Thigh', 'Hip & Glutes', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How steadily you land a two-footed jump and become still, how low and evenly you squat, and whether that control lasts from the first mango to the eighth.',
    sidesNote: 'The knee line on landing is listed for each leg under What we measured. First mango versus last shows whether control held up over eight.',
  },
  'monsoon-lane-l1': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How high and how evenly you lift each knee while marching on the spot for two minutes, how steady you stay, and whether that lasts from the first half minute to the last.',
    sidesNote: 'The left and the right knee are listed separately under What we measured: how high each lifted, and how many steps cleared the water line on each side.',
  },
  'monsoon-lane-l2': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How high and how evenly you lift each knee, halfway to the hip like the clinic step test, while marching on the spot for two minutes, how steady you stay, and whether that lasts from the first half minute to the last.',
    sidesNote: 'The left and the right knee are listed separately under What we measured: how high each lifted, and how many steps cleared the water line on each side.',
  },
  'monsoon-lane-l3': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How high and how evenly you lift each knee, halfway to the hip, while marching on the spot for two minutes, and how steadily you hold one knee up for three seconds when each of four waves comes, then settle as the foot comes down.',
    sidesNote: 'The left and the right knee are listed separately under What we measured, and the holds through the waves for each standing leg: how many were held, the time on one leg, and the settling after.',
  },
  'shikara-dal-lake-l1': {
    ht: ['Core & Abdomen', 'Back', 'Shoulder'],
    responseOnly: false,
    reads: 'How steady your trunk stays, seated with both feet on the floor, while both arms sweep down to each side. Level 1 is the baseline the harder levels are read against.',
    sidesNote: 'Paddling to your left and to your right are listed separately under What we measured: strokes made, trunk tip and reach.',
  },
  'shikara-dal-lake-l2': {
    ht: ['Core & Abdomen', 'Back', 'Hip & Glutes', 'Shoulder'],
    responseOnly: false,
    reads: 'How steady your trunk stays while both arms sweep down to each side, seated with both feet lifted off the floor so only the seat holds you, and how long your feet stay up. Read against Level 1, a drop here shows how much you rely on your feet for support.',
    sidesNote: 'Paddling to your left and to your right are listed separately under What we measured, with each foot put down and the side you were paddling to when it touched.',
  },
  'shikara-dal-lake-l3': {
    ht: ['Thigh', 'Hip & Glutes', 'Core & Abdomen', 'Back'],
    responseOnly: false,
    reads: 'How steady your trunk stays while both arms sweep down to each side with no chair at all, holding a sitting position in the air, and how long and how low you hold it. Read against Level 2, a drop here shows the legs cannot yet hold the body steady without the seat.',
    sidesNote: 'Paddling to your left and to your right are listed separately under What we measured, with each stand-up and the side you were paddling to when it came.',
  },
  'tea-garden-darjeeling-l1': {
    ht: ['Hip & Glutes', 'Core & Abdomen', 'Lower Leg & Foot', 'Shoulder'],
    responseOnly: false,
    reads: 'How steadily you keep your balance, feet together, while you reach out to the side at waist height and then turn to look over your shoulder. Level 1 keeps both feet down: it is the baseline the one-leg levels are read against.',
    sidesNote: 'Reaching to your left and to your right are listed separately under What we measured: the reach managed, as a share of arm length, and how much the hips swayed.',
  },
  'tea-garden-darjeeling-l2': {
    ht: ['Hip & Glutes', 'Lower Leg & Foot', 'Core & Abdomen', 'Thigh'],
    responseOnly: false,
    reads: 'How steadily you stand on one leg while you reach out to the side at waist height, with the other foot lifted, and how long each leg held you. Read against Level 1, a drop here shows how much the second foot was holding you steady.',
    sidesNote: 'Standing on your left leg and on your right leg are listed separately under What we measured: time on each leg and how much of it was steady, the sway, and each early touch down.',
  },
  'tea-garden-darjeeling-l3': {
    ht: ['Hip & Glutes', 'Lower Leg & Foot', 'Core & Abdomen', 'Thigh'],
    responseOnly: false,
    reads: 'How steadily you stand on one leg for the whole of each pluck: reaching out to the side, then turning to look over your shoulder, the other foot lifted from the bush to the basket. Read against Level 2, a drop here shows how much the turn on one leg asks of your balance.',
    sidesNote: 'Standing on your left leg and on your right leg are listed separately under What we measured: time on each leg and how much of it was steady, the sway in the reach and in the turn, and each early touch down.',
  },
  'boulders-hampi-l1': {
    ht: ['Lower Leg & Foot', 'Thigh', 'Hip & Glutes', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How quickly your body becomes still after a wide sideways step onto one leg, how the knee holds its line and how far the trunk leans as you land, on each leg. Level 1 keeps one foot always on the ground: it is the baseline the leaps of the later levels are read against.',
    sidesNote: 'Landing on your left leg and on your right leg are listed separately under What we measured: still landings, time to steady, the knee and the trunk on landing, and every slide.',
  },
  'boulders-hampi-l2': {
    ht: ['Lower Leg & Foot', 'Thigh', 'Hip & Glutes', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How quickly your body becomes still after a small sideways leap onto one leg, how the knee holds its line and how far the trunk leans as you land, on each leg. The distance is the River Bank\'s: read against Level 1, a slower settle here shows what the leap itself asks of your landing.',
    sidesNote: 'Landing on your left leg and on your right leg are listed separately under What we measured: still landings, leaps, time to steady, the knee and the trunk on landing, and every slide.',
  },
  // Code X p.99, "Where the body works": front of hip and calf fully engaged;
  // buttocks, front and back of thigh and shin partly.
  'walk-speed-l1': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot'],
    responseOnly: false,
    practice: true,
    reads: 'A practice walk at your everyday pace. It teaches the walk and checks that the camera can see the path and you all the way between the two lamp posts. Nothing is scored here and nothing feeds your Isotropy Score; the next level times the same walk.',
  },
  // Same body map as Level 1 (Code X p.99).
  'walk-speed-l2': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot'],
    responseOnly: false,
    reads: 'Your usual walking speed: the 4-metre walk of the Short Physical Performance Battery, shortened for a room at home: timed between two lamp posts the camera places 2 metres apart from your height, at your everyday pace, the faster of two walks. Speed is scored against published averages by age and sex, with any stops inside the timed 4 metres. Under 1.0 m/s is low performance. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
  },
  // Same body map as Level 1 (Code X p.99).
  'walk-speed-l3': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot'],
    responseOnly: false,
    reads: 'Your fast walking speed: the same 2 metres between the lamp posts, walked as fast as is safe with no running, the better of two fast walks, scored against the Isotropy target of 2.0 m/s. Your gait speed reserve is the fast speed minus your everyday speed from the walk before them: the speed you have in hand. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
  },
  // Code X p.12, "Where the body works": side of hip, inner thigh, shin, calf,
  // ankle and foot fully engaged; side of trunk and lower back partly.
  'four-stage-balance-l1': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How long you hold the first two stances of the 4-Stage Balance Test (CDC STEADI): feet side by side, then one foot half forward, up to 10 seconds each, without moving your feet or touching the wall. The seconds held across both are scored against the published cut-off, with how steadily you stood: how often your hips left a small circle (2.5% of your height) for a fifth of a second or more, per 10 seconds. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
  },
  // Same body map as Level 1 (Code X p.12).
  'four-stage-balance-l2': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How long you hold all four stances of the 4-Stage Balance Test (CDC STEADI): feet side by side, one foot half forward, heel to toe and one leg, up to 10 seconds each, each tried only after the one before was held, without moving your feet or touching the wall. The seconds held across all four (most 40) are scored against the published cut-off: under 30 means heel to toe was not held for 10 seconds. With them, how steadily you stood: how often your hips left a small circle (2.5% of your height) for a fifth of a second or more, per 10 seconds. Seen from the front, the camera reads where your feet are only in part, and a foot set down just behind the other can be missed. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
  },
  // Same body map as Level 1 (Code X p.12).
  'four-stage-balance-l3': {
    ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'How long you hold the long tandem stand (the Health ABC extension of the 4-Stage Balance Test): heel to toe with your arms crossed, up to 30 seconds with your left foot in front and up to 30 seconds with your right, the better of two tries for each. A hold ends when a foot moves, your arms uncross or a hand goes to the wall. The mean of both feet is scored against the Isotropy target of 30 seconds, with how steadily you stood (how often your hips left a small circle, 2.5% of your height, for a fifth of a second or more, per 10 seconds) and how even the two sides were: the shorter hold divided by the longer. The camera sees you from the front, so it cannot tell which foot is in front: it asks you for each one and trusts you. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
    sidesNote: 'Your left foot in front and your right foot in front are listed separately under What we measured, with both tries where there were two.',
  },
  // Code X p.129, "Isotropies engaged and body map": front of upper arm fully
  // engaged; forearm and grip partly.
  'arm-curl-l1': {
    ht: ['Upper Arm', 'Forearm & Hand'],
    responseOnly: false,
    practice: true,
    reads: 'A practice of the 30-Second Arm Curl (Senior Fitness Test) with no weight: thirty seconds of curls with the arm nearer the phone, sitting side-on. It teaches the curl, straight to fully bent with the upper arm still, and checks that the camera can read your elbow all the way through. Nothing is scored here and nothing feeds your Isotropy Score; the next level counts the same curls with the curl weight, each arm. The Strength Isotropy is coming soon. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
    sidesNote: 'Level 1 reads one arm, the one nearer the phone. Level 2 reads each arm in turn.',
  },
  // Same body map as Level 1 (Code X p.129).
  'arm-curl-l2': {
    ht: ['Upper Arm', 'Forearm & Hand'],
    responseOnly: false,
    reads: 'The 30-Second Arm Curl of the Senior Fitness Test (Rikli 1999), with the standard weight: 2.3 kg for women, 3.6 kg for men. Each arm curls for thirty seconds, from straight to fully bent with the upper arm still, and a curl more than halfway up when the time ends still counts. The mean of both arms is read against the published norms for your sex, with the curls that stopped part way or swung the upper arm, and how even the two arms were (the weaker divided by the stronger). The camera reads the elbow from the side; it cannot see the weight, which you tell it. The Strength Isotropy is coming soon: until it opens, your curls are recorded and shown, with no Strength score. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
    sidesNote: 'Your right arm and your left arm are each counted for thirty seconds and listed separately under What we measured. The camera reads the arm nearer the phone, so the phone moves to your other side between them.',
  },
  // Same body map as Level 1 (Code X p.129).
  'arm-curl-l3': {
    ht: ['Upper Arm', 'Forearm & Hand'],
    responseOnly: false,
    reads: 'The 30-Second Arm Curl of the Senior Fitness Test with a heavier load: 1.5 times the standard weight, 3.4 kg for women, 5.4 kg for men. Each arm curls for thirty seconds, from straight to fully bent with the upper arm still, and a curl more than halfway up when the time ends still counts. The mean of both arms is read against the Isotropy target of 20 curls (the published norms are for the standard weight only), with the curls that stopped part way or swung the upper arm, and how even the two arms were (the weaker divided by the stronger). The camera reads the elbow from the side; it cannot see the weight, which you tell it. The Strength Isotropy is coming soon: until it opens, your curls are recorded and shown, with no Strength score. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
    sidesNote: 'Your right arm and your left arm are each counted for thirty seconds with the heavier weight and listed separately under What we measured. The camera reads the arm nearer the phone, so the phone moves to your other side between them.',
  },
  // Code X p.158, "Isotropies engaged and body map": chest, back of upper arm
  // and front of shoulder fully engaged; abdominals and upper back partly.
  'push-up-test-l1': {
    ht: ['Chest', 'Upper Arm', 'Shoulder', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'Wall push-ups, the first level of the Push-Up Test (CSEP): standing an arm\'s length from a wall, as many push-ups as you can, the body straight, the elbows bending to a right angle and pushing back to straight arms. The push-ups that reached a right angle with the body straight are counted against the Isotropy target of 20, with the depth: how many of all your push-ups went that deep. The camera reads your elbow and the line of your body from the side; the set ends when you rest or step back from the wall. Endurance is coming soon: until it opens, your push-ups are recorded and shown, with no Endurance score. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
    sidesNote: 'The camera reads the arm nearer the phone. Both arms do the push-up together.',
  },
  // Same body map (Code X p.158).
  'push-up-test-l2': {
    ht: ['Chest', 'Upper Arm', 'Shoulder', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'Knee push-ups, the Push-Up Test (CSEP) standard for women: kneeling on a mat with the ankles crossed, as many push-ups as you can without stopping, the body straight from head to knees, the elbows bending to a right angle and pushing back to straight arms. The test ends at the first push-up with the hips sagging or piking, or a rest. The push-ups that reached a right angle are counted against the CSEP bands for women, with the depth: how many of all your push-ups went that deep. The camera reads your elbow and the line from your shoulder to your knee from the side, the phone on the floor. Endurance is coming soon: until it opens, your push-ups are recorded and shown, with no Endurance score. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
    sidesNote: 'The camera reads the arm nearer the phone. Both arms do the push-up together.',
  },
  // Same body map (Code X p.158).
  'push-up-test-l3': {
    ht: ['Chest', 'Upper Arm', 'Shoulder', 'Core & Abdomen'],
    responseOnly: false,
    reads: 'Full push-ups, the Push-Up Test (CSEP) standard for men: in a plank on the toes on a mat, as many push-ups as you can without stopping, the body straight from head to heels, the elbows bending to a right angle and pushing back to straight arms. The test ends at the first push-up with the hips sagging or piking, the knees coming down, or a rest. The push-ups that reached a right angle are counted against the CSEP bands for men, with the depth: how many of all your push-ups went that deep. The camera reads your elbow, the line from your shoulder to your knee, and whether the knees stay off the mat, from the side, the phone on the floor. Endurance is coming soon: until it opens, your push-ups are recorded and shown, with no Endurance score. Isotropy describes performance; it does not diagnose, treat or prevent any condition.',
    sidesNote: 'The camera reads the arm nearer the phone. Both arms do the push-up together.',
  },
});

/** The verdict a practice level shows in place of a score, or null for a scored level. */
export function practiceVerdictFor(gameId: string, raw: Record<string, unknown>): PracticeVerdict | null {
  if (!FIVE_REPORT_ENTRIES[gameId]?.practice) return null;
  if (gameId.startsWith('walk-speed-')) return walkPracticeVerdict(raw);
  if (gameId === 'arm-curl-l1') return curlPracticeVerdict(raw);
  return { headline: 'Practice done.', line: 'Practice levels are recorded, not scored.', band: 'Practice · not scored' };
}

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
    case 'stapu-champion-l1':
      return stapuMeasuredRows(1, raw);
    case 'stapu-champion-l2':
      return stapuMeasuredRows(2, raw);
    case 'stapu-champion-l3':
      return stapuMeasuredRows(3, raw);
    case 'kathak-chakkar-l1':
      return kathakMeasuredRows(1, raw);
    case 'kathak-chakkar-l2':
      return kathakMeasuredRows(2, raw);
    case 'kathak-chakkar-l3':
      return kathakMeasuredRows(3, raw);
    case 'mango-season-l1':
      return mangoMeasuredRows(1, raw);
    case 'mango-season-l2':
      return mangoMeasuredRows(2, raw);
    case 'mango-season-l3':
      return mangoMeasuredRows(3, raw);
    case 'monsoon-lane-l1':
      return marchMeasuredRows(1, raw);
    case 'monsoon-lane-l2':
      return marchMeasuredRows(2, raw);
    case 'monsoon-lane-l3':
      return marchMeasuredRows(3, raw);
    case 'shikara-dal-lake-l1':
      return shikaraMeasuredRows(1, raw);
    case 'shikara-dal-lake-l2':
      return shikaraMeasuredRows(2, raw);
    case 'shikara-dal-lake-l3':
      return shikaraMeasuredRows(3, raw);
    case 'tea-garden-darjeeling-l1':
      return teaMeasuredRows(1, raw);
    case 'tea-garden-darjeeling-l2':
      return teaMeasuredRows(2, raw);
    case 'tea-garden-darjeeling-l3':
      return teaMeasuredRows(3, raw);
    case 'boulders-hampi-l1':
      return hampiMeasuredRows(1, raw);
    case 'boulders-hampi-l2':
      return hampiMeasuredRows(2, raw);
    case 'walk-speed-l1':
      return walkMeasuredRows(raw);
    case 'walk-speed-l2':
      return walkL2MeasuredRows(raw);
    case 'walk-speed-l3':
      return walkL3MeasuredRows(raw);
    case 'four-stage-balance-l1':
      return fsbL1MeasuredRows(raw);
    case 'four-stage-balance-l2':
      return fsbL2MeasuredRows(raw);
    case 'four-stage-balance-l3':
      return fsbL3MeasuredRows(raw);
    case 'arm-curl-l1':
      return curlL1MeasuredRows(raw);
    case 'arm-curl-l2':
      return curlScoredMeasuredRows(raw, 2);
    case 'arm-curl-l3':
      return curlScoredMeasuredRows(raw, 3);
    case 'push-up-test-l1':
      return wallMeasuredRows(raw);
    case 'push-up-test-l2':
      return kneeMeasuredRows(raw);
    case 'push-up-test-l3':
      return fullMeasuredRows(raw);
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
