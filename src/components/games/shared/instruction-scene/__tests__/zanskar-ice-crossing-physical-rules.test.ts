// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The Bridge March "How it Works" pose check for the Zanskar Ice Crossing —
 * DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`.
 *
 * Samples every card's chapter every 50 ms and checks the REAL rig's bones
 * AND its skinned mesh against the product owner's steps: lying on the back,
 * knees bent, feet flat and hip-width apart, arms by the sides; the hips lift
 * into a bridge and stay up and level; the left knee lifts toward the chest,
 * knee bent, and comes back down to its spot; then the right; alternating.
 * Prints a pass/fail table and asserts every row.
 *
 * It then projects the demo's shoulders, hips, knees and ankles into the demo
 * camera's own view (`framingOf('zanskar-chadar')`), calibrates on a bridge
 * frame the way `calibration.ts` does, measures every demo march the way
 * `activity.ts` does, and feeds the same landmarks through the REAL,
 * unmodified engine — report only; the engine is not changed by this.
 *
 * Frame: harness world. She lies face-up along Z, head toward −Z, her left
 * +X, the mat at y = 0.
 */

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('@/games/zanskar-ice-crossing/audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import {
  LIFT_BRIDGE,
  ZANSKAR_CHAPTERS,
  ZANSKAR_ICE_CROSSING_CLIP as CLIP,
  ZANSKAR_MARCH,
  ZANSKAR_MARCHES,
  ZANSKAR_RISING_PACES,
  ZANSKAR_SETUPS,
  type ZanskarMarch,
} from '../clips/zanskar-ice-crossing';
import { CLIPS } from '../clips/registry';
import { framingOf } from '../instruction-world';
import {
  DEMO_CRYSTALS_MAX,
  DEMO_STREAK_WINDOW,
  MARKER_RADIUS,
  MARKER_TUBE,
  markerPlacement,
} from '../props/zanskar-ice-crossing-props';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { GAME, _buildBaseSchedule, _buildFrozenSchedule, _sideForIndex } from '@/games/zanskar-ice-crossing/activity';
import { driveRound, makeActivityHarness } from '@/games/zanskar-ice-crossing/test-helpers';
import type { CalibrationData, RawGameData } from '@/games/zanskar-ice-crossing/types';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { blankFrame, type RawLandmark } from '@/lib/testing/pose-landmarks';
import { loadBody, STANDING_HEIGHT, type BodyHarness } from './body-harness';
import type { JointId } from '../rig-map';

const STEP_MS = 50;
const DEG = 180 / Math.PI;
const cm = (m: number): string => (m * 100).toFixed(1);
const min = (xs: number[]): number => Math.min(...xs);
const max = (xs: number[]): number => Math.max(...xs);
const range = (xs: number[], d = 1): string => `${min(xs).toFixed(d)}–${max(xs).toFixed(d)}`;

/** `calibration.ts`'s own constants (not exported there). */
const CAL = { HIP_ABOVE_LINE_K: 0.08, LYING_FLAT_TOL_K: 0.35, LINE_TOL_K: 0.12, KNEE_LIFT_THRESHOLD_K: 0.16 };
/** The phone camera the report projects into: landscape 16:9. */
const ASPECT = 16 / 9;

type Side = 'L' | 'R';
type Phase = 'flat' | 'rise' | 'hold' | 'lift' | 'top' | 'lower' | 'rest';

/** Where clip time `t` is: the march or setup under way (if any) and its phase. */
function phaseAt(t: number): { march: ZanskarMarch | null; phase: Phase } {
  for (const s of ZANSKAR_SETUPS) {
    if (t < s.start || t > s.end) continue;
    if (t < s.riseFrom) return { march: null, phase: 'flat' };
    if (t < s.bridged) return { march: null, phase: 'rise' };
    return { march: null, phase: 'hold' };
  }
  for (const m of ZANSKAR_MARCHES) {
    if (t < m.start || t > m.end) continue;
    if (t < m.top) return { march: m, phase: 'lift' };
    if (t <= m.lowerFrom) return { march: m, phase: 'top' };
    if (t < m.down) return { march: m, phase: 'lower' };
    return { march: m, phase: 'rest' };
  }
  return { march: null, phase: 'rest' };
}

/** The chapter a sampled time was taken from. */
function cardOf(t: number): number {
  let c = 0;
  ZANSKAR_CHAPTERS.forEach((ch, i) => { if (t >= ch.fromMs && t <= ch.toMs) c = i; });
  return c;
}

/** A tiny uniform grid for nearest-point queries. */
class Grid {
  private readonly cells = new Map<string, THREE.Vector3[]>();
  constructor(private readonly size: number, pts: THREE.Vector3[]) {
    for (const p of pts) {
      const k = this.key(p);
      const list = this.cells.get(k);
      if (list) list.push(p); else this.cells.set(k, [p]);
    }
  }
  private key(p: THREE.Vector3, dx = 0, dy = 0, dz = 0): string {
    return `${Math.floor(p.x / this.size) + dx},${Math.floor(p.y / this.size) + dy},${Math.floor(p.z / this.size) + dz}`;
  }
  /** Distance to the nearest point, capped at `size`. */
  nearest(p: THREE.Vector3): number {
    let best = this.size * this.size;
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      const list = this.cells.get(this.key(p, dx, dy, dz));
      if (!list) continue;
      for (const q of list) { const d = p.distanceToSquared(q); if (d < best) best = d; }
    }
    return Math.sqrt(best);
  }
}

interface FootState { ankle: THREE.Vector3; toe: THREE.Vector3; sole: number; heel: number; ball: number }

interface Sample {
  t: number;
  card: number;
  phase: Phase;
  march: ZanskarMarch | null;
  hipH: number;          // hip-joint centre above the mat
  above: number;         // hip centre above the shoulder–ankle line, torso lengths (side view)
  line: Record<Side, number>; // shoulder–hip–knee deviation from straight, that side's knee, degrees
  tilt: number;          // pelvis side tilt, degrees
  twist: number;         // pelvis twist about the vertical, degrees
  knee: Record<Side, number>;
  thigh: Record<Side, number>; // hip→knee elevation above the feet-side horizontal, degrees (side view)
  shin: Record<Side, number>;  // knee→ankle direction above horizontal, degrees
  foot: Record<Side, FootState>;
  upperDrift: number;
  backLow: number;       // lowest shoulder-blade skin
  headLow: number;
  seatLow: number;
  lowest: number;
  legGap: number;        // marching leg to the other leg, groin excluded
  legGapLow: number;     // the same, both points below the upper thigh (> 25 cm from the hip joint)
  bodyGap: number;
  knees: Record<Side, THREE.Vector3>;
}

const PINNED: readonly JointId[] = [
  'chest', 'neck', 'head', 'clavicleL', 'clavicleR', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'wristL', 'wristR',
];

describe('zanskar-ice-crossing · bridge march pose check (real rig, real solver, skinned mesh)', () => {
  let b: BodyHarness;
  const samples: Sample[] = [];
  const groups: Record<string, [THREE.SkinnedMesh, number][]> = {};
  const start = {} as {
    ankle: Record<Side, THREE.Vector3>; toe: Record<Side, THREE.Vector3>; pinned: Partial<Record<JointId, THREE.Vector3>>;
    fingers: THREE.Vector3[]; bridgeThigh: number; bridgeKnee: number; bridgeHipH: number; restGap: number;
  };
  const heelIdx: Record<Side, [THREE.SkinnedMesh, number][]> = { L: [], R: [] };
  const ballIdx: Record<Side, [THREE.SkinnedMesh, number][]> = { L: [], R: [] };
  const markers: Record<Side, THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  let cameraH = new THREE.Vector3();
  let project: (p: THREE.Vector3) => THREE.Vector2 = () => new THREE.Vector2();

  const v = new THREE.Vector3();
  const vert = (m: THREE.SkinnedMesh, i: number, into = new THREE.Vector3()): THREE.Vector3 =>
    m.getVertexPosition(i, into).applyMatrix4(m.matrixWorld);
  const bone = (n: string): THREE.Vector3 => b.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
  const pose = (t: number): void => {
    b.poseTo(CLIP, t);
    // Attached-mode skins refresh `bindMatrixInverse` only here.
    b.root.updateMatrixWorld(true);
  };
  const pts = (g: string, every = 1): THREE.Vector3[] =>
    (groups[g] ?? []).filter((_, i) => i % every === 0).map(([m, i]) => vert(m, i));
  const lowOf = (list: [THREE.SkinnedMesh, number][], every = 1): number => {
    let y = Infinity;
    for (let k = 0; k < list.length; k += every) { const [m, i] = list[k]; vert(m, i, v); if (v.y < y) y = v.y; }
    return y;
  };
  const fingerBones = (): THREE.Vector3[] => {
    const out: THREE.Vector3[] = [];
    b.root.traverse((o) => { if ((o as THREE.Bone).isBone && /Finger\d$/.test(o.name)) out.push(o.getWorldPosition(new THREE.Vector3())); });
    return out;
  };
  const hipMid = (): THREE.Vector3 => b.at('hipL').add(b.at('hipR')).multiplyScalar(0.5);
  const shoulderMid = (): THREE.Vector3 => b.at('shoulderL').add(b.at('shoulderR')).multiplyScalar(0.5);
  const side2 = (p: THREE.Vector3): THREE.Vector2 => new THREE.Vector2(p.z, p.y);
  const elevOf = (from: THREE.Vector3, to: THREE.Vector3): number => Math.atan2(to.y - from.y, to.z - from.z) * DEG;
  const interior = (a: THREE.Vector3, o: THREE.Vector3, c: THREE.Vector3): number =>
    a.clone().sub(o).angleTo(c.clone().sub(o)) * DEG;

  beforeAll(async () => {
    b = await loadBody();
    const meshes: THREE.SkinnedMesh[] = [];
    b.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
    const put = (g: string, e: [THREE.SkinnedMesh, number]): void => { (groups[g] ??= []).push(e); };
    for (const m of meshes) {
      const si = m.geometry.getAttribute('skinIndex');
      const sw = m.geometry.getAttribute('skinWeight');
      for (let i = 0; i < si.count; i += 1) {
        let best = 0; let bw = -1;
        for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
        const n = m.skeleton.bones[best].name;
        put('all', [m, i]);
        for (const s of ['L', 'R'] as const) {
          if (new RegExp(`${s}_(Thigh|Calf|Foot|Toe)`).test(n)) put(`leg${s}`, [m, i]);
          if (new RegExp(`${s}_(Foot|Toe)`).test(n)) put(`foot${s}`, [m, i]);
        }
        const isLeg = /_(Thigh|Calf|Foot|Toe)/.test(n);
        if (/Spine2|Clavicle/.test(n)) put('back', [m, i]);
        if (!isLeg && !/Pelvis|Spine|Clavicle|UpperArm|Forearm|Hand|Finger/.test(n)) put('head', [m, i]);
        if (/Pelvis|Bip01_Spine$/.test(n)) put('seat', [m, i]);
        // The trunk, head and arms: everything that is not a leg.
        if (!isLeg) put('body', [m, i]);
      }
    }

    // The sole's heel and ball regions, from the standing rest pose.
    b.poseTo({ ...CLIP, keys: [{ t: 0, joints: {} }] }, 0);
    b.root.updateMatrixWorld(true);
    for (const s of ['L', 'R'] as const) {
      const ank = b.at(`ankle${s}`);
      const fwd = bone(`Bip01_${s}_Toe0`).sub(ank).setY(0).normalize();
      const list = groups[`foot${s}`];
      const along = list.map(([m, i]) => vert(m, i).sub(ank).dot(fwd));
      const lo = min(along); const hi = max(along);
      list.forEach((e, k) => {
        if (vert(e[0], e[1]).y > 0.03) return;
        if (along[k] < lo + 0.05) heelIdx[s].push(e);
        if (along[k] > lo + 0.55 * (hi - lo) && along[k] < hi - 0.03) ballIdx[s].push(e);
      });
    }

    // The start pose (flat, feet planted): the reference for every drift.
    pose(0);
    start.ankle = { L: b.at('ankleL'), R: b.at('ankleR') };
    start.toe = { L: bone('Bip01_L_Toe0'), R: bone('Bip01_R_Toe0') };
    start.pinned = {};
    for (const j of PINNED) start.pinned[j] = b.at(j);
    start.fingers = fingerBones();
    // The bridge, still: the reference for the planted leg and the hip height.
    pose(ZANSKAR_SETUPS[0].end);
    start.bridgeThigh = elevOf(b.at('hipL'), b.at('kneeL'));
    start.bridgeKnee = interior(b.at('hipL'), b.at('kneeL'), b.at('ankleL'));
    start.bridgeHipH = hipMid().y;

    // The demo camera, in harness metres: undo the stage tilt, the view's yaw
    // and the supine recentre, exactly as `instruction-world.ts` composes them.
    const f = framingOf('zanskar-chadar');
    const H = 1;
    const bodyH = f.bodyHeight * H;
    const scale = STANDING_HEIGHT / bodyH;
    const floorY = -f.floor * H;
    const camZ = (H / 2) / Math.tan((40 * Math.PI) / 360);
    const tilt = f.tiltDeg / DEG;
    const heading = f.viewYawDeg / DEG;
    const recenter = 0.5 * bodyH * Math.sin(heading) + f.shiftX * bodyH;
    const pivot = new THREE.Vector3(0, floorY, 0);
    const base = new THREE.Vector3(recenter, floorY, 0);
    const toStage = (w: THREE.Vector3): THREE.Vector3 => w.clone().sub(pivot).applyAxisAngle(new THREE.Vector3(1, 0, 0), -tilt).add(pivot);
    const toHarness = (st: THREE.Vector3): THREE.Vector3 => st.clone().sub(base).applyAxisAngle(new THREE.Vector3(0, 1, 0), -heading).multiplyScalar(scale);
    cameraH = toHarness(toStage(new THREE.Vector3(0, 0, camZ)));
    const dirH = (w: THREE.Vector3): THREE.Vector3 =>
      w.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), -tilt).applyAxisAngle(new THREE.Vector3(0, 1, 0), -heading).normalize();
    const fwdH = dirH(new THREE.Vector3(0, 0, -1));
    const rightH = dirH(new THREE.Vector3(1, 0, 0));
    const upH = dirH(new THREE.Vector3(0, 1, 0));
    // Screen coordinates, x to the right, y DOWN, in units of the focal length.
    project = (p: THREE.Vector3): THREE.Vector2 => {
      const d = p.clone().sub(cameraH);
      const z = d.dot(fwdH);
      return new THREE.Vector2(d.dot(rightH) / z, -d.dot(upH) / z);
    };

    // The marks, placed exactly as the prop layer places them.
    for (const leg of ['L', 'R'] as const) {
      const m = ZANSKAR_MARCHES.find((q) => q.leg === leg)!;
      pose((m.top + m.lowerFrom) / 2);
      const knee = b.at(`knee${leg}`);
      markerPlacement(knee, cameraH.clone().sub(knee).normalize(), STANDING_HEIGHT, markers[leg]);
    }

    const legOf = (s: Side): THREE.Vector3[] => {
      // The groin and seat are skin both legs share with the pelvis: excluded
      // within 15 cm of the hip joint.
      const hip = b.at(`hip${s}`);
      return pts(`leg${s}`, 2).filter((p) => p.distanceTo(hip) > 0.15);
    };

    // The rig's own upper inner thighs, both feet planted in the still bridge.
    pose(ZANSKAR_SETUPS[0].end);
    {
      const grid = new Grid(0.06, legOf('R'));
      start.restGap = 0.06;
      for (const p of legOf('L')) start.restGap = Math.min(start.restGap, grid.nearest(p));
    }

    const times: number[] = [];
    for (const ch of ZANSKAR_CHAPTERS) for (let t = ch.fromMs; t <= ch.toMs; t += STEP_MS) times.push(t);
    for (const t of times) {
      pose(t);
      const { march, phase } = phaseAt(t);
      const foot = {} as Record<Side, FootState>;
      const knee = {} as Record<Side, number>;
      const thigh = {} as Record<Side, number>;
      const shin = {} as Record<Side, number>;
      const line = {} as Record<Side, number>;
      const sh = shoulderMid();
      const hp = hipMid();
      for (const s of ['L', 'R'] as const) {
        const hip = b.at(`hip${s}`); const kn = b.at(`knee${s}`); const an = b.at(`ankle${s}`);
        foot[s] = {
          ankle: an, toe: bone(`Bip01_${s}_Toe0`), sole: lowOf(groups[`foot${s}`]), heel: lowOf(heelIdx[s]), ball: lowOf(ballIdx[s]),
        };
        knee[s] = interior(hip, kn, an);
        thigh[s] = elevOf(hip, kn);
        shin[s] = Math.atan2(an.y - kn.y, Math.abs(an.z - kn.z)) * DEG;
        const a2 = side2(sh); const o2 = side2(hp); const c2 = side2(kn);
        line[s] = 180 - Math.acos(THREE.MathUtils.clamp(a2.clone().sub(o2).normalize().dot(c2.clone().sub(o2).normalize()), -1, 1)) * DEG;
      }
      // Hip centre above the shoulder–ankle line, in torso lengths (side view).
      const anMid = b.at('ankleL').add(b.at('ankleR')).multiplyScalar(0.5);
      const lineY = sh.y + (anMid.y - sh.y) * ((hp.z - sh.z) / (anMid.z - sh.z));
      const torso = side2(sh).distanceTo(side2(hp));
      const hL = b.at('hipL'); const hR = b.at('hipR');
      let upperDrift = 0;
      for (const j of PINNED) upperDrift = Math.max(upperDrift, b.at(j).distanceTo(start.pinned[j]!));
      fingerBones().forEach((p, i) => { upperDrift = Math.max(upperDrift, p.distanceTo(start.fingers[i])); });

      // Collisions: the marching leg against the other leg and the body.
      let legGap = 0.06;
      let legGapLow = 0.06;
      let bodyGap = 0.06;
      if (march && phase !== 'rest') {
        const mover = legOf(march.leg);
        const otherSide: Side = march.leg === 'L' ? 'R' : 'L';
        const other = legOf(otherSide);
        const otherGrid = new Grid(0.06, other);
        for (const p of mover) legGap = Math.min(legGap, otherGrid.nearest(p));
        const below = (list: THREE.Vector3[], s: Side): THREE.Vector3[] => list.filter((p) => p.distanceTo(b.at(`hip${s}`)) > 0.25);
        const lowGrid = new Grid(0.06, below(other, otherSide));
        for (const p of below(mover, march.leg)) legGapLow = Math.min(legGapLow, lowGrid.nearest(p));
        const hip = b.at(`hip${march.leg}`);
        const bodyGrid = new Grid(0.06, pts('body', 2).filter((p) => p.distanceTo(hip) > 0.2));
        for (const p of mover) bodyGap = Math.min(bodyGap, bodyGrid.nearest(p));
      }
      let lowest = lowOf(groups.all, 3);
      for (const j of ['pelvis', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'wristL', 'wristR',
        'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as JointId[]) lowest = Math.min(lowest, b.at(j).y);
      lowest = Math.min(lowest, foot.L.toe.y, foot.R.toe.y);

      samples.push({
        t, card: cardOf(t), phase, march,
        hipH: hp.y,
        above: (hp.y - lineY) / torso,
        line,
        tilt: Math.atan2(Math.abs(hL.y - hR.y), Math.abs(hL.x - hR.x)) * DEG,
        twist: Math.atan2(Math.abs(hL.z - hR.z), Math.abs(hL.x - hR.x)) * DEG,
        knee, thigh, shin, foot,
        upperDrift,
        backLow: lowOf(groups.back, 2),
        headLow: lowOf(groups.head, 3),
        seatLow: lowOf(groups.seat),
        lowest,
        legGap,
        legGapLow,
        bodyGap,
        knees: { L: b.at('kneeL'), R: b.at('kneeR') },
      });
    }
  }, 900000);

  it('prints the pass/fail table and every row passes', () => {
    const drift = (fs: FootState, s: Side): number => Math.max(fs.ankle.distanceTo(start.ankle[s]), fs.toe.distanceTo(start.toe[s]));
    // From the moment each chapter's bridge is formed: card 1 and 2 after
    // their setup's lift, every other card throughout.
    const bridgedFrom = (card: number): number => ZANSKAR_SETUPS.find((s) => s.card === card)?.bridged ?? ZANSKAR_CHAPTERS[card].fromMs;
    const bridged = samples.filter((s) => s.t >= bridgedFrom(s.card));
    const still = bridged.filter((s) => !s.march || s.phase === 'rest');
    const flat = samples.filter((s) => s.phase === 'flat');
    const lifting = samples.filter((s) => s.march && s.phase !== 'rest');
    const tops = samples.filter((s) => s.phase === 'top');
    const work = (s: Sample): Side => s.march!.leg;
    const plant = (s: Sample): Side => (s.march!.leg === 'L' ? 'R' : 'L');

    // Planted feet: both when no leg is up, else the other one.
    const planted = samples.flatMap((s) => (s.march && s.phase !== 'rest' ? [{ s, side: plant(s) }] : [{ s, side: 'L' as Side }, { s, side: 'R' as Side }]));
    const plantDrift = max(planted.map(({ s, side }) => drift(s.foot[side], side)));
    const plantSole = planted.map(({ s, side }) => s.foot[side].sole);
    const plantFlat = max(planted.map(({ s, side }) => Math.abs(s.foot[side].heel - s.foot[side].ball)));
    const landed = samples.filter((s) => s.march && s.phase === 'rest');
    const landDrift = max(landed.map((s) => drift(s.foot[work(s)], work(s))));

    // The planted leg while the other marches, against the still bridge.
    const plantThigh = max(lifting.map((s) => Math.abs(s.thigh[plant(s)] - start.bridgeThigh)));
    const plantKnee = max(lifting.map((s) => Math.abs(s.knee[plant(s)] - start.bridgeKnee)));

    // Symmetry: the first left and first right march, at matching progress.
    const sym = (() => {
      const l = ZANSKAR_MARCHES[0]; const r = ZANSKAR_MARCHES[1];
      let worst = 0;
      for (let i = 0; i <= 20; i += 1) {
        const u = i / 20;
        pose(l.start + (l.end - l.start) * u);
        const a = { th: elevOf(b.at('hipL'), b.at('kneeL')), kn: interior(b.at('hipL'), b.at('kneeL'), b.at('ankleL')), pt: elevOf(b.at('hipR'), b.at('kneeR')) };
        pose(r.start + (r.end - r.start) * u);
        const c = { th: elevOf(b.at('hipR'), b.at('kneeR')), kn: interior(b.at('hipR'), b.at('kneeR'), b.at('ankleR')), pt: elevOf(b.at('hipL'), b.at('kneeL')) };
        worst = Math.max(worst, Math.abs(a.th - c.th), Math.abs(a.kn - c.kn), Math.abs(a.pt - c.pt));
      }
      return worst;
    })();

    const legsByCard = ZANSKAR_CHAPTERS.map((_, c) => ZANSKAR_MARCHES.filter((m) => m.card === c).map((m) => m.leg).join(''));
    const expectedLegs = ['LR', '', 'L', 'R', 'LR', 'LRLRLRLRLR'];
    const alternates = ZANSKAR_MARCHES.every((m, i) => m.leg === (i % 2 === 0 ? 'L' : 'R'));
    const pacing = ZANSKAR_MARCHES.map((m) => ({ up: m.top - m.start, hold: m.lowerFrom - m.top, down: m.down - m.lowerFrom }));

    // The mark: the knee's distance to the mark's line of sight, at every top sample.
    const sight = (p: THREE.Vector3, m: THREE.Vector3): number => {
      const r = m.clone().sub(cameraH).normalize();
      const d = p.clone().sub(cameraH);
      return d.sub(r.multiplyScalar(d.dot(r))).length();
    };
    const kneeToMark = tops.map((s) => sight(s.knees[work(s)], markers[work(s)]));
    const ringR = MARKER_RADIUS * STANDING_HEIGHT;
    const tubeR = ringR * MARKER_TUBE;
    let ringClear = Infinity;
    for (const leg of ['L', 'R'] as const) {
      const toward = cameraH.clone().sub(markers[leg]).normalize();
      const u = new THREE.Vector3(0, 1, 0).sub(toward.clone().multiplyScalar(toward.y)).normalize();
      const w = new THREE.Vector3().crossVectors(toward, u).normalize();
      const ring = Array.from({ length: 72 }, (_, i) => {
        const a = (i / 72) * Math.PI * 2;
        return markers[leg].clone().addScaledVector(u, Math.cos(a) * ringR).addScaledVector(w, Math.sin(a) * ringR);
      });
      for (const m of ZANSKAR_MARCHES.filter((q) => q.leg === leg).slice(0, 2)) {
        for (const t of [m.start, (m.start + m.top) / 2, m.top, (m.top + m.lowerFrom) / 2, m.down]) {
          pose(t);
          const grid = new Grid(0.08, pts('all', 2));
          for (const p of ring) ringClear = Math.min(ringClear, grid.nearest(p) - tubeR);
        }
      }
    }

    // Additive: no other clip sets the bridge lift.
    const others = Object.values(CLIPS).filter((c) => c.id !== CLIP.id);
    const othersLift = others.filter((c) => c.keys.some((k) => k.bridgeLift !== undefined)).map((c) => c.id);

    const d = detection();

    const rows: [string, boolean, string][] = [
      ['Bridge formed', min(still.map((s) => s.hipH)) >= 0.18 && min(still.map((s) => s.above)) >= 0.25
        && max(still.map((s) => Math.max(s.line.L, s.line.R))) <= 10,
        `hip centre ${range(still.map((s) => s.hipH * 100))} cm above the mat (need ≥ 18); ${range(still.map((s) => s.above), 3)} torso lengths above the shoulder–ankle line (need ≥ 0.25); shoulder–hip–knee ${range(still.map((s) => Math.max(s.line.L, s.line.R)), 2)}° off straight (need ≤ 10)`],
      ['Hips stay up', max(bridged.map((s) => start.bridgeHipH - s.hipH)) <= 0.015,
        `from each bridge on, hip centre ${range(bridged.map((s) => (s.hipH - start.bridgeHipH) * 100), 2)} cm from the hold (${cm(start.bridgeHipH)} cm); never more than 1.5 below`],
      ['Pelvis level', max(samples.map((s) => s.tilt)) <= 3 && max(samples.map((s) => s.twist)) <= 3
        && max(still.map((s) => s.tilt)) <= 2 && max(still.map((s) => s.twist)) <= 2,
        `side tilt ≤ ${max(samples.map((s) => s.tilt)).toFixed(3)}°, twist ≤ ${max(samples.map((s) => s.twist)).toFixed(3)}° (need ≤ 3, ≤ 2 in the hold)`],
      ['Upper body pinned', max(samples.map((s) => s.upperDrift)) <= 0.005 && max(samples.map((s) => s.backLow)) <= 0.01 && max(samples.map((s) => s.headLow)) <= 0.01,
        `head/neck/chest/clavicles/shoulders/elbows/wrists/fingers drift ≤ ${cm(max(samples.map((s) => s.upperDrift)))} cm (need ≤ 0.5); shoulder blades ${range(samples.map((s) => s.backLow * 100), 2)} cm, back of head ${range(samples.map((s) => s.headLow * 100), 2)} cm off the mat (need ≤ 1)`],
      ['Feet', plantDrift <= 0.005 && min(plantSole) >= -0.005 && max(plantSole) <= 0.005 && plantFlat <= 0.005 && landDrift <= 0.01,
        `planted foot drift ≤ ${cm(plantDrift)} cm (need ≤ 0.5); sole ${range(plantSole.map((y) => y * 100), 2)} cm (mat ± 0.5); heel vs ball ≤ ${cm(plantFlat)} cm (flat); lowered foot ≤ ${cm(landDrift)} cm from its spot (need ≤ 1)`],
      ['Flat start', flat.every((s) => s.seatLow <= 0.01 && s.hipH < start.bridgeHipH - 0.1),
        `seat ${range(flat.map((s) => s.seatLow * 100), 2)} cm off the mat; hip centre ${range(flat.map((s) => s.hipH * 100))} cm; knees ${range(flat.map((s) => s.knee.L))}°; feet ${cm(start.ankle.L.distanceTo(start.ankle.R))} cm apart at the ankles`],
      ['March top', tops.every((s) => Math.abs(s.thigh[work(s)] - 90) <= 10 && s.thigh[work(s)] - start.bridgeThigh >= 45
        && s.knee[work(s)] >= 85 && s.knee[work(s)] <= 100 && s.foot[work(s)].sole >= 0.25 && Math.abs(s.shin[work(s)]) <= 20
        && s.line[plant(s)] <= 10),
        `lifted thigh ${range(tops.map((s) => s.thigh[work(s)]))}° above horizontal (vertical ± 10), moved ${range(tops.map((s) => s.thigh[work(s)] - start.bridgeThigh))}° from the bridge (need ≥ 45); knee ${range(tops.map((s) => s.knee[work(s)]))}°; sole ${range(tops.map((s) => s.foot[work(s)].sole * 100))} cm up (need ≥ 25); shin ${range(tops.map((s) => s.shin[work(s)]))}° (level ± 20); planted side line ${range(tops.map((s) => s.line[plant(s)]), 2)}°`],
      ['Planted leg still', plantThigh <= 2 && plantKnee <= 3, `planted thigh moves ≤ ${plantThigh.toFixed(3)}°, knee ≤ ${plantKnee.toFixed(3)}° while the other leg marches`],
      ['Nothing below mat', min(samples.map((s) => s.lowest)) >= -0.00005, `lowest vertex or bone ${(min(samples.map((s) => s.lowest)) * 1000).toFixed(2)} mm (mat = 0)`],
      ['No collision', min(samples.map((s) => s.legGap)) >= start.restGap - 0.001 && min(samples.map((s) => s.legGapLow)) >= 0.03
        && min(samples.map((s) => s.bodyGap)) >= 0.03,
        `legs never closer than the rig's own upper inner thighs in the still bridge (${cm(start.restGap)} cm; marching ≥ ${cm(min(samples.map((s) => s.legGap)))} cm, groin excluded); `
        + `≥ ${cm(min(samples.map((s) => s.legGapLow)))} cm below the upper thigh (need ≥ 3); marching leg ≥ ${cm(min(samples.map((s) => s.bodyGap)))} cm from trunk, arms and head (need ≥ 3)`],
      ['Order', legsByCard.every((l, i) => l === expectedLegs[i]) && alternates, `legs by card: ${legsByCard.map((l) => l || '–').join(' | ')}; L, R alternating across the whole deck`],
      ['Symmetry', sym <= 2, `left vs right march, 21 matching instants: thigh, knee and planted thigh within ${sym.toFixed(3)}°`],
      ['Pacing', pacing.every((p) => p.down > p.up && p.hold >= 150),
        `lift ${range(pacing.map((p) => p.up), 0)} ms, hold ${range(pacing.map((p) => p.hold), 0)} ms (≥ 150), lower ${range(pacing.map((p) => p.down), 0)} ms (always longer than the lift)`],
      ['Mark', max(kneeToMark) <= 0.03 && ringClear >= 0,
        `knee ${range(kneeToMark.map((x) => x * 100), 2)} cm from the mark's centre (view plane, need ≤ 3); ring tube ≥ ${cm(ringClear)} cm from the skin`],
      ['Streak', DEMO_STREAK_WINDOW === GAME.STREAK_WINDOW && DEMO_CRYSTALS_MAX === GAME.MAX_CRYSTALS,
        `DEMO_STREAK_WINDOW ${DEMO_STREAK_WINDOW} = GAME.STREAK_WINDOW ${GAME.STREAK_WINDOW}; crystal cap ${DEMO_CRYSTALS_MAX} = GAME.MAX_CRYSTALS ${GAME.MAX_CRYSTALS}`],
      ['Detection', d.every((x) => x.counts) && d.every((x) => !x.hipCrossed),
        `calibration ${d[0].counts ? 'passes' : 'FAILS'}; ${d.slice(1).filter((x) => x.counts).length}/${d.length - 1} demo marches would count; peak ${range(d.slice(1).map((x) => x.peak), 3)} rad (need ≥ ${GAME.MARCH_ANGLE_THRESHOLD_RAD}); across for ${range(d.slice(1).map((x) => x.across), 0)} ms (need ≥ ${GAME.MARCH_HOLD_MS}); hips below the line ${max(d.map((x) => x.belowMs))} ms at most`],
      ['Additive', othersLift.length === 0 && others.length === 4, `${others.length} other clips (${others.map((c) => c.id).join(', ')}); setting bridgeLift: ${othersLift.join(', ') || 'none'}`],
    ];

    console.log('\n=== Zanskar Ice Crossing · bridge march pose check (50 ms, every chapter, bones + skinned mesh) ===');
    for (const [name, ok, detail] of rows) console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name.padEnd(18)} ${detail}`);
    const f0 = samples.find((s) => s.t === 0)!;
    const h0 = samples.find((s) => s.t === ZANSKAR_SETUPS[0].end)!;
    const t0 = samples.find((s) => s.t >= CLIP.stillAtMs)!;
    console.log('--- pose numbers (left leg; the first left march) ---');
    for (const [label, s] of [['flat', f0], ['bridge', h0], ['top (L)', t0]] as const) {
      console.log(`${label.padEnd(8)} hip centre ${cm(s.hipH)} cm, ${s.above.toFixed(3)} torso lengths above the line, line ${s.line.R.toFixed(2)}° (planted R); `
        + `L thigh ${s.thigh.L.toFixed(1)}°, L knee ${s.knee.L.toFixed(1)}°, L shin ${s.shin.L.toFixed(1)}°, L sole ${cm(s.foot.L.sole)} cm; R knee ${s.knee.R.toFixed(1)}°; `
        + `tilt ${s.tilt.toFixed(2)}°, twist ${s.twist.toFixed(2)}°; seat ${cm(s.seatLow)} cm, shoulder blades ${cm(s.backLow)} cm, head ${cm(s.headLow)} cm`);
    }
    console.log(`feet: ankles ${cm(start.ankle.L.distanceTo(start.ankle.R))} cm apart, hip joints ${cm(b.at('hipL').distanceTo(b.at('hipR')))} cm apart; bridge lift ${LIFT_BRIDGE}°`);
    console.log('--- per march (demo camera, 16:9, calibrated on the card-2 bridge) ---');
    for (const x of d) console.log(x.line);
    console.log('====================================================================================================\n');

    for (const [name, ok, detail] of rows) expect(ok, `${name}: ${detail}`).toBe(true);
  });

  /** The demo camera's 2D landmarks at clip time `t`, normalised to a 16:9 frame (x right, y down). */
  const landmarksAt = (t: number): Record<'shoulder' | 'hip' | 'knee' | 'ankle', Record<Side, THREE.Vector2>> => {
    pose(t);
    const k = 1 / (2 * Math.tan((40 * Math.PI) / 360));
    const n = (p: THREE.Vector3): THREE.Vector2 => { const q = project(p); return new THREE.Vector2(0.5 + (q.x * k) / ASPECT, 0.5 + q.y * k); };
    const both = (j: 'shoulder' | 'hip' | 'knee' | 'ankle'): Record<Side, THREE.Vector2> => ({ L: n(b.at(`${j}L`)), R: n(b.at(`${j}R`)) });
    return { shoulder: both('shoulder'), hip: both('hip'), knee: both('knee'), ankle: both('ankle') };
  };

  /** `calibration.ts`'s gate and `_calibSuccess`, over the demo's landmarks at `t`. */
  const calibrate = (t: number): { cal: CalibrationData; bridged: boolean; above: number } => {
    const lm = landmarksAt(t);
    const sh = lm.shoulder.L.clone().add(lm.shoulder.R).multiplyScalar(0.5);
    const hp = lm.hip.L.clone().add(lm.hip.R).multiplyScalar(0.5);
    const anY = (lm.ankle.L.y + lm.ankle.R.y) / 2;
    const torsoLen = sh.distanceTo(hp);
    const lyingFlat = Math.abs(sh.y - anY) < torsoLen * CAL.LYING_FLAT_TOL_K;
    const groundLineY = (sh.y + anY) / 2;
    const above = (groundLineY - hp.y) / torsoLen;
    return {
      bridged: lyingFlat && above > CAL.HIP_ABOVE_LINE_K,
      above,
      cal: {
        targetHipY: hp.y,
        lineTol: Math.max(0.02, torsoLen * CAL.LINE_TOL_K),
        leftKneeBaseY: lm.knee.L.y,
        rightKneeBaseY: lm.knee.R.y,
        kneeLiftThreshold: Math.max(0.02, torsoLen * CAL.KNEE_LIFT_THRESHOLD_K),
        shoulderMidX: sh.x,
        shoulderW: Math.max(0.05, lm.shoulder.L.distanceTo(lm.shoulder.R)),
        torsoLen: Math.max(0.05, torsoLen),
        timestamp: 0,
      },
    };
  };

  /** Section 10: every demo march through `activity.ts`'s own measures. */
  function detection(): { counts: boolean; hipCrossed: boolean; peak: number; across: number; belowMs: number; line: string }[] {
    const { cal, bridged, above } = calibrate(ZANSKAR_SETUPS[1].end - 200);
    const ang = (lm: ReturnType<typeof landmarksAt>, s: Side): number => Math.atan2(lm.knee[s].y - lm.hip[s].y, lm.knee[s].x - lm.hip[s].x);
    const diff = (a: number, c: number): number => { let x = a - c; while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return Math.abs(x); };
    const meanAngle = (xs: number[]): number => Math.atan2(xs.reduce((a, x) => a + Math.sin(x), 0), xs.reduce((a, x) => a + Math.cos(x), 0));
    const out: { counts: boolean; hipCrossed: boolean; peak: number; across: number; belowMs: number; line: string }[] = [];
    out.push({ counts: bridged, hipCrossed: false, peak: Infinity, across: Infinity, belowMs: 0,
      line: `calibration on the card-2 bridge: hips ${above.toFixed(3)} torso lengths above the shoulder–ankle midline (gate ${CAL.HIP_ABOVE_LINE_K}) → ${bridged ? 'BRIDGED' : 'NOT BRIDGED'}; torsoLen ${cal.torsoLen.toFixed(4)}, lineTol ${cal.lineTol.toFixed(4)}` });
    for (const m of ZANSKAR_MARCHES) {
      const side = m.leg; const other: Side = side === 'L' ? 'R' : 'L';
      // The per-mark baseline: the mean of the last BASELINE_WINDOW_MS before the call.
      const base: { m: number[]; p: number[] } = { m: [], p: [] };
      for (let t = m.start - GAME.BASELINE_WINDOW_MS; t <= m.start; t += 10) {
        const lm = landmarksAt(t);
        base.m.push(ang(lm, side)); base.p.push(ang(lm, other));
      }
      const bm = meanAngle(base.m); const bp = meanAngle(base.p);
      let peak = -Infinity; let run = 0; let best = 0; let below = 0; let belowBest = 0; let margin = Infinity;
      for (let t = m.start; t <= m.end; t += 10) {
        const lm = landmarksAt(t);
        const open = diff(ang(lm, side), bm) - diff(ang(lm, other), bp);
        peak = Math.max(peak, open);
        if (open >= GAME.MARCH_ANGLE_THRESHOLD_RAD) { run += 10; best = Math.max(best, run); } else run = 0;
        const hipY = (lm.hip.L.y + lm.hip.R.y) / 2;
        margin = Math.min(margin, cal.targetHipY + cal.lineTol - hipY);
        if (hipY > cal.targetHipY + cal.lineTol) { below += 10; belowBest = Math.max(belowBest, below); } else below = 0;
      }
      const counts = peak >= GAME.MARCH_ANGLE_THRESHOLD_RAD && best >= GAME.MARCH_HOLD_MS && belowBest < GAME.HIP_DROP_CONFIRM_MS;
      out.push({
        counts, hipCrossed: belowBest > 0, peak, across: best, belowMs: belowBest,
        line: `card ${m.card + 1} ${m.leg} @${m.start} ms (pace ${m.end - m.start}): peak separation ${peak.toFixed(3)} rad (${(peak * DEG).toFixed(1)}°, need ${GAME.MARCH_ANGLE_THRESHOLD_RAD}), `
          + `across it ${best} ms (need ${GAME.MARCH_HOLD_MS}), hips ${(margin / cal.lineTol).toFixed(2)} lineTol above the sag line at worst, below it ${belowBest} ms → ${counts ? 'COUNTS' : 'DOES NOT COUNT'}`,
      });
    }
    return out;
  }

  it('each card lasts long enough, and card 6 runs the rising pace', () => {
    const deck = buildActivityDeck('zanskar-ice-crossing')!;
    expect(deck).toHaveLength(ZANSKAR_CHAPTERS.length);
    ZANSKAR_CHAPTERS.forEach((c, i) => {
      const real = (c.toMs - c.fromMs) / (c.rate ?? 1);
      expect(deck[i].ms ?? 0, `card ${i + 1}`).toBeGreaterThanOrEqual(real);
    });
    const last = ZANSKAR_MARCHES.filter((m) => m.card === 5);
    expect(last.map((m) => m.end - m.start)).toEqual([...ZANSKAR_RISING_PACES]);
    expect(last[last.length - 1].end).toBeLessThanOrEqual(ZANSKAR_CHAPTERS[5].toMs);
    expect(ZANSKAR_MARCH.PACE_MS).toBe(2000);
    // The activity calls left first, then alternates.
    expect(_sideForIndex(0)).toBe('left');
    expect(ZANSKAR_MARCHES[0].leg).toBe('L');
  });

  // ── Section 10: the real engine, report only ─────────────────────────────
  describe('march detection through the real engine (report only, engine unchanged)', () => {
    let clock: FakeClock | null = null;
    afterEach(() => { clock?.restore(); clock = null; });

    it('a performer who answers every call with the demo march, at the call\'s own pace', () => {
      const { cal } = calibrate(ZANSKAR_SETUPS[1].end - 200);
      const toFrame = (lm: ReturnType<typeof landmarksAt>): RawLandmark[] => {
        const frame = blankFrame();
        const at = (p: THREE.Vector2): RawLandmark => ({ x: p.x, y: p.y, z: 0, visibility: 1 });
        frame[11] = at(lm.shoulder.L); frame[12] = at(lm.shoulder.R);
        frame[23] = at(lm.hip.L); frame[24] = at(lm.hip.R);
        frame[25] = at(lm.knee.L); frame[26] = at(lm.knee.R);
        frame[27] = at(lm.ankle.L); frame[28] = at(lm.ankle.R);
        return frame;
      };
      const templ: Record<Side, ZanskarMarch> = { L: ZANSKAR_MARCHES[0], R: ZANSKAR_MARCHES[1] };
      const table: Record<Side, RawLandmark[][]> = { L: [], R: [] };
      for (const leg of ['L', 'R'] as const) {
        const m = templ[leg];
        for (let t = m.start; t <= m.end; t += 10) table[leg].push(toFrame(landmarksAt(t)));
      }
      const restFrame = toFrame(landmarksAt(templ.L.start));
      const cues = [..._buildBaseSchedule(), ..._buildFrozenSchedule()].map((c) => ({ t: c.timeMs, leg: (c.side === 'left' ? 'L' : 'R') as Side }));
      const performer = (elapsed: number): RawLandmark[] => {
        let i = -1;
        for (let j = 0; j < cues.length; j += 1) if (cues[j].t <= elapsed) i = j;
        if (i < 0) return restFrame;
        const gap = i + 1 < cues.length ? cues[i + 1].t - cues[i].t : cues[i].t - cues[i - 1].t;
        const pace = Math.min(ZANSKAR_MARCH.PACE_MS, gap);
        const m = templ[cues[i].leg];
        const clipT = (elapsed - cues[i].t) * (ZANSKAR_MARCH.PACE_MS / pace);
        if (clipT >= m.end - m.start) return restFrame;
        return table[cues[i].leg][Math.min(table[cues[i].leg].length - 1, Math.round(clipT / 10))];
      };
      clock = installFakeClock(0);
      const h = makeActivityHarness();
      driveRound(clock, h, performer, 20, cal);
      const data = h.onComplete.mock.calls[0]?.[0] as RawGameData | undefined;
      const reasons: Record<string, number> = {};
      for (const r of data?.repLog ?? []) if (r.result === 'fault') reasons[r.faultReason ?? '?'] = (reasons[r.faultReason ?? '?'] ?? 0) + 1;
      const gaps = _buildBaseSchedule().map((c, i, a) => (i ? c.timeMs - a[i - 1].timeMs : 0)).slice(1);
      console.log('\n=== Zanskar Ice Crossing · the demo march through the real engine ===');
      console.log(`base calls every ${range(gaps, 0)} ms (20 marches, 0.5 s to 18.5 s); the demo march (2.0 s) compressed to each call's spacing`);
      console.log(`clean base marches ${data?.cleanMarchesCompleted}/${GAME.BASE_MARCH_COUNT}, Frozen Crossing ${data?.frozenCrossingMarchesCompleted ?? '?'}, `
        + `crystals ${data?.iceCrystalsCollected ?? '?'}/${GAME.MAX_CRYSTALS}, hip-sag faults ${data?.hipSagFaults}, faults ${JSON.stringify(reasons)}`);
      console.log('=====================================================================\n');
      expect(data).toBeDefined();
    });
  });
});
