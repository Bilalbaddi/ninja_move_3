// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The "How it Works" pose check for Monsoon Lane Level 2 (Flooded Lane) —
 * DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`.
 *
 * Samples the clip on the REAL rig and checks the brief's steps: standing
 * facing the phone for the camera check; stepping to the dry step; for every
 * crossing, the near knee raised high and the foot carried sideways over the
 * knee-high barrier, the other foot brought over too, then standing still;
 * feet planted while they stand, the whole foot clear of the barrier's pole
 * and its two cones (and passing over the pole, not round it), the feet never
 * touching each other, and the high step inside a body's range (hip, knee,
 * the shank's tilt under a level foot).
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, two
 * metres in front of her) and feeds them through the REAL, unmodified
 * calibration gate (`evaluateGate`), the REAL `CrossingTracker` and the REAL
 * `SettleTracker` the activity runs, each crossing measured from its own ready
 * window as the round does: every crossing must start from the right step, be
 * led by the right foot, clear the bar with both feet, never put a foot in the
 * puddle, and settle steady with no stumble, at Level 2's bar (0.34 LL).
 *
 * Frame: harness world, which is her starting frame. She faces +Z, her left
 * is +X, the floor is y = 0.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import {
  MONSOON_L2_BAR as BAR, MONSOON_L2_CHAPTERS, MONSOON_L2_CROSSINGS, MONSOON_L2_TIMELINE, MONSOON_LANE_L2_CLIP as CLIP,
} from '../clips/monsoon-lane-l2';
import { MONSOON_LANE, MONSOON_RIG } from '../clips/monsoon-lane-shared';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import {
  FULL_FRAME, IDX, LANE, bodySizes, hipMidX, hipTiltDeg, laneU, leftDirOf, median, trunkLeanDeg, type Lm,
} from '@/lib/monsoon-lane/monsoon-geometry';
import { evaluateGate } from '@/lib/monsoon-lane/monsoon-calibration';
import { CrossingTracker, type CrossSummary } from '@/lib/monsoon-lane/monsoon-cross';
import { SettleTracker, type SettleResult } from '@/lib/monsoon-lane/monsoon-settle';
import { LEVEL2_SCRIPT, ROUND } from '@/lib/monsoon-lane/monsoon-round';
import { loadBody, type BodyHarness } from './body-harness';

const FRAME_MS = 33;
const ASPECT = 9 / 16;
/** The phone: upright, two metres in front of where her feet stand, at about hip height. */
const PHONE = { z: MONSOON_RIG.ankleZ + 2, y: 0.95, focal: 1.1 };

let body: BodyHarness;
const W = (n: string): THREE.Vector3 => body.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());

/** The phone's normalized image point of a world point (x right, y down), unmirrored as MediaPipe gives it. */
function view(p: THREE.Vector3): { x: number; y: number } {
  const d = PHONE.z - p.z;
  // Facing her, her left (+X) is on the phone's right.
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

/** Skin vertices bound mostly to each foot or toe bone, in that bone's local frame, captured at rest. */
const FEET: Record<'L' | 'R', { bone: THREE.Object3D; local: THREE.Vector3[] }[]> = { L: [], R: [] };
function footPoints(side: 'L' | 'R'): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const part of FEET[side]) {
    part.bone.updateMatrixWorld();
    for (const p of part.local) out.push(p.clone().applyMatrix4(part.bone.matrixWorld));
  }
  return out;
}

beforeAll(async () => {
  body = await loadBody();
  body.poseTo(CLIP, 0);
  body.root.updateMatrixWorld(true);
  const meshes: THREE.SkinnedMesh[] = [];
  body.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
  const groups = new Map<THREE.Object3D, THREE.Vector3[]>();
  for (const m of meshes) {
    const si = m.geometry.getAttribute('skinIndex');
    const sw = m.geometry.getAttribute('skinWeight');
    for (let i = 0; i < si.count; i += 1) {
      let best = 0;
      let bw = -1;
      for (let k = 0; k < 4; k += 1) {
        const w = sw.getComponent(i, k);
        if (w > bw) { bw = w; best = si.getComponent(i, k); }
      }
      const bone = m.skeleton.bones[best];
      if (!/_(L|R)_(Foot|Toe0)$/.test(bone.name)) continue;
      const p = m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      if (!groups.has(bone)) groups.set(bone, []);
      groups.get(bone)!.push(bone.worldToLocal(p));
    }
  }
  for (const [bone, local] of Array.from(groups.entries())) FEET[/_L_/.test(bone.name) ? 'L' : 'R'].push({ bone, local });
}, 60000);

describe('monsoon-lane-l2 · home without a splash, through the flood', () => {
  it('the clip is played by the deck, one chapter per card', () => {
    const deck = buildActivityDeck('monsoon-lane-l2');
    expect(deck?.length).toBe(MONSOON_L2_CHAPTERS.length);
    deck?.forEach((card, i) => {
      const ch = MONSOON_L2_CHAPTERS[i];
      const spanMs = (ch.toMs - ch.fromMs) / (ch.rate ?? 1);
      expect(card.ms ?? 0, `card ${card.id} (${i}) shows its whole chapter`).toBeGreaterThanOrEqual(spanMs);
    });
    expect(MONSOON_L2_CROSSINGS.length, 'twelve crossings').toBe(LEVEL2_SCRIPT.perSide * 2);
    expect(MONSOON_L2_CROSSINGS.filter((c) => c.dir === 'left').length, 'six to the left').toBe(LEVEL2_SCRIPT.perSide);
  });

  it('stands, steps over each puddle and holds still the way the activity reads it', () => {
    // ── The camera check: standing tall in the middle, facing the phone. ──
    const lm0 = landmarks(600);
    const gate = evaluateGate(lm0, ASPECT, FULL_FRAME);
    row('camera check: all five checks pass (evaluateGate)', gate.checks.map((c) => (c ? 'Y' : 'n')).join(''), gate.checks.every(Boolean));
    const sizes = bodySizes(lm0, ASPECT);
    const LL = sizes.LL;
    const centerX = hipMidX(lm0);
    const leftDir = leftDirOf(lm0);

    // ── Physically, on the rig, over the whole clip. ──
    let plantSlip = 0;
    let barClear = 9;
    let coneHit = 0;
    let overPole = 9;
    let feetGap = 9;
    let puddleTouch = 9;
    let hipFlex = 0;
    let kneeFlex = 0;
    let shankTilt = 0;
    const ankleRest = MONSOON_RIG.ankleY;
    const barTop = BAR.y + BAR.r;
    const DOWN = new THREE.Vector3(0, -1, 0);
    const planted: Record<'L' | 'R', THREE.Vector3 | null> = { L: null, R: null };
    for (let t = 0; t <= CLIP.durationMs; t += 25) {
      body.poseTo(CLIP, t);
      for (const s of ['L', 'R'] as const) {
        const a = W(`Bip01_${s}_Foot`);
        if (a.y < ankleRest + 0.002) {
          if (planted[s]) plantSlip = Math.max(plantSlip, Math.hypot(a.x - planted[s]!.x, a.z - planted[s]!.z));
          else planted[s] = a.clone();
        } else {
          planted[s] = null;
        }
        // The puddle and its bar are there from the first crossing on (before it she stands in the middle of the lane).
        if (t < MONSOON_L2_CROSSINGS[0].ready) continue;
        const pts = footPoints(s);
        let overSpan = false;
        let zLo = 9;
        let zHi = -9;
        for (const p of pts) {
          if (Math.abs(p.x) <= BAR.half) {
            barClear = Math.min(barClear, p.y - barTop);
            overSpan = true;
          }
          zLo = Math.min(zLo, p.z);
          zHi = Math.max(zHi, p.z);
          // Inside a cone: it narrows from its base to its tip under the pole.
          for (const sx of [-1, 1]) {
            const k = Math.max(0, Math.min(1, p.y / BAR.y));
            const rr = BAR.coneBase + (BAR.coneTip - BAR.coneBase) * k;
            if (p.y < BAR.y && Math.hypot(p.x - sx * BAR.coneX, p.z - BAR.z) < rr) coneHit += 1;
          }
          // A foot on the ground anywhere over the water.
          if (p.y < 0.02 && Math.abs(p.x) <= MONSOON_LANE.puddleHalf) puddleTouch = Math.min(puddleTouch, p.y);
        }
        // Over the pole, the foot is over it (front to back), not beside it.
        if (overSpan) overPole = Math.min(overPole, BAR.z - zLo, zHi - BAR.z);
        // The high step inside a body's range: thigh flexion, knee bend, and the shank's tilt under a level foot.
        const hip = body.at(`hip${s}`);
        const knee = body.at(`knee${s}`);
        const ankle = body.at(`ankle${s}`);
        const thigh = knee.clone().sub(hip).normalize();
        hipFlex = Math.max(hipFlex, (Math.atan2(thigh.z, -thigh.y) * 180) / Math.PI);
        kneeFlex = Math.max(kneeFlex, 180 - (hip.clone().sub(knee).angleTo(ankle.clone().sub(knee)) * 180) / Math.PI);
        shankTilt = Math.max(shankTilt, (DOWN.angleTo(ankle.clone().sub(knee)) * 180) / Math.PI);
      }
      const l = footPoints('L');
      const r = footPoints('R');
      feetGap = Math.min(feetGap, Math.min(...l.map((p) => p.x)) - Math.max(...r.map((p) => p.x)));
    }
    row('a standing foot stays where it was put down (slip, cm)', cm(plantSlip), plantSlip < 0.003);
    row('over the barrier every foot point is above the pole top (cm clear)', cm(barClear), barClear > 0.03);
    row('no foot point inside either cone', String(coneHit), coneHit === 0);
    row('over the pole, the foot is over it front to back (cm either side)', cm(overPole), overPole > 0.04);
    row('the high step stays in range: hip flexion, knee bend, shank tilt (deg)', `${hipFlex.toFixed(0)} / ${kneeFlex.toFixed(0)} / ${shankTilt.toFixed(0)}`,
      hipFlex < 100 && kneeFlex < 128 && shankTilt <= 48);
    row('no foot ever rests in the water', puddleTouch === 9 ? 'never' : cm(puddleTouch), puddleTouch === 9);
    row('the feet never touch or cross (closest gap, cm)', cm(feetGap), feetGap > 0.03);

    // ── Between the keys: the knee-high step passes close to the kit's hip singularity (a thigh near
    // level), where a wrapped or wound angle would swing a leg round in a frame. Sampled every 8 ms
    // through the first two crossings (one each way), no ankle or knee may jump. ──
    let jump = 0;
    let prev: THREE.Vector3[] | null = null;
    for (let t = MONSOON_L2_CROSSINGS[0].go; t <= MONSOON_L2_CROSSINGS[1].next + 200; t += 8) {
      body.poseTo(CLIP, t);
      const now = ['Bip01_L_Foot', 'Bip01_R_Foot', 'Bip01_L_Calf', 'Bip01_R_Calf'].map(W);
      if (prev) now.forEach((p, k) => { jump = Math.max(jump, p.distanceTo(prev![k])); });
      prev = now;
    }
    row('between keys the legs move smoothly (largest ankle or knee move in 8 ms, cm)', cm(jump), jump < 0.02);

    // ── Through the real trackers, crossing by crossing. ──
    const results: { summary: CrossSummary | null; settle: SettleResult | null; startOk: boolean; dir: string }[] = [];
    for (const c of MONSOON_L2_CROSSINGS) {
      const sign = (c.dir === 'left' ? leftDir : -leftDir) as 1 | -1;
      // The ready window: standing still on the start step.
      const win: Lm[][] = [];
      for (let t = c.call - ROUND.READY_STILL_MS; t < c.call; t += FRAME_MS) win.push(landmarks(t));
      const last = win[win.length - 1];
      const hipU = laneU(hipMidX(last), centerX, sign, ASPECT, LL);
      const lu = laneU(last[IDX.L_ANKLE].x, centerX, sign, ASPECT, LL);
      const ru = laneU(last[IDX.R_ANKLE].x, centerX, sign, ASPECT, LL);
      const startOk = hipU <= -LANE.START_HIP_U && lu <= -LANE.START_ANKLE_U && ru <= -LANE.START_ANKLE_U;
      const tracker = new CrossingTracker({
        LL, aspect: ASPECT, centerX, sign, dir: c.dir, leftDir,
        floorL: median(win.map((f) => f[IDX.L_ANKLE].y)) as number,
        floorR: median(win.map((f) => f[IDX.R_ANKLE].y)) as number,
        relBase: median(win.map((f) => f[IDX.R_ANKLE].y - f[IDX.L_ANKLE].y)) as number,
        barLL: LEVEL2_SCRIPT.barLL,
        hipTilt0: median(win.map((f) => hipTiltDeg(f, ASPECT))) as number,
        lean0: median(win.map((f) => trunkLeanDeg(f, ASPECT, leftDir))) as number,
      });
      let summary: CrossSummary | null = null;
      let settle: SettleTracker | null = null;
      let result: SettleResult | null = null;
      for (let t = c.call; t < c.next + 1500 && !result; t += FRAME_MS) {
        const lm = landmarks(Math.min(t, CLIP.durationMs));
        if (!summary) {
          for (const e of tracker.step(t, lm)) {
            if (e.kind === 'crossed') {
              summary = e.summary;
              settle = new SettleTracker(Math.min(t, e.summary.landedAt), { LL, aspect: ASPECT });
            }
          }
        } else if (settle) {
          for (const e of settle.step(t, lm)) if (e.kind === 'done') result = e.result;
        }
      }
      results.push({ summary, settle: result, startOk, dir: c.dir });
    }
    const n = results.length;
    const count = (f: (r: typeof results[number]) => boolean): number => results.filter(f).length;
    row('every crossing starts from the dry step (hips past 0.22 LL, ankles past 0.16 LL)', `${count((r) => r.startOk)}/${n}`, count((r) => r.startOk) === n);
    row('every crossing is read as crossed, both feet over and down', `${count((r) => !!r.summary)}/${n}`, count((r) => !!r.summary) === n);
    row('the foot toward the crossing leads, every time', `${count((r) => r.summary?.leadFoot === r.dir)}/${n}`, count((r) => r.summary?.leadFoot === r.dir) === n);
    const minLead = Math.min(...results.map((r) => r.summary?.leadPeakLL ?? 0));
    const minTrail = Math.min(...results.map((r) => r.summary?.trailPeakLL ?? 0));
    row('both feet clear the bar: no clipped bar (lead/trail lowest peak, LL; needs 0.272)', `${minLead.toFixed(3)}/${minTrail.toFixed(3)}`,
      count((r) => !!r.summary && !r.summary.leadClipped && !r.summary.trailClipped) === n);
    row('no foot in the puddle', `${count((r) => !!r.summary && !r.summary.inPuddle)}/${n}`, count((r) => !!r.summary && !r.summary.inPuddle) === n);
    row('every landing settles steady, no stumble (monsoon-settle)', results.map((r) => r.settle?.outcome ?? '-').join(' '),
      count((r) => r.settle?.outcome === 'steady' && !r.settle.stumbled) === n);
    const settleMax = Math.max(...results.map((r) => r.settle?.settleSec ?? 9));
    row('quiet within 1.5 s of landing (slowest, s)', settleMax.toFixed(1), settleMax <= 1.5);
    const lean = Math.max(...results.map((r) => r.summary?.trunkLeanDeg ?? 99));
    const hitch = Math.max(...results.map((r) => r.summary?.hipHitchDeg ?? 99));
    row('little borrowed movement: trunk lean and hip hitch (deg)', `${lean.toFixed(1)} / ${hitch.toFixed(1)}`, lean < 8 && hitch < 6);
    const oneLeg = results.map((r) => ((r.summary?.oneLegLeftMs ?? 0) + (r.summary?.oneLegRightMs ?? 0)) / 1000);
    row('time on one leg each crossing (s)', `${Math.min(...oneLeg).toFixed(1)}..${Math.max(...oneLeg).toFixed(1)}`, Math.min(...oneLeg) > 1);

    // The ending: she stands still on the last step.
    const end = landmarks(MONSOON_L2_TIMELINE.ending.from + 1000);
    const endU = laneU(hipMidX(end), centerX, (-leftDir) as 1 | -1, ASPECT, LL);
    row('home: standing on the last dry step', endU.toFixed(2), endU >= LANE.START_HIP_U);

    // eslint-disable-next-line no-console
    console.log(ROWS.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.rule}: ${r.got}`).join('\n'));
    for (const r of ROWS) expect(r.ok, `${r.rule}: ${r.got}`).toBe(true);
  }, 600000);
});
