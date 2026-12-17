// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The full-turn "How it Works" pose check for Kathak Chakkar Level 2 —
 * DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`, the same way as Level 1's.
 *
 * Samples the clip on the REAL rig and checks the brief's steps: standing
 * facing the phone, arms relaxed, inside the circle; turning on the spot in
 * small steps (a planted foot never slides, a swinging foot clears the floor)
 * all the way round, through the back-to-the-phone point without stopping;
 * facing the phone again at the stop; one closing step to feet together;
 * palms joined at the chest; held still for the three seconds.
 *
 * It then projects the demo's landmarks into the PHONE's view and feeds them
 * through the REAL, unmodified `TurnTracker` (4 quarters, as `LEVEL2_PLAN`),
 * `StepCounter` and `SettleTracker`: every demo turn must be read as the full
 * turn called, in the direction called, and every hold as a steady finish.
 *
 * Frame: harness world, her starting frame. She faces +Z, her left is +X.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import {
  KATHAK_CHAKKAR_L2_CLIP as CLIP, KATHAK_L2_CHAPTERS, KATHAK_L2_STEP_MS, KATHAK_L2_STEPS_PER_TURN, KATHAK_L2_TURNS,
  type KathakFullTurn,
} from '../clips/kathak-chakkar-l2';
import { KATHAK_HOLD_MS, KATHAK_RIG } from '../clips/kathak-chakkar-l1';
import { KATHAK_ALPANA_RADIUS } from '../props/kathak-chakkar-l1-props';
import { KATHAK_CHAIR } from '../kathak-classroom';
import { KATHAK_REHEARSAL_DANCERS, KATHAK_REHEARSAL_HARMONIUM, KATHAK_REHEARSAL_TABLA, KATHAK_REHEARSAL_TEACHER } from '../kathak-rehearsal';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { IDX, bodySizes, hipMidY, leftDirOf, shoulderRatio, type Lm } from '@/lib/kathak/kathak-geometry';
import { ARMS_BELOW_TR, ARMS_NEAR_SW } from '@/lib/kathak/kathak-calibration';
import { TurnTracker } from '@/lib/kathak/kathak-turn';
import { StepCounter } from '@/lib/kathak/kathak-steps';
import { HOLD_MS, SettleTracker, handsAtChest } from '@/lib/kathak/kathak-settle';
import { LEVEL2_PLAN, STEADY_LIMIT_S } from '@/lib/kathak/kathak-round';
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

beforeAll(async () => {
  body = await loadBody();
}, 60000);

describe('kathak-chakkar-l2 · the full turn and the stillness after it', () => {
  it('the clip is played by the deck, one chapter per card', () => {
    const deck = buildActivityDeck('kathak-chakkar-l2');
    expect(deck?.length).toBe(KATHAK_L2_CHAPTERS.length);
    deck?.forEach((card, i) => {
      const ch = KATHAK_L2_CHAPTERS[i];
      const span = (ch.toMs - ch.fromMs) / (ch.rate ?? 1);
      expect(card.ms ?? 0, `card ${card.id} (${i}) shows its whole chapter`).toBeGreaterThanOrEqual(span);
    });
  });

  it('the clip turns the way LEVEL2_PLAN calls: full turns, alternating, starting to the left', () => {
    KATHAK_L2_TURNS.forEach((t, i) => {
      expect(t.dir === 'L' ? 'left' : 'right').toBe(LEVEL2_PLAN[i].dir);
      expect(LEVEL2_PLAN[i].quarters).toBe(4);
      expect(Math.abs(t.yawTo - t.yawFrom)).toBe(360);
    });
  });

  it('stands, turns all the way round, stops and holds the way the activity reads it', () => {
    body.poseTo(CLIP, 0);
    const lm0 = landmarks(0);
    const sizes = bodySizes(lm0, ASPECT);
    const leftDir = leftDirOf(lm0);
    const line = hipMidY(lm0) - ARMS_BELOW_TR * sizes.TR;
    const relaxed = ([[IDX.L_WRIST, IDX.L_HIP], [IDX.R_WRIST, IDX.R_HIP]] as const).every(([w, h]) =>
      lm0[w].y > line && Math.abs(lm0[w].x - lm0[h].x) * ASPECT <= ARMS_NEAR_SW * sizes.SW0);
    row('start: arms relaxed (the calibration gate\'s rule)', relaxed ? 'yes' : 'no', relaxed);
    row('start: facing the phone (face seen)', faceCos().toFixed(2), faceCos() > 0.95);

    // ── Feet and arms: every step of every turn. ──
    let worstSlide = 0;
    let worstSink = 0;
    let worstFeetOut = 0;
    let lowestSwing = Infinity;
    let worstArm = Infinity;
    for (const t of KATHAK_L2_TURNS) {
      for (let i = 0; i < KATHAK_L2_STEPS_PER_TURN; i += 1) {
        const t0 = t.start + i * KATHAK_L2_STEP_MS;
        const swing = i % 2 === 0 ? t.dir : (t.dir === 'L' ? 'R' : 'L');
        const planted = swing === 'L' ? 'R' : 'L';
        body.poseTo(CLIP, t0);
        const a0 = W(`Bip01_${planted}_Foot`);
        let apex = 0;
        for (let s = t0; s <= t0 + KATHAK_L2_STEP_MS; s += 10) {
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
    row('a planted foot never slides while she turns (ankle, horizontal)', `${(worstSlide * 1000).toFixed(1)} mm`, worstSlide < 0.004);
    row('a planted foot never lifts or sinks', `${(worstSink * 1000).toFixed(1)} mm`, worstSink < 0.003);
    row('every step lifts the ankle at least 0.06 LL (the step rule)', `${cm(lowestSwing)} cm = ${(lowestSwing / KATHAK_RIG.legLength).toFixed(3)} LL`, lowestSwing / KATHAK_RIG.legLength > 0.08);
    row('the toes stay inside the painted circle', `${cm(worstFeetOut)} cm of ${cm(KATHAK_ALPANA_RADIUS)}`, worstFeetOut < KATHAK_ALPANA_RADIUS - 0.08);
    row('the hands hang clear of the hips while turning', `${cm(worstArm)} cm`, worstArm > 0.1);

    // ── The game's own trackers, turn by turn. ──
    for (const turn of KATHAK_L2_TURNS) {
      const name = `turn ${turn.dir === 'L' ? 'left' : 'right'}`;
      // Halfway: her back square to the phone (the shoulder line, as the tracker reads it; the
      // head still leads the turn there), passed without stopping.
      body.poseTo(CLIP, turn.halfway);
      const sh = W('Bip01_L_UpperArm').sub(W('Bip01_R_UpperArm')).setY(0).normalize();
      row(`${name}: halfway, the back square to the phone (her left shoulder on the phone's left)`, sh.x.toFixed(3), sh.x < -0.99);
      const tracker = new TurnTracker({
        goAt: turn.go, called: turn.dir === 'L' ? 'left' : 'right', quarters: 4,
        startFacing: 'front', LL: sizes.LL, SW0: sizes.SW0, aspect: ASPECT, leftDir,
      });
      const steps = new StepCounter(sizes.LL);
      let stepsInTurn = 0;
      let arrivedAt: number | null = null;
      for (let t = turn.go; t <= turn.arrive + 600; t += FRAME_MS) {
        const lm = landmarks(t);
        const stepped = steps.step(t, lm);
        if (stepped && tracker.started && !tracker.arrived) stepsInTurn += 1;
        tracker.step(t, lm, steps.steps);
        if (tracker.arrived && arrivedAt === null) arrivedAt = t;
      }
      row(`${name}: read as a full turn (4 quarters), arrived`, `${tracker.quarters} quarters, arrived ${tracker.arrived}`, tracker.quarters === 4 && tracker.arrived);
      row(`${name}: not taken for a finish at the back`, `arrived at ${arrivedAt} (halfway ${Math.round(turn.halfway)})`, arrivedAt !== null && arrivedAt > turn.arrive - KATHAK_L2_STEP_MS * 2);
      row(`${name}: direction read from the head`, String(tracker.direction), tracker.direction === (turn.dir === 'L' ? 'left' : 'right'));
      // Twelve steps are taken (checked on the rig above); the phone counts fewer side-on (Level 1's note).
      row(`${name}: the phone's step counter sees the steps`, `${stepsInTurn} of ${KATHAK_L2_STEPS_PER_TURN}`, stepsInTurn >= 3 && stepsInTurn <= KATHAK_L2_STEPS_PER_TURN);
      row(`${name}: turn time, never a race`, `${tracker.turnSec()} s`, (tracker.turnSec() ?? 0) > 4);
      const minRatio = Math.min(...[turn.halfway].map((t) => shoulderRatio(landmarks(t), ASPECT, sizes.SW0)));
      row(`${name}: shoulders wide again at the back`, minRatio.toFixed(2), minRatio >= 0.85);
      checkHold(turn, sizes.LL, KATHAK_L2_TURNS[KATHAK_L2_TURNS.indexOf(turn) + 1]);
    }

    // ── The room: the chair within reach, every figure clear of her circle. ──
    const chairR = Math.hypot(KATHAK_CHAIR.x, KATHAK_CHAIR.z - KATHAK_RIG.ankleZ);
    row('the chair stands outside the circle, within reach', `${cm(chairR)} cm from the centre`, chairR > KATHAK_ALPANA_RADIUS + 0.1 && chairR < 0.85);
    const people = [KATHAK_REHEARSAL_TEACHER, KATHAK_REHEARSAL_TABLA, KATHAK_REHEARSAL_HARMONIUM, ...KATHAK_REHEARSAL_DANCERS];
    const nearest = Math.min(...people.map((p) => Math.hypot(p.x, p.z - KATHAK_RIG.ankleZ)));
    row('the six watchers stand back, clear of the circle', `${cm(nearest)} cm`, nearest > 1.1);
    row('every watcher stands behind her (none between her and the phone)', 'z', people.every((p) => p.z < -0.9));

    console.log(ROWS.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.rule}: ${r.got}`).join('\n'));
    expect(ROWS.filter((r) => !r.ok).map((r) => `${r.rule}: ${r.got}`)).toEqual([]);
  }, 180000);
});

function checkHold(turn: KathakFullTurn, LL: number, next: KathakFullTurn | undefined): void {
  const name = `stop after turn ${turn.dir === 'L' ? 'left' : 'right'}`;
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
  // Where she stands at the hold: still in the middle of the circle.
  const ml = W('Bip01_L_Foot'); const mr = W('Bip01_R_Foot');
  const drift = Math.hypot((ml.x + mr.x) / 2, (ml.z + mr.z) / 2 - KATHAK_RIG.ankleZ);
  row(`${name}: still in the middle of the circle`, `${cm(drift)} cm off centre`, drift < 0.08);
}
