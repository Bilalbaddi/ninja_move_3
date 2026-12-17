// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The half-turn "How it Works" pose check for Kathak Chakkar Level 1 —
 * DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`.
 *
 * Samples the clip on the REAL rig and checks the brief's steps: standing
 * facing the phone, arms relaxed, inside the circle; turning on the spot in
 * small steps (a planted foot never slides, a swinging foot clears the floor);
 * the back square to the phone at the stop; one closing step to feet
 * together; palms joined at the chest; held still for the three seconds.
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, 3 m
 * in front of her, at hip height) and feeds them through the REAL, unmodified
 * `TurnTracker`, `StepCounter` and `SettleTracker` the activity runs: every
 * demo turn must be read as the half turn called, in the direction called,
 * and every hold as a steady finish.
 *
 * Frame: harness world, which is her starting frame. She faces +Z, her left
 * is +X, the floor is y = 0.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import {
  KATHAK_CHAKKAR_L1_CLIP as CLIP, KATHAK_HOLD_MS, KATHAK_L1_CHAPTERS, KATHAK_RIG, KATHAK_STEP_MS, KATHAK_TURNS,
  type KathakTurn,
} from '../clips/kathak-chakkar-l1';
import { KATHAK_ALPANA_RADIUS } from '../props/kathak-chakkar-l1-props';
import { KATHAK_CHAIR } from '../kathak-classroom';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { IDX, bodySizes, hipMidY, leftDirOf, shoulderRatio, type Lm } from '@/lib/kathak/kathak-geometry';
import { ARMS_BELOW_TR, ARMS_NEAR_SW } from '@/lib/kathak/kathak-calibration';
import { TurnTracker } from '@/lib/kathak/kathak-turn';
import { StepCounter } from '@/lib/kathak/kathak-steps';
import { HOLD_MS, SettleTracker, handsAtChest } from '@/lib/kathak/kathak-settle';
import { STEADY_LIMIT_S } from '@/lib/kathak/kathak-round';
import { loadBody, type BodyHarness } from './body-harness';

const FRAME_MS = 33;
const ASPECT = 9 / 16;
/** The phone: upright, 3 m in front of where her feet start, at hip height. */
const PHONE = { z: KATHAK_RIG.ankleZ + 3, y: 0.9, focal: 1.1 };

let body: BodyHarness;
const W = (n: string): THREE.Vector3 => body.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());

/** The phone's normalized image point of a world point (x right, y down). */
function view(p: THREE.Vector3): { x: number; y: number } {
  const d = PHONE.z - p.z;
  return { x: 0.5 + (p.x / (PHONE.focal * d)) / ASPECT, y: 0.5 + (PHONE.y - p.y) / (PHONE.focal * d) };
}

/** Which way her head faces, as the cosine toward the phone. */
function faceCos(): number {
  const nose = W('Bip01_MNose');
  const head = W('Bip01_Head');
  const f = nose.sub(head).setY(0).normalize();
  return f.z;
}

/** Her landmarks at clip time `t`, the way MediaPipe's pose model would name them. */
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

describe('kathak-chakkar-l1 · the half turn and the stillness after it', () => {
  it('the clip is played by the deck, one chapter per card', () => {
    const deck = buildActivityDeck('kathak-chakkar-l1');
    expect(deck?.length).toBe(KATHAK_L1_CHAPTERS.length);
    deck?.forEach((card, i) => {
      const ch = KATHAK_L1_CHAPTERS[i];
      const span = (ch.toMs - ch.fromMs) / (ch.rate ?? 1);
      expect(card.ms ?? 0, `card ${card.id} (${i}) shows its whole chapter`).toBeGreaterThanOrEqual(span);
    });
  });

  it('stands, turns, stops and holds the way the activity reads it', () => {
    // ── The start: facing the phone, arms relaxed, inside the circle. ──
    body.poseTo(CLIP, 0);
    const lm0 = landmarks(0);
    const sizes = bodySizes(lm0, ASPECT);
    const leftDir = leftDirOf(lm0);
    // The calibration gate's "Arms relaxed" (kathak-calibration.ts): each wrist below the hip line
    // raised by ARMS_BELOW_TR of TR, and within ARMS_NEAR_SW of SW0 sideways of its own hip.
    const line = hipMidY(lm0) - ARMS_BELOW_TR * sizes.TR;
    const relaxed = ([[IDX.L_WRIST, IDX.L_HIP], [IDX.R_WRIST, IDX.R_HIP]] as const).every(([w, h]) =>
      lm0[w].y > line && Math.abs(lm0[w].x - lm0[h].x) * ASPECT <= ARMS_NEAR_SW * sizes.SW0);
    row('start: arms relaxed (the calibration gate\'s rule)', relaxed ? 'yes' : 'no', relaxed);
    row('start: facing the phone (face seen)', faceCos().toFixed(2), faceCos() > 0.95);

    // ── Feet: every sample. ──
    let worstSlide = 0;
    let worstSink = 0;
    let worstFeetOut = 0;
    let lowestSwing = Infinity;
    let worstArm = Infinity;
    for (const t of KATHAK_TURNS) {
      for (let i = 0; i < 6; i += 1) {
        const t0 = t.start + i * KATHAK_STEP_MS;
        const lead = t.dir;
        const swing = i % 2 === 0 ? lead : (lead === 'L' ? 'R' : 'L');
        const planted = swing === 'L' ? 'R' : 'L';
        body.poseTo(CLIP, t0);
        const a0 = W(`Bip01_${planted}_Foot`);
        let apex = 0;
        for (let s = t0; s <= t0 + KATHAK_STEP_MS; s += 10) {
          body.poseTo(CLIP, s);
          const a = W(`Bip01_${planted}_Foot`);
          worstSlide = Math.max(worstSlide, Math.hypot(a.x - a0.x, a.z - a0.z));
          worstSink = Math.max(worstSink, Math.abs(a.y - a0.y));
          apex = Math.max(apex, W(`Bip01_${swing}_Foot`).y - a.y);
          for (const side of ['L', 'R']) {
            const f = W(`Bip01_${side}_Toe0`);
            worstFeetOut = Math.max(worstFeetOut, Math.hypot(f.x, f.z - KATHAK_RIG.ankleZ));
          }
          // The arms hang clear of the body while she turns away (on the return the palms stay joined).
          if (!t.isReturn) {
            const hl = W('Bip01_L_Hand'); const hr = W('Bip01_R_Hand');
            const pl = W('Bip01_L_Thigh'); const pr = W('Bip01_R_Thigh');
            worstArm = Math.min(worstArm, Math.hypot(hl.x - pl.x, hl.z - pl.z), Math.hypot(hr.x - pr.x, hr.z - pr.z));
          }
        }
        lowestSwing = Math.min(lowestSwing, apex);
      }
    }
    row('a planted foot never slides while she turns (ankle, horizontal)', `${(worstSlide * 1000).toFixed(1)} mm`, worstSlide < 0.004);
    row('a planted foot never lifts or sinks', `${(worstSink * 1000).toFixed(1)} mm`, worstSink < 0.003);
    row('every step lifts the ankle at least 0.06 LL (the step rule)', `${cm(lowestSwing)} cm = ${(lowestSwing / KATHAK_RIG.legLength).toFixed(3)} LL`, lowestSwing / KATHAK_RIG.legLength > 0.08);
    row('the toes stay inside the painted circle', `${cm(worstFeetOut)} cm of ${cm(KATHAK_ALPANA_RADIUS)}`, worstFeetOut < KATHAK_ALPANA_RADIUS - 0.08);
    row('the hands hang clear of the hips while turning away', `${cm(worstArm)} cm`, worstArm > 0.1);

    // ── The game's own trackers, turn by turn. ──
    for (const turn of KATHAK_TURNS) {
      const tracker = new TurnTracker({
        goAt: turn.go, called: turn.dir === 'L' ? 'left' : 'right', quarters: 2,
        startFacing: turn.isReturn ? 'back' : 'front', LL: sizes.LL, SW0: sizes.SW0, aspect: ASPECT, leftDir,
      });
      const steps = new StepCounter(sizes.LL);
      let stepsInTurn = 0;
      let minRatio = Infinity;
      for (let t = turn.go; t <= turn.arrive + 600; t += FRAME_MS) {
        const lm = landmarks(t);
        const stepped = steps.step(t, lm);
        if (stepped && tracker.started && !tracker.arrived) stepsInTurn += 1;
        tracker.step(t, lm, steps.steps);
        minRatio = Math.min(minRatio, shoulderRatio(lm, ASPECT, sizes.SW0));
      }
      const name = `${turn.isReturn ? 'return' : 'turn'} ${turn.dir === 'L' ? 'left' : 'right'}`;
      row(`${name}: read as a half turn (2 quarters), arrived`, `${tracker.quarters} quarters, arrived ${tracker.arrived}, narrowest ${minRatio.toFixed(2)}`, tracker.quarters === 2 && tracker.arrived);
      row(`${name}: direction read from the head`, String(tracker.direction), tracker.direction === (turn.dir === 'L' ? 'left' : 'right'));
      // Six steps are taken (checked on the rig above). The phone counts fewer: side-on, the nearer
      // ankle sits lower in its image than the farther one by more than LIFT_OFF_LL, so the
      // counter's "both feet down" moment is missed (the activity's own limitation, not the demo's).
      row(`${name}: the phone's step counter sees the steps`, `${stepsInTurn} of 6`, stepsInTurn >= 2 && stepsInTurn <= 6);
      row(`${name}: turn time`, `${tracker.turnSec()} s`, (tracker.turnSec() ?? 0) > 2);
      if (turn.isReturn) {
        // Palms still joined as she arrives at the front, then lowered.
        body.poseTo(CLIP, turn.arrive);
        const apart = W('Bip01_L_Hand').distanceTo(W('Bip01_R_Hand'));
        row(`${name}: palms still joined on arrival at the front`, `${cm(apart)} cm`, apart < 0.06);
        continue;
      }
      checkHold(turn, sizes.LL, KATHAK_TURNS[KATHAK_TURNS.indexOf(turn) + 1]);
    }

    // ── The chair is within reach and clear of the circle. ──
    const chairR = Math.hypot(KATHAK_CHAIR.x, KATHAK_CHAIR.z - KATHAK_RIG.ankleZ);
    row('the chair stands outside the circle, within reach', `${cm(chairR)} cm from the centre`, chairR > KATHAK_ALPANA_RADIUS + 0.1 && chairR < 0.85);

    console.log(ROWS.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.rule}: ${r.got}`).join('\n'));
    expect(ROWS.filter((r) => !r.ok).map((r) => `${r.rule}: ${r.got}`)).toEqual([]);
  }, 120000);
});

function checkHold(turn: KathakTurn, LL: number, ret: KathakTurn): void {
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
  row(`${name}: the hold ends before the return is called`, `${holdEnd} vs ${ret.strokes[0]}`, holdEnd <= ret.strokes[0]);

  body.poseTo(CLIP, (turn.holdFrom + turn.holdTo) / 2);
  const back = faceCos();
  row(`${name}: back square to the phone`, back.toFixed(3), back < -0.99);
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
  row(`${name}: the activity's own "hands joined at the chest" rule`, joined, joined === 'joined');
}
