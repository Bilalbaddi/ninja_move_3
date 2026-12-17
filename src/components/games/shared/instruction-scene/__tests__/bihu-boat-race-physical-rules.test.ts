// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The prone reach-and-pull "How it Works" pose check for the Bihu Boat Race —
 * DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`.
 *
 * Samples the whole clip (every card's chapter) every 50 ms and checks the
 * REAL rig's bones AND its skinned mesh vertices against the product owner's
 * steps: face down, legs straight and still on the mat, arms reaching straight
 * forward just off the mat, elbows driving back to the hips, and back. Prints
 * a pass/fail table and asserts every row.
 *
 * It then projects the demo's shoulders, elbows and wrists side-on, the way
 * the activity's camera sees them, and feeds them through the REAL, unmodified
 * stroke engine (`src/games/bihu-boat-race/activity.ts`) — report only; the
 * engine is not changed by this.
 *
 * Frame: harness world. She lies face down along Z, head toward +Z, feet at
 * the origin, the mat at y = 0, +Y up, her left at +X.
 */

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('@/games/bihu-boat-race/audio', () => ({
  sfxTargetAppear: vi.fn(), sfxStrokeScored: vi.fn(), sfxRhythmBreak: vi.fn(),
  sfxReedCollected: vi.fn(), sfxFinalStretchStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import {
  ARM_PATH,
  BIHU_BOAT_RACE_CLIP as CLIP,
  BIHU_CHAPTERS,
  BIHU_STROKES,
  BIHU_STROKE,
  bihuPoseAt,
} from '../clips/bihu-boat-race';
import type { InstructionClip } from '../clip-types';
import {
  DEMO_MAX_REEDS,
  DEMO_STREAK_TARGET,
  fingertipOf,
  oarHandlePlacement,
  type OarHandle,
} from '../props/bihu-boat-race-props';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { GAME, _buildSchedule } from '@/games/bihu-boat-race/activity';
import { makeActivityHarness, driveRound } from '@/games/bihu-boat-race/test-helpers';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { blankFrame, type RawLandmark } from '@/lib/testing/pose-landmarks';
import { loadBody, STANDING_HEIGHT, type BodyHarness } from './body-harness';
import type { JointId } from '../rig-map';

const STEP_MS = 50;
const DEG = 180 / Math.PI;
const cm = (m: number): string => (m * 100).toFixed(1);

type Region = 'face' | 'chest' | 'pelvis' | 'thigh' | 'knee' | 'shin' | 'feet'
  | 'handL' | 'handR' | 'forearmL' | 'forearmR' | 'upperL' | 'upperR' | 'torso';

const STILL_BONES: readonly JointId[] = [
  'pelvis', 'spine', 'chest', 'neck', 'head', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR',
];

const FACE_RE = /Head|Eye|Mouth|Lip|lip|Cheek|Masseter|Caninus|brow|Brow|Tongue|Jaw|Nose/;

interface Side {
  elbowAng: number;       // 3D interior angle, degrees
  flexion: number;        // upper arm vs the feet-ward body line, degrees
  elbowAxial: number;     // elbow z - shoulder z (positive = toward the head)
  palmAxial: number;      // palm centre z - shoulder z
  palmToShoulder: number; // 3D distance
  palmLateral: number;    // |palm x| - |shoulder x|
  elbowTorsoGap: number;  // |elbow x| - torso half-width at the elbow's z
  palmDown: number;       // -palm normal . up (1 = straight down)
  handClear: number;      // lowest hand vertex
  foreClear: number;      // lowest forearm vertex
  elbowClear: number;     // lowest arm vertex within 6 cm of the elbow joint
  tip: THREE.Vector3;     // mesh fingertip (most headward hand vertex)
  dirs: THREE.Vector3[];  // upper arm, forearm, hand unit directions
}

interface Sample {
  t: number;
  u: number;              // stroke progress at t (0 reach, 1 pulled)
  drift: number;          // worst still-bone drift from t = 0
  low: Record<Region, number>;
  lowest: number;         // lowest vertex or bone, whole body
  L: Side;
  R: Side;
  symDeg: number;
  handHead: number;       // min hand-vertex to head-vertex distance
  armTorso: number;       // min forearm/hand vertex to torso vertex distance
  upperTorso: number;     // min lower-upper-arm vertex to torso vertex distance
  handleGap: number;      // min body vertex distance to the handle surface
  wristL: THREE.Vector3;
}

/** Stroke progress the clip is at: 0 full reach, 1 elbows at the hips. */
function progressAt(t: number): number {
  for (const s of BIHU_STROKES) {
    if (t < s.start || t >= s.end) continue;
    const sm = (x: number): number => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
    if (t < s.pulled) return sm((t - s.start) / (s.pulled - s.start));
    if (t < s.reachFrom) return 1;
    if (t < s.reached) return 1 - sm((t - s.reachFrom) / (s.reached - s.reachFrom));
    return 0;
  }
  return 0;
}

function oneKey(u: number): InstructionClip {
  const k = CLIP.keys[0];
  return { ...CLIP, keys: [{ ...k, t: 0, joints: bihuPoseAt(u) }], chapters: undefined };
}

describe('bihu-boat-race · prone reach-and-pull pose check (real rig, real solver, skinned mesh)', () => {
  let b: BodyHarness;
  const samples: Sample[] = [];
  const groups = {} as Record<Region, [THREE.SkinnedMesh, number][]>;
  const meshes: THREE.SkinnedMesh[] = [];
  let handle: OarHandle;
  let upperLen = 0;
  let armLen = 0;
  let headPts: THREE.Vector3[] = [];
  let torsoPts: THREE.Vector3[] = [];
  let contact: Record<Region, number>;
  const rest: Partial<Record<JointId, THREE.Vector3>> = {};

  const bone = (n: string): THREE.Vector3 => b.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
  const v = new THREE.Vector3();
  const vert = (m: THREE.SkinnedMesh, i: number, into = new THREE.Vector3()): THREE.Vector3 =>
    m.getVertexPosition(i, into).applyMatrix4(m.matrixWorld);
  const pose = (clip: InstructionClip, t: number): void => {
    b.poseTo(clip, t);
    // Attached-mode skins refresh `bindMatrixInverse` only here, not in
    // `updateWorldMatrix`; without it the vertices are scaled twice.
    b.root.updateMatrixWorld(true);
  };

  const sideOf = (s: 'L' | 'R'): Side => {
    const sh = b.at(`shoulder${s}`);
    const el = b.at(`elbow${s}`);
    const wr = b.at(`wrist${s}`);
    const idx = bone(`Bip01_${s}_Finger1`);
    const mid = bone(`Bip01_${s}_Finger2`);
    const pky = bone(`Bip01_${s}_Finger4`);
    const palm = wr.clone().add(mid).multiplyScalar(0.5);
    const n = new THREE.Vector3().crossVectors(mid.clone().sub(wr).normalize(), idx.clone().sub(pky).normalize())
      .normalize().multiplyScalar(s === 'L' ? 1 : -1);
    const e1 = sh.clone().sub(el).normalize();
    const e2 = wr.clone().sub(el).normalize();
    const up = el.clone().sub(sh).normalize();
    let half = 0;
    for (const p of torsoPts) if (Math.abs(p.z - el.z) < 0.02 && Math.abs(p.x) > half) half = Math.abs(p.x);
    let hand = Infinity; let fore = Infinity; let elb = Infinity;
    const tip = new THREE.Vector3(0, 0, -Infinity);
    for (const [m, i] of groups[`hand${s}`]) {
      vert(m, i, v);
      if (v.y < hand) hand = v.y;
      if (v.z > tip.z) tip.copy(v);
    }
    for (const [m, i] of groups[`forearm${s}`]) {
      vert(m, i, v);
      if (v.y < fore) fore = v.y;
      if (v.distanceTo(el) < 0.06 && v.y < elb) elb = v.y;
    }
    for (const [m, i] of groups[`upper${s}`]) {
      vert(m, i, v);
      if (v.distanceTo(el) < 0.06 && v.y < elb) elb = v.y;
    }
    return {
      elbowAng: Math.acos(THREE.MathUtils.clamp(e1.dot(e2), -1, 1)) * DEG,
      flexion: Math.acos(THREE.MathUtils.clamp(up.dot(new THREE.Vector3(0, 0, -1)), -1, 1)) * DEG,
      elbowAxial: el.z - sh.z,
      palmAxial: palm.z - sh.z,
      palmToShoulder: palm.distanceTo(sh),
      palmLateral: Math.abs(palm.x) - Math.abs(sh.x),
      elbowTorsoGap: Math.abs(el.x) - half,
      palmDown: -n.y,
      handClear: hand,
      foreClear: fore,
      elbowClear: elb,
      tip,
      dirs: [up, wr.clone().sub(el).normalize(), mid.clone().sub(wr).normalize()],
    };
  };

  beforeAll(async () => {
    b = await loadBody();
    b.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
    const regions: Region[] = ['face', 'chest', 'pelvis', 'thigh', 'knee', 'shin', 'feet',
      'handL', 'handR', 'forearmL', 'forearmR', 'upperL', 'upperR', 'torso'];
    for (const r of regions) groups[r] = [];
    const dominant: string[][] = [];
    for (const m of meshes) {
      const si = m.geometry.getAttribute('skinIndex');
      const sw = m.geometry.getAttribute('skinWeight');
      const names: string[] = [];
      for (let i = 0; i < si.count; i += 1) {
        let best = 0; let bw = -1;
        for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
        const n = m.skeleton.bones[best].name;
        names.push(n);
        if (FACE_RE.test(n)) groups.face.push([m, i]);
        if (/Spine1|Spine2/.test(n)) groups.chest.push([m, i]);
        if (/^Bip01_Spine$|Pelvis/.test(n)) groups.pelvis.push([m, i]);
        if (/Spine|Pelvis/.test(n)) groups.torso.push([m, i]);
        if (/Thigh/.test(n)) groups.thigh.push([m, i]);
        if (/Calf/.test(n)) groups.shin.push([m, i]);
        if (/_Foot|Toe0/.test(n)) groups.feet.push([m, i]);
        for (const s of ['L', 'R'] as const) {
          if (new RegExp(`${s}_(Hand|Finger)`).test(n)) groups[`hand${s}`].push([m, i]);
          if (new RegExp(`${s}_Forearm`).test(n)) groups[`forearm${s}`].push([m, i]);
          if (new RegExp(`${s}_UpperArm`).test(n)) groups[`upper${s}`].push([m, i]);
        }
      }
      dominant.push(names);
    }

    // Rest (start pose): lengths, the knee region, the static head and torso.
    pose(CLIP, 0);
    upperLen = b.at('shoulderL').distanceTo(b.at('elbowL'));
    const palm0 = b.at('wristL').add(bone('Bip01_L_Finger2')).multiplyScalar(0.5);
    armLen = upperLen + b.at('elbowL').distanceTo(b.at('wristL')) + b.at('wristL').distanceTo(palm0);
    for (const j of STILL_BONES) rest[j] = b.at(j).clone();
    const kL = b.at('kneeL'); const kR = b.at('kneeR');
    meshes.forEach((m, mi) => {
      for (let i = 0; i < dominant[mi].length; i += 1) {
        const n = dominant[mi][i];
        if (!/Thigh|Calf/.test(n)) continue;
        vert(m, i, v);
        if (v.distanceTo(kL) < 0.06 || v.distanceTo(kR) < 0.06) groups.knee.push([m, i]);
      }
    });
    headPts = groups.face.filter((_, i) => i % 2 === 0).map(([m, i]) => vert(m, i));
    torsoPts = groups.torso.filter((_, i) => i % 2 === 0).map(([m, i]) => vert(m, i));

    // The oar handle, placed exactly as the prop layer places it: at the
    // held start pose (card 2), from the bone fingertips.
    pose(CLIP, BIHU_CHAPTERS[1].fromMs);
    const ctx = { bone: (n: string) => b.root.getObjectByName(n) ?? null };
    const forward = b.at('head').sub(b.at('pelvis')).setY(0).normalize();
    handle = oarHandlePlacement(fingertipOf(ctx, 'L')!, fingertipOf(ctx, 'R')!, forward, STANDING_HEIGHT);
    const seg = new THREE.Line3(
      handle.centre.clone().addScaledVector(handle.axis, -handle.halfLength),
      handle.centre.clone().addScaledVector(handle.axis, handle.halfLength),
    );
    const closest = new THREE.Vector3();

    const minDist = (a: THREE.Vector3[], bb: THREE.Vector3[]): number => {
      let d = Infinity;
      for (const p of a) for (const q of bb) { const x = p.distanceToSquared(q); if (x < d) d = x; }
      return Math.sqrt(d);
    };

    const lowOf = (r: Region): number => {
      let y = Infinity;
      for (const [m, i] of groups[r]) { vert(m, i, v); if (v.y < y) y = v.y; }
      return y;
    };

    for (let t = 0; t <= CLIP.durationMs; t += STEP_MS) {
      pose(CLIP, t);
      let drift = 0;
      for (const j of STILL_BONES) drift = Math.max(drift, b.at(j).distanceTo(rest[j]!));
      const low = {} as Record<Region, number>;
      for (const r of regions) low[r] = lowOf(r);
      let lowest = Math.min(...Object.values(low));
      for (const j of Object.keys(ADULT_BONES) as JointId[]) lowest = Math.min(lowest, b.at(j).y);
      const L = sideOf('L');
      const R = sideOf('R');
      const mirror = (d: THREE.Vector3): THREE.Vector3 => d.clone().setX(-d.x);
      const symDeg = Math.max(...L.dirs.map((d, i) => Math.acos(THREE.MathUtils.clamp(d.dot(mirror(R.dirs[i])), -1, 1)) * DEG));

      // Hands near the head / arms near the torso: exact vertex distances,
      // subsampled, only when the hand is anywhere near.
      const handPts = (s: 'L' | 'R'): THREE.Vector3[] => groups[`hand${s}`].filter((_, i) => i % 3 === 0).map(([m, i]) => vert(m, i));
      const hp = [...handPts('L'), ...handPts('R')];
      const nearHead = hp.some((p) => p.distanceTo(b.at('head')) < 0.3);
      const handHead = nearHead ? minDist(hp, headPts) : 0.3;
      const armPts = [...hp, ...groups.forearmL.concat(groups.forearmR).filter((_, i) => i % 4 === 0).map(([m, i]) => vert(m, i))];
      const armTorso = minDist(armPts, torsoPts.filter((_, i) => i % 2 === 0));
      const upperPts = (['L', 'R'] as const).flatMap((sd) => {
        const sh = b.at(`shoulder${sd}`);
        return groups[`upper${sd}`].filter((_, i) => i % 3 === 0).map(([m, i]) => vert(m, i))
          .filter((p) => p.distanceTo(sh) > 0.4 * upperLen);
      });
      const upperTorso = minDist(upperPts, torsoPts.filter((_, i) => i % 2 === 0));
      let handleGap = Infinity;
      for (const p of hp) {
        seg.closestPointToPoint(p, true, closest);
        handleGap = Math.min(handleGap, closest.distanceTo(p) - handle.radius);
      }

      samples.push({
        t, u: progressAt(t), drift, low, lowest, L, R, symDeg, handHead, armTorso, upperTorso, handleGap, wristL: b.at('wristL'),
      });
    }
    contact = { ...samples[0].low };
  }, 600000);

  it('prints the pass/fail table and every row passes', () => {
    const min = (xs: number[]): number => Math.min(...xs);
    const max = (xs: number[]): number => Math.max(...xs);
    const both = (f: (s: Side) => number): number[] => samples.flatMap((s) => [f(s.L), f(s.R)]);
    const reach = samples.filter((s) => s.u === 0);
    const pulled = samples.filter((s) => s.u === 1);
    const bodyRegions: Region[] = ['chest', 'pelvis', 'thigh', 'knee', 'shin', 'feet'];
    const worstBody = max(samples.flatMap((s) => bodyRegions.map((r) => Math.abs(s.low[r] - contact[r]))));
    const legRise = max(samples.flatMap((s) => (['knee', 'feet'] as Region[]).map((r) => s.low[r] - contact[r])));

    // Holds: nothing moves while held.
    let holdMove = 0;
    for (const st of BIHU_STROKES) {
      const held = samples.filter((s) => s.t > st.pulled + 1 && s.t < st.reachFrom - 1);
      for (const s of held) holdMove = Math.max(holdMove, s.wristL.distanceTo(held[0].wristL));
    }
    const still = samples.filter((s) => s.t >= BIHU_CHAPTERS[1].fromMs && s.t <= BIHU_CHAPTERS[1].toMs);
    for (const s of still) holdMove = Math.max(holdMove, s.wristL.distanceTo(still[0].wristL));

    // Smoothness: no single 50 ms step of the wrist far bigger than its neighbours'.
    let worstPop = 0;
    let maxStep = 0;
    for (let i = 2; i < samples.length - 2; i += 1) {
      const step = (k: number): number => samples[k].wristL.distanceTo(samples[k - 1].wristL);
      const here = step(i);
      maxStep = Math.max(maxStep, here);
      const around = (step(i - 1) + step(i + 1)) / 2;
      if (here > 0.004) worstPop = Math.max(worstPop, here / Math.max(around, 1e-4));
    }

    // Every chapter starts from the full-reach start pose.
    const chapterStarts = BIHU_CHAPTERS.map((c) => progressAt(c.fromMs));

    const tipGapReach = reach.flatMap((s) => [s.L.tip, s.R.tip].map((tp) => {
      const seg = new THREE.Line3(
        handle.centre.clone().addScaledVector(handle.axis, -handle.halfLength),
        handle.centre.clone().addScaledVector(handle.axis, handle.halfLength),
      );
      const c = new THREE.Vector3();
      seg.closestPointToPoint(tp, true, c);
      return c.distanceTo(tp) - handle.radius;
    }));

    const rows: [string, boolean, string][] = [
      ['Body still', max(samples.map((s) => s.drift)) < 0.005,
        `pelvis/spine/chest/neck/head/hips/knees/ankles drift ≤ ${cm(max(samples.map((s) => s.drift)))} cm (need < 0.5)`],
      ['Body on mat', worstBody <= 0.01,
        `contact heights chest ${cm(contact.chest)}, pelvis ${cm(contact.pelvis)}, thigh ${cm(contact.thigh)}, knee ${cm(contact.knee)}, shin ${cm(contact.shin)}, feet ${cm(contact.feet)} cm; worst change ${cm(worstBody)} cm (need ≤ 1)`],
      ['Legs not lifted', legRise <= 0.01, `knees/feet rise ≤ ${cm(legRise)} cm above contact (need ≤ 1)`],
      ['Face', min(samples.map((s) => s.low.face)) >= 0.02 && max(samples.map((s) => s.low.face)) <= 0.03,
        `lowest face vertex ${cm(min(samples.map((s) => s.low.face)))}–${cm(max(samples.map((s) => s.low.face)))} cm above the mat (need 2–3)`],
      ['Arms hover',
        [...both((s) => s.handClear), ...both((s) => s.foreClear), ...both((s) => s.elbowClear)].every((y) => y >= 0.03 && y <= 0.06),
        `hands ${cm(min(both((s) => s.handClear)))}–${cm(max(both((s) => s.handClear)))}, forearms ${cm(min(both((s) => s.foreClear)))}–${cm(max(both((s) => s.foreClear)))}, elbows ${cm(min(both((s) => s.elbowClear)))}–${cm(max(both((s) => s.elbowClear)))} cm (need 3–6)`],
      ['Nothing below mat', min(samples.map((s) => s.lowest)) >= -0.0005,
        `lowest vertex or bone ${cm(min(samples.map((s) => s.lowest)))} cm (mat = 0)`],
      ['Full reach',
        reach.every((s) => [s.L, s.R].every((a) => a.elbowAng >= 170 && a.palmAxial >= 0.9 * armLen))
          && tipGapReach.every((g) => g >= -0.002 && g <= 0.03),
        `elbow ${min(reach.flatMap((s) => [s.L.elbowAng, s.R.elbowAng])).toFixed(1)}°; palm ${cm(min(reach.map((s) => s.L.palmAxial)))} cm ahead of the shoulder = ${(min(reach.map((s) => s.L.palmAxial)) / armLen).toFixed(2)} × arm (${cm(armLen)} cm); fingertip-to-handle ${cm(min(tipGapReach))}–${cm(max(tipGapReach))} cm`],
      ['End of pull',
        pulled.every((s) => [s.L, s.R].every((a) => -a.elbowAxial >= 0.6 * upperLen && a.elbowAng >= 45 && a.elbowAng <= 90
          && a.palmAxial >= 0 && a.palmAxial <= 0.1 && a.elbowTorsoGap <= 0.1)),
        `elbow ${cm(min(pulled.map((s) => -s.L.elbowAxial)))} cm behind the shoulder = ${(min(pulled.map((s) => -s.L.elbowAxial)) / upperLen).toFixed(2)} × upper arm; elbow ${min(pulled.map((s) => s.L.elbowAng)).toFixed(1)}°; palm ${cm(min(pulled.map((s) => s.L.palmAxial)))} cm on the head side of the shoulder (3D ${cm(min(pulled.map((s) => s.L.palmToShoulder)))} cm, ${cm(min(pulled.map((s) => s.L.palmLateral)))} cm out to the side); elbow-to-torso ${cm(max(pulled.map((s) => s.L.elbowTorsoGap)))} cm`],
      ['Palms', min(both((s) => s.palmDown)) >= 0.9, `palm normal · down ≥ ${min(both((s) => s.palmDown)).toFixed(3)} (1 = facing the mat)`],
      ['Symmetry', max(samples.map((s) => s.symDeg)) < 2, `left vs mirrored right ≤ ${max(samples.map((s) => s.symDeg)).toFixed(3)}°`],
      ['No collision', min(samples.map((s) => s.handHead)) >= 0.08 && min(samples.map((s) => s.armTorso)) >= 0.005
        && min(samples.map((s) => s.upperTorso)) >= 0.003,
        `hand-to-head ≥ ${cm(min(samples.map((s) => s.handHead)))} cm (need ≥ 8); forearm/hand-to-torso ≥ ${cm(min(samples.map((s) => s.armTorso)))} cm; upper arm (lower 60%) to ribs ≥ ${cm(min(samples.map((s) => s.upperTorso)))} cm`],
      ['Handle', min(samples.map((s) => s.handleGap)) >= -0.002,
        `closest hand vertex to the handle surface ${cm(min(samples.map((s) => s.handleGap)))} cm (touching allowed, 0.2 cm tolerance)`],
      ['Smooth & holds', holdMove < 0.001 && worstPop < 2.5 && chapterStarts.every((u) => u === 0),
        `held poses move ≤ ${cm(holdMove)} cm; worst wrist step ${cm(maxStep)} cm per 50 ms, worst jump vs neighbours ${worstPop.toFixed(2)}×; every chapter starts at full reach`],
    ];

    console.log('\n=== Bihu Boat Race · prone reach-and-pull pose check (50 ms, every chapter, bones + skinned mesh) ===');
    for (const [name, ok, detail] of rows) console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name.padEnd(18)} ${detail}`);
    const r0 = reach[0];
    const p0 = pulled[0];
    console.log('--- pose numbers (left arm; right mirrors it) ---');
    for (const [label, s] of [['full reach', r0], ['end of pull', p0]] as const) {
      console.log(`${label.padEnd(11)} elbow ${s.L.elbowAng.toFixed(1)}°, shoulder flexion ${s.L.flexion.toFixed(1)}°, `
        + `elbow ${cm(s.L.elbowAxial)} cm and palm ${cm(s.L.palmAxial)} cm along the body from the shoulder (+ = toward the head), `
        + `palm ${cm(s.L.palmLateral)} cm outside the shoulder, hands apart ${cm(2 * (s.L.palmLateral) + 2 * Math.abs(b.at('shoulderL').x))} cm, `
        + `hand/forearm/elbow ${cm(s.L.handClear)}/${cm(s.L.foreClear)}/${cm(s.L.elbowClear)} cm off the mat, elbow-to-torso ${cm(s.L.elbowTorsoGap)} cm`);
    }
    console.log(`upper arm ${cm(upperLen)} cm, arm to palm centre ${cm(armLen)} cm, shoulders ${cm(2 * Math.abs(b.at('shoulderL').x))} cm apart`);
    console.log(`handle: radius ${cm(handle.radius)} cm, length ${cm(2 * handle.halfLength)} cm, ${cm(handle.centre.y)} cm off the mat`);
    console.log('=====================================================================================================\n');

    for (const [name, ok, detail] of rows) expect(ok, `${name}: ${detail}`).toBe(true);
  });

  it('the demo tally copies the engine\'s reed rule, and each card lasts long enough', () => {
    expect(DEMO_STREAK_TARGET).toBe(GAME.STREAK_TARGET);
    expect(DEMO_MAX_REEDS).toBe(GAME.MAX_REEDS);
    const deck = buildActivityDeck('bihu-boat-race')!;
    expect(deck).toHaveLength(BIHU_CHAPTERS.length);
    BIHU_CHAPTERS.forEach((c, i) => {
      const real = (c.toMs - c.fromMs) / (c.rate ?? 1);
      expect(deck[i].ms ?? 0, `card ${i + 1}`).toBeGreaterThanOrEqual(real);
    });
    // Card 6: five strokes, the fifth landing inside the card.
    const last = BIHU_STROKES.filter((s) => s.card === 5);
    expect(last).toHaveLength(GAME.STREAK_TARGET);
    expect(last[4].pulled).toBeLessThan(BIHU_CHAPTERS[5].toMs);
    expect(ARM_PATH).toHaveLength(11);
    expect(BIHU_STROKE.PACE_MS).toBe(2600);
  });

  // ── Section 9: the stroke engine, report only ─────────────────────────
  describe('stroke detection (report only, engine unchanged)', () => {
    let clock: FakeClock | null = null;
    afterEach(() => { clock?.restore(); clock = null; });

    /** Side-on landmarks for stroke progress u, as the activity camera sees them. */
    const table: RawLandmark[][] = [];
    const lmAt = (u: number): RawLandmark[] => table[Math.round(Math.max(0, Math.min(1, u)) * 100)];
    const angle2D = (u: number): number => {
      const lm = lmAt(u);
      const ang = (a: RawLandmark, o: RawLandmark, c: RawLandmark): number => {
        const v1 = { x: a.x - o.x, y: a.y - o.y }; const v2 = { x: c.x - o.x, y: c.y - o.y };
        return Math.acos(Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y) / Math.hypot(v1.x, v1.y) / Math.hypot(v2.x, v2.y)))) * DEG;
      };
      return (ang(lm[11], lm[13], lm[15]) + ang(lm[12], lm[14], lm[16])) / 2;
    };

    beforeAll(() => {
      for (let i = 0; i <= 100; i += 1) {
        b.poseTo(oneKey(i / 100), 0);
        const frame = blankFrame();
        const put = (idx: number, p: THREE.Vector3): void => {
          // A camera low at her side, looking across her: x along her body,
          // y down. Both arms land in the same plane, as they do on screen.
          frame[idx] = { x: 0.5 + (p.z - 1.1) / 2.6, y: 0.62 - p.y / 2.6, z: 0, visibility: 1 };
        };
        put(11, b.at('shoulderL')); put(12, b.at('shoulderR'));
        put(13, b.at('elbowL')); put(14, b.at('elbowR'));
        put(15, b.at('wristL')); put(16, b.at('wristR'));
        table.push(frame);
      }
    });

    /** A performer who strokes the demo's path on every cue, at `reachMs`/`pullMs`. */
    const perCue = (reachMs: number, holdMs: number, pullMs: number) => {
      const cues = _buildSchedule().map((c) => c.timeMs);
      return (elapsed: number): RawLandmark[] => {
        let cue = -Infinity;
        for (const c of cues) if (c <= elapsed) cue = c;
        const d = elapsed - cue;
        const sm = (x: number): number => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
        if (!Number.isFinite(d)) return lmAt(1);
        if (d < reachMs) return lmAt(1 - sm(d / reachMs));
        if (d < reachMs + holdMs) return lmAt(0);
        return lmAt(sm((d - reachMs - holdMs) / pullMs));
      };
    };

    /** A performer who just copies the card-1 loop at the demo's 2.6 s pace. */
    const demoLoop = (elapsed: number): RawLandmark[] => {
      const s = BIHU_STROKES[0];
      const t = (elapsed + (s.reachFrom - s.start)) % s.pace;
      return lmAt(progressAt(s.start + t));
    };

    const run = (performer: (ms: number) => RawLandmark[]) => {
      clock = installFakeClock();
      const h = makeActivityHarness();
      driveRound(clock, h, performer, 20);
      const data = h.onComplete.mock.calls[0]?.[0];
      const reasons: Record<string, number> = {};
      for (const r of data?.repLog ?? []) if (r.result === 'fault') reasons[r.faultReason ?? '?'] = (reasons[r.faultReason ?? '?'] ?? 0) + 1;
      return { data, reasons };
    };

    it('reports whether the engine counts the demo\'s strokes', () => {
      const reachAngle = angle2D(0);
      const pullAngle = angle2D(1);
      const demo = run(perCue(BIHU_STROKE.REACH_MS, BIHU_STROKE.HOLD_REACHED_MS, BIHU_STROKE.PULL_MS));
      const loop = run(demoLoop);
      const fast = run(perCue(380, 40, 380));
      const line = (label: string, r: ReturnType<typeof run>): string =>
        `${label.padEnd(44)} clean ${r.data?.cleanStrokesCompleted}/${GAME.BASE_STROKES}, final stretch ${r.data?.finalStretchStrokesCompleted}/${GAME.FINAL_STRETCH_STROKES}, faults ${JSON.stringify(r.reasons)}`;
      console.log('\n=== Bihu Boat Race · demo through the real stroke engine (report only) ===');
      console.log(`2D shoulder-elbow-wrist angle, side-on: full reach ${reachAngle.toFixed(1)}° (reach counts at ≥ ${GAME.REACH_ANGLE_MIN}), end of pull ${pullAngle.toFixed(1)}° (pull counts at ≤ ${GAME.PULL_ANGLE_MAX})`);
      const cross = Array.from({ length: 101 }, (_, i) => angle2D(i / 100));
      const uReach = cross.findIndex((a) => a < GAME.REACH_ANGLE_MIN) / 100;
      const uPull = cross.findIndex((a) => a <= GAME.PULL_ANGLE_MAX) / 100;
      console.log(`along the pull the angle leaves "reach" at u = ${uReach.toFixed(2)} and enters "pull" at u = ${uPull.toFixed(2)} of the stroke path`);
      console.log(line('one demo stroke per cue, at the demo pace', demo));
      console.log(line('copying the card-1 loop (2.6 s strokes)', loop));
      console.log(line('the same path, compressed to 0.8 s per cue', fast));
      console.log('========================================================================\n');
      expect(reachAngle).toBeGreaterThanOrEqual(GAME.REACH_ANGLE_MIN);
      expect(pullAngle).toBeLessThanOrEqual(GAME.PULL_ANGLE_MAX);
      expect(fast.data?.cleanStrokesCompleted ?? 0).toBeGreaterThan(0);
    });
  });
});

/** Every mapped joint, for the "nothing below the mat" bone check. */
const ADULT_BONES: Readonly<Record<JointId, true>> = {
  pelvis: true, spine: true, chest: true, neck: true, head: true,
  clavicleL: true, clavicleR: true, shoulderL: true, shoulderR: true,
  elbowL: true, elbowR: true, wristL: true, wristR: true,
  hipL: true, hipR: true, kneeL: true, kneeR: true, ankleL: true, ankleR: true,
};
