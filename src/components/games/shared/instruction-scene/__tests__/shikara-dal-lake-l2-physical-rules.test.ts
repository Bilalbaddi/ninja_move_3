// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The "How it Works" pose check for Shikara on Dal Lake Level 2 (Open Lake)
 * — DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`, as Level 1's (`shikara-dal-lake-l1-physical-rules.test.ts`).
 *
 * Samples the clip on the REAL rig and checks the brief's Level 2 steps: seated
 * on the chair, feet flat for the camera check; both feet lifted a hand's width
 * off the floor before each stretch and kept up through every stroke; feet down
 * for the rest and the ending; the hips never moving on the seat; the strokes
 * Level 1's (both hands down past the hip on the called side and back to the
 * chest, the trunk level); the paddle never through her legs or body, the
 * lifted knees included.
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, three
 * metres in front of her) and feeds them through the REAL, unmodified
 * calibration gate (`evaluateGate`), the REAL `FeetReader` and `StrokeReader`,
 * and the REAL `ShikaraRound` with `LEVEL2_SCRIPT`, the whole first stretch on
 * the engine's own clock: the ready stage must wait for the feet and hand over
 * at the clip's go; every stroke made, steady, feet up; no rock, no foot down;
 * and the stretch must earn its kingfisher.
 *
 * Frame: harness world, which is her starting frame. She faces +Z, her left
 * is +X, the floor is y = 0.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import { SEAT_DROP, SHIKARA_ROUND } from '../clips/shikara-dal-lake-l1';
import {
  SHIKARA_DAL_LAKE_L2_CLIP as CLIP, SHIKARA_L2_CHAPTERS, SHIKARA_L2_CUES, SHIKARA_L2_FEET_DROPS, SHIKARA_L2_FEET_LIFTS, SHIKARA_L2_MOMENTS,
  SHIKARA_L2_PLAN, SHIKARA_L2_STRETCHES, feetUpAt,
} from '../clips/shikara-dal-lake-l2';
import { PADDLE, paddleDirection, shikaraBeats } from '../props/shikara-dal-lake-l1-props';
import { SHIKARA_L2_PROPS_SPEC } from '../props/shikara-dal-lake-l2-props';
import { SHIKARA_LAYOUT } from '../shikara-layout';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { getGameConfig } from '@/config/games';
import {
  FULL_FRAME, IDX, handsReading, hipMidX, hipMidY, kneeMidY, leftDirOf, seatedSizes, shoulderMidY, trunkLeanDeg, trunkTipDeg, type Lm,
} from '@/lib/shikara/shikara-geometry';
import { evaluateGate } from '@/lib/shikara/shikara-calibration';
import { FEET, FeetReader } from '@/lib/shikara/shikara-feet';
import { DOWN_U, DOWN_V, StrokeReader, STEADY_TIP_DEG } from '@/lib/shikara/shikara-stroke';
import { LEVEL2_SCRIPT, ROUND, ShikaraRound } from '@/lib/shikara/shikara-round';
import type { ShikaraCalibration } from '@/lib/shikara/shikara-types';
import type { InstructionClip } from '../clip-types';
import { loadBody, type BodyHarness } from './body-harness';

const FRAME_MS = 33;
const ASPECT = 9 / 16;
/** The phone: upright, three metres in front of the chair (the brief), at about hip height. */
const PHONE = { z: 3.1, y: 0.85, focal: 1.1 };
const M = SHIKARA_L2_MOMENTS;
const BEATS = shikaraBeats(SHIKARA_L2_PROPS_SPEC);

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
const FEET_SKIN: Record<'L' | 'R', { bone: THREE.Object3D; local: THREE.Vector3[] }[]> = { L: [], R: [] };
function footPoints(side: 'L' | 'R'): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const part of FEET_SKIN[side]) {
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
  for (const [bone, local] of Array.from(feet.entries())) FEET_SKIN[/_L_/.test(bone.name) ? 'L' : 'R'].push({ bone, local });
  for (const [bone, local] of Array.from(trunk.entries())) BODY.push({ bone, local });
}, 60000);

/** The camera check's calibration, taken with the paddle at the chest and both feet still flat (the floor lines). */
const CAL_AT = M.intro.liftFrom - 200;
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

/** Is `t` in a stretch the clip shows (feet must be up)? */
function inShownStretch(t: number): boolean {
  const S = SHIKARA_L2_STRETCHES;
  return (t >= S[0].start && t <= S[0].end) || (t >= S[1].start && t <= S[1].cues[2].home + 300) || (t >= M.cut3 && t <= S[2].end);
}

describe('shikara-dal-lake-l2 · steady boat, busy arms, feet up', () => {
  it('the clip is played by the deck, one chapter per card', () => {
    const deck = buildActivityDeck('shikara-dal-lake-l2');
    expect(deck?.length).toBe(SHIKARA_L2_CHAPTERS.length);
    deck?.forEach((card, i) => {
      const ch = SHIKARA_L2_CHAPTERS[i];
      const spanMs = (ch.toMs - ch.fromMs) / (ch.rate ?? 1);
      expect(card.ms ?? 0, `card ${card.id} (${i}) shows its whole chapter`).toBeGreaterThanOrEqual(spanMs);
    });
  });

  it('copies the activity\'s own numbers', () => {
    expect(SHIKARA_L2_PLAN, 'the plan is the game\'s L2_PLAN').toEqual(LEVEL2_SCRIPT.plan);
    expect(SHIKARA_ROUND.STRETCH_MS).toBe(LEVEL2_SCRIPT.stretchMs);
    expect(SHIKARA_ROUND.REST_MS).toBe(LEVEL2_SCRIPT.restMs);
    expect(SHIKARA_ROUND.FIRST_CUE_MS).toBe(LEVEL2_SCRIPT.firstCueMs);
    expect(SHIKARA_ROUND.CUE_GAP_MS).toBe(LEVEL2_SCRIPT.cueGapMs);
    expect(SHIKARA_ROUND.READY_HOME_MS).toBe(ROUND.READY_HOME_MS);
    expect(getGameConfig('shikara-dal-lake-l2')?.durationSeconds, 'the length card says 140 seconds').toBe(140);
    expect(LEVEL2_SCRIPT.support, 'Level 2: the chair only, feet lifted').toBe('seat');
    expect(SHIKARA_L2_PLAN.map((s) => s.length)).toEqual([6, 6, 6]);
    expect(SHIKARA_L2_PLAN.map((s) => s.filter((c) => c.side === 'left').length)).toEqual([3, 3, 3]);
    // The baskets aboard, in the game's order, before the clip's last stretch's fifth call.
    const last = SHIKARA_L2_CUES[SHIKARA_L2_CUES.length - 2];
    const before = SHIKARA_L2_PLAN.flat().slice(0, 16).filter((c) => c.kind === 'basket').length;
    expect(BEATS.basketsAboardAt(last.call - 10), 'baskets aboard before the third stretch\'s fifth stroke').toBe(before);
  });

  it('sits still on the chair: feet flat for the camera check and the rests, lifted a hand\'s width for every stretch', () => {
    const seatTop = SHIKARA_LAYOUT.seat.top;
    let slipX = 0;
    let flatLo = 9;
    let flatHi = -9;
    let upLo = 9;
    let upHi = -9;
    let hipLo = 9;
    let hipHi = -9;
    let thighUp = -90;
    let kneeMin = 999;
    let kneeMax = 0;
    let neverBelow = 9;
    const x0: Record<'L' | 'R', number | null> = { L: null, R: null };
    for (let t = 0; t <= CLIP.durationMs; t += 25) {
      body.poseTo(CLIP, t);
      const up = feetUpAt(t);
      for (const s of ['L', 'R'] as const) {
        const a = W(`Bip01_${s}_Foot`);
        if (x0[s] === null) x0[s] = a.x; else slipX = Math.max(slipX, Math.abs(a.x - x0[s]!));
        const low = Math.min(...footPoints(s).map((p) => p.y));
        neverBelow = Math.min(neverBelow, low);
        if (up === 0) { flatLo = Math.min(flatLo, low); flatHi = Math.max(flatHi, low); }
        if (up === 1) { upLo = Math.min(upLo, low); upHi = Math.max(upHi, low); }
        const h = W(`Bip01_${s}_Thigh`);
        const k = W(`Bip01_${s}_Calf`);
        hipLo = Math.min(hipLo, h.y);
        hipHi = Math.max(hipHi, h.y);
        const ang = h.clone().sub(k).normalize().angleTo(a.clone().sub(k).normalize()) * (180 / Math.PI);
        kneeMin = Math.min(kneeMin, ang);
        kneeMax = Math.max(kneeMax, ang);
        thighUp = Math.max(thighUp, Math.atan2(k.y - h.y, Math.hypot(k.x - h.x, k.z - h.z)) * (180 / Math.PI));
      }
    }
    row('feet flat (lowest foot point, cm from the floor) at the camera check, the rests and the end', `${cm(flatLo)}..${cm(flatHi)}`, flatLo > -0.004 && flatHi < 0.012);
    row('feet lifted a hand\'s width through the stretches (lowest foot point, cm)', `${cm(upLo)}..${cm(upHi)}`, upLo > 0.075 && upHi < 0.12);
    row('no foot ever goes through the floorboards (cm)', cm(neverBelow), neverBelow > -0.004);
    row('the feet move straight up and down: no sideways slide (cm)', cm(slipX), slipX < 0.005);
    row('hip joints sit one seat above the floor, never moving (cm; the chair\'s top is 43)', `${cm(hipLo)}..${cm(hipHi)}`, hipHi - hipLo < 0.003 && hipLo - seatTop > 0.07 && hipLo - seatTop < 0.12);
    row('knees bent about a right angle (deg)', `${kneeMin.toFixed(1)}..${kneeMax.toFixed(1)}`, kneeMin > 75 && kneeMax < 95);
    row('thighs rise only a little with the feet (deg above horizontal, worst)', thighUp.toFixed(1), thighUp < 12);
    row('the seat is Level 1\'s solved drop', String(SEAT_DROP), SEAT_DROP === 0.22);
    row('the feet come up only after the paddle is at the chest, and down with the hands', `${SHIKARA_L2_FEET_LIFTS.map((l) => l[0]).join(',')} / ${SHIKARA_L2_FEET_DROPS.map((d) => d[0]).join(',')}`,
      SHIKARA_L2_FEET_LIFTS[0][0] > M.intro.gripFrom && SHIKARA_L2_FEET_LIFTS[1][0] > M.ready2.gripFrom
      && SHIKARA_L2_FEET_DROPS[0][0] >= SHIKARA_L2_STRETCHES[0].end && SHIKARA_L2_FEET_DROPS[1][0] >= SHIKARA_L2_STRETCHES[2].end);
  });

  it('passes the camera check seated, feet flat, paddle at the chest', () => {
    const grip = evaluateGate(landmarks(CAL_AT), ASPECT, FULL_FRAME);
    row('camera check at the grip, feet flat: all six checks pass (evaluateGate)', grip.checks.map((c) => (c ? 'Y' : 'n')).join(''), grip.checks.every(Boolean));
    const lap = evaluateGate(landmarks(300), ASPECT, FULL_FRAME);
    row('hands in her lap: every check but "hands at your chest" passes', lap.checks.map((c) => (c ? 'Y' : 'n')).join(''), lap.checks.slice(0, 5).every(Boolean) && !lap.checks[5]);
  });

  it('reads both feet up through every shown stretch, and never a foot down there', () => {
    const cal = calibrationAt(CAL_AT);
    const feet = new FeetReader(cal.floorL, cal.floorR, cal.TRv);
    let downsInStretch = 0;
    let notUp = 0;
    let checked = 0;
    let liftLo = 9;
    let liftHi = 0;
    let flatHi = 0;
    for (let t = 0; t <= CLIP.durationMs; t += FRAME_MS) {
      const lm = landmarks(t);
      const ev = feet.step(lm, t);
      if (inShownStretch(t)) {
        checked += 1;
        if (!feet.up) notUp += 1;
        downsInStretch += ev.filter((e) => e.kind === 'down').length;
        const lo = Math.min(feet.liftL ?? 0, feet.liftR ?? 0);
        liftLo = Math.min(liftLo, lo);
        liftHi = Math.max(liftHi, Math.max(feet.liftL ?? 0, feet.liftR ?? 0));
      }
      if (feetUpAt(t) === 0) flatHi = Math.max(flatHi, Math.abs(feet.liftL ?? 0), Math.abs(feet.liftR ?? 0));
    }
    row(`both feet read as up (>= ${FEET.UP_TRV} TRv) on every frame of every shown stretch`, `${checked - notUp}/${checked}`, notUp === 0 && checked > 300);
    row(`the lift in the phone\'s view is about a hand\'s width (TRv; the gauge's target is ${FEET.TARGET_TRV})`, `${liftLo.toFixed(3)}..${liftHi.toFixed(3)}`, liftLo >= 0.15 && liftHi <= 0.26);
    row('no foot down is read inside a stretch', String(downsInStretch), downsInStretch === 0);
    row(`feet flat read on the floor line (TRv, worst; down is <= ${FEET.DOWN_TRV})`, flatHi.toFixed(3), flatHi <= FEET.DOWN_TRV);
  }, 240000);

  it('answers every call the way the activity reads a stroke, with the trunk level', () => {
    const cal = calibrationAt(CAL_AT);
    const frame = { SW: cal.SW, TRv: cal.TRv, leftDir: cal.leftDir };
    const results: { side: string; got: string; madeErr: number; homeOk: boolean; armed: boolean; peakTip: number; peakLean: number; minMidU: number; minMidV: number }[] = [];
    for (const c of SHIKARA_L2_CUES) {
      const reader = new StrokeReader(frame, cal.tip0, cal.lean0);
      const downs: { side: string; armed: boolean; t: number }[] = [];
      let armedAgain = false;
      let peakTip = 0;
      let peakLean = 0;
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
        peakLean = Math.max(peakLean, Math.abs(reader.trunk.lean));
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
        peakTip, peakLean, minMidU, minMidV,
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
    row(`the trunk stays level with the feet up: peak tip (deg; steady is up to ${STEADY_TIP_DEG})`, tip.toFixed(1), tip <= 4);
    const lean = Math.max(...results.map((r) => r.peakLean));
    row('the trunk stays upright: peak lean (deg)', lean.toFixed(1), lean <= 8);
    const u = Math.min(...results.map((r) => r.minMidU));
    const v = Math.min(...results.map((r) => r.minMidV));
    row(`at the dip the hands are past the hip: mid-point at least ${DOWN_U} SW sideways and ${DOWN_V} down (lowest over strokes)`, `${u.toFixed(2)} / ${v.toFixed(2)}`, u >= DOWN_U && v >= DOWN_V);
  }, 120000);

  it('plays the first stretch through the real round: the ready stage waits for the feet; six made, feet up, no rock, a kingfisher', () => {
    const cal = calibrationAt(CAL_AT);
    const round = new ShikaraRound(LEVEL2_SCRIPT, cal);
    // Engine time = clip time + OFFSET, chosen so the ready stage starts READY_MIN_MS before the clip's go: the paddle
    // is already at the chest, the feet come up, the ring fills, and the stretch starts at the go.
    const OFFSET = LEVEL2_SCRIPT.introMs - (M.intro.go - ROUND.READY_MIN_MS);
    round.start(0);
    const end = SHIKARA_L2_STRETCHES[0].end + 1200 + OFFSET;
    let goAt = -1;
    let liftMsgSeen = false;
    for (let te = 0; te <= end; te += FRAME_MS) {
      const clipT = Math.max(0, Math.min(CLIP.durationMs, te - OFFSET));
      const lm = landmarks(clipT);
      const wasReady = round.stage === 'ready';
      round.step(te, lm, ASPECT);
      if (round.stage === 'ready' && round.hud.msg === 'lift') liftMsgSeen = true;
      if (wasReady && round.stage === 'stretch' && goAt < 0) goAt = te - OFFSET;
    }
    const recs = round.records.filter((r) => r.stretch === 1);
    row('in the ready stage the game asks for the feet while the paddle is held and they are down', String(liftMsgSeen), liftMsgSeen);
    row('the round hands over to the stretch at the clip\'s go (clip ms)', `${goAt} vs ${M.intro.go}`, Math.abs(goAt - M.intro.go) <= 100);
    row('six strokes filed in the first stretch', String(recs.length), recs.length === 6);
    row('all six made', `${recs.filter((r) => r.outcome === 'made').length}/6`, recs.every((r) => r.outcome === 'made'));
    row('none on the wrong side first', `${recs.filter((r) => r.wrongSide).length}`, recs.every((r) => !r.wrongSide));
    row('all steady', recs.map((r) => r.steadiness).join(' '), recs.every((r) => r.steadiness === 'steady'));
    row('every stroke with the feet up', recs.map((r) => String(r.feetUp)).join(' '), recs.every((r) => r.feetUp === true));
    row('no rock, no foot down', JSON.stringify(round.rockLog), round.rockLog.length === 0);
    row('the stretch earns its kingfisher (made all, none tipped, feet dry)', JSON.stringify(round.stretchLog[0] ?? null), !!round.stretchLog[0] && round.stretchLog[0].kingfisher && round.stretchLog[0].made === 6);
    row('the points are full for the six (of 120 over eighteen)', recs.map((r) => r.points).join(' '), recs.every((r) => r.points > 6));
  }, 120000);

  it('keeps the paddle out of her legs and her body while it is held, the lifted knees included', () => {
    let clear = 9;
    let worstAt = 0;
    for (let t = 0; t <= CLIP.durationMs; t += 40) {
      if (BEATS.lapnessAt(t) > 0.02) continue;
      body.poseTo(CLIP, t);
      const grip = W('Bip01_L_Hand').add(W('Bip01_R_Hand')).multiplyScalar(0.5);
      const d = paddleDirection(BEATS.paddleAt(t), new THREE.Vector3());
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
    row('the held paddle stays out of her trunk, thighs, shins and feet (nearest skin vertex to the shaft, cm)', `${cm(clear)} at ${worstAt}`, clear > -0.006);
  }, 240000);

  it('keeps the blade above the hull and in the water at the dip', () => {
    for (const c of [SHIKARA_L2_CUES[0], SHIKARA_L2_CUES[1]]) {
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
