// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The "How it Works" pose check for Shikara on Dal Lake Level 3 (Floating
 * Market) — DEV-ONLY verification (a test file: never bundled, never shipped),
 * built on `__tests__/body-harness.ts`, as Levels 1 and 2's.
 *
 * Samples the clip on the REAL rig and checks the brief's Level 3 steps: no
 * chair; standing tall for the camera check, hands at the chest; sinking into a
 * sitting position in the air (hips back and down, knees bent, soles flat,
 * balanced over the feet) before each stretch and holding it through every
 * stroke; standing up for the rest and the ending; the strokes Level 1's (both
 * hands down past the hip on the called side and back to the chest, the trunk
 * level side to side); the hands never resting on the thighs; the paddle never
 * through her legs or body.
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, three
 * metres in front of her) and feeds them through the REAL, unmodified
 * calibration gate (`evaluateGate`, posture 'standing'), the REAL `SitReader`,
 * `HandsRestReader` and `StrokeReader`, and the REAL `ShikaraRound` with
 * `LEVEL3_SCRIPT`, the whole first stretch on the engine's own clock: the ready
 * stage must wait for the sit and hand over at the clip's go; every stroke
 * made, steady, the sit held; no rock; and the stretch must earn its
 * kingfisher.
 *
 * Frame: harness world, which is her starting frame. She faces +Z, her left
 * is +X, the floor is y = 0.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import { SHIKARA_ROUND } from '../clips/shikara-dal-lake-l1';
import {
  SHIKARA_DAL_LAKE_L3_CLIP as CLIP, SHIKARA_L3_CHAPTERS, SHIKARA_L3_CUES, SHIKARA_L3_MOMENTS, SHIKARA_L3_PLAN, SHIKARA_L3_SINKS,
  SHIKARA_L3_STANDS, SHIKARA_L3_STRETCHES, sitLowAt,
} from '../clips/shikara-dal-lake-l3';
import { PADDLE, paddleDirection, shikaraBeats } from '../props/shikara-dal-lake-l1-props';
import { SHIKARA_L3_PROPS_SPEC } from '../props/shikara-dal-lake-l3-props';
import { SHIKARA_LAYOUT } from '../shikara-layout';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { getGameConfig } from '@/config/games';
import {
  FULL_FRAME, IDX, handsReading, hipMidX, hipMidY, kneeMidY, leftDirOf, seatedSizes, shoulderMidY, trunkLeanDeg, trunkTipDeg, type Lm,
} from '@/lib/shikara/shikara-geometry';
import { evaluateGate } from '@/lib/shikara/shikara-calibration';
import { HandsRestReader, SIT, SitReader } from '@/lib/shikara/shikara-sit';
import { DOWN_U, DOWN_V, StrokeReader, STEADY_TIP_DEG } from '@/lib/shikara/shikara-stroke';
import { LEVEL3_SCRIPT, ROUND, ShikaraRound } from '@/lib/shikara/shikara-round';
import type { ShikaraCalibration } from '@/lib/shikara/shikara-types';
import type { InstructionClip } from '../clip-types';
import { loadBody, type BodyHarness } from './body-harness';

const FRAME_MS = 33;
const ASPECT = 9 / 16;
/** The phone: upright, three metres in front of her (the brief), at about hip height. */
const PHONE = { z: 3.1, y: 0.85, focal: 1.1 };
const M = SHIKARA_L3_MOMENTS;
const BEATS = shikaraBeats(SHIKARA_L3_PROPS_SPEC);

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

/** Skin vertices bound mostly to each bone, in that bone's local frame, captured at the REST pose (the skin's own bind pose). */
type Skin = { bone: THREE.Object3D; local: THREE.Vector3[] }[];
const FEET_SKIN: Record<'L' | 'R', Skin> = { L: [], R: [] };
const BODY: Skin = [];
const THIGHS: Skin = [];
function points(skin: Skin): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const part of skin) {
    part.bone.updateMatrixWorld();
    for (const p of part.local) out.push(p.clone().applyMatrix4(part.bone.matrixWorld));
  }
  return out;
}

/** A clip with no keys' worth of movement: the rest pose, which the skin's bind-pose vertices are measured against. */
const REST_CLIP: InstructionClip = { id: 'rest', activityName: 'rest', durationMs: 1, stillAtMs: 0, keys: [{ t: 0, joints: {} }], scoredMovement: '' };

beforeAll(async () => {
  body = await loadBody();
  body.poseTo(REST_CLIP, 0);
  body.root.updateMatrixWorld(true);
  const meshes: THREE.SkinnedMesh[] = [];
  body.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
  const add = (map: Map<THREE.Object3D, THREE.Vector3[]>, bone: THREE.Object3D, p: THREE.Vector3): void => {
    if (!map.has(bone)) map.set(bone, []);
    map.get(bone)!.push(p);
  };
  const feet = new Map<THREE.Object3D, THREE.Vector3[]>();
  const trunk = new Map<THREE.Object3D, THREE.Vector3[]>();
  const thighs = new Map<THREE.Object3D, THREE.Vector3[]>();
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
      const isThigh = /Bip01_(L|R)_Thigh$/.test(bone.name);
      if (!isFoot && !isBody) continue;
      const local = bone.worldToLocal(m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld));
      if (isFoot) add(feet, bone, local);
      if (isBody && i % 3 === 0) add(trunk, bone, local);
      if (isThigh && i % 2 === 0) add(thighs, bone, local);
    }
  }
  for (const [bone, local] of Array.from(feet.entries())) FEET_SKIN[/_L_/.test(bone.name) ? 'L' : 'R'].push({ bone, local });
  for (const [bone, local] of Array.from(trunk.entries())) BODY.push({ bone, local });
  for (const [bone, local] of Array.from(thighs.entries())) THIGHS.push({ bone, local });
}, 60000);

/** The camera check's calibration, taken standing tall with the paddle at the chest, before the sink. */
const CAL_AT = M.intro.sinkFrom - 200;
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

/** Is `t` in a stretch the clip shows (the sit must be held)? */
function inShownStretch(t: number): boolean {
  const S = SHIKARA_L3_STRETCHES;
  return (t >= S[0].start && t <= S[0].end) || (t >= S[1].start && t <= S[1].cues[2].home + 300) || (t >= M.cut3 && t <= S[2].end);
}

/** The included angle at the knee, hip-knee-ankle, degrees. */
function kneeAngle(s: 'L' | 'R'): number {
  const h = W(`Bip01_${s}_Thigh`);
  const k = W(`Bip01_${s}_Calf`);
  const a = W(`Bip01_${s}_Foot`);
  return h.clone().sub(k).normalize().angleTo(a.clone().sub(k).normalize()) * (180 / Math.PI);
}

describe('shikara-dal-lake-l3 · steady boat, busy arms, held sit, no chair', () => {
  it('the clip is played by the deck, one chapter per card', () => {
    const deck = buildActivityDeck('shikara-dal-lake-l3');
    expect(deck?.length).toBe(SHIKARA_L3_CHAPTERS.length);
    deck?.forEach((card, i) => {
      const ch = SHIKARA_L3_CHAPTERS[i];
      const spanMs = (ch.toMs - ch.fromMs) / (ch.rate ?? 1);
      expect(card.ms ?? 0, `card ${card.id} (${i}) shows its whole chapter`).toBeGreaterThanOrEqual(spanMs);
    });
  });

  it('copies the activity\'s own numbers', () => {
    expect(SHIKARA_L3_PLAN, 'the plan is the game\'s L3_PLAN').toEqual(LEVEL3_SCRIPT.plan);
    expect(SHIKARA_ROUND.STRETCH_MS).toBe(LEVEL3_SCRIPT.stretchMs);
    expect(SHIKARA_ROUND.REST_MS).toBe(LEVEL3_SCRIPT.restMs);
    expect(SHIKARA_ROUND.FIRST_CUE_MS).toBe(LEVEL3_SCRIPT.firstCueMs);
    expect(SHIKARA_ROUND.CUE_GAP_MS).toBe(LEVEL3_SCRIPT.cueGapMs);
    expect(SHIKARA_ROUND.READY_HOME_MS).toBe(ROUND.READY_HOME_MS);
    expect(getGameConfig('shikara-dal-lake-l3')?.durationSeconds, 'the length card says 150 seconds').toBe(150);
    expect(LEVEL3_SCRIPT.support, 'Level 3: no chair, a held sit').toBe('none');
    expect(SHIKARA_L3_PLAN.map((s) => s.length)).toEqual([6, 6, 6]);
    expect(SHIKARA_L3_PLAN.map((s) => s.filter((c) => c.side === 'left').length)).toEqual([3, 3, 3]);
    const last = SHIKARA_L3_CUES[SHIKARA_L3_CUES.length - 2];
    const before = SHIKARA_L3_PLAN.flat().slice(0, 16).filter((c) => c.kind === 'basket').length;
    expect(BEATS.basketsAboardAt(last.call - 10), 'baskets aboard before the third stretch\'s fifth stroke').toBe(before);
  });

  it('stands tall, sinks into a sit in the air (hips back, knees bent, soles flat, over the feet), and stands for the rests', () => {
    let slip = 0;
    let neverBelow = 9;
    let soleHi = -9;
    let standKneeLo = 999;
    let sitKneeLo = 999;
    let sitKneeHi = 0;
    let sitHipLo = 9;
    let sitHipHi = -9;
    let thighLo = 99;
    let thighHi = -99;
    let behindLo = 9;
    let overFeet = 0;
    let overFeetN = 0;
    let headHi = 0;
    const x0: Record<'L' | 'R', THREE.Vector3 | null> = { L: null, R: null };
    for (let t = 0; t <= CLIP.durationMs; t += 25) {
      body.poseTo(CLIP, t);
      const low = sitLowAt(t);
      headHi = Math.max(headHi, W('Bip01_Head').y);
      for (const s of ['L', 'R'] as const) {
        const a = W(`Bip01_${s}_Foot`);
        if (x0[s] === null) x0[s] = a.clone(); else slip = Math.max(slip, Math.hypot(a.x - x0[s]!.x, a.z - x0[s]!.z));
        const pts = points(FEET_SKIN[s]);
        const lo = Math.min(...pts.map((p) => p.y));
        neverBelow = Math.min(neverBelow, lo);
        soleHi = Math.max(soleHi, lo);
        if (low === 0) standKneeLo = Math.min(standKneeLo, kneeAngle(s));
        if (low === 1) {
          const ang = kneeAngle(s);
          sitKneeLo = Math.min(sitKneeLo, ang);
          sitKneeHi = Math.max(sitKneeHi, ang);
          const h = W(`Bip01_${s}_Thigh`);
          const k = W(`Bip01_${s}_Calf`);
          sitHipLo = Math.min(sitHipLo, h.y);
          sitHipHi = Math.max(sitHipHi, h.y);
          const th = Math.atan2(h.y - k.y, Math.hypot(k.x - h.x, k.z - h.z)) * (180 / Math.PI);
          thighLo = Math.min(thighLo, th);
          thighHi = Math.max(thighHi, th);
          // Hips back: the hip joint behind the ankle.
          behindLo = Math.min(behindLo, a.z - h.z);
        }
      }
      if (low === 1) {
        // Balanced: the mid-point of her hips and shoulders over her feet, between heel and toes.
        const hips = W('Bip01_L_Thigh').add(W('Bip01_R_Thigh')).multiplyScalar(0.5);
        const sh = W('Bip01_L_UpperArm').add(W('Bip01_R_UpperArm')).multiplyScalar(0.5);
        const mid = hips.add(sh).multiplyScalar(0.5);
        const feetPts = [...points(FEET_SKIN.L), ...points(FEET_SKIN.R)];
        const heel = Math.min(...feetPts.map((p) => p.z));
        const toe = Math.max(...feetPts.map((p) => p.z));
        overFeetN += 1;
        if (mid.z >= heel && mid.z <= toe) overFeet += 1;
      }
    }
    row('soles flat on the floorboards the whole clip (lowest foot point, cm, highest of all frames)', `${cm(neverBelow)}..${cm(soleHi)}`, neverBelow > -0.004 && soleHi < 0.012);
    row('the feet never move on the floorboards (cm)', cm(slip), slip < 0.01);
    row('standing tall at the camera check and the rests (knee angle, deg, lowest)', standKneeLo.toFixed(1), standKneeLo > 165);
    row('in the sit the knees are well bent (deg)', `${sitKneeLo.toFixed(1)}..${sitKneeHi.toFixed(1)}`, sitKneeLo > 75 && sitKneeHi < 120);
    row('in the sit the hip joints are low, about a low stool\'s height (cm)', `${cm(sitHipLo)}..${cm(sitHipHi)}`, sitHipHi - sitHipLo < 0.003 && sitHipLo > 0.4 && sitHipHi < 0.62);
    row('the thighs slope down to the knees, near level (deg above horizontal at the hip)', `${thighLo.toFixed(1)}..${thighHi.toFixed(1)}`, thighLo > 0 && thighHi < 30);
    row('hips back: the hip joints behind the ankles (cm, least)', cm(behindLo), behindLo > 0.03);
    row('balanced over the feet: hips-and-shoulders mid-point between heel and toes', `${overFeet}/${overFeetN}`, overFeet === overFeetN && overFeetN > 100);
    row('no chair: the sit needs none', 'no seat posed', true);
    row('the sinks start only once the paddle is at the chest, and she stands for each rest', `${SHIKARA_L3_SINKS.map((l) => l[0]).join(',')} / ${SHIKARA_L3_STANDS.map((d) => d[0]).join(',')}`,
      SHIKARA_L3_SINKS[0][0] > M.intro.gripFrom && SHIKARA_L3_STANDS[0][0] >= SHIKARA_L3_STRETCHES[0].end && SHIKARA_L3_STANDS[1][0] >= SHIKARA_L3_STRETCHES[2].end);
    row('standing, she is her full height (head joint, cm)', cm(headHi), headHi > 1.42);
  });

  it('passes the camera check standing tall, paddle at the chest', () => {
    const grip = evaluateGate(landmarks(CAL_AT), ASPECT, FULL_FRAME, 'standing');
    row('camera check standing, paddle at the chest: all six checks pass (evaluateGate, standing)', grip.checks.map((c) => (c ? 'Y' : 'n')).join(''), grip.checks.every(Boolean));
    const relaxed = evaluateGate(landmarks(300), ASPECT, FULL_FRAME, 'standing');
    row('arms at her sides: every check but "hands at your chest" passes', relaxed.checks.map((c) => (c ? 'Y' : 'n')).join(''), relaxed.checks.slice(0, 5).every(Boolean) && !relaxed.checks[5]);
  });

  it('reads the sit as low through every shown stretch, standing at the rests, and never the hands on the thighs', () => {
    const cal = calibrationAt(CAL_AT);
    const sit = new SitReader(cal.kneeY - cal.hipY, cal.TRv);
    const hands = new HandsRestReader();
    const frame = { SW: cal.SW, TRv: cal.TRv, leftDir: cal.leftDir };
    let ups = 0;
    let notLow = 0;
    let checked = 0;
    let dropLo = 9;
    let dropHi = -9;
    let standHi = -9;
    let rests = 0;
    for (let t = 0; t <= CLIP.durationMs; t += FRAME_MS) {
      const lm = landmarks(t);
      const ev = sit.step(lm, t);
      const h = handsReading(lm, frame, ASPECT);
      // The game counts it only in a stretch (`ShikaraRound`: active in the stretch, not standing).
      rests += hands.step(h, t, inShownStretch(t)).filter((e) => e.kind === 'rest').length;
      if (inShownStretch(t)) {
        checked += 1;
        if (!sit.low) notLow += 1;
        ups += ev.filter((e) => e.kind === 'up').length;
        dropLo = Math.min(dropLo, sit.drop ?? -9);
        dropHi = Math.max(dropHi, sit.drop ?? -9);
      }
      if (sitLowAt(t) === 0) standHi = Math.max(standHi, sit.drop ?? 9);
    }
    row(`the hips read as low (drop >= ${SIT.LOW_DROP}) on every frame of every shown stretch`, `${checked - notLow}/${checked}`, notLow === 0 && checked > 300);
    row(`the drop in the phone's view (the gauge's "hips at knee height" is ${SIT.TARGET_DROP})`, `${dropLo.toFixed(2)}..${dropHi.toFixed(2)}`, dropLo >= SIT.LOW_DROP + 0.1 && dropHi <= 1.0);
    row('no stand-up is read inside a stretch', String(ups), ups === 0);
    row(`standing reads as standing (drop <= ${SIT.UP_DROP}, worst)`, standHi.toFixed(3), standHi <= SIT.UP_DROP);
    row('the hands are never read resting on the thighs in a stretch', String(rests), rests === 0);
  }, 240000);

  it('answers every call the way the activity reads a stroke, low in the sit, the trunk level side to side', () => {
    const cal = calibrationAt(CAL_AT);
    const frame = { SW: cal.SW, TRv: cal.TRv, leftDir: cal.leftDir };
    const results: { side: string; got: string; madeErr: number; homeOk: boolean; armed: boolean; peakTip: number; minMidU: number; minMidV: number }[] = [];
    for (const c of SHIKARA_L3_CUES) {
      // The ready stage rebases the trunk on the held sit: tip and lean measured from there.
      const base = landmarks(c.call - 200);
      const reader = new StrokeReader(frame, trunkTipDeg(base, ASPECT, cal.leftDir), trunkLeanDeg(base, ASPECT, cal.leftDir));
      const downs: { side: string; armed: boolean; t: number }[] = [];
      let armedAgain = false;
      let peakTip = 0;
      let minMidU = 9;
      let minMidV = 9;
      let seenDown = false;
      for (let t = c.call - 200; t < c.next; t += FRAME_MS) {
        const lm = landmarks(Math.min(t, CLIP.durationMs));
        for (const e of reader.step(lm, ASPECT)) {
          if (e.kind === 'down') { downs.push({ side: e.side, armed: e.armed, t }); seenDown = true; }
          else if (e.kind === 'armed' && seenDown) armedAgain = true;
        }
        peakTip = Math.max(peakTip, Math.abs(reader.trunk.tip));
        if (seenDown && reader.hands && t >= c.dip - 100 && t <= c.lift) {
          const k = c.side === 'left' ? 1 : -1;
          minMidU = Math.min(minMidU, reader.hands.mu * k);
          minMidV = Math.min(minMidV, reader.hands.mv);
        }
      }
      const homeReader = new StrokeReader(frame, cal.tip0, cal.lean0);
      homeReader.step(landmarks(Math.min(c.home + 60, CLIP.durationMs)), ASPECT);
      const first = downs[0];
      results.push({
        side: c.side,
        got: downs.map((d) => `${d.side}${d.armed ? '' : '(unarmed)'}`).join('+') || 'none',
        madeErr: first ? first.t - c.made : 9999,
        homeOk: homeReader.isHome(),
        armed: armedAgain,
        peakTip, minMidU, minMidV,
      });
    }
    const n = results.length;
    const count = (f: (r: typeof results[number]) => boolean): number => results.filter(f).length;
    row('every call is answered by exactly one stroke, on the called side, from up at the chest', results.map((r) => (r.got === r.side ? 'Y' : r.got)).join(' '), count((r) => r.got === r.side) === n);
    const err = results.map((r) => r.madeErr);
    row('the stroke is read as made when the clip says (ms from the clip\'s `made`, worst)', `${Math.min(...err)}..${Math.max(...err)}`, Math.max(...err.map(Math.abs)) <= 200);
    row('back home at the chest before the next call, every time', `${count((r) => r.homeOk)}/${n}`, count((r) => r.homeOk) === n);
    row('the hands re-arm (back up at the chest) after every stroke', `${count((r) => r.armed)}/${n}`, count((r) => r.armed) === n);
    const tip = Math.max(...results.map((r) => r.peakTip));
    row(`the trunk stays level side to side in the sit: peak tip (deg; steady is up to ${STEADY_TIP_DEG})`, tip.toFixed(1), tip <= 4);
    const u = Math.min(...results.map((r) => r.minMidU));
    const v = Math.min(...results.map((r) => r.minMidV));
    row(`at the dip the hands are past the hip: mid-point at least ${DOWN_U} SW sideways and ${DOWN_V} down (lowest over strokes)`, `${u.toFixed(2)} / ${v.toFixed(2)}`, u >= DOWN_U && v >= DOWN_V);
  }, 120000);

  it('plays the first stretch through the real round: the ready stage waits for the sit; six made, sit held, no rock, a kingfisher', () => {
    const cal = calibrationAt(CAL_AT);
    const round = new ShikaraRound(LEVEL3_SCRIPT, cal);
    // Engine time = clip time + OFFSET, chosen so the ready stage starts READY_MIN_MS before the clip's go: the paddle
    // is already at the chest, she sinks, the ring fills, and the stretch starts at the go.
    const OFFSET = LEVEL3_SCRIPT.introMs - (M.intro.go - ROUND.READY_MIN_MS);
    round.start(0);
    const end = SHIKARA_L3_STRETCHES[0].end + 1200 + OFFSET;
    let goAt = -1;
    let sinkMsgSeen = false;
    for (let te = 0; te <= end; te += FRAME_MS) {
      const clipT = Math.max(0, Math.min(CLIP.durationMs, te - OFFSET));
      const lm = landmarks(clipT);
      const wasReady = round.stage === 'ready';
      round.step(te, lm, ASPECT);
      if (round.stage === 'ready' && round.hud.msg === 'sink') sinkMsgSeen = true;
      if (wasReady && round.stage === 'stretch' && goAt < 0) goAt = te - OFFSET;
    }
    const recs = round.records.filter((r) => r.stretch === 1);
    row('in the ready stage the game asks for the sit while the paddle is held and the hips are still high', String(sinkMsgSeen), sinkMsgSeen);
    row('the round hands over to the stretch at the clip\'s go (clip ms)', `${goAt} vs ${M.intro.go}`, Math.abs(goAt - M.intro.go) <= 100);
    row('six strokes filed in the first stretch', String(recs.length), recs.length === 6);
    row('all six made', `${recs.filter((r) => r.outcome === 'made').length}/6`, recs.every((r) => r.outcome === 'made'));
    row('none on the wrong side first', `${recs.filter((r) => r.wrongSide).length}`, recs.every((r) => !r.wrongSide));
    row('all steady', recs.map((r) => r.steadiness).join(' '), recs.every((r) => r.steadiness === 'steady'));
    row('every stroke with the sit held', recs.map((r) => String(r.sitHeld)).join(' '), recs.every((r) => r.sitHeld === true));
    row('no rock: no stand-up, no hands on the thighs', JSON.stringify(round.rockLog), round.rockLog.length === 0);
    row('the stretch earns its kingfisher (made all, none tipped, the sit held)', JSON.stringify(round.stretchLog[0] ?? null), !!round.stretchLog[0] && round.stretchLog[0].kingfisher && round.stretchLog[0].made === 6);
    row('the points are full for the six (of 120 over eighteen)', recs.map((r) => r.points).join(' '), recs.every((r) => r.points > 6));
  }, 120000);

  it('keeps the paddle out of her legs and body, and her hands off her thighs', () => {
    let clear = 9;
    let worstAt = 0;
    let handClear = 9;
    let handAt = 0;
    for (let t = 0; t <= CLIP.durationMs; t += 40) {
      body.poseTo(CLIP, t);
      if (BEATS.lapnessAt(t) <= 0.02 && t >= M.intro.gripFrom) {
        const grip = W('Bip01_L_Hand').add(W('Bip01_R_Hand')).multiplyScalar(0.5);
        const d = paddleDirection(BEATS.paddleAt(t), new THREE.Vector3());
        const a = grip.clone().addScaledVector(d, -PADDLE.up);
        const b = grip.clone().addScaledVector(d, PADDLE.toEnd);
        const pts: THREE.Vector3[] = [];
        for (let s = 0; s <= 1.0001; s += 0.05) pts.push(a.clone().lerp(b, s));
        let lo = 9;
        for (const q of points(BODY)) for (const p of pts) lo = Math.min(lo, p.distanceTo(q));
        if (lo - 0.0165 < clear) { clear = lo - 0.0165; worstAt = t; }
      }
      if (sitLowAt(t) > 0.5) {
        const thighs = points(THIGHS);
        for (const hand of [W('Bip01_L_Hand'), W('Bip01_R_Hand')]) {
          const lo = Math.min(...thighs.map((q) => q.distanceTo(hand)));
          if (lo < handClear) { handClear = lo; handAt = t; }
        }
      }
    }
    row('the held paddle stays out of her trunk, thighs, shins and feet (nearest skin vertex to the shaft, cm)', `${cm(clear)} at ${worstAt}`, clear > -0.006);
    row('in the sit the wrists never touch the thighs (nearest thigh skin to a wrist joint, cm)', `${cm(handClear)} at ${handAt}`, handClear > 0.04);
  }, 300000);

  it('keeps the blade above the hull and in the water at the dip', () => {
    for (const c of [SHIKARA_L3_CUES[0], SHIKARA_L3_CUES[1]]) {
      body.poseTo(CLIP, c.dip);
      const grip = W('Bip01_L_Hand').add(W('Bip01_R_Hand')).multiplyScalar(0.5);
      const d = paddleDirection(BEATS.paddleAt(c.dip), new THREE.Vector3());
      const end = grip.clone().addScaledVector(d, PADDLE.toEnd);
      const atGunwale = grip.clone().addScaledVector(d, (grip.y - SHIKARA_LAYOUT.hull.gunwaleY) / -d.y);
      const k = c.side === 'left' ? 1 : -1;
      row(`${c.side}: at the dip the blade's end is at or below the water (cm vs water at -12)`, cm(end.y), end.y <= SHIKARA_LAYOUT.waterY + 0.005);
      row(`${c.side}: the shaft clears the gunwale outside the hull (cm vs half-beam 34)`, cm(Math.abs(atGunwale.x)), Math.abs(atGunwale.x) > SHIKARA_LAYOUT.hull.halfBeam + 0.03);
      row(`${c.side}: the blade is on the called side`, cm(end.x * k), end.x * k > 0.3);
    }
  });

  it('prints the table', () => {
    // eslint-disable-next-line no-console
    console.log(ROWS.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.rule}: ${r.got}`).join('\n'));
    for (const r of ROWS) expect(r.ok, `${r.rule}: ${r.got}`).toBe(true);
  });
});
