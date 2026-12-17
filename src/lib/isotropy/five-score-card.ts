/**
 * five-score-card.ts — everything the score card shows for the five
 * activities, derived OUTSIDE the component (the reference rule: the card
 * computes nothing).
 *
 * The score and Muscle Age come from each activity's own scorer — the same
 * function its detailed report already uses — so the card and the report can
 * never disagree. Every other number is the engine's own count.
 */
import type { GameConfig } from '@/config/games/types';
import { paramFor } from '@/config/isotropy/five-activities';
import type { ScoreCardParameter } from '@/lib/isotropy/score-card-copy';
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import type { ScoreCardShortfall } from '@/components/games/shared/activity-score-card';

import { computeNagadaDuelScore } from '@/games/nagada-duel/scoring';
import type { RawGameData as NagadaRaw } from '@/games/nagada-duel/types';
import { computeLivingRootBridgeScore } from '@/games/living-root-bridge/scoring';
import type { RawGameData as LivingRootRaw } from '@/games/living-root-bridge/types';
import { computeMallakhambPoleScore } from '@/games/mallakhamb-pole/scoring';
import type { RawGameData as MallakhambRaw } from '@/games/mallakhamb-pole/types';
import { computeKabaddiRaidersScore } from '@/games/kabaddi-raiders-haryana/scoring';
import { creditedRepsTotal as kabaddiCredited } from '@/games/kabaddi-raiders-haryana/activity';
import type { RawGameData as KabaddiRaw } from '@/games/kabaddi-raiders-haryana/types';
import { computeBhangraKickbackScore } from '@/games/bhangra-kickback/scoring';
import { creditedRepsTotal as bhangraCredited } from '@/games/bhangra-kickback/activity';
import type { RawGameData as BhangraRaw } from '@/games/bhangra-kickback/types';
import { computeGhatAkhadaScore } from '@/games/ghat-akhada/scoring';
import type { RawGameData as GhatRaw } from '@/games/ghat-akhada/types';
import { computeSonmargSnowSignalScore } from '@/games/sonmarg-snow-signal/scoring';
import type { RawGameData as SonmargRaw } from '@/games/sonmarg-snow-signal/types';
import { computeFlamingoWatchScore } from '@/games/flamingo-watch-rann/scoring';
import type { RawGameData as FlamingoRaw } from '@/games/flamingo-watch-rann/types';
import { computePugmarkTrailScore } from '@/games/pugmark-trail/scoring';
import type { RawGameData as PugmarkRaw } from '@/games/pugmark-trail/types';
import { computeKonarkWheelScore } from '@/games/konark-wheel/scoring';
import type { RawGameData as KonarkRaw } from '@/games/konark-wheel/types';
import { computeJasmineStringersMaduraiScore } from '@/games/jasmine-stringers-madurai/scoring';
import type { RawGameData as JasmineRaw } from '@/games/jasmine-stringers-madurai/types';
import { computeRasLilaScore } from '@/games/ras-lila-manipur/scoring';
import type { RawGameData as RasLilaRaw } from '@/games/ras-lila-manipur/types';
import { computeBaisakhiHarvestScore } from '@/games/baisakhi-harvest/scoring';
import type { RawGameData as BaisakhiRaw } from '@/games/baisakhi-harvest/types';
import { computeBihuBoatRaceScore } from '@/games/bihu-boat-race/scoring';
import type { RawGameData as BihuRaw } from '@/games/bihu-boat-race/types';
import { computeNetHaulersScore } from '@/games/net-haulers-neil-island/scoring';
import type { RawGameData as NetHaulersRaw } from '@/games/net-haulers-neil-island/types';
import { computeZanskarIceCrossingScore } from '@/games/zanskar-ice-crossing/scoring';
import type { RawGameData as ZanskarRaw } from '@/games/zanskar-ice-crossing/types';
import { computeMangoOrchardsScore } from '@/games/mango-orchards-andhra/scoring';
import type { RawGameData as MangoRaw } from '@/games/mango-orchards-andhra/types';
import { computeYakshaganaCountScore } from '@/games/yakshagana-count/scoring';
import type { RawGameData as YakshaganaRaw } from '@/games/yakshagana-count/types';
import { computeGaurDanceScore } from '@/games/gaur-dance-bastar/scoring';
import type { RawGameData as GaurRaw } from '@/games/gaur-dance-bastar/types';
import { computeKandiBearersScore } from '@/games/kandi-bearers-kedarnath/scoring';
import type { RawGameData as KandiRaw } from '@/games/kandi-bearers-kedarnath/types';
import { computeStapuL1Score } from '@/games/stapu-champion-l1/scoring';
import type { RawGameData as StapuL1Raw } from '@/games/stapu-champion-l1/types';
import { computeStapuL2Score } from '@/games/stapu-champion-l2/scoring';
import type { RawGameData as StapuL2Raw } from '@/games/stapu-champion-l2/types';
import { computeStapuL3Score } from '@/games/stapu-champion-l3/scoring';
import type { RawGameData as StapuL3Raw } from '@/games/stapu-champion-l3/types';
import { stapuTakeaway } from '@/lib/stapu/stapu-report';
import { computeKathakChakkarL1Score } from '@/games/kathak-chakkar-l1/scoring';
import type { RawGameData as KathakL1Raw } from '@/games/kathak-chakkar-l1/types';
import { computeKathakChakkarL2Score } from '@/games/kathak-chakkar-l2/scoring';
import type { RawGameData as KathakL2Raw } from '@/games/kathak-chakkar-l2/types';
import { computeKathakChakkarL3Score } from '@/games/kathak-chakkar-l3/scoring';
import type { RawGameData as KathakL3Raw } from '@/games/kathak-chakkar-l3/types';
import { kathakTakeaway } from '@/lib/kathak/kathak-report';
import { computeMangoSeasonL1Score } from '@/games/mango-season-l1/scoring';
import type { RawGameData as MangoSeasonL1Raw } from '@/games/mango-season-l1/types';
import { computeMangoSeasonL2Score } from '@/games/mango-season-l2/scoring';
import type { RawGameData as MangoSeasonL2Raw } from '@/games/mango-season-l2/types';
import { computeMangoSeasonL3Score } from '@/games/mango-season-l3/scoring';
import type { RawGameData as MangoSeasonL3Raw } from '@/games/mango-season-l3/types';
import { mangoTakeaway } from '@/lib/mango-season/mango-report';
import { computeMonsoonLaneL1Score } from '@/games/monsoon-lane-l1/scoring';
import type { RawGameData as MonsoonLaneL1Raw } from '@/games/monsoon-lane-l1/types';
import { computeMonsoonLaneL2Score } from '@/games/monsoon-lane-l2/scoring';
import type { RawGameData as MonsoonLaneL2Raw } from '@/games/monsoon-lane-l2/types';
import { computeMonsoonLaneL3Score } from '@/games/monsoon-lane-l3/scoring';
import type { RawGameData as MonsoonLaneL3Raw } from '@/games/monsoon-lane-l3/types';
import { marchTakeaway } from '@/lib/monsoon-lane/monsoon-march-report';
import { computeShikaraDalLakeL1Score } from '@/games/shikara-dal-lake-l1/scoring';
import type { RawGameData as ShikaraDalLakeL1Raw } from '@/games/shikara-dal-lake-l1/types';
import { computeShikaraDalLakeL2Score } from '@/games/shikara-dal-lake-l2/scoring';
import type { RawGameData as ShikaraDalLakeL2Raw } from '@/games/shikara-dal-lake-l2/types';
import { computeShikaraDalLakeL3Score } from '@/games/shikara-dal-lake-l3/scoring';
import type { RawGameData as ShikaraDalLakeL3Raw } from '@/games/shikara-dal-lake-l3/types';
import { shikaraTakeaway } from '@/lib/shikara/shikara-report';
import { computeTeaGardenL1Score } from '@/games/tea-garden-darjeeling-l1/scoring';
import type { RawGameData as TeaGardenL1Raw } from '@/games/tea-garden-darjeeling-l1/types';
import { computeTeaGardenL2Score } from '@/games/tea-garden-darjeeling-l2/scoring';
import type { RawGameData as TeaGardenL2Raw } from '@/games/tea-garden-darjeeling-l2/types';
import { computeTeaGardenL3Score } from '@/games/tea-garden-darjeeling-l3/scoring';
import type { RawGameData as TeaGardenL3Raw } from '@/games/tea-garden-darjeeling-l3/types';
import { teaTakeaway } from '@/lib/tea-garden/tea-report';
import { computeHampiL1Score } from '@/games/boulders-hampi-l1/scoring';
import type { RawGameData as HampiL1Raw } from '@/games/boulders-hampi-l1/types';
import { computeHampiL2Score } from '@/games/boulders-hampi-l2/scoring';
import type { RawGameData as HampiL2Raw } from '@/games/boulders-hampi-l2/types';
import { hampiTakeaway } from '@/lib/hampi/hampi-report';
import { computeWalkL2Score } from '@/games/walk-speed-l2/scoring';
import type { RawGameData as WalkL2Raw } from '@/games/walk-speed-l2/types';
import { computeWalkL3Score } from '@/games/walk-speed-l3/scoring';
import type { RawGameData as WalkL3Raw } from '@/games/walk-speed-l3/types';
import { walkL2Takeaway, walkL3Takeaway } from '@/lib/walk-speed/walk-report';
import { computeFsbL1Score } from '@/games/four-stage-balance-l1/scoring';
import type { RawGameData as FsbL1Raw } from '@/games/four-stage-balance-l1/types';
import { computeFsbL2Score } from '@/games/four-stage-balance-l2/scoring';
import type { RawGameData as FsbL2Raw } from '@/games/four-stage-balance-l2/types';
import { computeFsbL3Score } from '@/games/four-stage-balance-l3/scoring';
import type { RawGameData as FsbL3Raw } from '@/games/four-stage-balance-l3/types';
import { fsbL1Takeaway, fsbL2Takeaway, fsbL3Takeaway } from '@/lib/four-stage/fsb-report';

/** What the shell passes to ActivityScoreCard. */
export interface ScoreCardInputs {
  parameter: ScoreCardParameter;
  /** 0–100, or null when nothing was read. */
  score: number | null;
  /** Years, or null when nothing was read. */
  muscleAge: number | null;
  shortfall: ScoreCardShortfall | undefined;
  takeaway: ScoreCardTakeaway | null;
}

interface Scored {
  displayScore: number;
  musculage: number;
}

interface Adapter {
  eventNoun: string;
  score: (raw: Record<string, unknown>, age: number) => Scored;
  takeaway: (raw: Record<string, unknown>) => ScoreCardTakeaway;
}

const tone = (fix: boolean): 'good' | 'watch' => (fix ? 'watch' : 'good');

const ADAPTERS: Record<string, Adapter> = {
  'nagada-duel': {
    eventNoun: 'beats',
    score: (raw, age) => computeNagadaDuelScore(raw as unknown as NagadaRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as NagadaRaw;
      const fix = r.decoysIncorrectlyActedOn > 0;
      return {
        kind: 'reading',
        headline: `${r.liveCuesAnswered + r.stormCuesAnswered} beats answered`,
        stat: { value: String(r.decoysCorrectlyIgnored), label: 'Decoys held', note: fix ? 'Some moved early' : 'All held', tone: tone(fix) },
        tip: fix ? 'Wait for the beat before you move.' : 'Move the moment the beat lands.',
      };
    },
  },
  'living-root-bridge': {
    eventNoun: 'steps',
    score: (raw, age) => computeLivingRootBridgeScore(raw as unknown as LivingRootRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as LivingRootRaw;
      const fix = r.wetRootMarksSteppedOn > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanStepsCompleted} clean steps`,
        stat: { value: String(r.longestCleanStreak), label: 'Best streak', note: fix ? 'Wet roots cost you' : 'Clean crossing', tone: tone(fix) },
        tip: r.flatFootedStumbles > 0 ? 'Lift the toes before the heel lands.' : 'Hold each step a beat longer.',
      };
    },
  },
  'mallakhamb-pole': {
    eventNoun: 'holds',
    score: (raw, age) => computeMallakhambPoleScore(raw as unknown as MallakhambRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as MallakhambRaw;
      const fix = r.sagFaults > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanHoldsCompleted} clean holds`,
        stat: { value: String(r.exhibitionHoldsCompleted), label: 'Exhibition', note: fix ? 'Hips sagged' : 'Level holds', tone: tone(fix) },
        tip: fix ? 'Keep your hips on the line until it fades.' : 'Lower slowly between holds.',
      };
    },
  },
  'kabaddi-raiders-haryana': {
    eventNoun: 'tucks',
    score: (raw, age) => computeKabaddiRaidersScore(raw as unknown as KabaddiRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as KabaddiRaw;
      const fix = r.tucksIncompleteOrMomentumAssisted > 0;
      return {
        kind: 'reading',
        headline: `${kabaddiCredited(r)} clean tucks`,
        stat: { value: String(r.finalRaidTucksCompleted), label: 'Final raid', note: fix ? 'Some rocked' : 'Clean tucks', tone: tone(fix) },
        tip: fix ? 'Keep your shoulders flat as you curl.' : 'Bring the knees down slowly.',
      };
    },
  },
  'bhangra-kickback': {
    eventNoun: 'kicks',
    score: (raw, age) => computeBhangraKickbackScore(raw as unknown as BhangraRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as BhangraRaw;
      const fix = r.kicksIncomplete > 0;
      return {
        kind: 'reading',
        headline: `${bhangraCredited(r)} clean kicks`,
        stat: { value: String(r.baisakhiBeatKicksCompleted), label: 'Baisakhi', note: fix ? 'Some unfinished' : 'Controlled', tone: tone(fix) },
        tip: fix ? 'Bring each kick fully back down.' : 'Reach a little further back.',
      };
    },
  },
  'ghat-akhada': {
    eventNoun: 'reps',
    score: (raw, age) => computeGhatAkhadaScore(raw as unknown as GhatRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as GhatRaw;
      const fix = r.decoysIncorrectlyPressed > 0;
      return {
        kind: 'reading',
        headline: `${r.realPrintsHit} full-depth reps`,
        stat: { value: String(r.decoysCorrectlyIgnored), label: 'Decoys skipped', note: fix ? 'Some decoys pressed' : 'All skipped', tone: tone(fix) },
        tip: fix ? 'Wait for the bright print before you lower.' : 'Keep your hips level with your shoulders.',
      };
    },
  },
  'sonmarg-snow-signal': {
    eventNoun: 'sweeps',
    score: (raw, age) => computeSonmargSnowSignalScore(raw as unknown as SonmargRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as SonmargRaw;
      const fix = r.decoysIncorrectlyTraced > 0;
      return {
        kind: 'reading',
        headline: `${r.realSweepsCompleted} full sweeps`,
        stat: { value: String(r.rushSweepsCompleted), label: 'Rush', note: fix ? 'Some half arcs traced' : 'Full arcs only', tone: tone(fix) },
        tip: fix
          ? 'Let the half-height arc pass untraced.'
          : r.realSweepsMissedOrShortened > 0
            ? 'Trace the whole arc, top to bottom.'
            : 'Keep the sweep smooth all the way down.',
      };
    },
  },
  'flamingo-watch-rann': {
    eventNoun: 'marks',
    score: (raw, age) => computeFlamingoWatchScore(raw as unknown as FlamingoRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as FlamingoRaw;
      const marks = r.rightLeg.marksReached + r.leftLeg.marksReached;
      const footDowns = r.rightLeg.footDownFaults + r.leftLeg.footDownFaults;
      const fix = footDowns > 0;
      return {
        kind: 'reading',
        headline: `${marks} of 8 marks reached`,
        stat: { value: String(footDowns), label: 'Foot-downs', note: fix ? 'Lifted foot touched down' : 'Foot stayed up', tone: tone(fix) },
        tip: fix ? 'Reach only as far as you can with the foot still up.' : 'Hinge from the hip, not the low back.',
      };
    },
  },
  'pugmark-trail': {
    eventNoun: 'holds',
    score: (raw, age) => computePugmarkTrailScore(raw as unknown as PugmarkRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as PugmarkRaw;
      const holds = r.leftSide.cleanHolds + r.rightSide.cleanHolds;
      const hipFaults = r.leftSide.hipRotationOrSagFaults + r.rightSide.hipRotationOrSagFaults;
      const fix = hipFaults > 0;
      return {
        kind: 'reading',
        headline: `${holds} clean holds`,
        stat: { value: String(hipFaults), label: 'Hip faults', note: fix ? 'Hips turned or sagged' : 'Hips stayed square', tone: tone(fix) },
        tip: fix ? 'Keep both hips level as the leg goes back.' : 'Stay still through the alarm call.',
      };
    },
  },
  'konark-wheel': {
    eventNoun: 'switches',
    score: (raw, age) => computeKonarkWheelScore(raw as unknown as KonarkRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as KonarkRaw;
      const fix = r.switchesMissedOrWobbled > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanSwitchesCompleted} clean switches`,
        stat: { value: String(r.utsavDoubleSwitchesCompleted), label: 'Utsav', note: fix ? 'Some wobbled' : 'Shoulders still', tone: tone(fix) },
        tip: fix ? 'Let the knees move and keep the shoulders level.' : 'Sink a little lower into the stance.',
      };
    },
  },
  'jasmine-stringers-madurai': {
    eventNoun: 'catches',
    score: (raw, age) => computeJasmineStringersMaduraiScore(raw as unknown as JasmineRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as JasmineRaw;
      const fix = r.wiltedBudsIncorrectlyCaught > 0;
      return {
        kind: 'reading',
        headline: `${r.freshCatchesCompleted} clean catches`,
        stat: { value: String(r.rushCatchesCompleted), label: 'Rush', note: fix ? 'Some wilted buds caught' : 'Fresh buds only', tone: tone(fix) },
        tip: fix
          ? 'Let the dull, wilted bud fall past.'
          : r.freshCatchesMissed > 0
            ? 'Open the fingers fully, then close to a full fist.'
            : 'Keep the spread wide on every catch.',
      };
    },
  },
  'ras-lila-manipur': {
    eventNoun: 'glides',
    score: (raw, age) => computeRasLilaScore(raw as unknown as RasLilaRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as RasLilaRaw;
      const fix = r.tiltOrTurnFaults > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanGlidesCompleted} clean glides`,
        stat: { value: String(r.finaleGlidesCompleted), label: 'Finale', note: fix ? 'Some tilted or turned' : 'Head stayed level', tone: tone(fix) },
        tip: fix ? 'Keep your eyes level as the chin moves.' : 'Make each glide slow and smooth.',
      };
    },
  },
  'baisakhi-harvest': {
    eventNoun: 'slides',
    score: (raw, age) => computeBaisakhiHarvestScore(raw as unknown as BaisakhiRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as BaisakhiRaw;
      const fix = r.decoysIncorrectlySlidTo > 0;
      return {
        kind: 'reading',
        headline: `${r.fullDepthRepsCompleted} full-depth slides`,
        stat: { value: String(r.rushDoubleRepsCompleted), label: 'Rush', note: fix ? 'Some slides too shallow' : 'Full depth', tone: tone(fix) },
        tip: fix ? 'Sink all the way down before you rise.' : 'Keep your shoulders level as you slide.',
      };
    },
  },
  'bihu-boat-race': {
    eventNoun: 'strokes',
    score: (raw, age) => computeBihuBoatRaceScore(raw as unknown as BihuRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as BihuRaw;
      const fix = r.strokesEarlyOrLate > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanStrokesCompleted} clean strokes`,
        stat: { value: String(r.finalStretchStrokesCompleted), label: 'Final Stretch', note: fix ? 'Some off the beat' : 'In time', tone: tone(fix) },
        tip: fix ? 'Wait for the target, then pull.' : 'Reach a little further before each pull.',
      };
    },
  },
  'net-haulers-neil-island': {
    eventNoun: 'pulls',
    score: (raw, age) => computeNetHaulersScore(raw as unknown as NetHaulersRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as NetHaulersRaw;
      const fix = r.pullsMissedOrIncomplete > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanPullsCompleted} clean pulls`,
        stat: { value: String(r.tideTurnHeavesCompleted), label: 'Tide Turn', note: fix ? 'Some pulls unfinished' : 'Full pulls', tone: tone(fix) },
        tip: fix ? 'Finish each pull with a full reach forward.' : 'Squeeze the shoulder blades as the elbows go back.',
      };
    },
  },
  'zanskar-ice-crossing': {
    eventNoun: 'marches',
    score: (raw, age) => computeZanskarIceCrossingScore(raw as unknown as ZanskarRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as ZanskarRaw;
      const fix = r.hipSagFaults > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanMarchesCompleted} clean marches`,
        stat: { value: String(r.frozenCrossingMarchesCompleted), label: 'Frozen Crossing', note: fix ? 'Hips sagged at times' : 'Hips held level', tone: tone(fix) },
        tip: fix ? 'Squeeze your glutes to keep the hips up as each knee lifts.' : 'Lift each knee a little higher.',
      };
    },
  },
  'mango-orchards-andhra': {
    eventNoun: 'picks',
    score: (raw, age) => computeMangoOrchardsScore(raw as unknown as MangoRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as MangoRaw;
      const fix = r.picksMissedOrRushed > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanPicksCompleted} full-reach picks`,
        stat: { value: String(r.monsoonRushCatchesCompleted), label: 'Monsoon Rush', note: fix ? 'Some picks short or rushed' : 'Full reach', tone: tone(fix) },
        tip: fix ? 'Straighten both arms fully before you bring them back.' : 'Let the shoulder blades glide forward on each reach.',
      };
    },
  },
  'yakshagana-count': {
    eventNoun: 'touches',
    score: (raw, age) => computeYakshaganaCountScore(raw as unknown as YakshaganaRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as YakshaganaRaw;
      const fix = r.touchesSkippedOrOutOfOrder > 0;
      return {
        kind: 'reading',
        headline: `${r.correctTouchesCompleted} clean touches`,
        stat: { value: String(r.performanceBeatTouchesCompleted), label: 'Performance beat', note: fix ? 'Some out of order' : 'In order', tone: tone(fix) },
        tip: fix ? 'Say the order in your head: index, middle, ring, little.' : 'Press each fingertip firmly before moving on.',
      };
    },
  },
  'gaur-dance-bastar': {
    eventNoun: 'kicks',
    score: (raw, age) => computeGaurDanceScore(raw as unknown as GaurRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as GaurRaw;
      const fix = r.kicksBentKneeOrLowHeight > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanKicksCompleted} clean kicks`,
        stat: { value: String(r.festivalCircleKicksCompleted), label: 'Festival Circle', note: fix ? 'Some bent or low' : 'Straight and high', tone: tone(fix) },
        tip: fix ? 'Lock the knee straight before the leg goes back.' : 'Keep the chest tall as the leg rises.',
      };
    },
  },
  'kandi-bearers-kedarnath': {
    eventNoun: 'shrugs',
    score: (raw, age) => computeKandiBearersScore(raw as unknown as KandiRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as KandiRaw;
      const fix = r.shrugsHalfEffortOrArmSwing > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanShrugsCompleted} clean shrugs`,
        stat: { value: String(r.finalAscentShrugsCompleted), label: 'Final Ascent', note: fix ? 'Some half or swung' : 'Full and still', tone: tone(fix) },
        tip: fix ? 'Lift the shoulders all the way and keep the arms hanging still.' : 'Pause for a beat at the top of each shrug.',
      };
    },
  },
  'stapu-champion-l1': {
    eventNoun: 'taps',
    score: (raw, age) => computeStapuL1Score(raw as unknown as StapuL1Raw, age),
    takeaway: (raw) => stapuTakeaway(1, raw),
  },
  'stapu-champion-l2': {
    eventNoun: 'reaches',
    score: (raw, age) => computeStapuL2Score(raw as unknown as StapuL2Raw, age),
    takeaway: (raw) => stapuTakeaway(2, raw),
  },
  'stapu-champion-l3': {
    eventNoun: 'landings',
    score: (raw, age) => computeStapuL3Score(raw as unknown as StapuL3Raw, age),
    takeaway: (raw) => stapuTakeaway(3, raw),
  },
  'kathak-chakkar-l1': {
    eventNoun: 'turns',
    score: (raw, age) => computeKathakChakkarL1Score(raw as unknown as KathakL1Raw, age),
    takeaway: (raw) => kathakTakeaway(1, raw),
  },
  'kathak-chakkar-l2': {
    eventNoun: 'turns',
    score: (raw, age) => computeKathakChakkarL2Score(raw as unknown as KathakL2Raw, age),
    takeaway: (raw) => kathakTakeaway(2, raw),
  },
  'kathak-chakkar-l3': {
    eventNoun: 'turns',
    score: (raw, age) => computeKathakChakkarL3Score(raw as unknown as KathakL3Raw, age),
    takeaway: (raw) => kathakTakeaway(3, raw),
  },
  'mango-season-l1': {
    eventNoun: 'mangoes',
    score: (raw, age) => computeMangoSeasonL1Score(raw as unknown as MangoSeasonL1Raw, age),
    takeaway: (raw) => mangoTakeaway(1, raw),
  },
  'mango-season-l2': {
    eventNoun: 'mangoes',
    score: (raw, age) => computeMangoSeasonL2Score(raw as unknown as MangoSeasonL2Raw, age),
    takeaway: (raw) => mangoTakeaway(2, raw),
  },
  'mango-season-l3': {
    eventNoun: 'mangoes',
    score: (raw, age) => computeMangoSeasonL3Score(raw as unknown as MangoSeasonL3Raw, age),
    takeaway: (raw) => mangoTakeaway(3, raw),
  },
  'monsoon-lane-l1': {
    eventNoun: 'steps',
    score: (raw, age) => computeMonsoonLaneL1Score(raw as unknown as MonsoonLaneL1Raw, age),
    takeaway: (raw) => marchTakeaway(1, raw),
  },
  'monsoon-lane-l2': {
    eventNoun: 'steps',
    score: (raw, age) => computeMonsoonLaneL2Score(raw as unknown as MonsoonLaneL2Raw, age),
    takeaway: (raw) => marchTakeaway(2, raw),
  },
  'monsoon-lane-l3': {
    eventNoun: 'steps',
    score: (raw, age) => computeMonsoonLaneL3Score(raw as unknown as MonsoonLaneL3Raw, age),
    takeaway: (raw) => marchTakeaway(3, raw),
  },
  'shikara-dal-lake-l1': {
    eventNoun: 'strokes',
    score: (raw, age) => computeShikaraDalLakeL1Score(raw as unknown as ShikaraDalLakeL1Raw, age),
    takeaway: (raw) => shikaraTakeaway(1, raw),
  },
  'shikara-dal-lake-l2': {
    eventNoun: 'strokes',
    score: (raw, age) => computeShikaraDalLakeL2Score(raw as unknown as ShikaraDalLakeL2Raw, age),
    takeaway: (raw) => shikaraTakeaway(2, raw),
  },
  'shikara-dal-lake-l3': {
    eventNoun: 'strokes',
    score: (raw, age) => computeShikaraDalLakeL3Score(raw as unknown as ShikaraDalLakeL3Raw, age),
    takeaway: (raw) => shikaraTakeaway(3, raw),
  },
  'tea-garden-darjeeling-l1': {
    eventNoun: 'plucks',
    score: (raw, age) => computeTeaGardenL1Score(raw as unknown as TeaGardenL1Raw, age),
    takeaway: (raw) => teaTakeaway(1, raw),
  },
  'tea-garden-darjeeling-l2': {
    eventNoun: 'plucks',
    score: (raw, age) => computeTeaGardenL2Score(raw as unknown as TeaGardenL2Raw, age),
    takeaway: (raw) => teaTakeaway(2, raw),
  },
  'tea-garden-darjeeling-l3': {
    eventNoun: 'plucks',
    score: (raw, age) => computeTeaGardenL3Score(raw as unknown as TeaGardenL3Raw, age),
    takeaway: (raw) => teaTakeaway(3, raw),
  },
  'boulders-hampi-l1': {
    eventNoun: 'landings',
    score: (raw, age) => computeHampiL1Score(raw as unknown as HampiL1Raw, age),
    takeaway: (raw) => hampiTakeaway(1, raw),
  },
  'boulders-hampi-l2': {
    eventNoun: 'landings',
    score: (raw, age) => computeHampiL2Score(raw as unknown as HampiL2Raw, age),
    takeaway: (raw) => hampiTakeaway(2, raw),
  },
  // Level 1 is practice and has no adapter (no score card, straight to the report).
  'walk-speed-l2': {
    eventNoun: 'walks',
    score: (raw, age) => computeWalkL2Score(raw as unknown as WalkL2Raw, age),
    takeaway: (raw) => walkL2Takeaway(raw),
  },
  'walk-speed-l3': {
    eventNoun: 'walks',
    score: (raw, age) => computeWalkL3Score(raw as unknown as WalkL3Raw, age),
    takeaway: (raw) => walkL3Takeaway(raw),
  },
  'four-stage-balance-l1': {
    eventNoun: 'stances',
    score: (raw, age) => computeFsbL1Score(raw as unknown as FsbL1Raw, age),
    takeaway: (raw) => fsbL1Takeaway(raw),
  },
  'four-stage-balance-l2': {
    eventNoun: 'stances',
    score: (raw, age) => computeFsbL2Score(raw as unknown as FsbL2Raw, age),
    takeaway: (raw) => fsbL2Takeaway(raw),
  },
  'four-stage-balance-l3': {
    eventNoun: 'holds',
    score: (raw, age) => computeFsbL3Score(raw as unknown as FsbL3Raw, age),
    takeaway: (raw) => fsbL3Takeaway(raw),
  },
};

function num(raw: Record<string, unknown>, key: string): number {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

/**
 * The score-card inputs for one finished run, or null if this activity has
 * no adapter (the shell then goes straight to the detailed report).
 *
 * No-reading rule: a run whose engine banked no points at all
 * (baseScore + bonusScore === 0) shows the card's "No reading taken" state —
 * never a score of 0 and never a Muscle Age.
 */
export function scoreCardInputsFor(
  config: GameConfig,
  rawData: Record<string, unknown>,
  age: number,
): ScoreCardInputs | null {
  const adapter = ADAPTERS[config.id];
  const parameter = paramFor(config);
  if (!adapter || !parameter) return null;

  const banked = num(rawData, 'baseScore') + num(rawData, 'bonusScore');
  if (banked <= 0) {
    return {
      parameter,
      score: null,
      muscleAge: null,
      shortfall: { activeSeconds: null, events: 0, eventNoun: adapter.eventNoun },
      takeaway: null,
    };
  }

  const scored = adapter.score(rawData, age);
  return {
    parameter,
    score: Math.max(0, Math.min(100, Math.round(scored.displayScore))),
    muscleAge: Math.round(scored.musculage),
    shortfall: undefined,
    takeaway: adapter.takeaway(rawData),
  };
}
