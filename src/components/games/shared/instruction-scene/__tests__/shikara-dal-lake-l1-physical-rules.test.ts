// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The "How it Works" pose check for Shikara on Dal Lake Level 1 (Quiet Canals)
 * — DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`.
 *
 * Samples the clip on the REAL rig and checks the brief's steps: seated on a
 * chair with both feet flat on the floor, never moving; hands in her lap, then
 * together at the chest as if gripping a paddle; for every call the hands
 * sweeping both down past the hip on the called side and back to the chest
 * before the next call, the trunk held level (the shoulder line level with the
 * hip line); the paddle never through her legs or body.
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, three
 * metres in front of her) and feeds them through the REAL, unmodified
 * calibration gate (`evaluateGate`), the REAL `StrokeReader` and the REAL
 * `ShikaraRound` the activity runs, the whole first stretch on the engine's own
 * clock: every stroke must be made, on the right side, steady, with no rock,
 * and the stretch must earn its kingfisher.
 *
 * Frame: harness world, which is her starting frame. She faces +Z, her left
 * is +X, the floor is y = 0.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import {
  SEAT_DROP, SHIKARA_DAL_LAKE_L1_CLIP as CLIP, SHIKARA_L1_CHAPTERS, SHIKARA_L1_CUES, SHIKARA_L1_MOMENTS, SHIKARA_L1_PLAN,
  SHIKARA_L1_STRETCHES, SHIKARA_ROUND, SHIKARA_STROKE,
} from '../clips/shikara-dal-lake-l1';
import {
  PADDLE, basketsAboardAt, lapnessAt, paddleAt, paddleDirection,
} from '../props/shikara-dal-lake-l1-props';
import { SHIKARA_LAYOUT } from '../shikara-layout';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { getGameConfig } from '@/config/games';
import {
  FULL_FRAME, IDX, handsReading, hipMidX, hipMidY, kneeMidY, leftDirOf, median, seatedSizes, shoulderMidY, trunkLeanDeg, trunkTipDeg, type Lm,
} from '@/lib/shikara/shikara-geometry';
import { evaluateGate } from '@/lib/shikara/shikara-calibration';
import {
  ARM_V, DOWN_U, DOWN_V, EACH_U, EACH_V, HOME_U, HOME_V, StrokeReader, STEADY_TIP_DEG,
} from '@/lib/shikara/shikara-stroke';
import { LEVEL1_SCRIPT, ROUND, ShikaraRound } from '@/lib/shikara/shikara-round';
import type { ShikaraCalibration } from '@/lib/shikara/shikara-types';
import type { InstructionClip } from '../clip-types';
import { loadBody, type BodyHarness } from './body-harness';

const FRAME_MS = 33;
const ASPECT = 9 / 16;
/** The phone: upright, three metres in front of the chair (the brief), at about hip height. */
const PHONE = { z: 3.1, y: 0.85, focal: 1.1 };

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
  put(IDX.L_ELBOW, 'Bip01_L_Forearm');
  put(IDX.R_ELBOW, 'Bip01_R_Forearm');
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

/** A clip with no keys' worth of movement: the rest pose, which the skin's bind-pose vertices are measured against. */
const REST_CLIP: InstructionClip = { id: 'rest', activityName: 'rest', durationMs: 1, stillAtMs: 0, keys: [{ t: 0, joints: {} }], scoredMovement: '' };

/** Skin points bound mostly to each bone, in that bone's local frame, captured at the REST pose (the skin's own bind pose). */
const BODY: { bone: THREE.Object3D; local: THREE.Vector3[] }[] = [];
function bodyPoints(): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const part of BODY) {
    part.bone.updateMatrixWorld();
    for (const p of part.local) out.push(p.clone().applyMatrix4(part.bone.matrixWorld));
  }
  return out;
}

beforeAll(async () => {
  body = await loadBody();
  body.poseTo(REST_CLIP, 0);
  body.root.updateMatrixWorld(true);
  const meshes: THREE.SkinnedMesh[] = [];
  body.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
  const feet = new Map<THREE.Object3D, THREE.Vector3[]>();
  const trunk = new Map<THREE.Object3D, THREE.Vector3[]>();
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
      const isFoot = /_(L|R)_(Foot|Toe0)$/.test(bone.name);
      // The pelvis, trunk, thighs, shins and feet: what the paddle must stay out of (never the arms or the head).
      const isBody = /Bip01_(Pelvis|Spined?|L_Thigh|R_Thigh|L_Calf|R_Calf|L_Foot|R_Foot|L_Toe0|R_Toe0)$/.test(bone.name);
      if (!isFoot && !isBody) continue;
      const p = m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      const local = bone.worldToLocal(p);
      if (isFoot) {
        if (!feet.has(bone)) feet.set(bone, []);
        feet.get(bone)!.push(local);
      }
      if (isBody && i % 3 === 0) {
        if (!trunk.has(bone)) trunk.set(bone, []);
        trunk.get(bone)!.push(local);
      }
    }
  }
  for (const [bone, local] of Array.from(feet.entries())) FEET[/_L_/.test(bone.name) ? 'L' : 'R'].push({ bone, local });
  for (const [bone, local] of Array.from(trunk.entries())) BODY.push({ bone, local });
}, 60000);

/** A calibration, as the gate takes it from the grip frame (one sure frame of the camera check). */
function calibrationAt(t: number): ShikaraCalibration {
  const lm = landmarks(t);
  const z = seatedSizes(lm, ASPECT);
  const ld = leftDirOf(lm);
  const hands = handsReading(lm, { SW: z.SW, TRv: z.TRv, leftDir: ld }, ASPECT);
  return {
    SW: z.SW, HW: z.HW, TR: z.TR, TRv: z.TRv, hipX: hipMidX(lm), hipY: hipMidY(lm), shoulderY: shoulderMidY(lm), kneeY: kneeMidY(lm),
    floorL: lm[IDX.L_ANKLE].y, floorR: lm[IDX.R_ANKLE].y, noseY: lm[IDX.NOSE].y, homeU: hands.mu, homeV: hands.mv,
    tip0: trunkTipDeg(lm, ASPECT, ld), lean0: trunkLeanDeg(lm, ASPECT, ld), leftDir: ld, timestamp: 0,
  };
}

describe('shikara-dal-lake-l1 · steady boat, busy arms', () => {
  it('the clip is played by the deck, one chapter per card', () => {
    const deck = buildActivityDeck('shikara-dal-lake-l1');
    expect(deck?.length).toBe(SHIKARA_L1_CHAPTERS.length);
    deck?.forEach((card, i) => {
      const ch = SHIKARA_L1_CHAPTERS[i];
      const spanMs = (ch.toMs - ch.fromMs) / (ch.rate ?? 1);
      expect(card.ms ?? 0, `card ${card.id} (${i}) shows its whole chapter`).toBeGreaterThanOrEqual(spanMs);
    });
  });

  it('copies the activity\'s own numbers', () => {
    expect(SHIKARA_L1_PLAN, 'the plan is the game\'s L1_PLAN').toEqual(LEVEL1_SCRIPT.plan);
    expect(SHIKARA_ROUND.STRETCH_MS).toBe(LEVEL1_SCRIPT.stretchMs);
    expect(SHIKARA_ROUND.REST_MS).toBe(LEVEL1_SCRIPT.restMs);
    expect(SHIKARA_ROUND.FIRST_CUE_MS).toBe(LEVEL1_SCRIPT.firstCueMs);
    expect(SHIKARA_ROUND.CUE_GAP_MS).toBe(LEVEL1_SCRIPT.cueGapMs);
    expect(SHIKARA_ROUND.READY_HOME_MS).toBe(ROUND.READY_HOME_MS);
    expect(getGameConfig('shikara-dal-lake-l1')?.durationSeconds, 'the length card says 130 seconds').toBe(130);
    expect(LEVEL1_SCRIPT.support, 'Level 1: the chair, both feet flat').toBe('seatFeet');
    // Three stretches of six strokes, three each way; nine baskets.
    expect(SHIKARA_L1_PLAN.map((s) => s.length)).toEqual([6, 6, 6]);
    expect(SHIKARA_L1_PLAN.map((s) => s.filter((c) => c.side === 'left').length)).toEqual([3, 3, 3]);
    expect(SHIKARA_L1_PLAN.flat().filter((c) => c.kind === 'basket').length).toBe(9);
    // The baskets aboard, in the game's order, before the clip's last stretch's fifth call.
    const last = SHIKARA_L1_CUES[SHIKARA_L1_CUES.length - 2];
    expect(basketsAboardAt(last.call - 10), 'baskets aboard before the third stretch\'s fifth stroke').toBe(8);
  });

  it('sits on the chair, both feet flat, and never moves a leg', () => {
    const seatTop = SHIKARA_LAYOUT.seat.top;
    let slip = 0;
    let floorLo = 9;
    let floorHi = -9;
    let hipLo = 9;
    let hipHi = -9;
    let kneeMin = 999;
    let kneeMax = 0;
    let thighSlope = 0;
    const planted: Record<'L' | 'R', THREE.Vector3 | null> = { L: null, R: null };
    for (let t = 0; t <= CLIP.durationMs; t += 25) {
      body.poseTo(CLIP, t);
      for (const s of ['L', 'R'] as const) {
        const a = W(`Bip01_${s}_Foot`);
        if (planted[s]) slip = Math.max(slip, a.distanceTo(planted[s]!)); else planted[s] = a.clone();
        const pts = footPoints(s);
        const low = Math.min(...pts.map((p) => p.y));
        floorLo = Math.min(floorLo, low);
        floorHi = Math.max(floorHi, low);
        const h = W(`Bip01_${s}_Thigh`);
        const k = W(`Bip01_${s}_Calf`);
        hipLo = Math.min(hipLo, h.y);
        hipHi = Math.max(hipHi, h.y);
        const ang = h.clone().sub(k).normalize().angleTo(a.clone().sub(k).normalize()) * (180 / Math.PI);
        kneeMin = Math.min(kneeMin, ang);
        kneeMax = Math.max(kneeMax, ang);
        thighSlope = Math.max(thighSlope, Math.abs(Math.atan2(h.y - k.y, Math.hypot(h.x - k.x, h.z - k.z)) * (180 / Math.PI)));
      }
    }
    row('both feet stay where they were put down (slip, cm)', cm(slip), slip < 0.002);
    row('both soles flat on the floor all clip (lowest foot point, cm from the standing floor)', `${cm(floorLo)}..${cm(floorHi)}`, floorLo > -0.004 && floorHi < 0.012);
    row('hip joints sit one seat above the floor (cm; the chair\'s top is 43)', `${cm(hipLo)}..${cm(hipHi)} over a seat at ${cm(seatTop)}`, hipHi - hipLo < 0.003 && hipLo - seatTop > 0.07 && hipLo - seatTop < 0.12);
    row('knees bent about a right angle, constant (deg)', `${kneeMin.toFixed(1)}..${kneeMax.toFixed(1)}`, kneeMin > 80 && kneeMax < 95 && kneeMax - kneeMin < 0.5);
    row('thighs level (deg off horizontal)', thighSlope.toFixed(1), thighSlope < 8);
    row('the seat is the solved drop', String(SEAT_DROP), SEAT_DROP === 0.22);
  });

  it('passes the camera check seated with the paddle at the chest', () => {
    // The ring fills on the grip: every check of the real gate passes there; with her hands in her lap, only the chest check fails.
    const grip = evaluateGate(landmarks(SHIKARA_L1_MOMENTS.intro.go - 200), ASPECT, FULL_FRAME);
    row('camera check at the grip: all six checks pass (evaluateGate)', grip.checks.map((c) => (c ? 'Y' : 'n')).join(''), grip.checks.every(Boolean));
    const lap = evaluateGate(landmarks(300), ASPECT, FULL_FRAME);
    row('hands in her lap: every check but "hands at your chest" passes', lap.checks.map((c) => (c ? 'Y' : 'n')).join(''), lap.checks.slice(0, 5).every(Boolean) && !lap.checks[5]);
  });

  it('answers every call the way the activity reads a stroke, with the trunk level', () => {
    const calTime = SHIKARA_L1_MOMENTS.intro.go - 200;
    const cal = calibrationAt(calTime);
    const frame = { SW: cal.SW, TRv: cal.TRv, leftDir: cal.leftDir };
    const results: { side: string; got: string; madeErr: number; homeOk: boolean; armed: boolean; peakTip: number; peakLean: number; minMidU: number; minMidV: number }[] = [];
    for (const c of SHIKARA_L1_CUES) {
      const reader = new StrokeReader(frame, cal.tip0, cal.lean0);
      let downs: { side: string; armed: boolean; t: number }[] = [];
      let armedAgain = false;
      let peakTip = 0;
      let peakLean = 0;
      let minMidU = 9;
      let minMidV = 9;
      let seenDown = false;
      // From just before the grip is released to just before the next call: the window the engine gives the stroke.
      for (let t = c.call - 200; t < c.next; t += FRAME_MS) {
        const lm = landmarks(Math.min(t, CLIP.durationMs));
        for (const e of reader.step(lm, ASPECT)) {
          if (e.kind === 'down') { downs.push({ side: e.side, armed: e.armed, t }); seenDown = true; }
          else if (e.kind === 'armed' && seenDown) armedAgain = true;
        }
        peakTip = Math.max(peakTip, Math.abs(reader.trunk.tip));
        peakLean = Math.max(peakLean, Math.abs(reader.trunk.lean));
        if (seenDown && reader.hands && t >= c.dip - 100 && t <= c.lift) {
          const k = c.side === 'left' ? 1 : -1;
          minMidU = Math.min(minMidU, reader.hands.mu * k);
          minMidV = Math.min(minMidV, reader.hands.mv);
        }
      }
      // Home again by the call after: the paddle at the chest.
      const lmHome = landmarks(Math.min(c.home + 60, CLIP.durationMs));
      const homeReader = new StrokeReader(frame, cal.tip0, cal.lean0);
      homeReader.step(lmHome, ASPECT);
      const first = downs[0];
      results.push({
        side: c.side,
        got: downs.map((d) => `${d.side}${d.armed ? '' : '(unarmed)'}`).join('+') || 'none',
        madeErr: first ? first.t - c.made : 9999,
        homeOk: homeReader.isHome(),
        armed: armedAgain,
        peakTip, peakLean, minMidU, minMidV,
      });
      downs = [];
    }
    const n = results.length;
    const count = (f: (r: typeof results[number]) => boolean): number => results.filter(f).length;
    row('every call is answered by exactly one stroke, on the called side, from up at the chest', results.map((r) => (r.got === r.side ? 'Y' : r.got)).join(' '), count((r) => r.got === r.side) === n);
    const err = results.map((r) => r.madeErr);
    row('the stroke is read as made when the clip says (ms from the clip\'s `made`, worst)', `${Math.min(...err)}..${Math.max(...err)}`, Math.max(...err.map(Math.abs)) <= 200);
    row('back home at the chest before the next call, every time', `${count((r) => r.homeOk)}/${n}`, count((r) => r.homeOk) === n);
    row('the hands re-arm (back up at the chest) after every stroke', `${count((r) => r.armed)}/${n}`, count((r) => r.armed) === n);
    const tip = Math.max(...results.map((r) => r.peakTip));
    row(`the trunk stays level: peak tip against the rest position (deg; steady is up to ${STEADY_TIP_DEG})`, tip.toFixed(1), tip <= 4);
    const lean = Math.max(...results.map((r) => r.peakLean));
    row('the trunk stays upright: peak lean (deg)', lean.toFixed(1), lean <= 8);
    const u = Math.min(...results.map((r) => r.minMidU));
    const v = Math.min(...results.map((r) => r.minMidV));
    row(`at the dip the hands are past the hip: mid-point at least ${DOWN_U} SW sideways and ${DOWN_V} down (lowest over strokes)`, `${u.toFixed(2)} / ${v.toFixed(2)}`, u >= DOWN_U && v >= DOWN_V);
    void ARM_V; void HOME_U; void HOME_V; void EACH_U; void EACH_V;
  }, 120000);

  it('plays the first stretch through the real round: eighteen strokes\' worth, six made, none missed, a kingfisher', () => {
    const cal = calibrationAt(SHIKARA_L1_MOMENTS.intro.go - 200);
    const round = new ShikaraRound(LEVEL1_SCRIPT, cal);
    // Engine time = clip time + OFFSET, chosen so the ready stage (11.5 s of story, then at least 3.2 s) hands over to the
    // stretch exactly at the clip's go: engine 14.7 s is clip 5.0 s.
    const OFFSET = SHIKARA_L1_MOMENTS.intro.go * -1 + 14700;
    round.start(0);
    const end = SHIKARA_L1_STRETCHES[0].end + 1200 + OFFSET;
    let goAt = -1;
    for (let te = 0; te <= end; te += FRAME_MS) {
      const clipT = Math.max(0, Math.min(CLIP.durationMs, te - OFFSET));
      const lm = landmarks(clipT);
      const wasReady = round.stage === 'ready';
      round.step(te, lm, ASPECT);
      if (wasReady && round.stage === 'stretch' && goAt < 0) goAt = te - OFFSET;
    }
    const recs = round.records.filter((r) => r.stretch === 1);
    row('the round hands over to the stretch at the clip\'s go (clip ms)', `${goAt} vs ${SHIKARA_L1_MOMENTS.intro.go}`, Math.abs(goAt - SHIKARA_L1_MOMENTS.intro.go) <= 100);
    row('six strokes filed in the first stretch', String(recs.length), recs.length === 6);
    row('all six made', `${recs.filter((r) => r.outcome === 'made').length}/6`, recs.every((r) => r.outcome === 'made'));
    row('none on the wrong side first', `${recs.filter((r) => r.wrongSide).length}`, recs.every((r) => !r.wrongSide));
    row('all steady', recs.map((r) => r.steadiness).join(' '), recs.every((r) => r.steadiness === 'steady'));
    row('no rock', `${round.rockLog.length}`, round.rockLog.length === 0);
    row('the stretch earns its kingfisher (made all, none tipped)', JSON.stringify(round.stretchLog[0] ?? null), !!round.stretchLog[0] && round.stretchLog[0].kingfisher && round.stretchLog[0].made === 6);
    row('the points are full for the six (of 120 over eighteen)', recs.map((r) => r.points).join(' '), recs.every((r) => r.points > 6));
    expect(round.stage === 'rest' || round.stage === 'ready' || round.stage === 'ending').toBe(true);
  }, 120000);

  it('keeps the paddle out of her legs and her body while it is held', () => {
    // The held paddle's shaft, knob to blade's end, against the skin of her trunk, thighs, shins and feet (the arms and hands are meant to hold it).
    let clear = 9;
    let worstAt = 0;
    for (let t = 0; t <= CLIP.durationMs; t += 40) {
      // Held (not lying in her lap).
      if (lapnessAt(t) > 0.02) continue;
      body.poseTo(CLIP, t);
      const grip = W('Bip01_L_Hand').add(W('Bip01_R_Hand')).multiplyScalar(0.5);
      const d = paddleDirection(paddleAt(t), new THREE.Vector3());
      const a = grip.clone().addScaledVector(d, -PADDLE.up);
      const b = grip.clone().addScaledVector(d, PADDLE.toEnd);
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 1.0001; s += 0.05) pts.push(a.clone().lerp(b, s));
      let lo = 9;
      for (const q of bodyPoints()) {
        for (const p of pts) lo = Math.min(lo, p.distanceTo(q));
      }
      if (lo - 0.0165 < clear) { clear = lo - 0.0165; worstAt = t; }
    }
    row('the held paddle stays out of her trunk, thighs, shins and feet (nearest skin vertex to the shaft, cm; vertices are about 1 cm apart)', `${cm(clear)} at ${worstAt}`, clear > -0.006);
  }, 240000);

  it('keeps the blade above the hull and in the water at the dip', () => {
    const c = SHIKARA_L1_CUES[0];
    body.poseTo(CLIP, c.dip);
    const grip = W('Bip01_L_Hand').add(W('Bip01_R_Hand')).multiplyScalar(0.5);
    const d = paddleDirection(paddleAt(c.dip), new THREE.Vector3());
    const end = grip.clone().addScaledVector(d, PADDLE.toEnd);
    const atGunwale = grip.clone().addScaledVector(d, (grip.y - SHIKARA_LAYOUT.hull.gunwaleY) / -d.y);
    row('at the dip the blade\'s end is at or below the water (cm vs water at -12)', cm(end.y), end.y <= SHIKARA_LAYOUT.waterY + 0.005);
    row('the shaft clears the gunwale outside the hull (shaft x at gunwale height, cm vs half-beam 34)', cm(Math.abs(atGunwale.x)), Math.abs(atGunwale.x) > SHIKARA_LAYOUT.hull.halfBeam + 0.03);
    row('the stroke at the dip is the stroke\'s side: the blade is on the called side', cm(end.x), end.x > 0.3);
  });

  it('prints the table', () => {
    // eslint-disable-next-line no-console
    console.log(ROWS.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.rule}: ${r.got}`).join('\n'));
    for (const r of ROWS) expect(r.ok, `${r.rule}: ${r.got}`).toBe(true);
    void SHIKARA_STROKE; void median;
  });
});
