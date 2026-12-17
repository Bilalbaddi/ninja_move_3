// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The one-leg toe-tap "How it Works" pose check for Stapu Champion Level 1 —
 * DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`.
 *
 * Samples the whole clip (every card's chapter) every 50 ms and checks the
 * REAL rig's bones AND its skinned mesh against the product owner's steps:
 * standing tall, facing the phone, hands on hips; the weight shifting over
 * the standing foot; the free foot lifting, reaching out to the chalk box,
 * touching with the toes and coming back to rest; side then cross; right leg
 * first, then the left. Prints a pass/fail table and asserts every row.
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, 3 m
 * in front of her, at hip height: `phoneView`), builds each `TapFrame` and
 * `SlipFrame` exactly the way `src/games/stapu-champion-l1/activity.ts`
 * builds them, and feeds them through the REAL, unmodified `StapuTapMachine`
 * and `StapuSlipDetector` — every demo tap must be filed clean, with no slip.
 *
 * Frame: harness world, which is her own frame. She faces +Z, her left is +X,
 * the floor is y = 0.
 */

import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('@/games/stapu-champion-l1/audio', () => ({
  cancelAllSpeech: vi.fn(), playCompleteChime: vi.fn(), sfxCheer: vi.fn(), sfxClean: vi.fn(), sfxScuff: vi.fn(),
  sfxSlide: vi.fn(), sfxSwitch: vi.fn(), sfxTok: vi.fn(), speak: vi.fn(),
}));

import { STAPU_CHAMPION_L1_CLIP as CLIP, STAPU_L1_CHAPTERS, STAPU_L1_RUNS, STAPU_L1_TAPS } from '../clips/stapu-champion-l1';
import { STAPU_PHONE, STAPU_RIG, phoneView, type StapuRun, type StapuSide, type StapuTap } from '../clips/stapu-shared';
import {
  DEMO_ATTEMPTS_PER_LEG, DEMO_HOME_SETTLE_MS, DEMO_L1_BOX_DEPTH_LL, DEMO_L1_BOX_DISTANCE, DEMO_L1_BOX_HALF_LL,
  DEMO_L1_COURT_BOLD, DEMO_L1_SEQUENCE, DEMO_RELIGHT_MS, DEMO_STANDING, stapuCourt, type CourtBox, type StapuCourt,
} from '../props/stapu-court-props';
import { STAPU_CHAIR } from '../stapu-lane';
import { framingOf } from '../instruction-world';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { GAME, L1_BOX_DEPTH_LL, L1_COURT_BOLD } from '@/games/stapu-champion-l1/activity';
import {
  HOME_SETTLE_MS, L1_BOX_DISTANCE, L1_BOX_HALF_LL, L1_SEQUENCE, RELIGHT_MS, StapuTapMachine, fixedDistancePolicy,
  type TapEvent,
} from '@/lib/stapu/stapu-taps';
import { HOP_LIFT_LL, StapuSlipDetector, type SlipEvent } from '@/lib/stapu/stapu-slips';
import {
  IDX, LandmarkSmoother, SIDE_IDX, TAP_FLOOR_TOL, bodySizes, dist, footAtFloor, heightAboveLL, hipMidX, leftDirOf,
  otherSide, ownSideOf, signedGap, type LegSide, type Lm,
} from '@/lib/stapu/stapu-geometry';
import { loadBody, type BodyHarness } from './body-harness';
import type { JointId } from '../rig-map';

const STEP_MS = 50;
const DEG = 180 / Math.PI;
const cm = (m: number): string => (m * 100).toFixed(1);
const min = (xs: number[]): number => xs.reduce((a, b) => Math.min(a, b), Infinity);
const max = (xs: number[]): number => xs.reduce((a, b) => Math.max(a, b), -Infinity);
const range = (xs: number[], d = 1): string => `${min(xs).toFixed(d)}–${max(xs).toFixed(d)}`;
const freeOf = (s: StapuSide): StapuSide => (s === 'L' ? 'R' : 'L');

type Phase = 'stand' | 'shift' | 'lift' | 'stance' | 'settle' | 'lit' | 'reach' | 'touch' | 'return' | 'home' | 'down' | 'shiftBack';

/** Where clip time `t` is: the run and tap under way, and the phase. */
function phaseAt(t: number): { run: StapuRun | null; tap: StapuTap | null; phase: Phase } {
  for (const run of STAPU_L1_RUNS) {
    if (t < run.start || t > run.end) continue;
    if (t < run.shifted) return { run, tap: null, phase: 'shift' };
    if (t < run.lifted) return { run, tap: null, phase: 'lift' };
    if (t < run.settleFrom) return { run, tap: null, phase: 'stance' };
    if (t < run.settled) return { run, tap: null, phase: 'settle' };
    for (const tap of run.taps) {
      if (t >= tap.end) continue;
      if (t < tap.reach) return { run, tap, phase: 'lit' };
      if (t < tap.touch) return { run, tap, phase: 'reach' };
      if (t <= tap.leave) return { run, tap, phase: 'touch' };
      if (t < tap.home) return { run, tap, phase: 'return' };
      return { run, tap, phase: 'home' };
    }
    if (t < run.downFrom) return { run, tap: run.taps[run.taps.length - 1] ?? null, phase: 'home' };
    if (t < run.down) return { run, tap: null, phase: 'down' };
    return { run, tap: null, phase: 'shiftBack' };
  }
  return { run: null, tap: null, phase: 'stand' };
}

/** Phases on one leg: the free foot is off the floor or only resting its toes. */
const ONE_LEG: readonly Phase[] = ['lift', 'stance', 'settle', 'lit', 'reach', 'touch', 'return', 'home', 'down'];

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

/** Trunk skin as triangles, for the palm's contact gap and penetration. */
class Skin {
  private a: THREE.Vector3[] = []; private b: THREE.Vector3[] = []; private c: THREE.Vector3[] = []; private n: THREE.Vector3[] = [];
  private tris: [THREE.SkinnedMesh, number, number, number][] = [];
  private grid = new Map<string, number[]>();
  private readonly cell = 0.05;
  constructor(root: THREE.Object3D) {
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
      const si = m.geometry.getAttribute('skinIndex'); const sw = m.geometry.getAttribute('skinWeight');
      const dom = (i: number): string => { let best = 0; let bw = -1; for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } } return m.skeleton.bones[best].name; };
      const idx = m.geometry.getIndex();
      const count = idx ? idx.count : si.count;
      const trunk = /Bip01_(Pelvis|Spine|Spine1|Spine2)$/;
      for (let t = 0; t < count; t += 3) {
        const i0 = idx ? idx.getX(t) : t; const i1 = idx ? idx.getX(t + 1) : t + 1; const i2 = idx ? idx.getX(t + 2) : t + 2;
        if (trunk.test(dom(i0)) && trunk.test(dom(i1)) && trunk.test(dom(i2))) this.tris.push([m, i0, i1, i2]);
      }
    });
  }
  refresh(): void {
    this.grid.clear();
    this.tris.forEach(([m, i0, i1, i2], k) => {
      const A = m.getVertexPosition(i0, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      const B = m.getVertexPosition(i1, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      const C = m.getVertexPosition(i2, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      this.a[k] = A; this.b[k] = B; this.c[k] = C;
      this.n[k] = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
      const mn = A.clone().min(B).min(C); const mx = A.clone().max(B).max(C);
      for (let x = Math.floor(mn.x / this.cell); x <= Math.floor(mx.x / this.cell); x += 1)
        for (let y = Math.floor(mn.y / this.cell); y <= Math.floor(mx.y / this.cell); y += 1)
          for (let z = Math.floor(mn.z / this.cell); z <= Math.floor(mx.z / this.cell); z += 1) {
            const key = `${x},${y},${z}`; const l = this.grid.get(key); if (l) l.push(k); else this.grid.set(key, [k]);
          }
    });
  }
  /**
   * Signed distance to the outer skin (+ outside). Triangles facing in toward
   * the body's axis (the inner face of the clothing's waistband) are skipped.
   */
  signed(p: THREE.Vector3, axis: THREE.Vector3): number | null {
    const kx = Math.floor(p.x / this.cell); const ky = Math.floor(p.y / this.cell); const kz = Math.floor(p.z / this.cell);
    let best: { d: number; s: number } | null = null;
    const tri = new THREE.Triangle(); const q = new THREE.Vector3(); const seen = new Set<number>();
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      const l = this.grid.get(`${kx + dx},${ky + dy},${kz + dz}`); if (!l) continue;
      for (const k of l) {
        if (seen.has(k)) continue; seen.add(k);
        const cx = (this.a[k].x + this.b[k].x + this.c[k].x) / 3 - axis.x; const cz = (this.a[k].z + this.b[k].z + this.c[k].z) / 3 - axis.z;
        const rl = Math.hypot(cx, cz) || 1;
        if ((this.n[k].x * cx + this.n[k].z * cz) / rl < 0.1 && Math.abs(this.n[k].y) < 0.8) continue;
        tri.set(this.a[k], this.b[k], this.c[k]); tri.closestPointToPoint(p, q);
        const d = p.distanceTo(q);
        if (!best || d < best.d) best = { d, s: Math.sign(p.clone().sub(q).dot(this.n[k]) || 1) * d };
      }
    }
    return best ? best.s : null;
  }
}

interface FootState {
  ankle: THREE.Vector3;
  tip: THREE.Vector3;
  sole: number;   // lowest foot vertex
  toeLow: number; // lowest toe vertex
  heel: number;   // lowest heel-region vertex
}

interface Sample {
  t: number;
  phase: Phase;
  run: StapuRun | null;
  tap: StapuTap | null;
  foot: Record<StapuSide, FootState>;
  knee: Record<StapuSide, number>;        // interior, degrees
  kneeAhead: Record<StapuSide, number>;   // knee in front of the hip-ankle line, m (a forward knee)
  trunkFwd: number;
  trunkSide: number;
  headDeg: number;
  pelvisLevel: number;
  hipTowLL: number;                        // hip mid-point toward the free side from the standing ankle, LL (phone)
  com: { side: number; along: number } | null;
  wristDrift: number;                      // wrist relative to the pelvis, from the start
  palmGap: [number, number];               // min, max of the palm centre's gap over both hands
  handPen: number;                         // deepest hand/forearm point under the skin
  legLow: number;                          // free vs standing leg, both > 25 cm from the hips
  legUp: number;                           // the same, > 15 cm from the hips
  legWhere: string;
  front: boolean;                          // the free leg passes in front where it crosses the standing leg
  bodyGap: number;                         // free shin/foot vs trunk and arms
  chairGap: number;
  lowest: number;
}

describe('stapu-champion-l1 · one-leg toe-tap pose check (real rig, real solver, skinned mesh)', () => {
  let b: BodyHarness;
  const samples: Sample[] = [];
  const groups: Record<string, [THREE.SkinnedMesh, number][]> = {};
  const start = {} as {
    ankle: Record<StapuSide, THREE.Vector3>; tip: Record<StapuSide, THREE.Vector3>; head: THREE.Quaternion;
    wristRel: Record<StapuSide, THREE.Vector3>; heel: Record<StapuSide, THREE.Vector3>;
  };
  const heelIdx: Record<StapuSide, [THREE.SkinnedMesh, number][]> = { L: [], R: [] };
  const tipLocal: Record<StapuSide, THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  const palmLocal: Record<StapuSide, THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  let skin: Skin;
  let courts: Record<StapuSide, StapuCourt>;
  let LM0: Parameters<typeof stapuCourt>[0];

  const v = new THREE.Vector3();
  const vert = (m: THREE.SkinnedMesh, i: number, into = new THREE.Vector3()): THREE.Vector3 =>
    m.getVertexPosition(i, into).applyMatrix4(m.matrixWorld);
  const obj = (n: string): THREE.Object3D => b.root.getObjectByName(n)!;
  const bone = (n: string): THREE.Vector3 => obj(n).getWorldPosition(new THREE.Vector3());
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
  const tipOf = (s: StapuSide): THREE.Vector3 => obj(`Bip01_${s}_Toe0`).localToWorld(tipLocal[s].clone());
  const pelvisAt = (): THREE.Vector3 => b.at('pelvis');

  /** Whole-body centre of mass, Winter's segment fractions at segment mid-points. */
  const comNow = (): THREE.Vector3 => {
    const m = (a: string, c: string): THREE.Vector3 => bone(a).add(bone(c)).multiplyScalar(0.5);
    const parts: [number, THREE.Vector3][] = [[0.081, bone('Bip01_Head').add(new THREE.Vector3(0, 0.09, 0))], [0.497, m('Bip01_Pelvis', 'Bip01_Neck')]];
    for (const s of ['L', 'R'] as const) {
      parts.push([0.028, m(`Bip01_${s}_UpperArm`, `Bip01_${s}_Forearm`)], [0.016, m(`Bip01_${s}_Forearm`, `Bip01_${s}_Hand`)],
        [0.006, m(`Bip01_${s}_Hand`, `Bip01_${s}_Finger2`)], [0.1, m(`Bip01_${s}_Thigh`, `Bip01_${s}_Calf`)],
        [0.0465, m(`Bip01_${s}_Calf`, `Bip01_${s}_Foot`)], [0.0145, bone(`Bip01_${s}_Foot`).add(tipOf(s)).multiplyScalar(0.5)]);
    }
    const c = new THREE.Vector3(); let w = 0;
    for (const [k, p] of parts) { c.addScaledVector(p, k); w += k; }
    return c.divideScalar(w);
  };
  /** The COM's floor projection against the standing foot's long axis (heel to toe tip). */
  const comOff = (c: THREE.Vector3, s: StapuSide): { side: number; along: number } => {
    const heel = start.heel[s]; const toe = start.tip[s].clone().setY(0);
    const ax = toe.clone().sub(heel); const L = ax.length(); ax.normalize();
    const rel = c.clone().setY(0).sub(heel); const along = rel.dot(ax);
    return { side: rel.clone().sub(ax.clone().multiplyScalar(along)).length(), along: along / L };
  };

  /** The free leg passes in front of the standing leg wherever their x cross (bone polylines). */
  const inFront = (free: StapuSide): boolean => {
    const st = freeOf(free);
    const F = [b.at(`hip${free}` as JointId), b.at(`knee${free}` as JointId), b.at(`ankle${free}` as JointId)];
    const S = [b.at(`hip${st}` as JointId), b.at(`knee${st}` as JointId), b.at(`ankle${st}` as JointId)];
    const atY = (P: THREE.Vector3[], y: number): THREE.Vector3 | null => {
      for (let i = 0; i < 2; i += 1) { const p = P[i]; const q = P[i + 1]; if ((p.y - y) * (q.y - y) <= 0 && p.y !== q.y) return p.clone().lerp(q, (p.y - y) / (p.y - q.y)); }
      return null;
    };
    let prev: number | null = null;
    for (let i = 0; i <= 60; i += 1) {
      const y = F[2].y + (Math.min(F[0].y, S[0].y) - F[2].y) * (i / 60);
      const f = atY(F, y); const s = atY(S, y); if (!f || !s) continue;
      const dx = f.x - s.x;
      if (prev !== null && Math.sign(dx) !== Math.sign(prev) && f.z <= s.z) return false;
      prev = dx;
    }
    return true;
  };

  /** Distance from `p` to the chair's volume. */
  const C = STAPU_CHAIR;
  const chairBox = new THREE.Box3(
    new THREE.Vector3(C.x - C.halfWidth - 0.02, 0, C.z - C.depth - 0.02),
    new THREE.Vector3(C.x + C.halfWidth + 0.02, C.top, C.z + 0.02),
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
          if (new RegExp(`${s}_Toe`).test(n)) put(`toe${s}`, [m, i]);
          if (new RegExp(`${s}_(Hand|Finger)`).test(n)) put(`hand${s}`, [m, i]);
          if (new RegExp(`${s}_(Forearm|Hand|Finger)`).test(n)) put(`lowerArm${s}`, [m, i]);
        }
        if (!/_(Thigh|Calf|Foot|Toe)/.test(n)) put('upper', [m, i]);
      }
    }
    skin = new Skin(b.root);

    // At rest: the toe tip (front-most toe vertex, carried by the toe bone)
    // and the palm centre (mid-palm on the palm face, carried by the hand).
    b.root.updateMatrixWorld(true);
    for (const s of ['L', 'R'] as const) {
      let bz = -9; let tip = new THREE.Vector3();
      for (const p of pts(`toe${s}`)) if (p.z > bz) { bz = p.z; tip = p; }
      tipLocal[s] = obj(`Bip01_${s}_Toe0`).worldToLocal(tip.clone());
      const W0 = bone(`Bip01_${s}_Hand`);
      const f = bone(`Bip01_${s}_Finger2`).sub(W0).normalize();
      const r = bone(`Bip01_${s}_Finger1`).sub(bone(`Bip01_${s}_Finger4`)); r.sub(f.clone().multiplyScalar(r.dot(f))).normalize();
      const palm = s === 'L' ? f.clone().cross(r) : r.clone().cross(f);
      let bp = -9; let pc = W0.clone();
      for (const p of pts(`hand${s}`)) {
        const d = p.clone().sub(W0); const a = d.dot(f);
        if (a < 0.035 || a > 0.06 || Math.abs(d.dot(r)) > 0.012) continue;
        if (d.dot(palm) > bp) { bp = d.dot(palm); pc = p.clone(); }
      }
      palmLocal[s] = obj(`Bip01_${s}_Hand`).worldToLocal(pc.clone());
    }

    // The start pose: the reference for every drift, and the calibration.
    pose(0);
    start.ankle = { L: b.at('ankleL'), R: b.at('ankleR') };
    start.tip = { L: tipOf('L'), R: tipOf('R') };
    start.head = obj('Bip01_Head').getWorldQuaternion(new THREE.Quaternion());
    start.wristRel = { L: b.at('wristL').sub(pelvisAt()), R: b.at('wristR').sub(pelvisAt()) };
    start.heel = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    for (const s of ['L', 'R'] as const) {
      const foot = pts(`foot${s}`);
      start.heel[s] = foot.reduce((a, p) => (p.z < a.z ? p : a)).clone().setY(0);
      const ank = start.ankle[s];
      const fwd = start.tip[s].clone().sub(ank).setY(0).normalize();
      const list = groups[`foot${s}`];
      const along = list.map(([m, i]) => vert(m, i).sub(ank).dot(fwd));
      const lo = min(along);
      list.forEach((e, k) => { if (vert(e[0], e[1]).y <= 0.03 && along[k] < lo + 0.05) heelIdx[s].push(e); });
    }
    LM0 = {
      hipL: b.at('hipL'), kneeL: b.at('kneeL'), ankleL: b.at('ankleL'), hipR: b.at('hipR'), kneeR: b.at('kneeR'), ankleR: b.at('ankleR'),
    };
    courts = {
      R: stapuCourt(LM0, 'R'),
      L: stapuCourt(LM0, 'L'),
    };
    const LL2 = courts.R.LL2;
    const view = (p: THREE.Vector3): number => phoneView(p).x;
    const axis = new THREE.Vector3(0, 0, STAPU_RIG.hipZ - 0.02);

    for (let t = 0; t <= CLIP.durationMs; t += STEP_MS) {
      pose(t);
      const { run, tap, phase } = phaseAt(t);
      const foot = {} as Record<StapuSide, FootState>;
      const knee = {} as Record<StapuSide, number>;
      const kneeAhead = {} as Record<StapuSide, number>;
      for (const s of ['L', 'R'] as const) {
        const hip = b.at(`hip${s}` as JointId); const kn = b.at(`knee${s}` as JointId); const an = b.at(`ankle${s}` as JointId);
        foot[s] = { ankle: an, tip: tipOf(s), sole: lowOf(groups[`foot${s}`]), toeLow: lowOf(groups[`toe${s}`]), heel: lowOf(heelIdx[s]) };
        knee[s] = Math.acos(THREE.MathUtils.clamp(hip.clone().sub(kn).normalize().dot(an.clone().sub(kn).normalize()), -1, 1)) * DEG;
        const ha = an.clone().sub(hip); const hk = kn.clone().sub(hip);
        const perp = hk.clone().sub(ha.clone().multiplyScalar(hk.dot(ha) / ha.lengthSq()));
        kneeAhead[s] = perp.z;
      }
      const pelvis = pelvisAt(); const neck = b.at('neck');
      const trunk = neck.clone().sub(pelvis);
      const headQ = obj('Bip01_Head').getWorldQuaternion(new THREE.Quaternion());
      const standing = run && ONE_LEG.includes(phase) ? run.standing : null;
      const free = standing ? freeOf(standing) : null;

      // Hands: wrists against the pelvis; the palm centre against the skin.
      skin.refresh();
      let gapMin = Infinity; let gapMax = -Infinity; let pen = Infinity;
      for (const s of ['L', 'R'] as const) {
        const pc = obj(`Bip01_${s}_Hand`).localToWorld(palmLocal[s].clone());
        const g = skin.signed(pc, axis.clone().add(new THREE.Vector3(pelvis.x, 0, 0)));
        if (g !== null) { gapMin = Math.min(gapMin, g); gapMax = Math.max(gapMax, g); }
        for (const p of pts(`lowerArm${s}`, 2)) { const q = skin.signed(p, axis.clone().add(new THREE.Vector3(pelvis.x, 0, 0))); if (q !== null) pen = Math.min(pen, q); }
      }

      // Legs: the free leg against the standing leg (or both, on two feet).
      const mover = free ?? 'L';
      const still = freeOf(mover);
      const hM = b.at(`hip${mover}` as JointId); const hS = b.at(`hip${still}` as JointId);
      const legM = pts(`leg${mover}`, 2); const legS = pts(`leg${still}`, 2);
      const lowGrid = new Grid(0.06, legS.filter((p) => p.distanceTo(hS) > 0.25));
      const upGrid = new Grid(0.06, legS.filter((p) => p.distanceTo(hS) > 0.15));
      let legLow = 0.06; let legUp = 0.06; let legWhere = '';
      for (const p of legM) {
        const dh = p.distanceTo(hM);
        if (dh > 0.25) { const d = lowGrid.nearest(p); if (d < legLow) { legLow = d; legWhere = `${Math.round(t)} ms ${phase}, ${cm(p.y)} cm up`; } }
        if (dh > 0.15) legUp = Math.min(legUp, upGrid.nearest(p));
      }
      let bodyGap = 0.06;
      if (free) {
        const upperGrid = new Grid(0.06, pts('upper', 2));
        for (const p of pts(`shin${free}`, 2)) bodyGap = Math.min(bodyGap, upperGrid.nearest(p));
        for (const p of pts(`leg${free}`, 2).filter((q) => q.distanceTo(b.at(`hip${free}` as JointId)) > 0.25)) bodyGap = Math.min(bodyGap, upperGrid.nearest(p));
      }
      let chairGap = Infinity;
      for (const p of [...legM, ...legS, ...pts('upper', 3)]) chairGap = Math.min(chairGap, chairBox.distanceToPoint(p));
      let lowest = Infinity;
      for (const p of pts('all', 3)) lowest = Math.min(lowest, p.y);
      for (const j of ['pelvis', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as JointId[]) lowest = Math.min(lowest, b.at(j).y);

      const own = standing === 'L' ? -1 : 1;
      const hipMid = b.at('hipL').add(b.at('hipR')).multiplyScalar(0.5);
      samples.push({
        t, phase, run, tap, foot, knee, kneeAhead,
        trunkFwd: Math.atan2(trunk.z, trunk.y) * DEG,
        trunkSide: Math.atan2(trunk.x, trunk.y) * DEG,
        headDeg: 2 * Math.acos(Math.min(1, Math.abs(headQ.dot(start.head)))) * DEG,
        pelvisLevel: Math.abs(b.at('hipL').y - b.at('hipR').y),
        hipTowLL: standing ? ((view(hipMid) - view(foot[standing].ankle)) * own) / LL2 : NaN,
        com: standing ? comOff(comNow(), standing) : null,
        wristDrift: Math.max(b.at('wristL').sub(pelvis).distanceTo(start.wristRel.L), b.at('wristR').sub(pelvis).distanceTo(start.wristRel.R)),
        palmGap: [gapMin, gapMax],
        handPen: pen,
        legLow, legUp, legWhere,
        front: free && tap?.box === 'cross' && (phase === 'reach' || phase === 'touch' || phase === 'return') ? inFront(free) : true,
        bodyGap,
        chairGap,
        lowest,
      });
    }
  }, 1800000);

  /** Is a floor point inside a court box (her frame)? */
  const inBox = (p: THREE.Vector3, bx: CourtBox): boolean => Math.abs(p.x - bx.x) <= bx.halfW && Math.abs(p.z - bx.z) <= bx.halfD;
  /** The phone-view g of the free ankle, as `signedGap` takes it. */
  const gOf = (s: Sample, standing: StapuSide): number => {
    const own = standing === 'R' ? 1 : -1;
    return ((phoneView(s.foot[freeOf(standing)].ankle).x - phoneView(start.ankle[standing]).x) * own) / courts.R.LL2;
  };

  it('prints the pass/fail table and every row passes', () => {
    const drift = (fs: FootState, s: StapuSide): number => Math.max(fs.ankle.distanceTo(start.ankle[s]), fs.tip.distanceTo(start.tip[s]));
    // The standing foot: on one leg the standing foot; otherwise both.
    const planted = samples.flatMap((s) => {
      const one = s.run && ONE_LEG.includes(s.phase);
      return one ? [{ s, side: s.run!.standing }] : [{ s, side: 'L' as StapuSide }, { s, side: 'R' as StapuSide }];
    });
    const plantDrift = max(planted.map(({ s, side }) => drift(s.foot[side], side)));
    const plantSole = planted.map(({ s, side }) => s.foot[side].sole);
    const plantHeel = planted.map(({ s, side }) => s.foot[side].heel);

    // Taps: at each touch instant, the toes on the floor inside the drawn box; g in its band.
    const touchRows = STAPU_L1_TAPS.map((tap) => {
      const mid = samples.filter((s) => s.t >= tap.touch && s.t <= tap.leave);
      const court = courts[tap.standing];
      const fr = freeOf(tap.standing);
      return {
        tap,
        toe: max(mid.map((s) => s.foot[fr].toeLow)),
        toeMin: min(mid.map((s) => s.foot[fr].toeLow)),
        inside: mid.every((s) => inBox(s.foot[fr].tip, court[tap.box])),
        g: mid.length ? gOf(mid[Math.floor(mid.length / 2)], tap.standing) : NaN,
      };
    });
    // Touch time: toes within 1 cm of the floor inside the box, sampled every 10 ms.
    const touchMs = STAPU_L1_TAPS.map((tap) => {
      const fr = freeOf(tap.standing);
      let n = 0;
      for (let t = tap.reach; t <= tap.home; t += 10) {
        pose(t);
        if (lowOf(groups[`toe${fr}`]) <= 0.01 && inBox(tipOf(fr), courts[tap.standing][tap.box])) n += 10;
      }
      return n;
    });
    // Free foot clear: off the floor except at the box or resting at home.
    const clearRows = samples.filter((s) => s.run && s.tap && (s.phase === 'reach' || s.phase === 'return')).map((s) => {
      const fr = freeOf(s.run!.standing);
      const tip = s.foot[fr].tip;
      const atBox = inBox(tip, { ...courts[s.run!.standing][s.tap!.box], halfW: courts[s.run!.standing][s.tap!.box].halfW + 0.02, halfD: courts[s.run!.standing][s.tap!.box].halfD + 0.02 });
      const homeTip = start.tip[fr];
      const atHome = Math.hypot(tip.x - homeTip.x, tip.z - homeTip.z) < 0.06;
      return { s, sole: s.foot[fr].sole, exempt: atBox || atHome };
    });
    const clearSole = clearRows.filter((c) => !c.exempt).map((c) => c.sole);
    // The one-leg stance (card 2's hold): sole off the floor.
    const stance = samples.filter((s) => s.phase === 'stance').map((s) => s.foot[freeOf(s.run!.standing)].sole);

    const oneLeg = samples.filter((s) => s.run && ONE_LEG.includes(s.phase));
    const com = oneLeg.map((s) => s.com!);
    const legsByCard = STAPU_L1_CHAPTERS.map((_, c) => STAPU_L1_TAPS.filter((q) => q.card === c).map((q) => `${q.standing}${q.box[0]}`).join(' '));
    const expected = ['Rs Rc', '', 'Rs', 'Rc', 'Rs Rc', 'Rs Rc Rs Rc Ls Lc'];
    const copies: [string, unknown, unknown][] = [
      ['L1_BOX_DISTANCE', DEMO_L1_BOX_DISTANCE, L1_BOX_DISTANCE], ['L1_BOX_HALF_LL', DEMO_L1_BOX_HALF_LL, L1_BOX_HALF_LL],
      ['L1_BOX_DEPTH_LL', DEMO_L1_BOX_DEPTH_LL, L1_BOX_DEPTH_LL], ['L1_COURT_BOLD', DEMO_L1_COURT_BOLD, L1_COURT_BOLD],
      ['HOME_SETTLE_MS', DEMO_HOME_SETTLE_MS, HOME_SETTLE_MS], ['RELIGHT_MS', DEMO_RELIGHT_MS, RELIGHT_MS],
      ['ATTEMPTS_PER_LEG', DEMO_ATTEMPTS_PER_LEG, GAME.ATTEMPTS_PER_LEG],
      ['L1_SEQUENCE', DEMO_L1_SEQUENCE.join(','), L1_SEQUENCE.join(',')], ['STANDING', DEMO_STANDING.join(','), GAME.STANDING.join(',')],
    ];
    const standGap = min(samples.filter((s) => s.phase === 'stand').map((s) => s.legUp));
    const crossing = samples.filter((s) => s.tap?.box === 'cross' && (s.phase === 'reach' || s.phase === 'touch' || s.phase === 'return'));
    const homeRest = samples.filter((s) => s.phase === 'home' || s.phase === 'lit');
    const homeG = homeRest.map((s) => gOf(s, s.run!.standing));

    const rows: [string, boolean, string][] = [
      ['Standing foot', plantDrift <= 0.005 && min(plantSole) >= -0.005 && max(plantSole) <= 0.005 && max(plantHeel) <= 0.005,
        `ankle/toe drift ≤ ${cm(plantDrift)} cm (≤ 0.5); sole ${range(plantSole.map((y) => y * 100), 2)} cm (floor ± 0.5); heel ≤ ${cm(max(plantHeel))} cm`],
      ['Taps are real', touchRows.every((r) => r.toe <= 0.01 && r.toeMin >= -0.0005 && r.inside),
        `toes ${range(touchRows.map((r) => r.toeMin * 100), 2)} to ${range(touchRows.map((r) => r.toe * 100), 2)} cm off the floor through each touch (≤ 1); inside the drawn box: ${touchRows.filter((r) => r.inside).length}/${touchRows.length}`],
      ['Box distance', touchRows.every((r) => (r.tap.box === 'side' ? r.g >= 0.45 && r.g <= 0.55 : r.g >= -0.55 && r.g <= -0.45)),
        `side g ${range(touchRows.filter((r) => r.tap.box === 'side').map((r) => r.g), 3)}; cross g ${range(touchRows.filter((r) => r.tap.box === 'cross').map((r) => r.g), 3)} (phone view)`],
      ['Free foot clear', min(clearSole) >= 0.02 && min(stance) >= 0.05,
        `sole ≥ ${cm(min(clearSole))} cm between home and box (≥ 2); one-leg stance sole ≥ ${cm(min(stance))} cm (≥ 5)`],
      ['Home rest', min(homeG) >= 0.15 && max(homeG) <= 0.3 && max(homeRest.map((s) => s.foot[freeOf(s.run!.standing)].toeLow)) <= 0.01,
        `toes resting at g ${range(homeG, 3)} (0.15–0.30), ≤ ${cm(max(homeRest.map((s) => s.foot[freeOf(s.run!.standing)].toeLow)))} cm off the floor`],
      ['Nothing below floor', min(samples.map((s) => s.lowest)) >= -0.0005, `lowest vertex or bone ${cm(min(samples.map((s) => s.lowest)))} cm (floor = 0)`],
      // The rig's upper inner thighs stand about 1 cm apart; there they only must never touch.
      ['No collision', min(samples.map((s) => s.legLow)) >= 0.03 && min(samples.map((s) => s.legUp)) >= 0.008
        && min(samples.map((s) => s.bodyGap)) >= 0.03 && min(samples.map((s) => s.chairGap)) >= 0.03 && samples.every((s) => s.front),
        `legs ≥ ${cm(min(samples.map((s) => s.legLow)))} cm apart below the upper thighs (≥ 3; closest at ${samples.reduce((a, s) => (s.legLow < a.legLow ? s : a)).legWhere}); upper inner thighs ≥ ${cm(min(samples.map((s) => s.legUp)))} cm, never touching (${cm(standGap)} standing still, the rig's own; closest at ${samples.reduce((a, s) => (s.legUp < a.legUp ? s : a)).t} ms ${samples.reduce((a, s) => (s.legUp < a.legUp ? s : a)).phase}); `
        + `free leg ≥ ${cm(min(samples.map((s) => s.bodyGap)))} cm from trunk and arms; body ≥ ${cm(min(samples.map((s) => s.chairGap)))} cm from the chair; cross path in front of the standing leg: ${crossing.every((s) => s.front)}`],
      ['Hands', max(samples.map((s) => s.wristDrift)) <= 0.01 && min(samples.map((s) => s.palmGap[0])) >= -0.002 && max(samples.map((s) => s.palmGap[1])) <= 0.01
        && min(samples.map((s) => s.handPen)) >= -0.002,
        `wrists ≤ ${cm(max(samples.map((s) => s.wristDrift)))} cm from their spots on the hips (≤ 1); palm-to-skin gap ${range(samples.flatMap((s) => s.palmGap.map((g) => g * 100)), 2)} cm (≤ 1); deepest hand/forearm point ${cm(min(samples.map((s) => s.handPen)))} cm (no penetration, 0.2 tolerance)`],
      ['Trunk', max(samples.map((s) => Math.abs(s.trunkSide))) <= 3 && max(samples.map((s) => Math.abs(s.trunkFwd))) <= 5 && max(samples.map((s) => s.headDeg)) <= 2,
        `tilt ≤ ${max(samples.map((s) => Math.abs(s.trunkSide))).toFixed(2)}° sideways, ${max(samples.map((s) => Math.abs(s.trunkFwd))).toFixed(2)}° forward/back of the start; head turned ≤ ${max(samples.map((s) => s.headDeg)).toFixed(2)}°`],
      ['Pelvis level', max(samples.map((s) => s.pelvisLevel)) <= 0.02 && max(samples.filter((s) => s.phase === 'stand').map((s) => s.pelvisLevel)) <= 0.01,
        `hip-height difference ≤ ${cm(max(samples.map((s) => s.pelvisLevel)))} cm (two-foot start ${cm(max(samples.filter((s) => s.phase === 'stand').map((s) => s.pelvisLevel)))})`],
      ['No weight on the tap', max(oneLeg.map((s) => s.hipTowLL)) <= 0.08, `hip mid-point toward the free side ≤ ${max(oneLeg.map((s) => s.hipTowLL)).toFixed(3)} LL (≤ 0.08)`],
      ['Balance', max(com.map((c) => c.side)) <= 0.04 && min(com.map((c) => c.along)) >= 0 && max(com.map((c) => c.along)) <= 1,
        `centre of mass ≤ ${cm(max(com.map((c) => c.side)))} cm from the standing foot's long axis (≤ 4), ${range(com.map((c) => c.along), 2)} of the way from heel to toe`],
      ['Touch time', touchMs.every((ms) => ms >= 200 && ms <= 350), `toes in the box ${range(touchMs, 0)} ms (200–350)`],
      ['Order', legsByCard.every((l, i) => l === expected[i]), `taps by card: ${legsByCard.map((l) => l || '–').join(' | ')}`],
      ['Engine copies', copies.every(([, a, e]) => a === e), copies.map(([n, a]) => `${n} ${String(a)}`).join('; ')],
    ];

    console.log('\n=== Stapu Champion L1 · one-leg toe-tap pose check (50 ms, every chapter, bones + skinned mesh) ===');
    for (const [name, ok, detail] of rows) console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name.padEnd(22)} ${detail}`);
    // The Section 4 table, measured.
    const at = (t: number): Sample => samples.reduce((a, s) => (Math.abs(s.t - t) < Math.abs(a.t - t) ? s : a));
    const side0 = STAPU_L1_TAPS.find((q) => q.box === 'side')!;
    const cross0 = STAPU_L1_TAPS.find((q) => q.box === 'cross')!;
    const run1 = STAPU_L1_RUNS[1];
    const table: [string, Sample, StapuSide][] = [
      ['two-foot start', at(0), 'R'], ['one-leg stance', at((run1.lifted + run1.settleFrom) / 2), 'R'],
      ['side touch', at((side0.touch + side0.leave) / 2), 'R'], ['cross touch', at((cross0.touch + cross0.leave) / 2), 'R'],
      ['home rest', at((side0.home + side0.end) / 2), 'R'],
    ];
    console.log('--- Section 4, measured (standing right, free left) ---');
    for (const [label, s, st] of table) {
      const fr = freeOf(st);
      console.log(`${label.padEnd(15)} standing knee ${s.knee[st].toFixed(1)}°; free knee ${s.knee[fr].toFixed(1)}°; free sole ${cm(s.foot[fr].sole)} cm, toes ${cm(s.foot[fr].toeLow)} cm, g ${gOf(s, st).toFixed(3)}, toe tip ${(s.foot[fr].tip.z - start.tip[st].z) * 100 >= 0 ? '+' : ''}${cm(s.foot[fr].tip.z - start.tip[st].z)} cm ahead of the standing toes; `
        + `pelvis level ${cm(s.pelvisLevel)} cm; hip mid toward free ${Number.isNaN(s.hipTowLL) ? '—' : s.hipTowLL.toFixed(3)} LL; trunk ${s.trunkSide.toFixed(2)}°/${s.trunkFwd.toFixed(2)}°; `
        + `COM ${s.com ? `${cm(s.com.side)} cm off axis, ${s.com.along.toFixed(2)} heel→toe` : '—'}; standing knee ${cm(s.kneeAhead[st])} cm ahead of its hip-ankle line`);
    }
    console.log(`LL ${cm(courts.R.LL)} cm (phone ${courts.R.LL2.toFixed(4)}); side box centre (${cm(courts.R.side.x)}, ${cm(courts.R.side.z)}) cm ±${cm(courts.R.side.halfW)}×${cm(courts.R.side.halfD)}; cross box (${cm(courts.R.cross.x)}, ${cm(courts.R.cross.z)}) ±${cm(courts.R.cross.halfW)}×${cm(courts.R.cross.halfD)}`);
    console.log(`COM margin: worst ${cm(4 / 100 - max(com.map((c) => c.side)))} cm inside the 4 cm band`);
    console.log('======================================================================================================\n');

    for (const [name, ok, detail] of rows) expect(ok, `${name}: ${detail}`).toBe(true);
  });

  it('each card lasts long enough to play its chapter', () => {
    const deck = buildActivityDeck('stapu-champion-l1')!;
    expect(deck).toHaveLength(STAPU_L1_CHAPTERS.length);
    STAPU_L1_CHAPTERS.forEach((c, i) => {
      const real = (c.toMs - c.fromMs) / (c.rate ?? 1);
      expect(deck[i].ms ?? 0, `card ${i + 1}`).toBeGreaterThanOrEqual(real);
    });
  });

  // ── Section 10: detection, report only (the engine is not changed) ───────
  it('feeds every demo tap through the real tap machine and slip detector', () => {
    const ASPECT = 9 / 16;
    const FY = 0.5 / Math.tan((30 * Math.PI) / 180);
    /** A world point as a raw, unmirrored phone landmark. */
    const lmOf = (p: THREE.Vector3): Lm => {
      const q = phoneView(p);
      return { x: (0.5 * ASPECT + FY * q.x) / ASPECT, y: 0.5 + FY * q.y, z: 0, visibility: 1 };
    };
    const frameAt = (t: number): Lm[] => {
      pose(t);
      const f: Lm[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
      f[IDX.NOSE] = lmOf(bone('Bip01_MNose'));
      for (const s of ['L', 'R'] as const) {
        const side = SIDE_IDX[s === 'L' ? 'left' : 'right'];
        f[side.shoulder] = lmOf(bone(`Bip01_${s}_UpperArm`));
        f[side.wrist] = lmOf(bone(`Bip01_${s}_Hand`));
        f[side.hip] = lmOf(bone(`Bip01_${s}_Thigh`));
        f[side.knee] = lmOf(bone(`Bip01_${s}_Calf`));
        f[side.ankle] = lmOf(bone(`Bip01_${s}_Foot`));
        f[side.toe] = lmOf(tipOf(s));
      }
      return f;
    };
    // Calibration from the two-foot start, as `stapu-calibration.ts` takes it.
    const c0 = frameAt(0);
    const sz = bodySizes(c0, ASPECT);
    const cal = {
      LL: sz.LL, SW: sz.SW, HW: sz.HW, TR: sz.TR,
      ankleFloorY: (c0[IDX.L_ANKLE].y + c0[IDX.R_ANKLE].y) / 2,
      toeFloorY: (c0[IDX.L_TOE].y + c0[IDX.R_TOE].y) / 2,
      leftDir: leftDirOf(c0),
      wristBaseL: dist(c0[IDX.L_WRIST], c0[IDX.L_HIP], ASPECT) / sz.SW,
      wristBaseR: dist(c0[IDX.R_WRIST], c0[IDX.R_HIP], ASPECT) / sz.SW,
    };
    console.log('\n=== Stapu Champion L1 · demo taps through the real engine pieces (phone view, report only) ===');
    console.log(`phone: upright, ${STAPU_PHONE.distance} m in front, ${STAPU_PHONE.height} m up, 9:16, 60° vertical field; calibrated LL ${sz.LL.toFixed(4)} frame heights, SW ${sz.SW.toFixed(4)}; demo camera view yaw ${framingOf('stapu-lane-afternoon').viewYawDeg}°, tilt ${framingOf('stapu-lane-afternoon').tiltDeg}°`);

    const outcomes: { tap: StapuTap; outcome: string; peak: number | null; gTouch: number; slips: string[]; hip: number; wrist: number }[] = [];
    let slipCount = 0;
    for (let c = 0; c < STAPU_L1_CHAPTERS.length; c += 1) {
      const runs = STAPU_L1_RUNS.filter((r) => r.card === c && r.taps.length > 0);
      if (runs.length === 0) continue;
      const ch = STAPU_L1_CHAPTERS[c];
      const machine = new StapuTapMachine(fixedDistancePolicy(L1_BOX_DISTANCE), { boxHalf: L1_BOX_HALF_LL });
      const slips = new StapuSlipDetector();
      const smoother = new LandmarkSmoother();
      let runIdx = -1;
      let plantX = 0;
      let needPlant = true;
      let filed: StapuTap[] = [];
      let lastT = ch.fromMs;
      let hipMax = -Infinity; let wristMax = -Infinity; let touchG = NaN; let attemptSlips: string[] = [];
      for (let t = ch.fromMs; t <= ch.toMs; t += STEP_MS) {
        // Each run is a leg: start it when its weight shift begins.
        const next = runs[runIdx + 1];
        if (next && t >= next.start) {
          runIdx += 1;
          const first = DEMO_L1_SEQUENCE.indexOf(next.taps[0].box);
          machine.startLeg(next.standing === 'R' ? 'right' : 'left', L1_SEQUENCE.slice(first), t);
          slips.reset();
          needPlant = true;
          filed = [...next.taps];
        }
        if (runIdx < 0) { lastT = t; continue; }
        const standing: LegSide = runs[runIdx].standing === 'R' ? 'right' : 'left';
        const freeLeg = otherSide(standing);
        const lm = smoother.smooth(frameAt(t), t - lastT);
        lastT = t;
        const st = SIDE_IDX[standing];
        const fr = SIDE_IDX[freeLeg];
        const standA = lm[st.ankle];
        const freeA = lm[fr.ankle];
        if (needPlant) { plantX = standA.x; needPlant = false; }
        const own = ownSideOf(freeLeg, cal.leftDir);
        const g = signedGap(freeA.x, plantX, own, ASPECT, cal.LL);
        const floor = { ankleFloorY: cal.ankleFloorY, toeFloorY: cal.toeFloorY };
        const freeAtFloor = footAtFloor(lm[fr.toe], freeA, floor, cal.LL, TAP_FLOOR_TOL);
        const freeDown = footAtFloor(lm[fr.toe], freeA, floor, cal.LL);
        const standLiftLL = heightAboveLL(cal.ankleFloorY, standA.y, cal.LL);
        const box = machine.box;
        const freeHome = StapuTapMachine.isHome(g, freeAtFloor);
        const freeInBox = box !== null && (machine.lit || machine.inAttempt) && StapuTapMachine.inTouchZone(box, machine.distance, g, freeDown, L1_BOX_HALF_LL);
        const hipTow = ((hipMidX(lm) - standA.x) * ASPECT * own) / cal.LL;
        const wl = dist(lm[SIDE_IDX.left.wrist], lm[SIDE_IDX.left.hip], ASPECT) / cal.SW - cal.wristBaseL;
        const wr = dist(lm[SIDE_IDX.right.wrist], lm[SIDE_IDX.right.hip], ASPECT) / cal.SW - cal.wristBaseR;
        if (machine.inAttempt) { hipMax = Math.max(hipMax, hipTow); wristMax = Math.max(wristMax, wl, wr); }
        const sEv: readonly SlipEvent[] = slips.step({
          t, inAttempt: machine.inAttempt, freeAtFloor: freeDown, freeHome, freeInBox,
          freeXLL: (freeA.x * ASPECT) / cal.LL, freeYLL: freeA.y / cal.LL, g,
          hipTowardFreeLL: hipTow, standLiftLL, standShiftLL: (Math.abs(standA.x - plantX) * ASPECT) / cal.LL,
          wristExcessL: wl, wristExcessR: wr, msSinceTouch: machine.msSinceTouch(t),
        });
        for (const e of sEv) { if (e.kind === 'slip') { attemptSlips.push(e.slip); slipCount += 1; } else if (e.kind !== 'replant') attemptSlips.push(e.kind); }
        const tEv: readonly TapEvent[] = machine.step({ t, g, freeAtFloor, standLifted: standLiftLL > HOP_LIFT_LL, attemptSlipped: slips.slipped });
        for (const e of tEv) {
          if (e.kind === 'reach') { slips.beginAttempt(); hipMax = -Infinity; wristMax = -Infinity; attemptSlips = []; }
          if (e.kind === 'touch') touchG = e.g;
          if (e.kind === 'outcome') {
            const tap = filed.shift();
            if (tap) outcomes.push({ tap, outcome: e.outcome, peak: e.peakG, gTouch: touchG, slips: attemptSlips, hip: hipMax, wrist: wristMax });
            slips.beginAttempt();
            touchG = NaN;
          }
        }
      }
      for (const tap of filed) outcomes.push({ tap, outcome: 'NOT FILED', peak: null, gTouch: NaN, slips: [], hip: NaN, wrist: NaN });
    }
    for (const o of outcomes) {
      console.log(`card ${o.tap.card + 1} ${o.tap.standing === 'R' ? 'right' : 'left'} leg ${o.tap.box.padEnd(5)} @${o.tap.reach} ms: g at touch ${o.gTouch.toFixed(3)}, peak ${o.peak === null ? '—' : o.peak.toFixed(3)} → ${o.outcome.toUpperCase()}; `
        + `slips ${o.slips.length ? o.slips.join(',') : 'none'}; hip toward the free side ≤ ${o.hip.toFixed(3)} LL; wrist excess ≤ ${o.wrist.toFixed(3)} SW`);
    }
    console.log('====================================================================================================\n');
    expect(outcomes).toHaveLength(STAPU_L1_TAPS.length);
    expect(outcomes.every((o) => o.outcome === 'clean'), 'every demo tap is clean').toBe(true);
    expect(slipCount, 'no slip events').toBe(0);
    expect(max(outcomes.map((o) => o.wrist))).toBeLessThanOrEqual(0.1);
  });
});
