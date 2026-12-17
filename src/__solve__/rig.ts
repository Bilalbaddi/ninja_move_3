// Throwaway solver helpers for the Stapu L2 scene. NOT shipped; deleted after solving.
import * as THREE from 'three';
import { applyPose } from '../components/games/shared/instruction-scene/pose-solver';
import { loadBody, type BodyHarness } from '../components/games/shared/instruction-scene/__tests__/body-harness';
import type { JointPose } from '../components/games/shared/instruction-scene/clip-types';
import type { JointId } from '../components/games/shared/instruction-scene/rig-map';
import {
  STAPU_ANKLE_FLAT, STAPU_ANKLE_TWIST, stapuHandsOnHips, type StapuSide,
} from '../components/games/shared/instruction-scene/clips/stapu-shared';

export type Pose = Partial<Record<JointId, JointPose>>;
export const DEG = 180 / Math.PI;

export interface Rest {
  H: Record<StapuSide, THREE.Vector3>; K: Record<StapuSide, THREE.Vector3>; A: Record<StapuSide, THREE.Vector3>;
  Lt: Record<StapuSide, number>; Ls: Record<StapuSide, number>;
  d0: Record<StapuSide, THREE.Vector3>; s0: Record<StapuSide, THREE.Vector3>;
}

export class Solver {
  b!: BodyHarness;
  rest!: Rest;
  async init(): Promise<void> {
    this.b = await loadBody();
    this.setPose({}, 0, 0);
    const at = (j: string) => this.b.at(j as JointId);
    const r = {} as Rest;
    r.H = { L: at('hipL'), R: at('hipR') }; r.K = { L: at('kneeL'), R: at('kneeR') }; r.A = { L: at('ankleL'), R: at('ankleR') };
    r.Lt = { L: r.K.L.distanceTo(r.H.L), R: r.K.R.distanceTo(r.H.R) };
    r.Ls = { L: r.A.L.distanceTo(r.K.L), R: r.A.R.distanceTo(r.K.R) };
    r.d0 = { L: r.K.L.clone().sub(r.H.L).normalize(), R: r.K.R.clone().sub(r.H.R).normalize() };
    r.s0 = { L: r.A.L.clone().sub(r.K.L).normalize(), R: r.A.R.clone().sub(r.K.R).normalize() };
    this.rest = r;
  }
  setPose(joints: Pose, drop: number, shift: number): void {
    applyPose(this.b.rig, joints);
    this.b.root.position.set(shift * 1.7, -drop * 1.7, 0);
    this.b.root.quaternion.identity();
    this.b.root.updateMatrixWorld(true);
  }
}

/** Kit angles [flex, abduct, twist] of an anatomical world rotation M for a joint. */
export function kitAngles(M: THREE.Matrix4, side: StapuSide, flexSign: number): [number, number, number] {
  const e = new THREE.Euler().setFromRotationMatrix(M, 'YXZ');
  const ls = side === 'R' ? -1 : 1;
  return [-e.x * DEG / flexSign, e.z * DEG / ls, e.y * DEG / ls];
}

/** The world rotation of kit angles (inverse of kitAngles). */
export function anat(p: [number, number, number], side: StapuSide, flexSign: number): THREE.Matrix4 {
  const ls = side === 'R' ? -1 : 1;
  const e = new THREE.Euler(-p[0] / DEG * flexSign, p[2] / DEG * ls, p[1] / DEG * ls, 'YXZ');
  return new THREE.Matrix4().makeRotationFromEuler(e);
}

/** A frame [d, n, d x n] as a rotation matrix. */
function frame(d: THREE.Vector3, n: THREE.Vector3): THREE.Matrix4 {
  const nn = n.clone().sub(d.clone().multiplyScalar(n.dot(d))).normalize();
  return new THREE.Matrix4().makeBasis(d, nn, d.clone().cross(nn));
}

/** The rotation taking rest (d0, n0) onto (d1, n1). */
export function mapFrame(d0: THREE.Vector3, n0: THREE.Vector3, d1: THREE.Vector3, n1: THREE.Vector3): THREE.Matrix4 {
  const F1 = frame(d1, n1);
  const F0 = frame(d0, n0);
  return F1.multiply(F0.clone().transpose());
}

export const Z = new THREE.Vector3(0, 0, 1);
/** Rest hinge normal: the rig's own rest leg plane (hip, knee, ankle). */
export let REST_MODE = 'x';
export function setRestMode(m: string): void { REST_MODE = m; }
export function REST_N(r: Rest, side: StapuSide): THREE.Vector3 {
  const u0 = r.A[side].clone().sub(r.H[side]).normalize();
  const k = r.K[side].clone().sub(r.H[side]);
  const p0 = k.sub(u0.clone().multiplyScalar(k.dot(u0))).normalize();
  if (REST_MODE === 'plane') return u0.clone().cross(p0).normalize();
  if (REST_MODE === 'uz') return u0.clone().cross(Z).normalize();
  return new THREE.Vector3(side === 'L' ? -1 : -1, 0, 0);
}

/**
 * Two-bone leg: hip H, ankle A, knee bending toward `f`. Rest hinge normal is
 * d0 x Z per bone, posed u x p. Returns [hip flex, abduct, twist, knee flex, abduct, twist] and the knee.
 */
export function legIK(r: Rest, side: StapuSide, H: THREE.Vector3, A: THREE.Vector3, f: THREE.Vector3): { row: number[]; K: THREE.Vector3; reach: number } {
  const Lt = r.Lt[side]; const Ls = r.Ls[side];
  const D = A.clone().sub(H); let dist = D.length();
  const reach = dist / (Lt + Ls);
  dist = Math.min(dist, (Lt + Ls) * 0.999999);
  const u = D.clone().normalize();
  const p = f.clone().sub(u.clone().multiplyScalar(f.dot(u))).normalize();
  const a = (Lt * Lt - Ls * Ls + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, Lt * Lt - a * a));
  const K = H.clone().addScaledVector(u, a).addScaledVector(p, h);
  const d1 = K.clone().sub(H).normalize();
  const s1 = A.clone().sub(K).normalize();
  const n1 = u.clone().cross(p).normalize();
  const n0 = REST_N(r, side);
  const nt0 = n0; const ns0 = n0;
  const Mt = mapFrame(r.d0[side], nt0, d1, n1);
  const Ms = mapFrame(r.s0[side], ns0, s1, n1);
  return { row: [...kitAngles(Mt, side, 1), ...kitAngles(Ms, side, -1)], K, reach };
}

export function legPose(side: StapuSide, r: readonly number[], ankleFlex = STAPU_ANKLE_FLAT): Pose {
  return {
    [`hip${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`knee${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`ankle${side}`]: { flex: ankleFlex, twist: STAPU_ANKLE_TWIST },
  } as Pose;
}

export { stapuHandsOnHips };

// ── The body model: start pose, foot blocks, COM, phone view ──────────────
import {
  STAPU_START_LEG as _SL, STAPU_START_DROP as _SD, STAPU_FLOOR_CLEAR as _FC, phoneView,
} from '../components/games/shared/instruction-scene/clips/stapu-shared';

export const other = (s: StapuSide): StapuSide => (s === 'L' ? 'R' : 'L');

export class Model {
  s!: Solver;
  start: Record<string, THREE.Vector3> = {};
  LL2 = 0; LL = 0;
  heel: Record<StapuSide, THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  tip: Record<StapuSide, THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  /** Foot and toe vertices in the Foot bone's local frame. */
  footLocal: Record<StapuSide, THREE.Vector3[]> = { L: [], R: [] };
  toeLocal: Record<StapuSide, THREE.Vector3[]> = { L: [], R: [] };
  tipLocal: Record<StapuSide, THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  async init(): Promise<void> {
    this.s = new Solver(); await this.s.init();
    const b = this.s.b;
    const meshes: THREE.SkinnedMesh[] = [];
    b.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
    // Rest pose vertex groups.
    this.s.setPose({}, 0, 0);
    const foots: Record<StapuSide, THREE.Vector3[]> = { L: [], R: [] };
    const toes: Record<StapuSide, THREE.Vector3[]> = { L: [], R: [] };
    for (const m of meshes) {
      const si = m.geometry.getAttribute('skinIndex'); const sw = m.geometry.getAttribute('skinWeight');
      for (let i = 0; i < si.count; i += 1) {
        let best = 0; let bw = -1;
        for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
        const n = m.skeleton.bones[best].name;
        for (const sd of ['L', 'R'] as const) {
          if (new RegExp(`${sd}_(Foot|Toe)`).test(n)) foots[sd].push(m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld));
          if (new RegExp(`${sd}_Toe`).test(n)) toes[sd].push(m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld));
        }
      }
    }
    for (const sd of ['L', 'R'] as const) {
      const foot = b.root.getObjectByName(`Bip01_${sd}_Foot`)!;
      const toe0 = b.root.getObjectByName(`Bip01_${sd}_Toe0`)!;
      this.footLocal[sd] = foots[sd].map((p) => foot.worldToLocal(p.clone()));
      this.toeLocal[sd] = toes[sd].map((p) => foot.worldToLocal(p.clone()));
      let bz = -9; let t = new THREE.Vector3();
      for (const p of toes[sd]) if (p.z > bz) { bz = p.z; t = p; }
      this.tipLocal[sd] = toe0.worldToLocal(t.clone());
    }
    // The start pose.
    const start = { ...legPose('L', _SL), ...legPose('R', _SL), ...stapuHandsOnHips() };
    this.s.setPose(start, _SD - _FC, 0);
    for (const j of ['hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR', 'pelvis']) this.start[j] = b.at(j as JointId);
    const d2 = (a: THREE.Vector3, c: THREE.Vector3): number => { const p = phoneView(a); const q = phoneView(c); return Math.hypot(p.x - q.x, p.y - q.y); };
    const st = this.start;
    this.LL2 = (d2(st.hipL, st.kneeL) + d2(st.kneeL, st.ankleL) + d2(st.hipR, st.kneeR) + d2(st.kneeR, st.ankleR)) / 2;
    this.LL = (st.hipL.distanceTo(st.kneeL) + st.kneeL.distanceTo(st.ankleL) + st.hipR.distanceTo(st.kneeR) + st.kneeR.distanceTo(st.ankleR)) / 2;
    for (const sd of ['L', 'R'] as const) {
      this.tip[sd] = this.tipOf(sd);
      const pts = this.footPts(sd);
      this.heel[sd] = pts.reduce((a, p) => (p.z < a.z ? p : a)).clone().setY(0);
    }
  }
  bone(n: string): THREE.Vector3 { return this.s.b.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3()); }
  tipOf(sd: StapuSide): THREE.Vector3 { return this.s.b.root.getObjectByName(`Bip01_${sd}_Toe0`)!.localToWorld(this.tipLocal[sd].clone()); }
  footPts(sd: StapuSide): THREE.Vector3[] { const f = this.s.b.root.getObjectByName(`Bip01_${sd}_Foot`)!; f.updateMatrixWorld(); return this.footLocal[sd].map((p) => p.clone().applyMatrix4(f.matrixWorld)); }
  toeLow(sd: StapuSide): number { const f = this.s.b.root.getObjectByName(`Bip01_${sd}_Foot`)!; let y = Infinity; for (const p of this.toeLocal[sd]) { const q = p.clone().applyMatrix4(f.matrixWorld); if (q.y < y) y = q.y; } return y; }
  soleLow(sd: StapuSide): number { let y = Infinity; for (const p of this.footPts(sd)) if (p.y < y) y = p.y; return y; }
  /** Winter COM, as the L1 test. */
  com(): THREE.Vector3 {
    const bone = (n: string) => this.bone(n);
    const m = (a: string, c: string): THREE.Vector3 => bone(a).add(bone(c)).multiplyScalar(0.5);
    const parts: [number, THREE.Vector3][] = [[0.081, bone('Bip01_Head').add(new THREE.Vector3(0, 0.09, 0))], [0.497, m('Bip01_Pelvis', 'Bip01_Neck')]];
    for (const s of ['L', 'R'] as const) {
      parts.push([0.028, m(`Bip01_${s}_UpperArm`, `Bip01_${s}_Forearm`)], [0.016, m(`Bip01_${s}_Forearm`, `Bip01_${s}_Hand`)],
        [0.006, m(`Bip01_${s}_Hand`, `Bip01_${s}_Finger2`)], [0.1, m(`Bip01_${s}_Thigh`, `Bip01_${s}_Calf`)],
        [0.0465, m(`Bip01_${s}_Calf`, `Bip01_${s}_Foot`)], [0.0145, bone(`Bip01_${s}_Foot`).add(this.tipOf(s)).multiplyScalar(0.5)]);
    }
    const c = new THREE.Vector3(); let w = 0;
    for (const [k, p] of parts) { c.addScaledVector(p, k); w += k; }
    return c.divideScalar(w);
  }
  comOff(c: THREE.Vector3, s: StapuSide): { side: number; along: number } {
    const heel = this.heel[s]; const toe = this.tip[s].clone().setY(0);
    const ax = toe.clone().sub(heel); const L = ax.length(); ax.normalize();
    const rel = c.clone().setY(0).sub(heel); const along = rel.dot(ax);
    return { side: rel.clone().sub(ax.clone().multiplyScalar(along)).length(), along: along / L };
  }
  /** g of a free ankle, standing `st`, phone view. */
  g(freeAnkle: THREE.Vector3, st: StapuSide): number {
    const own = st === 'R' ? 1 : -1;
    return ((phoneView(freeAnkle).x - phoneView(this.start[`ankle${st}`]).x) * own) / this.LL2;
  }
  /** x at depth z giving g (inverse of g). */
  xForG(g: number, z: number, st: StapuSide): number {
    const own = st === 'R' ? 1 : -1;
    const sx = phoneView(this.start[`ankle${st}`]).x + (g * this.LL2) * own;
    return sx * (0.11939 + 3 - z);
  }
}
