// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The "How it Works" pose check for Mango Season Level 3 (Before the Rain) —
 * DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`.
 *
 * Samples the clip on the REAL rig and checks the brief's steps: standing
 * tall facing the phone, raising both arms once; for each of the EIGHT
 * mangoes (Level 1's movement, mango height and squat depth, more of them),
 * a jump straight up from both feet, both hands at the mango at the
 * top, a landing on both feet with the knees slightly bent, two seconds
 * still, then a squat with the hands at the chest until the hips are about
 * level with the knees, and standing tall again; feet planted, knees over the
 * toes, the body balanced over the feet.
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, 3 m
 * in front of her) and feeds them through the REAL, unmodified calibration
 * checks (`evaluateGate`, `evaluateReach`) and the REAL `JumpTracker`,
 * `LandingTracker` and `SquatTracker` the activity runs: every demo jump must
 * be read as a take-off, a pluck and a two-footed landing, every landing as
 * steady (the golden mango), every squat as reaching the basket and standing
 * again, with no hands on the thighs.
 *
 * Frame: harness world, which is her starting frame. She faces +Z, her left
 * is +X, the floor is y = 0.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import {
  MANGO_CALIBRATION, MANGO_REPS as L1_REPS, MANGO_RIG, MANGO_BREATH_MS, MANGO_READY_MS, MANGO_HOLD_MS,
} from '../clips/mango-season-l1';
import {
  MANGO_L3_CHAPTERS as CHAPTERS, MANGO_L3_REPS as MANGO_REPS, MANGO_L3_TIMELINE, MANGO_SEASON_L3_CLIP as CLIP,
} from '../clips/mango-season-l3';
import { MANGO_L2_REPS } from '../clips/mango-season-l2';
import { MANGO_TREE_FRUIT } from '../mango-orchard-room';
import { MANGO_TARGET } from '../props/mango-season-l1-props';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import {
  FULL_FRAME, IDX, bodySizes, hipMidX, hipMidY, kneeInwardLL, kneeMidY, leftDirOf, type Lm,
} from '@/lib/mango-season/mango-geometry';
import { evaluateGate, evaluateReach } from '@/lib/mango-season/mango-calibration';
import { JumpTracker, type JumpEvent } from '@/lib/mango-season/mango-jump';
import { LandingTracker, type LandingResult } from '@/lib/mango-season/mango-landing';
import { SquatTracker, type SquatEvent } from '@/lib/mango-season/mango-squat';
import { LEVEL2_SCRIPT, LEVEL3_SCRIPT, MANGO_ABOVE_REACH_LL } from '@/lib/mango-season/mango-round';
import { loadBody, type BodyHarness } from './body-harness';

const FRAME_MS = 33;
const ASPECT = 9 / 16;
/** The phone: upright, 3 m in front of where her feet stand, a little above hip height (feet and raised hands in view). */
const PHONE = { z: MANGO_RIG.ankleZ + 3, y: 1.1, focal: 1.1 };

let body: BodyHarness;
const W = (n: string): THREE.Vector3 => body.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());

/** The phone's normalized image point of a world point (x right, y down). */
function view(p: THREE.Vector3): { x: number; y: number } {
  const d = PHONE.z - p.z;
  return { x: 0.5 + (p.x / (PHONE.focal * d)) / ASPECT, y: 0.5 + (PHONE.y - p.y) / (PHONE.focal * d) };
}

/** Her landmarks at clip time `t`, the way MediaPipe's pose model would name them. */
function landmarks(t: number): Lm[] {
  body.poseTo(CLIP, t);
  const lm: Lm[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const put = (i: number, bone: string): void => {
    lm[i] = { ...view(W(bone)), visibility: 0.95 };
  };
  put(IDX.NOSE, 'Bip01_MNose');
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

/** A rough centre of mass from segment mid-points (Dempster's weights). */
function comZ(): number {
  const mid = (a: string, b: string): THREE.Vector3 => W(a).add(W(b)).multiplyScalar(0.5);
  const parts: [THREE.Vector3, number][] = [
    [mid('Bip01_Pelvis', 'Bip01_Neck'), 0.497], [W('Bip01_Head'), 0.081],
    [mid('Bip01_L_Thigh', 'Bip01_L_Calf'), 0.1], [mid('Bip01_R_Thigh', 'Bip01_R_Calf'), 0.1],
    [mid('Bip01_L_Calf', 'Bip01_L_Foot'), 0.061], [mid('Bip01_R_Calf', 'Bip01_R_Foot'), 0.061],
    [mid('Bip01_L_UpperArm', 'Bip01_L_Forearm'), 0.028], [mid('Bip01_R_UpperArm', 'Bip01_R_Forearm'), 0.028],
    [mid('Bip01_L_Forearm', 'Bip01_L_Hand'), 0.022], [mid('Bip01_R_Forearm', 'Bip01_R_Hand'), 0.022],
  ];
  let z = 0;
  let m = 0;
  for (const [p, w] of parts) { z += p.z * w; m += w; }
  return z / m;
}

beforeAll(async () => {
  body = await loadBody();
}, 60000);

describe('mango-season-l3 · before the rain', () => {
  it('the clip is played by the deck, one chapter per card', () => {
    const deck = buildActivityDeck('mango-season-l3');
    expect(deck?.length).toBe(CHAPTERS.length);
    deck?.forEach((card, i) => {
      const ch = CHAPTERS[i];
      const spanMs = (ch.toMs - ch.fromMs) / (ch.rate ?? 1);
      expect(card.ms ?? 0, `card ${card.id} (${i}) shows its whole chapter`).toBeGreaterThanOrEqual(spanMs);
    });
    expect(MANGO_REPS.length, 'Level 3 is eight mangoes').toBe(LEVEL3_SCRIPT.reps);
    expect(CHAPTERS.every((ch) => ch.toMs <= CLIP.durationMs), 'every chapter inside the clip').toBe(true);
  });

  it("plays Level 1's mango, only more of them", () => {
    // Same beat lengths, same keys for the mangoes it shares with Levels 1 and 2.
    MANGO_REPS.slice(0, 3).forEach((r, i) => expect(r).toEqual(L1_REPS[i]));
    MANGO_REPS.slice(0, 5).forEach((r, i) => expect(r).toEqual(MANGO_L2_REPS[i]));
    const len = (r: (typeof MANGO_REPS)[number]): number => r.stood - r.glow;
    for (const r of MANGO_REPS) expect(len(r)).toBe(len(L1_REPS[0]));
    expect(LEVEL3_SCRIPT.reps - LEVEL2_SCRIPT.reps).toBe(3);
    expect(MANGO_L3_TIMELINE.ending.from).toBeGreaterThan(MANGO_REPS[7].stood);
    // The tree holds exactly the mangoes left to pick, one coming off with each jump.
    expect(MANGO_TREE_FRUIT.length).toBe(LEVEL3_SCRIPT.reps);
    // None of them hangs in front of her or near the glowing mango she reaches for.
    for (const f of MANGO_TREE_FRUIT) expect(Math.hypot(f.x - MANGO_TARGET.x, f.y - MANGO_TARGET.y, f.z - MANGO_TARGET.z)).toBeGreaterThan(0.5);
    for (const f of MANGO_TREE_FRUIT) expect(f.z).toBeLessThan(-0.4);
  });

  it('stands, reaches, jumps, lands, holds and squats the way the activity reads it', () => {
    // ── The camera check: standing tall, arms relaxed; then both arms up, heels down. ──
    const lm0 = landmarks(200);
    const gate = evaluateGate(lm0, ASPECT, FULL_FRAME);
    row('camera check: all five stand checks pass (evaluateGate)', gate.checks.map((c) => (c ? 'Y' : 'n')).join(''), gate.checks.every(Boolean));
    const sizes = bodySizes(lm0, ASPECT);
    const LL = sizes.LL;
    const floorL = lm0[IDX.L_ANKLE].y;
    const floorR = lm0[IDX.R_ANKLE].y;
    const reachT = (MANGO_CALIBRATION.upTo + MANGO_CALIBRATION.downFrom) / 2;
    const lmUp = landmarks(reachT);
    const reach = evaluateReach(lmUp, LL, floorL, floorR, FULL_FRAME);
    row('camera check: arms raised, heels down (evaluateReach)', reach.message, reach.pass);
    const cal = {
      LL, HW: sizes.HW, hipStandY: hipMidY(lm0), kneeStandY: kneeMidY(lm0),
      reachY: (lmUp[IDX.L_WRIST].y + lmUp[IDX.R_WRIST].y) / 2,
      kneeBaseL: kneeInwardLL(lm0, 'left', ASPECT, LL), kneeBaseR: kneeInwardLL(lm0, 'right', ASPECT, LL),
      leftDir: leftDirOf(lm0),
    };

    // The hanging mango is where the round hangs it: a hand's length above the standing reach.
    body.poseTo(CLIP, reachT);
    const reachWristY = (W('Bip01_L_Hand').y + W('Bip01_R_Hand').y) / 2;
    const above = (MANGO_TARGET.y - reachWristY) / MANGO_RIG.legLength;
    row('the mango hangs MANGO_ABOVE_REACH_LL above the reach line', `${above.toFixed(3)} LL`, Math.abs(above - MANGO_ABOVE_REACH_LL) < 0.01);

    for (const r of MANGO_REPS) {
      const n = r.index + 1;
      // ── Standing still before the mango appears (the ready stage). ──
      const lmR = landmarks(r.glow);
      const base = {
        floorL: lmR[IDX.L_ANKLE].y, floorR: lmR[IDX.R_ANKLE].y, hipY: hipMidY(lmR), hipX: hipMidX(lmR), kneeY: kneeMidY(lmR),
      };
      body.poseTo(CLIP, r.glow);
      const ankle0 = W('Bip01_L_Foot');
      const toe0 = W('Bip01_L_Toe0');

      // ── The jump, through the real JumpTracker. ──
      const jump = new JumpTracker({
        floorL: base.floorL, floorR: base.floorR, hipBase: base.hipY,
        reachY: base.hipY + (cal.reachY - cal.hipStandY), LL,
      });
      const jEvents: JumpEvent[] = [];
      for (let t = r.glow; t <= r.land + 400 && jump.phase !== 'landed'; t += FRAME_MS) jEvents.push(...jump.step(t, landmarks(t)));
      const take = jEvents.find((e) => e.kind === 'takeoff');
      const pluck = jEvents.find((e) => e.kind === 'pluck');
      const landed = jEvents.find((e) => e.kind === 'landed') as Extract<JumpEvent, { kind: 'landed' }> | undefined;
      row(`mango ${n}: take-off read from both feet`, take ? `${Math.round(take.at - r.takeoff)} ms from the clip's` : 'none', !!take);
      row(`mango ${n}: both hands reach the mango (pluck)`, pluck ? `at ${Math.round(pluck.at - r.takeoff)} ms after take-off` : 'none', !!pluck);
      row(`mango ${n}: lands on both feet together`, landed ? `gap ${landed.gapMs} ms, forced ${landed.forced}` : 'none', !!landed && !landed.oneFootFirst && !landed.forced);
      const summary = jump.summary();
      row(`mango ${n}: hips rise (jump height)`, summary ? `${summary.peakHipRiseLL.toFixed(3)} LL` : '-', !!summary && summary.peakHipRiseLL > 0.1);

      // Both hands at the mango at the top: each hand's fingers at its skin.
      body.poseTo(CLIP, r.apex);
      const centre = new THREE.Vector3(MANGO_TARGET.x, MANGO_TARGET.y, MANGO_TARGET.z);
      // Distance from a finger joint to the mango's skin: the drawn fruit is 0.8 R wide, R tall, 0.72 R deep.
      const toSkin = (p: THREE.Vector3): number => {
        const q = p.clone().sub(centre);
        const k = Math.hypot(q.x / (0.8 * MANGO_TARGET.r), q.y / MANGO_TARGET.r, q.z / (0.72 * MANGO_TARGET.r));
        return (q.length() * (k - 1)) / k;
      };
      const reachOf = (s: 'L' | 'R'): number => Math.min(...['Finger1', 'Finger11', 'Finger12', 'Finger2', 'Finger21', 'Finger22', 'Finger3', 'Finger31', 'Finger32']
        .map((f) => toSkin(W(`Bip01_${s}_${f}`))));
      const fl = reachOf('L');
      const fr = reachOf('R');
      row(`mango ${n}: both hands touch it at the top`, `${cm(fl)} / ${cm(fr)} cm from its skin`, fl < 0.02 && fr < 0.02);
      const toesUp = Math.min(W('Bip01_L_Toe0').y, W('Bip01_R_Toe0').y) - toe0.y;
      row(`mango ${n}: both feet off the floor at the top`, `toes ${cm(toesUp)} cm up`, toesUp > 0.08);
      body.poseTo(CLIP, r.takeoff - 10);
      const lastOff = W('Bip01_L_Toe0').y - toe0.y;
      row(`mango ${n}: pushes off through the toes`, `toes ${cm(lastOff)} cm, heels ${cm(W('Bip01_L_Foot').y - ankle0.y)} cm up`, Math.abs(lastOff) < 0.006 && W('Bip01_L_Foot').y - ankle0.y > 0.03);

      // ── The landing hold, through the real LandingTracker. ──
      expect(landed).toBeTruthy();
      const landing = new LandingTracker((landed as { at: number }).at, {
        LL, aspect: ASPECT, kneeBaseL: cal.kneeBaseL, kneeBaseR: cal.kneeBaseR,
      });
      let result: LandingResult | null = null;
      let doneAt = 0;
      for (let t = (landed as { at: number }).at; t <= r.squatCue && !result; t += FRAME_MS) {
        for (const e of landing.step(t, landmarks(t))) if (e.kind === 'done') { result = e.result; doneAt = e.at; }
      }
      row(`mango ${n}: the landing is steady (the mango turns golden)`, result ? `${result.outcome}, settled ${result.settleSec} s, ${result.wobbles} wobbles` : 'never decided', result?.outcome === 'steady' && !result.stepped);
      row(`mango ${n}: golden when the clip shows it`, `${Math.round(doneAt - r.golden)} ms from the clip's`, Math.abs(doneAt - r.golden) <= 150);
      row(`mango ${n}: knees do not drift inward on landing`, result ? `${result.kneeInL.toFixed(3)} / ${result.kneeInR.toFixed(3)} LL` : '-', !!result && result.kneeInL < 0.03 && result.kneeInR < 0.03);
      // Knees slightly bent, the body still, through the two seconds.
      body.poseTo(CLIP, r.land + 900);
      const hip = W('Bip01_L_Thigh');
      const knee = W('Bip01_L_Calf');
      const ank = W('Bip01_L_Foot');
      const kneeAngle = THREE.MathUtils.radToDeg(hip.clone().sub(knee).angleTo(ank.clone().sub(knee)));
      row(`mango ${n}: holds with the knees slightly bent`, `knee ${kneeAngle.toFixed(0)} degrees`, kneeAngle > 150 && kneeAngle < 174);
      let drift = 0;
      const x0 = hipMidX(landmarks(r.land));
      for (let t = r.land; t <= r.golden; t += 100) drift = Math.max(drift, Math.abs(hipMidX(landmarks(t)) - x0) * ASPECT / LL);
      row(`mango ${n}: no sideways movement in the hold`, `${drift.toFixed(4)} LL`, drift < 0.005);

      // ── The squat, through the real SquatTracker. ──
      const squat = new SquatTracker(r.squatCue, {
        hipY: base.hipY, hipX: base.hipX, kneeY: base.kneeY, LL, HW: cal.HW, aspect: ASPECT, leftDir: cal.leftDir,
      });
      const sEvents: SquatEvent[] = [];
      for (let t = r.squatCue; t <= r.stood + 600 && !squat.stood; t += FRAME_MS) sEvents.push(...squat.step(t, landmarks(t)));
      const res = squat.result();
      row(`mango ${n}: the squat reaches the basket`, `depth ${res.maxDepth.toFixed(2)}`, res.reached && res.maxDepth >= 0.9);
      row(`mango ${n}: stands tall again`, res.durationSec !== null ? `after ${res.durationSec} s` : 'never', squat.stood);
      row(`mango ${n}: no hands on the thighs, no shift to one side`, `thighs ${res.thighPush}, shift ${res.shiftHW.toFixed(3)} HW`, !res.thighPush && Math.abs(res.shiftHW) < 0.02 && !sEvents.some((e) => e.kind === 'thighPush'));

      // The bottom: feet flat on their spots, knees over the toes, balanced over the feet, hands at the chest.
      body.poseTo(CLIP, r.downTo + 100);
      const ankB = W('Bip01_L_Foot');
      const slide = ankB.distanceTo(ankle0);
      row(`mango ${n}: feet stay planted in the squat`, `ankle moved ${cm(slide)} cm`, slide < 0.005);
      const kneeX = W('Bip01_L_Calf').x;
      row(`mango ${n}: knees over the toes, not inside`, `knee ${cm(kneeX)} cm, ankle ${cm(ankB.x)} cm from the midline`, kneeX >= ankB.x);
      const cz = comZ();
      const heelZ = ankB.z - 0.06;
      const toeZ = W('Bip01_L_Toe0').z;
      row(`mango ${n}: balanced over the feet at the bottom`, `centre of mass ${cm(cz)} cm (heel ${cm(heelZ)}, toes ${cm(toeZ)})`, cz > heelZ && cz < toeZ);
      const chest = W('Bip01_Spine2');
      const handsY = (W('Bip01_L_Hand').y + W('Bip01_R_Hand').y) / 2;
      row(`mango ${n}: hands at the chest in the squat`, `hands ${cm(handsY - chest.y)} cm from the chest bone's height`, Math.abs(handsY - chest.y) < 0.15);
    }

    // ── A breath between mangoes: never rushed. ──
    for (let i = 1; i < MANGO_REPS.length; i += 1) {
      const gap = MANGO_REPS[i].glow - MANGO_REPS[i - 1].stood;
      row(`a breath before mango ${i + 1}`, `${(gap / 1000).toFixed(1)} s`, gap >= MANGO_BREATH_MS + MANGO_READY_MS);
    }
    row('the hold is two seconds', `${MANGO_HOLD_MS} ms`, MANGO_HOLD_MS === 2000);

    // eslint-disable-next-line no-console
    console.log(['', ...ROWS.map((r) => `${r.ok ? 'PASS' : 'FAIL'} | ${r.rule} | ${r.got}`)].join('\n'));
    const failed = ROWS.filter((r) => !r.ok);
    expect(failed.map((r) => `${r.rule}: ${r.got}`)).toEqual([]);
  }, 120000);
});
