// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The stage-turn "How it Works" pose check for Kathak Chakkar Level 3 —
 * DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`, the same way as Levels 1 and 2's.
 *
 * Samples the clip on the REAL rig and checks the brief's steps: standing
 * facing the phone, arms relaxed, inside the circle; turning on the spot in
 * small steps (a planted foot never slides, a swinging foot clears the floor)
 * all the way round one way; facing the phone at the turning point; straight
 * back all the way round the other way; facing the phone again at the stop;
 * one closing step to feet together; palms joined at the chest; held still for
 * the three seconds.
 *
 * It then projects the demo's landmarks into the PHONE's view and feeds them
 * through the REAL, unmodified `TurnTracker` (one per segment, 4 quarters
 * each, as the round runs a `LEVEL3_PLAN` stage turn), `StepCounter` and
 * `SettleTracker`: every segment must be read as the full turn called, in its
 * own direction, the turn back must start before the change counts as a stall,
 * and every hold must be a steady finish.
 *
 * Frame: harness world, her starting frame. She faces +Z, her left is +X.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import {
  KATHAK_CHAKKAR_L3_CLIP as CLIP, KATHAK_L3_CHAPTERS, KATHAK_L3_CHANGE_PAUSE_MS, KATHAK_L3_STEP_MS,
  KATHAK_L3_STEPS_PER_SEGMENT, KATHAK_L3_TURNS, type KathakStageTurn,
} from '../clips/kathak-chakkar-l3';
import { KATHAK_HOLD_MS, KATHAK_RIG } from '../clips/kathak-chakkar-l1';
import { KATHAK_ALPANA_RADIUS } from '../props/kathak-chakkar-l1-props';
import { KATHAK_L3_ALPANA_OUTER, KATHAK_L3_LAMPS } from '../props/kathak-chakkar-l3-props';
import { KATHAK_CHAIR } from '../kathak-classroom';
import {
  KATHAK_HALL_ROWS, KATHAK_STAGE_EDGE, KATHAK_STAGE_HARMONIUM, KATHAK_STAGE_TABLA, KATHAK_STAGE_TEACHER,
} from '../kathak-stage-night';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { IDX, bodySizes, hipMidY, leftDirOf, shoulderRatio, type Lm } from '@/lib/kathak/kathak-geometry';
import { ARMS_BELOW_TR, ARMS_NEAR_SW } from '@/lib/kathak/kathak-calibration';
import { TurnTracker } from '@/lib/kathak/kathak-turn';
import { StepCounter } from '@/lib/kathak/kathak-steps';
import { HOLD_MS, SettleTracker, handsAtChest } from '@/lib/kathak/kathak-settle';
import { CHANGE_STALL_MS, LEVEL3_PLAN, STEADY_LIMIT_S } from '@/lib/kathak/kathak-round';
import { loadBody, type BodyHarness } from './body-harness';

const FRAME_MS = 33;
const ASPECT = 9 / 16;
const PHONE = { z: KATHAK_RIG.ankleZ + 3, y: 0.9, focal: 1.1 };

let body: BodyHarness;
const W = (n: string): THREE.Vector3 => body.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());

function view(p: THREE.Vector3): { x: number; y: number } {
  const d = PHONE.z - p.z;
  return { x: 0.5 + (p.x / (PHONE.focal * d)) / ASPECT, y: 0.5 + (PHONE.y - p.y) / (PHONE.focal * d) };
}

function faceCos(): number {
  const nose = W('Bip01_MNose');
  const head = W('Bip01_Head');
  return nose.sub(head).setY(0).normalize().z;
}

function landmarks(t: number): Lm[] {
  body.poseTo(CLIP, t);
  const lm: Lm[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const put = (i: number, bone: string, visibility = 0.95): void => {
    lm[i] = { ...view(W(bone)), visibility };
  };
  const c = faceCos();
  const faceVis = c > 0.3 ? 0.95 : c < -0.2 ? 0.1 : 0.45;
  put(IDX.NOSE, 'Bip01_MNose', faceVis);
  put(IDX.L_EYE, 'Bip01_LEye', faceVis);
  put(IDX.R_EYE, 'Bip01_REye', faceVis);
  put(IDX.L_SHOULDER, 'Bip01_L_UpperArm');
  put(IDX.R_SHOULDER, 'Bip01_R_UpperArm');
  put(IDX.L_WRIST, 'Bip01_L_Hand');
  put(IDX.R_WRIST, 'Bip01_R_Hand');
  put(IDX.L_HIP, 'Bip01_L_Thigh');
  put(IDX.R_HIP, 'Bip01_R_Thigh');
  put(IDX.L_KNEE, 'Bip01_L_Calf');
  put(IDX.R_KNEE, 'Bip01_R_Calf');
  put(IDX.L_ANKLE, 'Bip01_L_Foot');
  put(IDX.R_ANKLE, 'Bip01_R_Foot');
  return lm;
}

const ROWS: { rule: string; got: string; ok: boolean }[] = [];
const row = (rule: string, got: string, ok: boolean): void => { ROWS.push({ rule, got, ok }); };
const cm = (m: number): string => (m * 100).toFixed(1);
const word = (s: 'L' | 'R'): 'left' | 'right' => (s === 'L' ? 'left' : 'right');
const otherSide = (s: 'L' | 'R'): 'L' | 'R' => (s === 'L' ? 'R' : 'L');

beforeAll(async () => {
  body = await loadBody();
}, 60000);

describe('kathak-chakkar-l3 · one way, then the other, and the stillness after', () => {
  it('the clip is played by the deck, one chapter per card', () => {
    const deck = buildActivityDeck('kathak-chakkar-l3');
    expect(deck?.length).toBe(KATHAK_L3_CHAPTERS.length);
    deck?.forEach((card, i) => {
      const ch = KATHAK_L3_CHAPTERS[i];
      const span = (ch.toMs - ch.fromMs) / (ch.rate ?? 1);
      expect(card.ms ?? 0, `card ${card.id} (${i}) shows its whole chapter`).toBeGreaterThanOrEqual(span);
    });
  });

  it('the clip turns the way LEVEL3_PLAN calls: stage turns that reverse, alternating, starting to the left', () => {
    KATHAK_L3_TURNS.forEach((t, i) => {
      expect(word(t.dir)).toBe(LEVEL3_PLAN[i].dir);
      expect(LEVEL3_PLAN[i].quarters).toBe(8);
      expect(LEVEL3_PLAN[i].reverseHalfway).toBe(true);
      expect(Math.abs(t.yawTurn - t.yawFrom)).toBe(360);
      expect(t.yawTo).toBe(t.yawFrom);
    });
  });

  it('stands, turns all the way round one way and straight back, stops and holds the way the activity reads it', () => {
    body.poseTo(CLIP, 0);
    const lm0 = landmarks(0);
    const sizes = bodySizes(lm0, ASPECT);
    const leftDir = leftDirOf(lm0);
    const line = hipMidY(lm0) - ARMS_BELOW_TR * sizes.TR;
    const relaxed = ([[IDX.L_WRIST, IDX.L_HIP], [IDX.R_WRIST, IDX.R_HIP]] as const).every(([w, h]) =>
      lm0[w].y > line && Math.abs(lm0[w].x - lm0[h].x) * ASPECT <= ARMS_NEAR_SW * sizes.SW0);
    row('start: arms relaxed (the calibration gate\'s rule)', relaxed ? 'yes' : 'no', relaxed);
    row('start: facing the phone (face seen)', faceCos().toFixed(2), faceCos() > 0.95);

    // ── Feet and arms: every step of both segments of every stage turn. ──
    let worstSlide = 0;
    let worstSink = 0;
    let worstFeetOut = 0;
    let lowestSwing = Infinity;
    let worstArm = Infinity;
    for (const t of KATHAK_L3_TURNS) {
      for (const [from, lead] of [[t.start, t.dir], [t.backStart, otherSide(t.dir)]] as const) {
        for (let i = 0; i < KATHAK_L3_STEPS_PER_SEGMENT; i += 1) {
          const t0 = from + i * KATHAK_L3_STEP_MS;
          const swing = i % 2 === 0 ? lead : otherSide(lead);
          const planted = otherSide(swing);
          body.poseTo(CLIP, t0);
          const a0 = W(`Bip01_${planted}_Foot`);
          let apex = 0;
          for (let s = t0; s <= t0 + KATHAK_L3_STEP_MS; s += 10) {
            body.poseTo(CLIP, s);
            const a = W(`Bip01_${planted}_Foot`);
            worstSlide = Math.max(worstSlide, Math.hypot(a.x - a0.x, a.z - a0.z));
            worstSink = Math.max(worstSink, Math.abs(a.y - a0.y));
            apex = Math.max(apex, W(`Bip01_${swing}_Foot`).y - a.y);
            for (const side of ['L', 'R']) {
              const f = W(`Bip01_${side}_Toe0`);
              worstFeetOut = Math.max(worstFeetOut, Math.hypot(f.x, f.z - KATHAK_RIG.ankleZ));
            }
            const hl = W('Bip01_L_Hand'); const hr = W('Bip01_R_Hand');
            const pl = W('Bip01_L_Thigh'); const pr = W('Bip01_R_Thigh');
            worstArm = Math.min(worstArm, Math.hypot(hl.x - pl.x, hl.z - pl.z), Math.hypot(hr.x - pr.x, hr.z - pr.z));
          }
          lowestSwing = Math.min(lowestSwing, apex);
        }
      }
    }
    row('a planted foot never slides while she turns (ankle, horizontal)', `${(worstSlide * 1000).toFixed(1)} mm`, worstSlide < 0.004);
    row('a planted foot never lifts or sinks', `${(worstSink * 1000).toFixed(1)} mm`, worstSink < 0.003);
    row('every step lifts the ankle at least 0.06 LL (the step rule)', `${cm(lowestSwing)} cm = ${(lowestSwing / KATHAK_RIG.legLength).toFixed(3)} LL`, lowestSwing / KATHAK_RIG.legLength > 0.08);
    row('the toes stay inside the painted circle', `${cm(worstFeetOut)} cm of ${cm(KATHAK_ALPANA_RADIUS)}`, worstFeetOut < KATHAK_ALPANA_RADIUS - 0.08);
    row('the hands hang clear of the hips while turning', `${cm(worstArm)} cm`, worstArm > 0.1);

    // ── The game's own trackers, segment by segment, as the round runs a stage turn. ──
    for (const turn of KATHAK_L3_TURNS) {
      const name = `stage turn ${word(turn.dir)}`;
      for (const [half, label] of [[turn.halfway, 'first'], [turn.backHalfway, 'back']] as const) {
        body.poseTo(CLIP, half);
        const sh = W('Bip01_L_UpperArm').sub(W('Bip01_R_UpperArm')).setY(0).normalize();
        row(`${name}: ${label} turn halfway, the back square to the phone`, sh.x.toFixed(3), sh.x < -0.99);
      }
      const steps = new StepCounter(sizes.LL);
      // The first segment: a full turn in the called direction, to the turning point.
      const a = new TurnTracker({
        goAt: turn.go, called: word(turn.dir), quarters: 4, startFacing: 'front', LL: sizes.LL, SW0: sizes.SW0, aspect: ASPECT, leftDir,
      });
      let b: TurnTracker | null = null;
      let tpSeen: number | null = null;
      let stepsA = 0;
      let stepsB = 0;
      for (let t = turn.go; t <= turn.arrive + 600; t += FRAME_MS) {
        const lm = landmarks(t);
        const stepped = steps.step(t, lm);
        if (!a.arrived) {
          if (stepped && a.started) stepsA += 1;
          a.step(t, lm, steps.steps);
          if (a.arrived) {
            tpSeen = t;
            b = new TurnTracker({
              goAt: t, called: word(otherSide(a.direction === 'left' ? 'L' : 'R')), quarters: 4, startFacing: 'front',
              LL: sizes.LL, SW0: sizes.SW0, aspect: ASPECT, leftDir,
            });
          }
        } else if (b && !b.arrived) {
          if (stepped && b.started) stepsB += 1;
          b.step(t, lm, steps.steps);
        }
      }
      row(`${name}: first turn read as a full turn (4 quarters), arrived at the turning point`, `${a.quarters} quarters, arrived ${a.arrived}`, a.quarters === 4 && a.arrived);
      row(`${name}: the turning point is read as she faces the phone, not at the back`, `${a.arrivalAt} (turning point ${Math.round(turn.turningPoint)}, halfway ${Math.round(turn.halfway)})`,
        a.arrivalAt !== null && a.arrivalAt > turn.turningPoint - KATHAK_L3_STEP_MS * 2 && a.arrivalAt <= turn.backStart);
      row(`${name}: first turn's direction read from the head`, String(a.direction), a.direction === word(turn.dir));
      row(`${name}: first turn's time, never a race`, `${a.turnSec()} s`, (a.turnSec() ?? 0) > 4);
      row(`${name}: the phone's step counter sees steps in the first turn`, `${stepsA} of ${KATHAK_L3_STEPS_PER_SEGMENT}`, stepsA >= 3);
      body.poseTo(CLIP, turn.turningPoint + KATHAK_L3_CHANGE_PAUSE_MS / 2);
      row(`${name}: facing the phone at the turning point`, faceCos().toFixed(3), faceCos() > 0.99);
      row(`${name}: the turn back starts well before the change counts as a stall`,
        `${b?.startAt === null || !b ? 'never' : `${b.startAt - (tpSeen ?? 0)} ms`} (stall ${CHANGE_STALL_MS} ms)`,
        !!b && b.startAt !== null && tpSeen !== null && b.startAt - tpSeen < CHANGE_STALL_MS);
      row(`${name}: turn back read as a full turn (4 quarters), arrived`, `${b?.quarters} quarters, arrived ${b?.arrived}`, !!b && b.quarters === 4 && b.arrived);
      row(`${name}: turn back's direction read from the head: it changed`, String(b?.direction), b?.direction === word(otherSide(turn.dir)));
      row(`${name}: turn back's time, never a race`, `${b?.turnSec()} s`, (b?.turnSec() ?? 0) > 4);
      row(`${name}: the phone's step counter sees steps in the turn back`, `${stepsB} of ${KATHAK_L3_STEPS_PER_SEGMENT}`, stepsB >= 3);
      const minRatio = Math.min(...[turn.halfway, turn.backHalfway].map((t) => shoulderRatio(landmarks(t), ASPECT, sizes.SW0)));
      row(`${name}: shoulders wide again at the back, both turns`, minRatio.toFixed(2), minRatio >= 0.85);
      checkHold(turn, sizes.LL, KATHAK_L3_TURNS[KATHAK_L3_TURNS.indexOf(turn) + 1]);
    }

    // ── The stage: the chair within reach, the musicians and the teacher clear of her circle, the hall below the edge. ──
    const chairR = Math.hypot(KATHAK_CHAIR.x, KATHAK_CHAIR.z - KATHAK_RIG.ankleZ);
    row('the chair stands outside the circle, within reach', `${cm(chairR)} cm from the centre`, chairR > KATHAK_ALPANA_RADIUS + 0.1 && chairR < 0.85);
    const people = [KATHAK_STAGE_TABLA, KATHAK_STAGE_HARMONIUM, { x: KATHAK_STAGE_TEACHER.shownX, z: KATHAK_STAGE_TEACHER.z }];
    const nearest = Math.min(...people.map((p) => Math.hypot(p.x, p.z - KATHAK_RIG.ankleZ)));
    row('the musicians and the teacher stand back, clear of the painted floor', `${cm(nearest)} cm (floor ${cm(KATHAK_L3_ALPANA_OUTER)})`, nearest > KATHAK_L3_ALPANA_OUTER + 0.4);
    row('everyone on stage is behind her (none between her and the phone)', 'z', people.every((p) => p.z < -0.9));
    row('the lamps stand on the stage, in front of her circle', `${cm(KATHAK_L3_LAMPS.z)} cm`, KATHAK_L3_LAMPS.z > KATHAK_RIG.ankleZ + KATHAK_L3_ALPANA_OUTER && KATHAK_L3_LAMPS.z < KATHAK_STAGE_EDGE.footlightZ);
    row('the full hall sits in front of the stage edge and below it', KATHAK_HALL_ROWS.map((r) => `${r.z}/${r.head}`).join(' '),
      KATHAK_HALL_ROWS.every((r) => r.z > KATHAK_STAGE_EDGE.z && r.head < 0.05));

    console.log(ROWS.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.rule}: ${r.got}`).join('\n'));
    expect(ROWS.filter((r) => !r.ok).map((r) => `${r.rule}: ${r.got}`)).toEqual([]);
  }, 300000);
});

function checkHold(turn: KathakStageTurn, LL: number, next: KathakStageTurn | undefined): void {
  const name = `stop after stage turn ${word(turn.dir)}`;
  const settle = new SettleTracker(turn.closing, LL, ASPECT);
  const steps = new StepCounter(LL);
  let wobble = false;
  for (let t = turn.closing; t <= turn.holdTo + 600; t += FRAME_MS) {
    const lm = landmarks(t);
    const stepped = steps.step(t, lm);
    for (const e of settle.step(t, lm, stepped, steps.lifted)) if (e.kind === 'wobble') wobble = true;
  }
  row(`${name}: one closing step, no extra step`, `closing ${settle.closingStepUsed}, extra ${settle.extraSteps}`, settle.closingStepUsed && settle.extraSteps === 0);
  row(`${name}: settled within ${STEADY_LIMIT_S} s of the stroke`, `${settle.settleSec} s`, settle.settleSec !== null && settle.settleSec <= STEADY_LIMIT_S);
  row(`${name}: held without a wobble for the ${HOLD_MS / 1000} s hold`, wobble ? 'wobbled' : 'still', !wobble && KATHAK_HOLD_MS === HOLD_MS);
  const holdEnd = settle.holdEndsAt() ?? Infinity;
  row(`${name}: the hold ends before the hands are lowered`, `${holdEnd} vs ${turn.lowerFrom}`, holdEnd <= turn.lowerFrom);
  if (next) row(`${name}: the hold ends before the next call`, `${holdEnd} vs ${next.strokes[0]}`, holdEnd <= next.strokes[0]);

  body.poseTo(CLIP, (turn.holdFrom + turn.holdTo) / 2);
  const front = faceCos();
  row(`${name}: facing the phone again`, front.toFixed(3), front > 0.99);
  const gap = Math.hypot(W('Bip01_L_Foot').x - W('Bip01_R_Foot').x, W('Bip01_L_Foot').z - W('Bip01_R_Foot').z);
  row(`${name}: feet together (ankle gap ≤ 0.20 LL)`, `${cm(gap)} cm`, gap / KATHAK_RIG.legLength <= 0.2);
  const hl = W('Bip01_L_Hand'); const hr = W('Bip01_R_Hand');
  const chest = W('Bip01_Spine2');
  const neck = W('Bip01_Neck');
  const palms = hl.distanceTo(hr);
  row(`${name}: palms joined (wrist joints apart)`, `${cm(palms)} cm`, palms < 0.06);
  const midY = (hl.y + hr.y) / 2;
  row(`${name}: hands at the chest`, `${cm(midY)} cm (chest ${cm(chest.y)}–${cm(neck.y)})`, midY > chest.y - 0.2 && midY < neck.y);
  const s = bodySizes(landmarks(0), ASPECT);
  const joined = handsAtChest(landmarks((turn.holdFrom + turn.holdTo) / 2), ASPECT, s.SW0, s.TR);
  row(`${name}: the activity's own "hands joined at the chest" rule (recorded)`, joined, joined === 'joined');
  const ml = W('Bip01_L_Foot'); const mr = W('Bip01_R_Foot');
  const drift = Math.hypot((ml.x + mr.x) / 2, (ml.z + mr.z) / 2 - KATHAK_RIG.ankleZ);
  row(`${name}: still in the middle of the circle`, `${cm(drift)} cm off centre`, drift < 0.08);
}
