// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The standing bent-leg kickback "How it Works" pose check for the Bhangra
 * Kickback — DEV-ONLY verification (a test file: never bundled, never
 * shipped), built on `__tests__/body-harness.ts`.
 *
 * Samples the whole clip (every card's chapter) every 50 ms and checks the
 * REAL rig's bones AND its skinned mesh against the product owner's steps:
 * standing tall and side-on with both hands on the chair rail, the pelvis
 * shifting over the standing foot, the knee bending to 90 with the thigh
 * vertical, the bent leg driving back and up from the hip, a hold, a slow
 * lower, the foot set back on its spot, alternating legs. Prints a pass/fail
 * table and asserts every row.
 *
 * It then projects the demo's hips and knees into the demo camera's own view
 * (`framingOf('bhangra-akhara')`), computes the activity's `_extension` and
 * `_leaning` measures frame by frame, and feeds the same landmarks through the
 * REAL, unmodified kick engine (`src/games/bhangra-kickback/activity.ts`) —
 * report only; the engine is not changed by this.
 *
 * Frame: harness world. She faces +Z, her left is +X, the floor is y = 0.
 */

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('@/games/bhangra-kickback/audio', () => ({
  preloadAudioAssets: vi.fn(), sfxActChange: vi.fn(), setMuted: vi.fn(), isMuted: vi.fn(() => false),
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(), sfxBeatCollected: vi.fn(),
  sfxBaisakhiBeatStart: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(),
}));

import {
  BHANGRA_CHAPTERS,
  BHANGRA_KICK,
  BHANGRA_KICKBACK_CLIP as CLIP,
  BHANGRA_KICKS,
  BHANGRA_RAIL,
  BHANGRA_RISING_PACES,
  type BhangraKick,
} from '../clips/bhangra-kickback';
import { framingOf } from '../instruction-world';
import {
  DEMO_DHOL_BEATS_MAX,
  DEMO_STREAK_WINDOW,
  MARKER_RADIUS,
  MARKER_TUBE,
  markerPlacement,
} from '../props/bhangra-kickback-props';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import {
  GAME, REACHABLE_DHOL_BEATS, _buildBaisakhiSchedule, _buildBaseSchedule, _legForIndex,
} from '@/games/bhangra-kickback/activity';
import { driveRound, makeActivityHarness } from '@/games/bhangra-kickback/test-helpers';
import type { CalibrationData } from '@/games/bhangra-kickback/types';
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

type Side = 'L' | 'R';
type Phase = 'stand' | 'shift' | 'bend' | 'kick' | 'hold' | 'lower' | 'set' | 'shiftBack';

/** Where clip time `t` is: the kick under way (if any) and its phase. */
function phaseAt(t: number): { kick: BhangraKick | null; phase: Phase } {
  for (const k of BHANGRA_KICKS) {
    if (t < k.start || t > k.end) continue;
    if (t < k.shifted) return { kick: k, phase: 'shift' };
    if (t < k.bent) return { kick: k, phase: 'bend' };
    if (t < k.top) return { kick: k, phase: 'kick' };
    if (t <= k.lowerFrom) return { kick: k, phase: 'hold' };
    if (t < k.lowered) return { kick: k, phase: 'lower' };
    if (t < k.down) return { kick: k, phase: 'set' };
    return { kick: k, phase: 'shiftBack' };
  }
  return { kick: null, phase: 'stand' };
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
  /** Distance to the nearest point, capped at `size` (beyond that, `size`). */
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

interface FootState {
  ankle: THREE.Vector3;
  toe: THREE.Vector3;
  sole: number;   // lowest foot vertex
  heel: number;   // lowest heel-region vertex
  ball: number;   // lowest ball-region vertex
}

interface Sample {
  t: number;
  phase: Phase;
  kick: BhangraKick | null;
  foot: Record<Side, FootState>;
  thigh: Record<Side, number>;     // degrees behind vertical (+ = knee behind hip)
  knee: Record<Side, number>;      // interior, degrees
  heelOverKnee: Record<Side, number>; // ankle y - knee y
  abduct: Record<Side, number>;    // thigh out from vertical in the frontal plane, degrees
  rotation: Record<Side, number>;  // thigh's axial twist from the start pose, degrees
  trunkSag: number;
  trunkSide: number;
  headDeg: number;
  hipFwd: number;                  // pelvis z - start z
  pelvisLevel: number;             // |hipL.y - hipR.y|
  wristDrift: number;
  railGap: [number, number];       // min, max of the hand-to-rail contact gap
  legGap: number;                  // kicking (or either) leg to the other leg, groin excluded
  legGapWhere: string;
  legGapLow: number;               // the same, both points below the upper thigh (> 25 cm from the hip joint)
  bodyGap: number;                 // kicking shin/foot to torso and arms
  chairGap: number;                // any leg vertex to the chair's volume
  lowest: number;
  knees: Record<Side, THREE.Vector3>;
  pelvis: THREE.Vector3;
}

describe('bhangra-kickback · standing bent-leg kickback pose check (real rig, real solver, skinned mesh)', () => {
  let b: BodyHarness;
  const samples: Sample[] = [];
  const groups: Record<string, [THREE.SkinnedMesh, number][]> = {};
  const start = {} as {
    ankle: Record<Side, THREE.Vector3>; toe: Record<Side, THREE.Vector3>; wrist: Record<Side, THREE.Vector3>;
    pelvis: THREE.Vector3; head: THREE.Quaternion; thighLen: number;
    thighQ: Record<Side, THREE.Quaternion>; thighDir: Record<Side, THREE.Vector3>;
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
  const lowOf = (list: [THREE.SkinnedMesh, number][]): number => {
    let y = Infinity;
    for (const [m, i] of list) { vert(m, i, v); if (v.y < y) y = v.y; }
    return y;
  };

  /** Distance from `p` to the chair's volume (posts, rail, seat), metres. */
  const chairBox = new THREE.Box3(
    new THREE.Vector3(-0.29, 0, BHANGRA_RAIL.z - 0.025),
    new THREE.Vector3(0.29, BHANGRA_RAIL.y + BHANGRA_RAIL.radius, BHANGRA_RAIL.z + 0.44),
  );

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
          if (new RegExp(`${s}_(Calf|Foot|Toe)`).test(n)) put(`shin${s}`, [m, i]);
          if (new RegExp(`${s}_(Foot|Toe)`).test(n)) put(`foot${s}`, [m, i]);
          if (new RegExp(`${s}_(Hand|Finger)`).test(n)) put(`hand${s}`, [m, i]);
        }
        // Everything that is not a leg: trunk, head, arms and hands.
        if (!/_(Thigh|Calf|Foot|Toe)/.test(n)) put('upper', [m, i]);
      }
    }

    // The start pose: the reference for every drift.
    pose(0);
    start.ankle = { L: b.at('ankleL'), R: b.at('ankleR') };
    start.toe = { L: bone('Bip01_L_Toe0'), R: bone('Bip01_R_Toe0') };
    start.wrist = { L: b.at('wristL'), R: b.at('wristR') };
    start.pelvis = b.at('pelvis');
    start.head = b.root.getObjectByName('Bip01_Head')!.getWorldQuaternion(new THREE.Quaternion());
    start.thighLen = b.at('hipL').distanceTo(b.at('kneeL'));
    start.thighQ = {
      L: b.root.getObjectByName('Bip01_L_Thigh')!.getWorldQuaternion(new THREE.Quaternion()),
      R: b.root.getObjectByName('Bip01_R_Thigh')!.getWorldQuaternion(new THREE.Quaternion()),
    };
    start.thighDir = {
      L: b.at('kneeL').sub(b.at('hipL')).normalize(),
      R: b.at('kneeR').sub(b.at('hipR')).normalize(),
    };
    // The sole's heel and ball regions, from the flat start pose.
    for (const s of ['L', 'R'] as const) {
      const ank = start.ankle[s];
      const fwd = start.toe[s].clone().sub(ank).setY(0).normalize();
      const list = groups[`foot${s}`];
      const along = list.map(([m, i]) => vert(m, i).sub(ank).dot(fwd));
      const lo = min(along); const hi = max(along);
      list.forEach((e, k) => {
        const y = vert(e[0], e[1]).y;
        if (y > 0.03) return;
        if (along[k] < lo + 0.05) heelIdx[s].push(e);
        if (along[k] > lo + 0.55 * (hi - lo) && along[k] < hi - 0.03) ballIdx[s].push(e);
      });
    }

    // The demo camera, in harness metres: undo the stage tilt and the view's
    // yaw, exactly as `instruction-world.ts` composes them.
    const f = framingOf('bhangra-akhara');
    const H = 1;
    const bodyH = f.bodyHeight * H;
    const scale = STANDING_HEIGHT / bodyH;
    const floorY = -f.floor * H;
    const camZ = (H / 2) / Math.tan((40 * Math.PI) / 360);
    const tilt = f.tiltDeg / DEG;
    const heading = f.viewYawDeg / DEG;
    const pivot = new THREE.Vector3(0, floorY, 0);
    const base = new THREE.Vector3(f.shiftX * bodyH, floorY, 0);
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

    // The markers, placed exactly as the prop layer places them.
    for (const leg of ['L', 'R'] as const) {
      const k = BHANGRA_KICKS.find((q) => q.leg === leg)!;
      pose((k.top + k.lowerFrom) / 2);
      const knee = b.at(`knee${leg}`);
      markerPlacement(knee, cameraH.clone().sub(knee).normalize(), STANDING_HEIGHT, markers[leg]);
    }

    const legOf = (s: Side): THREE.Vector3[] => {
      // The groin and seat are skin both legs share with the pelvis: excluded
      // within 15 cm of the hip joint.
      const hip = b.at(`hip${s}`);
      return pts(`leg${s}`, 2).filter((p) => p.distanceTo(hip) > 0.15);
    };
    const chairDist = (list: THREE.Vector3[]): number => {
      let d = Infinity;
      for (const p of list) d = Math.min(d, chairBox.distanceToPoint(p));
      return d;
    };

    for (let t = 0; t <= CLIP.durationMs; t += STEP_MS) {
      pose(t);
      const { kick, phase } = phaseAt(t);
      const foot = {} as Record<Side, FootState>;
      const thigh = {} as Record<Side, number>;
      const knee = {} as Record<Side, number>;
      const heelOverKnee = {} as Record<Side, number>;
      const abduct = {} as Record<Side, number>;
      const rotation = {} as Record<Side, number>;
      for (const s of ['L', 'R'] as const) {
        const hip = b.at(`hip${s}`); const kn = b.at(`knee${s}`); const an = b.at(`ankle${s}`);
        foot[s] = {
          ankle: an, toe: bone(`Bip01_${s}_Toe0`), sole: lowOf(groups[`foot${s}`]), heel: lowOf(heelIdx[s]), ball: lowOf(ballIdx[s]),
        };
        thigh[s] = Math.atan2(hip.z - kn.z, hip.y - kn.y) * DEG;
        knee[s] = Math.acos(THREE.MathUtils.clamp(hip.clone().sub(kn).normalize().dot(an.clone().sub(kn).normalize()), -1, 1)) * DEG;
        heelOverKnee[s] = an.y - kn.y;
        abduct[s] = Math.atan2((kn.x - hip.x) * (s === 'L' ? 1 : -1), hip.y - kn.y) * DEG;
        // Axial rotation: the thigh's world orientation, less the swing that
        // carries its start direction to where it points now.
        const q = b.root.getObjectByName(`Bip01_${s}_Thigh`)!.getWorldQuaternion(new THREE.Quaternion()).multiply(start.thighQ[s].clone().invert());
        const d0 = start.thighDir[s];
        const swing = new THREE.Quaternion().setFromUnitVectors(d0, kn.clone().sub(hip).normalize());
        const tw = swing.invert().multiply(q);
        rotation[s] = Math.abs(2 * Math.atan2(new THREE.Vector3(tw.x, tw.y, tw.z).dot(d0), tw.w) * DEG);
        if (rotation[s] > 180) rotation[s] = 360 - rotation[s];
      }
      const pelvis = b.at('pelvis'); const neck = b.at('neck');
      const trunk = neck.clone().sub(pelvis);
      const headQ = b.root.getObjectByName('Bip01_Head')!.getWorldQuaternion(new THREE.Quaternion());

      let railMin = Infinity; let railMax = -Infinity;
      for (const s of ['L', 'R'] as const) {
        // The contact gap under each palm: the hand's skin nearest the rail.
        let g = Infinity;
        for (const p of pts(`hand${s}`, 2)) {
          const d = Math.hypot(p.y - BHANGRA_RAIL.y, p.z - BHANGRA_RAIL.z) - BHANGRA_RAIL.radius;
          if (d < g) g = d;
        }
        railMin = Math.min(railMin, g);
        railMax = Math.max(railMax, g);
      }

      // Collisions: the kicking leg (or both, standing) against everything else.
      const kicking: Side | null = kick && phase !== 'shift' && phase !== 'shiftBack' ? kick.leg : null;
      const legPtsL = legOf('L'); const legPtsR = legOf('R');
      const mover = kicking === 'L' ? legPtsL : legPtsR;
      const other = kicking === 'L' ? legPtsR : legPtsL;
      const legGrid = new Grid(0.06, other);
      let legGap = 0.06;
      let legGapWhere = '';
      for (const p of mover) {
        const d = legGrid.nearest(p);
        if (d < legGap) { legGap = d; legGapWhere = `${Math.round(t)} ms ${phase}, ${cm(p.y)} cm up`; }
      }
      const below = (list: THREE.Vector3[], s: Side): THREE.Vector3[] => list.filter((p) => p.distanceTo(b.at(`hip${s}`)) > 0.25);
      const moverSide: Side = kicking ?? 'R';
      const lowGrid = new Grid(0.06, below(other, moverSide === 'L' ? 'R' : 'L'));
      let legGapLow = 0.06;
      for (const p of below(mover, moverSide)) legGapLow = Math.min(legGapLow, lowGrid.nearest(p));
      let bodyGap = 0.06;
      if (kicking) {
        const upperGrid = new Grid(0.06, pts('upper', 2));
        for (const p of pts(`shin${kicking}`, 2)) bodyGap = Math.min(bodyGap, upperGrid.nearest(p));
      }
      let lowest = Infinity;
      for (const p of pts('all', 3)) lowest = Math.min(lowest, p.y);
      for (const j of ['pelvis', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as JointId[]) lowest = Math.min(lowest, b.at(j).y);

      samples.push({
        t, phase, kick, foot, thigh, knee, heelOverKnee, abduct, rotation,
        trunkSag: Math.atan2(trunk.z, trunk.y) * DEG,
        trunkSide: Math.atan2(trunk.x, trunk.y) * DEG,
        headDeg: 2 * Math.acos(Math.min(1, Math.abs(headQ.dot(start.head)))) * DEG,
        hipFwd: pelvis.z - start.pelvis.z,
        pelvisLevel: Math.abs(b.at('hipL').y - b.at('hipR').y),
        wristDrift: Math.max(b.at('wristL').distanceTo(start.wrist.L), b.at('wristR').distanceTo(start.wrist.R)),
        railGap: [railMin, railMax],
        legGap,
        legGapWhere,
        legGapLow,
        bodyGap,
        chairGap: chairDist([...legPtsL, ...legPtsR, ...pts('upper', 4).filter((p) => p.y < BHANGRA_RAIL.y - 0.05)]),
        lowest,
        knees: { L: b.at('kneeL'), R: b.at('kneeR') },
        pelvis,
      });
    }
  }, 900000);

  it('prints the pass/fail table and every row passes', () => {
    const drift = (fs: FootState, s: Side): number => Math.max(fs.ankle.distanceTo(start.ankle[s]), fs.toe.distanceTo(start.toe[s]));
    // The standing foot: during a kick, the non-kicking foot; between kicks, both.
    const planted = samples.flatMap((s) => {
      if (!s.kick) return [{ s, side: 'L' as Side }, { s, side: 'R' as Side }];
      const stand: Side = s.kick.leg === 'L' ? 'R' : 'L';
      const both = s.phase === 'shift' || s.phase === 'shiftBack';
      return both ? [{ s, side: 'L' as Side }, { s, side: 'R' as Side }] : [{ s, side: stand }];
    });
    const plantDrift = max(planted.map(({ s, side }) => drift(s.foot[side], side)));
    const plantSole = planted.map(({ s, side }) => s.foot[side].sole);
    const plantHeel = planted.map(({ s, side }) => s.foot[side].heel);

    // Feet return: every kicking foot from its set-down to its kick's end.
    const returned = samples.filter((s) => s.kick && s.t >= s.kick.down);
    const returnDrift = max(returned.map((s) => drift(s.foot[s.kick!.leg], s.kick!.leg)));
    const returnFlat = max(returned.map((s) => Math.abs(s.foot[s.kick!.leg].heel - s.foot[s.kick!.leg].ball)));

    const work = (s: Sample): Side => s.kick!.leg;
    const bend = samples.filter((s) => s.phase === 'bend');
    const bentAt = BHANGRA_KICKS.map((k) => samples.reduce((a, s) => (Math.abs(s.t - k.bent) < Math.abs(a.t - k.bent) ? s : a)));
    const top = samples.filter((s) => s.phase === 'hold');
    const airborne = samples.filter((s) => s.phase === 'bend' || s.phase === 'kick' || s.phase === 'hold' || s.phase === 'lower' || s.phase === 'set');

    // Alternation: each chapter's legs, in order.
    const legsByCard = BHANGRA_CHAPTERS.map((_, c) => BHANGRA_KICKS.filter((k) => k.card === c).map((k) => k.leg).join(''));
    const expectedLegs = ['RL', '', 'R', 'L', 'R', 'RLRLRL'];
    // Pacing: lowering + set-down longer than bend + kick-back, every kick.
    const pacing = BHANGRA_KICKS.map((k) => ({ up: k.top - k.shifted, down: k.down - k.lowerFrom }));

    // The marker: the knee's distance to the marker's line of sight (the
    // view-plane distance), at every top-hold sample.
    const sight = (p: THREE.Vector3, m: THREE.Vector3): number => {
      const r = m.clone().sub(cameraH).normalize();
      const d = p.clone().sub(cameraH);
      return d.sub(r.multiplyScalar(d.dot(r))).length();
    };
    const kneeToMarker = top.map((s) => sight(s.knees[work(s)], markers[work(s)]));
    // Ring tube against the body, at every sample the ring is on that leg.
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
      for (const k of BHANGRA_KICKS.filter((q) => q.leg === leg)) {
        for (const t of [k.start, k.bent, k.top, (k.top + k.lowerFrom) / 2, k.lowered, k.end]) {
          pose(t);
          const grid = new Grid(0.08, pts('all', 2));
          for (const p of ring) ringClear = Math.min(ringClear, grid.nearest(p) - tubeR);
        }
      }
    }

    // The rig's own upper inner thighs, standing still in the start pose.
    const standGap = min(samples.filter((s) => s.phase === 'stand').map((s) => s.legGap));

    const rows: [string, boolean, string][] = [
      ['Standing foot', plantDrift <= 0.005 && min(plantSole) >= -0.005 && max(plantSole) <= 0.005 && max(plantHeel) <= 0.005,
        `ankle/toe drift ≤ ${cm(plantDrift)} cm (need ≤ 0.5); sole ${range(plantSole.map((y) => y * 100), 2)} cm (floor ± 0.5); heel ≤ ${cm(max(plantHeel))} cm (never lifts)`],
      ['Feet return', returnDrift <= 0.01 && returnFlat <= 0.005,
        `set-down foot ${cm(returnDrift)} cm from its start spot (need ≤ 1); heel vs ball ≤ ${cm(returnFlat)} cm (flat)`],
      ['Nothing below floor', min(samples.map((s) => s.lowest)) >= -0.0005,
        `lowest vertex or bone ${cm(min(samples.map((s) => s.lowest)))} cm (floor = 0)`],
      ['BEND', bend.every((s) => Math.abs(s.thigh[work(s)]) <= 5) && bentAt.every((s) => s.knee[work(s)] >= 85 && s.knee[work(s)] <= 100),
        `thigh ${range(bend.map((s) => s.thigh[work(s)]))}° from vertical while bending; knee at bend end ${range(bentAt.map((s) => s.knee[work(s)]))}°`],
      ['TOP', top.every((s) => s.thigh[work(s)] >= 25 && s.thigh[work(s)] <= 28 && s.knee[work(s)] >= 85 && s.knee[work(s)] <= 100
        && s.heelOverKnee[work(s)] > 0 && s.foot[work(s)].sole >= 0.25),
      `thigh ${range(top.map((s) => s.thigh[work(s)]))}° behind vertical; knee ${range(top.map((s) => s.knee[work(s)]))}°; heel ${range(top.map((s) => s.heelOverKnee[work(s)] * 100))} cm above knee; foot ≥ ${cm(min(top.map((s) => s.foot[work(s)].sole)))} cm off the floor`],
      ['In-plane', max(airborne.map((s) => s.abduct[work(s)])) <= 8 && max(bentAt.map((s) => s.abduct[work(s)])) <= 5
        && max(airborne.map((s) => s.rotation[work(s)])) <= 5,
        `working hip abduction ${range(airborne.map((s) => s.abduct[work(s)]))}° (≤ 5 at bend end: ${range(bentAt.map((s) => s.abduct[work(s)]))}°); rotation ≤ ${max(airborne.map((s) => s.rotation[work(s)])).toFixed(2)}°`],
      ['Trunk', max(samples.map((s) => Math.abs(s.trunkSag))) <= 5 && max(samples.map((s) => Math.abs(s.trunkSide))) <= 3 && max(samples.map((s) => s.headDeg)) <= 2,
        `tilt ≤ ${max(samples.map((s) => Math.abs(s.trunkSag))).toFixed(2)}° sagittal, ≤ ${max(samples.map((s) => Math.abs(s.trunkSide))).toFixed(2)}° sideways; head turned ≤ ${max(samples.map((s) => s.headDeg)).toFixed(2)}°`],
      ['No forward push', max(samples.map((s) => s.hipFwd)) <= 0.05 * start.thighLen,
        `hip centre forward drift ≤ ${cm(max(samples.map((s) => s.hipFwd)))} cm = ${(max(samples.map((s) => s.hipFwd)) / start.thighLen).toFixed(3)} thigh-lengths (need ≤ 0.05)`],
      ['Pelvis level', max(samples.map((s) => s.pelvisLevel)) <= 0.02, `hip-height difference ≤ ${cm(max(samples.map((s) => s.pelvisLevel)))} cm`],
      ['Hands', max(samples.map((s) => s.wristDrift)) <= 0.01 && min(samples.map((s) => s.railGap[0])) >= -0.002 && max(samples.map((s) => s.railGap[1])) <= 0.01,
        `wrists ≤ ${cm(max(samples.map((s) => s.wristDrift)))} cm from their start spots on the rail (need ≤ 1); palm-to-rail gap ${range(samples.flatMap((s) => s.railGap.map((g) => g * 100)), 2)} cm (touching, 0.2 cm tolerance, ≤ 1)`],
      ['No collision', min(samples.map((s) => s.legGap)) >= standGap - 0.001 && min(samples.map((s) => s.legGapLow)) >= 0.03
        && min(samples.map((s) => s.bodyGap)) >= 0.03 && min(samples.map((s) => s.chairGap)) >= 0.03,
        `legs never touch: upper inner thighs ≥ ${cm(min(samples.map((s) => s.legGap)))} cm apart (${cm(standGap)} standing still, the rig's own; closest at ${samples.reduce((a, s) => (s.legGap < a.legGap ? s : a)).legGapWhere}), `
        + `≥ ${cm(min(samples.map((s) => s.legGapLow)))} cm below the upper thigh (need ≥ 3); kicking shin/foot ≥ ${cm(min(samples.map((s) => s.bodyGap)))} cm from trunk and arms; legs and body ≥ ${cm(min(samples.map((s) => s.chairGap)))} cm from the chair`],
      ['Alternation', legsByCard.every((l, i) => l === expectedLegs[i]), `legs by card: ${legsByCard.map((l) => l || '–').join(' | ')}`],
      ['Pacing', pacing.every((p) => p.down > p.up), `bend+kick ${range(pacing.map((p) => p.up), 0)} ms vs lower+set ${range(pacing.map((p) => p.down), 0)} ms`],
      ['Marker', max(kneeToMarker) <= 0.03 && ringClear >= 0.005,
        `knee ${range(kneeToMarker.map((d) => d * 100), 2)} cm from the ring centre (view plane, need ≤ 3); ring tube ≥ ${cm(ringClear)} cm from the skin`],
      ['Streak', DEMO_STREAK_WINDOW === GAME.STREAK_WINDOW && DEMO_DHOL_BEATS_MAX === REACHABLE_DHOL_BEATS,
        `DEMO_STREAK_WINDOW ${DEMO_STREAK_WINDOW} = GAME.STREAK_WINDOW ${GAME.STREAK_WINDOW}; tally cap ${DEMO_DHOL_BEATS_MAX} = REACHABLE_DHOL_BEATS ${REACHABLE_DHOL_BEATS}`],
    ];

    console.log('\n=== Bhangra Kickback · standing bent-leg kickback pose check (50 ms, every chapter, bones + skinned mesh) ===');
    for (const [name, ok, detail] of rows) console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name.padEnd(20)} ${detail}`);
    const s0 = samples[0];
    const b0 = bentAt[0];
    const t0 = samples.find((s) => s.t >= CLIP.stillAtMs)!;
    console.log('--- pose numbers (first kick, right leg; standing left) ---');
    for (const [label, s] of [['start', s0], ['bend end', b0], ['top', t0]] as const) {
      console.log(`${label.padEnd(9)} R thigh ${s.thigh.R.toFixed(1)}° behind vertical, R knee ${s.knee.R.toFixed(1)}°, R heel−knee ${cm(s.heelOverKnee.R)} cm, `
        + `R abduction ${s.abduct.R.toFixed(1)}°, R foot ${cm(s.foot.R.sole)} cm off floor; L knee ${s.knee.L.toFixed(1)}°, L foot drift ${cm(Math.max(s.foot.L.ankle.distanceTo(start.ankle.L), s.foot.L.toe.distanceTo(start.toe.L)))} cm; `
        + `trunk ${s.trunkSag.toFixed(2)}°/${s.trunkSide.toFixed(2)}°; pelvis ${cm(s.pelvis.x)} cm to her left, ${cm(s.pelvis.y)} cm up`);
    }
    console.log(`thigh length ${cm(start.thighLen)} cm; hands ${cm(start.wrist.L.distanceTo(start.wrist.R))} cm apart; rail axis ${cm(BHANGRA_RAIL.y)} cm up, ${cm(BHANGRA_RAIL.z - start.pelvis.z)} cm in front of the hip joints`);
    console.log('===========================================================================================================\n');

    for (const [name, ok, detail] of rows) expect(ok, `${name}: ${detail}`).toBe(true);
  });

  it('each card lasts long enough, and card 6 runs the activity\'s three paces', () => {
    const deck = buildActivityDeck('bhangra-kickback')!;
    expect(deck).toHaveLength(BHANGRA_CHAPTERS.length);
    BHANGRA_CHAPTERS.forEach((c, i) => {
      const real = (c.toMs - c.fromMs) / (c.rate ?? 1);
      expect(deck[i].ms ?? 0, `card ${i + 1}`).toBeGreaterThanOrEqual(real);
    });
    const last = BHANGRA_KICKS.filter((k) => k.card === 5);
    expect(last.map((k) => k.end - k.start)).toEqual([...BHANGRA_RISING_PACES]);
    expect(BHANGRA_RISING_PACES.filter((p, i) => BHANGRA_RISING_PACES.indexOf(p) === i)).toEqual([...GAME.CADENCE_MS]);
    expect(BHANGRA_KICK.PACE_MS).toBe(GAME.CADENCE_MS[0]);
    expect(last[last.length - 1].end).toBeLessThanOrEqual(BHANGRA_CHAPTERS[5].toMs);
  });

  // ── Section 10: rep detection, report only ─────────────────────────────
  describe('kick detection (report only, engine unchanged)', () => {
    let clock: FakeClock | null = null;
    afterEach(() => { clock?.restore(); clock = null; });

    /** Raw (unmirrored) camera landmarks: x = -screen x, so her front is +x. */
    const landmarksAt = (t: number): { hip: Record<Side, THREE.Vector2>; knee: Record<Side, THREE.Vector2>; ankle: Record<Side, THREE.Vector2> } => {
      pose(t);
      const raw = (p: THREE.Vector3): THREE.Vector2 => { const q = project(p); return new THREE.Vector2(-q.x, q.y); };
      return {
        hip: { L: raw(b.at('hipL')), R: raw(b.at('hipR')) },
        knee: { L: raw(b.at('kneeL')), R: raw(b.at('kneeR')) },
        ankle: { L: raw(b.at('ankleL')), R: raw(b.at('ankleR')) },
      };
    };

    it('reports every demo kick through the activity\'s own measures, and through the real engine', () => {
      const rest = landmarksAt(0);
      const thighLen = (rest.hip.L.distanceTo(rest.knee.L) + rest.hip.R.distanceTo(rest.knee.R)) / 2;
      const hipMid = rest.hip.L.clone().add(rest.hip.R).multiplyScalar(0.5);
      const ext = (lm: ReturnType<typeof landmarksAt>, s: Side): number => (lm.hip[s].x - lm.knee[s].x) / thighLen;
      const lean = (lm: ReturnType<typeof landmarksAt>, kicking: Side): number => {
        const midX = (lm.hip.L.x + lm.hip.R.x) / 2;
        const stand = kicking === 'R' ? lm.knee.L : lm.knee.R;
        return (midX - hipMid.x) / thighLen - Math.max(0, (stand.x - hipMid.x) / thighLen);
      };

      console.log('\n=== Bhangra Kickback · demo kicks through the activity\'s measures (demo camera view, report only) ===');
      console.log(`demo camera: view yaw ${framingOf('bhangra-akhara').viewYawDeg}°, tilt ${framingOf('bhangra-akhara').tiltDeg}°; 2D thigh length at rest ${(thighLen * 100).toFixed(2)} (focal units ×100)`);
      const verdicts: boolean[] = [];
      for (const k of BHANGRA_KICKS) {
        let peak = -Infinity; let peakT = k.start; let leanMax = -Infinity; let fwdMax = -Infinity;
        let aboveRun = 0; let aboveBest = 0; let descentStart: number | null = null; let returnedAt: number | null = null;
        let endExt = 0;
        const series: { t: number; e: number }[] = [];
        for (let t = k.start; t <= k.end; t += 10) {
          const lm = landmarksAt(t);
          const e = ext(lm, k.leg);
          series.push({ t, e });
          const l = lean(lm, k.leg);
          leanMax = Math.max(leanMax, l);
          fwdMax = Math.max(fwdMax, ((lm.hip.L.x + lm.hip.R.x) / 2 - hipMid.x) / thighLen);
          if (e > peak) { peak = e; peakT = t; }
          if (e >= GAME.EXTENSION_TARGET_K && l <= GAME.LEAN_ALLOWANCE_K) { aboveRun += 10; aboveBest = Math.max(aboveBest, aboveRun); } else aboveRun = 0;
          endExt = e;
        }
        for (const { t, e } of series) {
          if (t <= peakT) continue;
          if (descentStart === null && e <= peak - GAME.DESCENT_DROP_K) descentStart = t;
          if (descentStart !== null && returnedAt === null && e <= GAME.EXTENSION_LOWER_TOL_K) returnedAt = t;
        }
        const lowerMs = descentStart !== null && returnedAt !== null ? returnedAt - descentStart : Infinity;
        const counts = peak >= 0.4 && aboveBest >= GAME.KICK_CONFIRM_MS && lowerMs <= GAME.LOWER_WINDOW_MS
          && leanMax < GAME.LEAN_ALLOWANCE_K && Math.abs(endExt) < 0.05;
        verdicts.push(counts);
        console.log(`card ${k.card + 1} ${k.leg} @${k.start} ms (pace ${k.end - k.start}): peak extension ${peak.toFixed(3)} (need ≥ 0.40; counts from ${GAME.EXTENSION_TARGET_K}), `
          + `past ${GAME.EXTENSION_TARGET_K} for ${aboveBest} ms, back under ${GAME.EXTENSION_LOWER_TOL_K} ${lowerMs.toFixed(0)} ms after the descent began (window ${GAME.LOWER_WINDOW_MS}), `
          + `ends at ${endExt.toFixed(3)}; lean ≤ ${leanMax.toFixed(3)} (allowance ${GAME.LEAN_ALLOWANCE_K}), hip forward ≤ ${fwdMax.toFixed(3)} → ${counts ? 'COUNTS' : 'DOES NOT COUNT'}`);
      }

      // The same kicks through the real engine: a performer who answers every
      // cue with the demo's kick for the called leg, at the pace of the gap to
      // the next cue (never slower than the demo's 2.4 s).
      const templ: Record<Side, BhangraKick> = { R: BHANGRA_KICKS[0], L: BHANGRA_KICKS[1] };
      const S = 0.35;
      const table: Record<Side, RawLandmark[][]> = { L: [], R: [] };
      const toFrame = (lm: ReturnType<typeof landmarksAt>): RawLandmark[] => {
        const frame = blankFrame();
        const at = (p: THREE.Vector2): RawLandmark => ({ x: 0.5 + (p.x - hipMid.x) * S, y: 0.45 + (p.y - hipMid.y) * S, z: 0, visibility: 1 });
        frame[23] = at(lm.hip.L); frame[24] = at(lm.hip.R);
        frame[25] = at(lm.knee.L); frame[26] = at(lm.knee.R);
        frame[27] = at(lm.ankle.L); frame[28] = at(lm.ankle.R);
        return frame;
      };
      for (const leg of ['L', 'R'] as const) {
        const k = templ[leg];
        for (let t = k.start; t <= k.end; t += 10) table[leg].push(toFrame(landmarksAt(t)));
      }
      const restFrame = toFrame(rest);
      const cal: CalibrationData = {
        hipMid: { x: 0.5, y: 0.45 },
        hipWidth: Math.max(0.02, Math.abs(rest.hip.L.x - rest.hip.R.x) * S),
        thighLen: thighLen * S,
        facingSign: 1,
        leftKneeRestOffsetY: (rest.knee.L.y - rest.hip.L.y) * S,
        rightKneeRestOffsetY: (rest.knee.R.y - rest.hip.R.y) * S,
        markRadius: thighLen * S * 0.5,
        bellyNeutral: { x: 0.5, y: 0.45 },
        timestamp: 0,
      };
      const cues = [
        ..._buildBaseSchedule().map((c, i) => ({ t: c.timeMs, leg: _legForIndex(i) })),
        ..._buildBaisakhiSchedule().map((c, i) => ({ t: c.timeMs, leg: _legForIndex(GAME.BASE_KICK_COUNT + i) })),
      ];
      const performer = (maxPace: number) => (elapsed: number): RawLandmark[] => {
        let i = -1;
        for (let j = 0; j < cues.length; j += 1) if (cues[j].t <= elapsed) i = j;
        if (i < 0) return restFrame;
        // The last cue keeps the spacing of the cues before it.
        const gap = i + 1 < cues.length ? cues[i + 1].t - cues[i].t : cues[i].t - cues[i - 1].t;
        const pace = Math.min(maxPace, gap);
        const leg: Side = cues[i].leg === 'LEFT' ? 'L' : 'R';
        const k = templ[leg];
        const clipT = (elapsed - cues[i].t) * (BHANGRA_KICK.PACE_MS / pace);
        if (clipT >= k.end - k.start) return restFrame;
        return table[leg][Math.min(table[leg].length - 1, Math.round(clipT / 10))];
      };
      const run = (maxPace: number) => {
        clock = installFakeClock();
        const h = makeActivityHarness();
        driveRound(clock, h, performer(maxPace), 20, cal);
        const data = h.onComplete.mock.calls[0]?.[0];
        const reasons: Record<string, number> = {};
        for (const r of data?.repLog ?? []) if (r.result === 'fault') reasons[r.faultReason ?? '?'] = (reasons[r.faultReason ?? '?'] ?? 0) + 1;
        clock.restore();
        clock = null;
        return { data, reasons };
      };
      const demoPace = run(BHANGRA_KICK.PACE_MS);
      console.log(`real engine, one demo kick per cue at the cue's own pace: clean ${demoPace.data?.cleanKicksCompleted}/${GAME.BASE_KICK_COUNT}, `
        + `Baisakhi Beat ${demoPace.data?.baisakhiBeatKicksCompleted}/${GAME.BAISAKHI_KICK_COUNT}, dhol beats ${demoPace.data?.dholBeatsCollected}/${REACHABLE_DHOL_BEATS}, faults ${JSON.stringify(demoPace.reasons)}`);
      console.log('=====================================================================================================\n');

      expect(verdicts.every(Boolean), 'every demo kick would count').toBe(true);
      expect(demoPace.data?.cleanKicksCompleted ?? 0).toBe(GAME.BASE_KICK_COUNT);
    });
  });
});
