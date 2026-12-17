// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The one-leg hop "How it Works" pose check for Stapu Champion Level 3 —
 * DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts`.
 *
 * Samples the whole clip (every card's chapter) every 50 ms, and every 10 ms
 * from each push-off to the end of its landing (the flight's own keys), and
 * checks the REAL rig's bones AND its skinned mesh against the product
 * owner's steps: on one leg in the centre mark, hands on hips, the other foot
 * up; a real hop (gather, push-off, a free-fall flight, a soft landing) into
 * the lit box; two seconds still; the hop back; the free-side box then the
 * standing-side box; right leg first, then the left. Prints a pass/fail table
 * and asserts every row.
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, 3 m
 * in front of her, at hip height: `phoneView`), builds each `HopFrame`
 * exactly the way `src/games/stapu-champion-l3/activity.ts` builds it, and
 * feeds them through the REAL, unmodified `StapuHopMachine` (and its
 * `SteadyDetector`): every demo attempt must be filed clean, with no slip.
 *
 * Frame: harness world, which is her own frame. She faces +Z, her left is +X,
 * the floor is y = 0.
 */

import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('@/games/stapu-champion-l3/audio', () => ({
  cancelAllSpeech: vi.fn(), playCompleteChime: vi.fn(), sfxCheer: vi.fn(), sfxClean: vi.fn(), sfxScuff: vi.fn(),
  sfxSlide: vi.fn(), sfxSwitch: vi.fn(), sfxTok: vi.fn(), speak: vi.fn(),
}));

import {
  STAPU_CHAMPION_L3_CLIP as CLIP, STAPU_L3_ATTEMPTS, STAPU_L3_CHAPTERS, STAPU_L3_MS, STAPU_L3_SEGMENTS,
  type StapuHopTimes, type StapuL3Attempt, type StapuL3SegmentKind,
} from '../clips/stapu-champion-l3';
import { STAPU_HOP_D, STAPU_PHONE, phoneView, type StapuSide } from '../clips/stapu-shared';
import {
  DEMO_ATTEMPTS_PER_LEG, DEMO_HOP_BOX_LL, DEMO_HOP_CENTRE_HALF_LL, DEMO_HOP_ZONE_HALF_LL, DEMO_STANDING, stapuHopCourt,
  type StapuHopCourt,
} from '../props/stapu-court-props';
import { STAPU_DUSK_CHAIR } from '../stapu-lane';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { GAME } from '@/games/stapu-champion-l3/activity';
import { HOP_BACK_MS, HOP_READY_MS, StapuHopMachine, hopBoxFor, type HopEvent, type HopFrame } from '@/lib/stapu/stapu-hops';
import { HANDS_OFF_SW } from '@/lib/stapu/stapu-slips';
import {
  IDX, LandmarkSmoother, SIDE_IDX, bodySizes, dist, footAtFloor, heightAboveLL, hipMidX, leftDirOf, otherSide, ownSideOf,
  type LegSide, type Lm,
} from '@/lib/stapu/stapu-geometry';
import { loadBody, type BodyHarness } from './body-harness';
import type { JointId } from '../rig-map';

const STEP_MS = 50;
const FINE_MS = 10;
const G = 9.81;
const DEG = 180 / Math.PI;
const cm = (m: number): string => (m * 100).toFixed(1);
const min = (xs: number[]): number => xs.reduce((a, b) => Math.min(a, b), Infinity);
const max = (xs: number[]): number => xs.reduce((a, b) => Math.max(a, b), -Infinity);
const range = (xs: number[], d = 1): string => `${min(xs).toFixed(d)}–${max(xs).toFixed(d)}`;
const freeOf = (s: StapuSide): StapuSide => (s === 'L' ? 'R' : 'L');
const toFree = (s: StapuSide): number => (s === 'R' ? 1 : -1);

type Phase = StapuL3SegmentKind | 'gather' | 'push' | 'flight' | 'land';

/** Where clip time `t` is: the attempt and hop under way, the phase, and the hopping foot's spot. */
function phaseAt(t: number): { phase: Phase; standing: StapuSide; attempt: StapuL3Attempt | null; hop: StapuHopTimes | null; spot: number } {
  for (const a of STAPU_L3_ATTEMPTS) {
    for (const h of [a.hopIn, a.hopBack]) {
      if (t < h.gather || t >= h.settled) continue;
      const phase: Phase = t < h.push ? 'gather' : t < h.takeoff ? 'push' : t < h.touchdown ? 'flight' : 'land';
      return { phase, standing: a.standing, attempt: a, hop: h, spot: phase === 'land' ? h.toX : h.fromX };
    }
  }
  const seg = STAPU_L3_SEGMENTS.find((s) => t >= s.t0 && t < s.t1) ?? STAPU_L3_SEGMENTS[STAPU_L3_SEGMENTS.length - 1];
  const a = STAPU_L3_ATTEMPTS.find((x) => t >= x.lit && t < x.end) ?? null;
  const spot = a && t >= a.hopIn.settled && t < a.hopBack.gather ? a.hopIn.toX : 0;
  return { phase: t >= CLIP.durationMs - 300 ? 'twoFeet' : seg.kind, standing: seg.standing, attempt: a, hop: null, spot };
}

/** On one leg with the free foot held in its hop pose. */
const HOPPING: readonly Phase[] = ['stance', 'gather', 'push', 'flight', 'land'];
/** On two feet. */
const TWO_FEET: readonly Phase[] = ['start', 'shift', 'shiftBack', 'twoFeet'];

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

/** Trunk skin as triangles, for the palm's contact gap and penetration (as Level 1's check). */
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
  /** Signed distance to the outer skin (+ outside); inward-facing waistband triangles skipped. */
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
  sole: number;
  toeLow: number;
}

interface Sample {
  t: number;
  fine: boolean;
  phase: Phase;
  standing: StapuSide;
  attempt: StapuL3Attempt | null;
  hop: StapuHopTimes | null;
  spot: number;
  foot: Record<StapuSide, FootState>;
  knee: Record<StapuSide, number>;
  pelvis: THREE.Vector3;
  hipMid: THREE.Vector3;
  trunkFwd: number;
  trunkSide: number;
  pelvisLevel: number;
  comSide: number;
  wristDrift: number;
  palmGap: [number, number] | null;
  handPen: number | null;
  freeLegGap: number;
  chairGap: number;
  lowest: number;
}

describe('stapu-champion-l3 · one-leg hop pose check (real rig, real solver, skinned mesh)', () => {
  let b: BodyHarness;
  const samples: Sample[] = [];
  const groups: Record<string, [THREE.SkinnedMesh, number][]> = {};
  const start = {} as { ankle: Record<StapuSide, THREE.Vector3>; tip: Record<StapuSide, THREE.Vector3>; wristRel: Record<StapuSide, THREE.Vector3> };
  const tipLocal: Record<StapuSide, THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  const palmLocal: Record<StapuSide, THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  let skin: Skin;
  let courts: Record<StapuSide, StapuHopCourt>;

  const v = new THREE.Vector3();
  const vert = (m: THREE.SkinnedMesh, i: number, into = new THREE.Vector3()): THREE.Vector3 =>
    m.getVertexPosition(i, into).applyMatrix4(m.matrixWorld);
  const obj = (n: string): THREE.Object3D => b.root.getObjectByName(n)!;
  const bone = (n: string): THREE.Vector3 => obj(n).getWorldPosition(new THREE.Vector3());
  const pose = (t: number): void => {
    b.poseTo(CLIP, t);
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
  /** The COM's floor projection from the hopping foot's long axis (ankle to toe tip, where the foot is now). */
  const comSideOf = (c: THREE.Vector3, s: StapuSide): number => {
    const a = b.at(`ankle${s}` as JointId); const tp = tipOf(s);
    const ax = new THREE.Vector2(tp.x - a.x, tp.z - a.z).normalize();
    const rel = new THREE.Vector2(c.x - a.x, c.z - a.z);
    return Math.abs(rel.x * ax.y - rel.y * ax.x);
  };

  // The dusk lane's chair, straight behind her (`stapu-lane.ts`).
  const C = STAPU_DUSK_CHAIR;
  const chairBox = new THREE.Box3(
    new THREE.Vector3(C.x - C.halfWidth - 0.02, 0, C.z - C.depth - 0.02),
    new THREE.Vector3(C.x + C.halfWidth + 0.02, C.top, C.z + 0.02),
  );

  /** Sample times: every 50 ms, and every 10 ms from each push-off to the end of its landing. */
  const sampleTimes = (): { t: number; fine: boolean }[] => {
    const set = new Map<number, boolean>();
    for (let t = 0; t <= CLIP.durationMs; t += STEP_MS) set.set(t, false);
    for (const a of STAPU_L3_ATTEMPTS) for (const h of [a.hopIn, a.hopBack]) {
      for (let t = h.push; t <= h.settled; t += FINE_MS) if (!set.has(t)) set.set(t, true);
    }
    return Array.from(set.entries()).sort((x, y) => x[0] - y[0]).map(([t, fine]) => ({ t, fine }));
  };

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
      }
    }
    skin = new Skin(b.root);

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

    pose(0);
    start.ankle = { L: b.at('ankleL'), R: b.at('ankleR') };
    start.tip = { L: tipOf('L'), R: tipOf('R') };
    start.wristRel = { L: b.at('wristL').sub(b.at('pelvis')), R: b.at('wristR').sub(b.at('pelvis')) };
    const LM0 = { hipL: b.at('hipL'), kneeL: b.at('kneeL'), ankleL: b.at('ankleL'), hipR: b.at('hipR'), kneeR: b.at('kneeR'), ankleR: b.at('ankleR') };
    courts = { R: stapuHopCourt(LM0, 'R'), L: stapuHopCourt(LM0, 'L') };
    const axis = new THREE.Vector3(0, 0, 0.11939 - 0.02);

    for (const { t, fine } of sampleTimes()) {
      pose(t);
      const { phase, standing, attempt, hop, spot } = phaseAt(t);
      const foot = {} as Record<StapuSide, FootState>;
      const knee = {} as Record<StapuSide, number>;
      for (const s of ['L', 'R'] as const) {
        const hip = b.at(`hip${s}` as JointId); const kn = b.at(`knee${s}` as JointId); const an = b.at(`ankle${s}` as JointId);
        foot[s] = { ankle: an, tip: tipOf(s), sole: lowOf(groups[`foot${s}`]), toeLow: lowOf(groups[`toe${s}`]) };
        knee[s] = Math.acos(THREE.MathUtils.clamp(hip.clone().sub(kn).normalize().dot(an.clone().sub(kn).normalize()), -1, 1)) * DEG;
      }
      const pelvis = b.at('pelvis'); const neck = b.at('neck');
      const trunk = neck.clone().sub(pelvis);
      const hopping = HOPPING.includes(phase);

      // Hands (skipped on the 10 ms in-between samples: the arms never move relative to the pelvis).
      let palmGap: [number, number] | null = null; let handPen: number | null = null;
      if (!fine) {
        skin.refresh();
        let gapMin = Infinity; let gapMax = -Infinity; let pen = Infinity;
        for (const s of ['L', 'R'] as const) {
          const pc = obj(`Bip01_${s}_Hand`).localToWorld(palmLocal[s].clone());
          const g = skin.signed(pc, axis.clone().add(new THREE.Vector3(pelvis.x, 0, 0)));
          if (g !== null) { gapMin = Math.min(gapMin, g); gapMax = Math.max(gapMax, g); }
          for (const p of pts(`lowerArm${s}`, 2)) { const q = skin.signed(p, axis.clone().add(new THREE.Vector3(pelvis.x, 0, 0))); if (q !== null) pen = Math.min(pen, q); }
        }
        palmGap = [gapMin, gapMax]; handPen = pen;
      }

      // The free leg against the hopping leg.
      let freeLegGap = 0.06;
      if (hopping) {
        const grid = new Grid(0.06, pts(`leg${standing}`, 2).filter((p) => p.distanceTo(b.at(`hip${standing}` as JointId)) > 0.15));
        for (const p of pts(`shin${freeOf(standing)}`, 2)) freeLegGap = Math.min(freeLegGap, grid.nearest(p));
      }
      let chairGap = Infinity;
      for (const p of pts('all', 4)) chairGap = Math.min(chairGap, chairBox.distanceToPoint(p));
      let lowest = Infinity;
      for (const p of pts('all', 3)) lowest = Math.min(lowest, p.y);
      for (const j of ['pelvis', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as JointId[]) lowest = Math.min(lowest, b.at(j).y);

      samples.push({
        t, fine, phase, standing, attempt, hop, spot, foot, knee,
        pelvis, hipMid: b.at('hipL').add(b.at('hipR')).multiplyScalar(0.5),
        trunkFwd: Math.atan2(trunk.z, trunk.y) * DEG,
        trunkSide: Math.atan2(trunk.x, trunk.y) * DEG,
        pelvisLevel: Math.abs(b.at('hipL').y - b.at('hipR').y),
        comSide: hopping && phase !== 'flight' ? comSideOf(comNow(), standing) : NaN,
        wristDrift: Math.max(b.at('wristL').sub(pelvis).distanceTo(start.wristRel.L), b.at('wristR').sub(pelvis).distanceTo(start.wristRel.R)),
        palmGap, handPen, freeLegGap, chairGap, lowest,
      });
    }
  }, 1800000);

  /** Where the hopping foot stands at spot `spot` (fraction of height toward the free side). */
  const spotAnkle = (s: StapuSide, spot: number): THREE.Vector3 => start.ankle[s].clone().add(new THREE.Vector3(toFree(s) * spot * 1.7, 0, 0));
  const spotTip = (s: StapuSide, spot: number): THREE.Vector3 => start.tip[s].clone().add(new THREE.Vector3(toFree(s) * spot * 1.7, 0, 0));
  /** A point's court position in the phone's view: LL toward the free side from the centre mark. */
  const courtP = (p: THREE.Vector3, s: StapuSide): number => ((phoneView(p).x - phoneView(start.ankle[s]).x) * toFree(s)) / courts[s].LL2;
  const hops = STAPU_L3_ATTEMPTS.flatMap((a) => [{ a, h: a.hopIn, back: false }, { a, h: a.hopBack, back: true }]);
  const within = (h: StapuHopTimes, t0: number, t1: number): Sample[] => samples.filter((s) => s.hop === h && s.t >= t0 && s.t <= t1);

  it('prints the pass/fail table and every row passes', () => {
    // ── Planted foot: flat (ankle on its spot, sole on the floor) or on its toes (toe tip on its spot) ──
    const flatDrift: number[] = []; const flatSole: number[] = []; const toeDrift: number[] = []; const toeLow: number[] = [];
    for (const s of samples) {
      const st = s.standing;
      const contact = (side: StapuSide, spot: number): void => {
        const fs = s.foot[side];
        flatDrift.push(fs.ankle.distanceTo(spotAnkle(side, spot)));
        flatSole.push(fs.sole);
      };
      if (TWO_FEET.includes(s.phase)) { contact('L', 0); contact('R', 0); continue; }
      if (s.phase === 'flight') continue;
      const h = s.hop;
      const heelUp = h && ((s.phase === 'push' && s.t - h.push >= 24) || (s.phase === 'land' && s.t - h.touchdown < 80));
      if (heelUp) {
        const fs = s.foot[st]; const tp = spotTip(st, s.spot);
        toeDrift.push(Math.hypot(fs.tip.x - tp.x, fs.tip.z - tp.z));
        toeLow.push(fs.toeLow);
      } else contact(st, s.spot);
    }

    // ── Hops ──
    const hopRows = hops.map(({ a, h, back }) => {
      const st = a.standing;
      const fl = samples.filter((s) => s.hop === h && s.t >= h.takeoff && s.t <= h.touchdown);
      const apexSole = max(fl.filter((s) => s.phase === 'flight').map((s) => s.foot[st].sole));
      // Gravity: a parabola fitted to the pelvis height through the flight's keys.
      const ts = fl.map((s) => (s.t - h.takeoff) / 1000); const ys = fl.map((s) => s.pelvis.y);
      const n = ts.length; let s0 = 0; let s1 = 0; let s2 = 0; let s3 = 0; let s4 = 0; let y0 = 0; let y1 = 0; let y2 = 0;
      for (let i = 0; i < n; i += 1) { const x = ts[i]; s0 += 1; s1 += x; s2 += x * x; s3 += x ** 3; s4 += x ** 4; y0 += ys[i]; y1 += x * ys[i]; y2 += x * x * ys[i]; }
      const M = new THREE.Matrix3().set(s4, s3, s2, s3, s2, s1, s2, s1, s0).invert();
      const coef = new THREE.Vector3(y2, y1, y0).applyMatrix3(M);
      const accel = 2 * coef.x;
      const rise = max(ys) - ys[0];
      const tFormula = 2 * Math.sqrt((2 * rise) / G);
      const tFlight = (h.touchdown - h.takeoff) / 1000;
      // Sideways speed between consecutive keys.
      const vx: number[] = [];
      for (let i = 1; i < fl.length; i += 1) vx.push(Math.abs((fl[i].pelvis.x - fl[i - 1].pelvis.x) / ((fl[i].t - fl[i - 1].t) / 1000)));
      // Landing.
      const land = within(h, h.touchdown, h.settled);
      const deep = land.reduce((x, s) => (s.knee[st] < x.knee[st] ? s : x));
      const tdY = (samples.find((s) => s.hop === h && s.t === h.touchdown) ?? land[0]).pelvis.y;
      const rebound = max(land.filter((s) => s.t > h.touchdown).map((s) => s.pelvis.y)) - tdY;
      // The landed ankle against the box centre or the centre mark, in the phone's view.
      const settled = samples.find((s) => s.t >= h.settled && s.t <= h.settled + STEP_MS)!;
      const landP = courtP(settled.foot[st].ankle, st);
      const target = back ? 0 : courts[st].p[a.box];
      // Steady: the hip mid-point in the phone's view, from touchdown to the end of the hold (or of the stop).
      const holdEnd = back ? a.end : a.hopBack.gather;
      const hipTrack: { t: number; x: number }[] = [];
      for (let t = h.touchdown; t <= holdEnd; t += FINE_MS) { pose(t); const hm = b.at('hipL').add(b.at('hipR')).multiplyScalar(0.5); hipTrack.push({ t, x: courtP(hm, st) }); }
      let steadyAt: number | null = null;
      for (let i = 0; i < hipTrack.length && steadyAt === null; i += 1) {
        let ok = true;
        for (let j = i + 1; j < hipTrack.length; j += 1) {
          const sp = Math.abs(hipTrack[j].x - hipTrack[j - 1].x) / (FINE_MS / 1000);
          if (sp >= 0.1 || Math.abs(hipTrack[j].x - hipTrack[i].x) >= 0.02) { ok = false; break; }
        }
        if (ok) steadyAt = hipTrack[i].t;
      }
      return {
        a, h, back, apexSole, accel, rise, tFormula, tFlight, vx, deepKnee: deep.knee[st], deepMs: deep.t - h.touchdown, rebound,
        landP, target, steadyMs: steadyAt === null ? Infinity : steadyAt - h.touchdown,
      };
    });

    // ── Free foot up, on one leg ──
    const hoppingSamples = samples.filter((s) => HOPPING.includes(s.phase));
    const freeSole = hoppingSamples.map((s) => s.foot[freeOf(s.standing)].sole);
    const freeGap = hoppingSamples.map((s) => s.freeLegGap);

    // ── Balance: COM over the hopping foot ──
    const stillCom = hoppingSamples.filter((s) => s.phase === 'stance' || s.phase === 'gather' || (s.phase === 'land' && s.hop && s.t - s.hop.touchdown >= 250)).map((s) => s.comSide);
    const moveCom = hoppingSamples.filter((s) => s.phase === 'push' || (s.phase === 'land' && s.hop && s.t - s.hop.touchdown < 250)).map((s) => s.comSide);

    // ── Section 4 limits per phase ──
    const trunkLimit = (s: Sample): number => (s.phase === 'stance' || TWO_FEET.includes(s.phase) ? 3 : 5);
    const levelLimit = (s: Sample): number => (s.phase === 'land' ? 0.025 : 0.02);

    const coarse = samples.filter((s) => !s.fine);
    const holds = STAPU_L3_ATTEMPTS.map((a) => ({ inBox: a.hopBack.gather - a.hopIn.touchdown, centre: a.end - a.hopBack.settled, ready: a.lit - (STAPU_L3_SEGMENTS.filter((g) => g.t1 <= a.lit && g.kind !== 'stance').pop()?.t1 ?? 0) }));
    const byCard = STAPU_L3_CHAPTERS.map((_, c) => STAPU_L3_ATTEMPTS.filter((a) => a.card === c).map((a) => `${a.standing}${a.box}`).join(' '));
    const expectedOrder = ['Rfree', '', 'Rstand', '', 'Rfree', 'Rstand Lfree'];
    const orderOk = byCard.every((l, i) => l === expectedOrder[i])
      && (['R', 'L'] as const).every((s) => STAPU_L3_ATTEMPTS.filter((a) => a.standing === s).every((a, i) => a.box === hopBoxFor(i)));

    const rows: [string, boolean, string][] = [
      ['Planted foot', max(flatDrift) <= 0.005 && min(flatSole) >= -0.005 && max(flatSole) <= 0.005 && max(toeDrift) <= 0.005 && max(toeLow) <= 0.005 && min(toeLow) >= -0.005,
        `flat: ankle drift ≤ ${cm(max(flatDrift))} cm (≤ 0.5), sole ${range(flatSole.map((y) => y * 100), 2)} cm (floor ± 0.5); on the toes: tip drift ≤ ${cm(max(toeDrift))} cm, toes ${range(toeLow.map((y) => y * 100), 2)} cm`],
      ['Real hops', hopRows.every((r) => r.apexSole >= 0.06 && r.apexSole <= 0.12), `hopping sole at the apex ${range(hopRows.map((r) => r.apexSole * 100), 1)} cm (6–12)`],
      ['Gravity', hopRows.every((r) => Math.abs(r.accel + G) <= 0.1 * G && Math.abs(r.tFlight - r.tFormula) <= 0.1 * r.tFormula),
        `pelvis acceleration ${range(hopRows.map((r) => r.accel), 3)} m/s² (−9.81 ± 10%); rise ${range(hopRows.map((r) => r.rise * 100), 2)} cm; flight ${range(hopRows.map((r) => r.tFlight * 1000), 0)} ms vs 2√(2h/g) ${range(hopRows.map((r) => r.tFormula * 1000), 0)} ms (± 10%)`],
      ['Straight flight', hopRows.every((r) => max(r.vx) <= min(r.vx) * 1.05),
        `sideways speed ${hopRows.map((r) => `${min(r.vx).toFixed(3)}–${max(r.vx).toFixed(3)}`).join(', ')} m/s (each within 5%)`],
      ['Landing zone', hopRows.every((r) => Math.abs(r.landP - r.target) <= 0.06),
        `landed ankle ${range(hopRows.map((r) => r.landP - r.target), 4)} LL from the box centre or the centre mark (± 0.06)`],
      ['Soft landing', hopRows.every((r) => r.deepKnee >= 135 && r.deepKnee <= 155 && r.deepMs >= 150 && r.deepMs <= 300 && r.rebound <= 0.0005),
        `knee ${range(hopRows.map((r) => r.deepKnee), 1)}° at its deepest (135–155), ${range(hopRows.map((r) => r.deepMs), 0)} ms after touchdown (150–300); highest after touchdown ${cm(max(hopRows.map((r) => r.rebound)))} cm above it (no rebound)`],
      ['Steady', hopRows.every((r) => r.steadyMs <= 600),
        `hip mid-point speed < 0.1 LL/s and drift < 0.02 LL from ${range(hopRows.map((r) => r.steadyMs), 0)} ms after touchdown to the end of the hold (≤ 600)`],
      ['Hold length', holds.every((h) => h.inBox >= 2000 && h.centre >= 700 && h.ready >= 500),
        `in the box ${range(holds.map((h) => h.inBox), 0)} ms from touchdown (≥ 2000); still in the centre ${range(holds.map((h) => h.centre), 0)} ms after the landing back (≥ 700); still before each box lights ${range(holds.map((h) => h.ready), 0)} ms (≥ 500)`],
      ['Free foot up', min(freeSole) >= 0.08 && min(freeGap) >= 0.03,
        `free sole ≥ ${cm(min(freeSole))} cm above the floor (≥ 8); free shin and foot ≥ ${cm(min(freeGap))} cm from the hopping leg (≥ 3)`],
      ['Nothing below floor', min(samples.map((s) => s.lowest)) >= -0.0005, `lowest vertex or bone ${cm(min(samples.map((s) => s.lowest)))} cm (floor = 0)`],
      ['Hands', max(samples.map((s) => s.wristDrift)) <= 0.01 && min(coarse.map((s) => s.palmGap![0])) >= -0.002 && max(coarse.map((s) => s.palmGap![1])) <= 0.01
        && min(coarse.map((s) => s.handPen!)) >= -0.002,
        `wrists ≤ ${cm(max(samples.map((s) => s.wristDrift)))} cm from their spots on the hips (≤ 1); palm-to-skin gap ${range(coarse.flatMap((s) => s.palmGap!.map((g) => g * 100)), 2)} cm (≤ 1); deepest hand/forearm point ${cm(min(coarse.map((s) => s.handPen!)))} cm`],
      ['Trunk, pelvis', samples.every((s) => Math.abs(s.trunkSide) <= trunkLimit(s) && Math.abs(s.trunkFwd) <= trunkLimit(s) && s.pelvisLevel <= levelLimit(s)),
        `trunk tilt ≤ ${max(samples.map((s) => Math.abs(s.trunkSide))).toFixed(2)}° sideways, ${max(samples.map((s) => Math.abs(s.trunkFwd))).toFixed(2)}° forward; pelvis level ≤ ${cm(max(samples.map((s) => s.pelvisLevel)))} cm`],
      ['Balance', max(stillCom) <= 0.04 && max(moveCom) <= 0.06,
        `centre of mass ≤ ${cm(max(stillCom))} cm from the hopping foot's long axis when still or gathering (≤ 4); ≤ ${cm(max(moveCom))} cm through each push-off and the first 250 ms after touchdown (≤ 6)`],
      ['No collision', min(samples.map((s) => s.chairGap)) >= 0.03, `body ≥ ${cm(min(samples.map((s) => s.chairGap)))} cm from the chair`],
      ['Order', orderOk, `attempts by card: ${byCard.map((l) => l || '–').join(' | ')}`],
      ['Engine copies', DEMO_HOP_BOX_LL === 0.5 && DEMO_ATTEMPTS_PER_LEG === GAME.ATTEMPTS_PER_LEG && DEMO_STANDING.join(',') === GAME.STANDING.join(','),
        `HOP_BOX_LL ${DEMO_HOP_BOX_LL}, zone ±${DEMO_HOP_ZONE_HALF_LL}, centre ±${DEMO_HOP_CENTRE_HALF_LL}; ATTEMPTS_PER_LEG ${DEMO_ATTEMPTS_PER_LEG}; STANDING ${DEMO_STANDING.join(',')} (all asserted in the anatomy test)`],
    ];

    console.log('\n=== Stapu Champion L3 · one-leg hop pose check (50 ms, 10 ms through every hop, bones + skinned mesh) ===');
    for (const [name, ok, detail] of rows) console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name.padEnd(20)} ${detail}`);
    console.log('--- per hop ---');
    for (const r of hopRows) {
      console.log(`${r.a.standing} #${r.a.index + 1} ${r.back ? `back from ${r.a.box}` : `into ${r.a.box}`.padEnd(13)}: take-off ${r.h.takeoff} touchdown ${r.h.touchdown}; rise ${cm(r.rise)} cm, apex sole ${cm(r.apexSole)} cm, g ${r.accel.toFixed(2)}, flight ${(r.tFlight * 1000).toFixed(0)} ms (2√(2h/g) ${(r.tFormula * 1000).toFixed(0)}), sideways ${min(r.vx).toFixed(3)}–${max(r.vx).toFixed(3)} m/s; `
        + `deepest knee ${r.deepKnee.toFixed(1)}° at +${r.deepMs} ms; ankle ${(r.landP - r.target).toFixed(4)} LL off target; steady from +${r.steadyMs} ms`);
    }
    // The Section 4 table, measured on the first attempt.
    const a0 = STAPU_L3_ATTEMPTS[0]; const h0 = a0.hopIn;
    const at = (t: number): Sample => samples.reduce((x, s) => (Math.abs(s.t - t) < Math.abs(x.t - t) ? s : x));
    const apexT = samples.filter((s) => s.hop === h0 && s.phase === 'flight').reduce((x, s) => (s.pelvis.y > x.pelvis.y ? s : x)).t;
    const deepT = h0.touchdown + (hopRows[0].deepMs);
    const table: [string, number][] = [
      ['ready', a0.lit + 100], ['gather (deepest)', h0.push], ['toe-off', h0.takeoff], ['flight apex', apexT],
      ['landing (deepest)', deepT], ['hold', (h0.touchdown + a0.hopBack.gather) / 2], ['back in centre', a0.end - 100],
    ];
    console.log('--- Section 4, measured (attempt 1: right leg, free-side box) ---');
    for (const [label, t] of table) {
      const s = at(t); const st = s.standing; const fr = freeOf(st);
      console.log(`${label.padEnd(18)} t ${s.t}: hopping knee ${s.knee[st].toFixed(1)}°; hopping sole ${cm(s.foot[st].sole)} cm, toes ${cm(s.foot[st].toeLow)} cm; ankle at ${courtP(s.foot[st].ankle, st).toFixed(3)} LL; free knee ${s.knee[fr].toFixed(1)}°, free sole ${cm(s.foot[fr].sole)} cm; `
        + `pelvis level ${cm(s.pelvisLevel)} cm; trunk ${s.trunkSide.toFixed(2)}°/${s.trunkFwd.toFixed(2)}°; COM ${Number.isNaN(s.comSide) ? '— (in the air)' : `${cm(s.comSide)} cm off the foot axis`}`);
    }
    console.log(`court: LL ${cm(courts.R.LL)} cm (phone ${courts.R.LL2.toFixed(4)}); boxes ±${DEMO_HOP_BOX_LL} LL = ${cm(Math.abs(courts.R.boxes.free.x - courts.R.centre.x))} / ${cm(Math.abs(courts.R.boxes.stand.x - courts.R.centre.x))} cm of floor; hop distance ${cm(STAPU_HOP_D * 1.7)} cm`);
    console.log('======================================================================================================\n');

    for (const [name, ok, detail] of rows) expect(ok, `${name}: ${detail}`).toBe(true);
  });

  it('each card lasts long enough to play its chapter', () => {
    const deck = buildActivityDeck('stapu-champion-l3')!;
    expect(deck).toHaveLength(STAPU_L3_CHAPTERS.length);
    STAPU_L3_CHAPTERS.forEach((c, i) => {
      const real = (c.toMs - c.fromMs) / (c.rate ?? 1);
      expect(deck[i].ms ?? 0, `card ${i + 1}`).toBeGreaterThanOrEqual(real);
    });
  });

  // ── Section 10: detection, report only (the engine is not changed) ───────
  it('feeds every demo attempt through the real hop machine and its steady detector', () => {
    const ASPECT = 9 / 16;
    const FY = 0.5 / Math.tan((30 * Math.PI) / 180);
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
    const c0 = frameAt(0);
    const sz = bodySizes(c0, ASPECT);
    const cal = {
      LL: sz.LL, SW: sz.SW,
      ankleFloorY: (c0[IDX.L_ANKLE].y + c0[IDX.R_ANKLE].y) / 2,
      toeFloorY: (c0[IDX.L_TOE].y + c0[IDX.R_TOE].y) / 2,
      leftDir: leftDirOf(c0),
      wristBaseL: dist(c0[IDX.L_WRIST], c0[IDX.L_HIP], ASPECT) / sz.SW,
      wristBaseR: dist(c0[IDX.R_WRIST], c0[IDX.R_HIP], ASPECT) / sz.SW,
    };
    console.log('\n=== Stapu Champion L3 · demo hops through the real engine pieces (phone view, report only) ===');
    console.log(`phone: upright, ${STAPU_PHONE.distance} m in front, ${STAPU_PHONE.height} m up, 9:16, 60° vertical field; calibrated LL ${sz.LL.toFixed(4)} frame heights, SW ${sz.SW.toFixed(4)}; HOP_READY_MS ${HOP_READY_MS}, HOP_BACK_MS ${HOP_BACK_MS}; frames every 20 ms; card 2 (the set-up pause, ${STAPU_L3_CHAPTERS[1].fromMs}–${STAPU_L3_CHAPTERS[1].toMs} ms) holds the play clock`);

    interface Report {
      a: StapuL3Attempt; lit: number | null; takeoff: number | null; landed: number | null; landX: number | null; peakLift: number;
      steady: number | null; holdSteady: boolean | null; outcome: string; slips: string[]; freeLow: number; wrist: number;
    }
    const reports: Report[] = [];
    const legs = (['R', 'L'] as const).map((s) => ({
      s,
      startT: STAPU_L3_SEGMENTS.find((g) => g.kind === 'shift' && g.standing === s)!.t0,
      attempts: STAPU_L3_ATTEMPTS.filter((a) => a.standing === s),
    }));
    let slipCount = 0;
    const PAUSE = STAPU_L3_CHAPTERS[1];
    for (const leg of legs) {
      const machine = new StapuHopMachine({ attempts: DEMO_ATTEMPTS_PER_LEG });
      const smoother = new LandmarkSmoother();
      const standing: LegSide = leg.s === 'R' ? 'right' : 'left';
      const freeLeg = otherSide(standing);
      const own = ownSideOf(freeLeg, cal.leftDir);
      const toLL = (x: number): number => (x * ASPECT * own) / cal.LL;
      const st = SIDE_IDX[standing]; const fr = SIDE_IDX[freeLeg];
      const endT = leg.attempts[leg.attempts.length - 1].end;
      machine.startLeg();
      let lastT = leg.startT;
      let cur: Report | null = null;
      let idx = 0;
      let held = 0;
      for (let clipT = leg.startT; clipT <= endT; clipT += 20) {
        // Card 2 is the set-up pause between attempts, not play: the engine's play clock is held
        // through it, as the activity holds it through a rest card, and the machine re-arms after.
        if (clipT >= PAUSE.fromMs && clipT < PAUSE.toMs) continue;
        if (clipT >= PAUSE.toMs && held === 0 && leg.startT < PAUSE.fromMs) { held = PAUSE.toMs - PAUSE.fromMs; machine.rearm(); }
        const t = clipT - held;
        const lm = smoother.smooth(frameAt(clipT), t - lastT);
        lastT = t;
        const hopA = lm[st.ankle]; const freeA = lm[fr.ankle];
        const floor = { ankleFloorY: cal.ankleFloorY, toeFloorY: cal.toeFloorY };
        const wl = dist(lm[SIDE_IDX.left.wrist], lm[SIDE_IDX.left.hip], ASPECT) / cal.SW - cal.wristBaseL;
        const wr = dist(lm[SIDE_IDX.right.wrist], lm[SIDE_IDX.right.hip], ASPECT) / cal.SW - cal.wristBaseR;
        const frame: HopFrame = {
          t,
          hopX: toLL(hopA.x),
          hopLift: heightAboveLL(cal.ankleFloorY, hopA.y, cal.LL),
          hopAtFloor: footAtFloor(lm[st.toe], hopA, floor, cal.LL),
          freeAtFloor: footAtFloor(lm[fr.toe], freeA, floor, cal.LL),
          freeVis: 1,
          hipX: toLL(hipMidX(lm)),
          handsOnHips: wl < HANDS_OFF_SW && wr < HANDS_OFF_SW,
        };
        if (cur && machine.inAttempt) {
          cur.peakLift = Math.max(cur.peakLift, frame.hopLift);
          cur.wrist = Math.max(cur.wrist, wl, wr);
          pose(clipT);
          cur.freeLow = Math.min(cur.freeLow, lowOf(groups[`foot${freeOf(leg.s)}`]));
        }
        const ev: readonly HopEvent[] = machine.step(frame);
        for (const e of ev) {
          if (e.kind === 'lit') {
            cur = { a: leg.attempts[idx], lit: clipT, takeoff: null, landed: null, landX: null, peakLift: 0, steady: null, holdSteady: null, outcome: 'NOT FILED', slips: [], freeLow: Infinity, wrist: -Infinity };
          }
          if (!cur) continue;
          if (e.kind === 'takeoff') cur.takeoff = clipT;
          if (e.kind === 'landed') { cur.landed = (machine.t0 as number) + held; cur.landX = frame.hopX - (machine.centre as number); }
          if (e.kind === 'steady') cur.steady = e.settleMs;
          if (e.kind === 'holdEnd') cur.holdSteady = e.steady;
          if (e.kind === 'slip') { cur.slips.push(e.slip); slipCount += 1; }
          if (e.kind === 'outcome') {
            cur.outcome = e.outcome;
            reports.push(cur);
            cur = null;
            idx += 1;
          }
        }
        if (idx >= leg.attempts.length) break;
      }
      if (cur) reports.push(cur);
    }
    for (const r of reports) {
      const target = DEMO_HOP_BOX_LL * (r.a.box === 'free' ? 1 : -1);
      console.log(`card ${r.a.card + 1} ${r.a.standing === 'R' ? 'right' : 'left'} leg #${r.a.index + 1} ${r.a.box.padEnd(5)}: lit ${r.lit} (demo ${r.a.lit}), take-off ${r.takeoff} (demo toe-off ${r.a.hopIn.takeoff}), landed ${r.landed} (demo touchdown ${r.a.hopIn.touchdown}) `
        + `at ${r.landX === null ? '—' : (r.landX - target).toFixed(4)} LL from the box centre; peak ankle lift ${r.peakLift.toFixed(3)} LL; steady ${r.steady === null ? 'NEVER' : `+${r.steady} ms`}, hold ended steady ${String(r.holdSteady)} → ${r.outcome.toUpperCase()}; `
        + `slips ${r.slips.length ? r.slips.join(',') : 'none'}; free foot lowest ${cm(r.freeLow)} cm; wrist excess ≤ ${r.wrist.toFixed(3)} SW`);
    }
    console.log('====================================================================================================\n');
    expect(reports).toHaveLength(STAPU_L3_ATTEMPTS.length);
    expect(reports.every((r) => r.outcome === 'clean'), 'every demo attempt is clean').toBe(true);
    expect(reports.every((r) => r.lit !== null && r.takeoff !== null && r.lit < r.takeoff), 'each box lights before she takes off').toBe(true);
    expect(slipCount, 'no slip events').toBe(0);
    expect(max(reports.map((r) => r.wrist))).toBeLessThanOrEqual(0.1);
    expect(reports.every((r) => r.landX !== null && Math.abs(r.landX - DEMO_HOP_BOX_LL * (r.a.box === 'free' ? 1 : -1)) <= DEMO_HOP_ZONE_HALF_LL)).toBe(true);
    void STAPU_L3_MS;
  });
});
