// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The Reverse Crunch "How it Works" pose check for the Kabaddi Raiders of
 * Haryana — DEV-ONLY verification (a test file: never bundled, never
 * shipped), built on `__tests__/body-harness.ts`.
 *
 * Samples the clip every 50 ms across the whole timeline (the one-off setup
 * lift, then both looped reps) and checks the REAL rig's REAL bone world
 * positions against the product owner's reverse crunch: tabletop start, knees
 * toward the chest with the hips curling off the mat, feet never back on the
 * mat after the setup lift. Prints a pass/fail table and asserts every row.
 *
 * The 3D scene is one clip that loops behind every instruction card (the
 * cards do not drive it), so "every card" is this one timeline.
 *
 * Frame: harness world, the body supine along Z with the head toward −Z, the
 * mat at y = 0, +Y up. Angles are measured in the Y/Z (side-view) plane.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import { poseAt } from '../clip-player';
import {
  KABADDI_RAIDERS_HARYANA_CLIP as CLIP,
  KABADDI_REP_STARTS,
  KABADDI_TIMELINE as T,
} from '../clips/kabaddi-raiders-haryana';
import { framingOf } from '../instruction-world';
import {
  DEMO_RAID_POINTS_MAX,
  DEMO_STREAK_WINDOW,
  MARKER_RADIUS,
  markerPlacement,
} from '../props/kabaddi-raiders-haryana-props';
import { GAME, REACHABLE_RAID_POINTS } from '@/games/kabaddi-raiders-haryana/activity';
import { loadBody, STANDING_HEIGHT, type BodyHarness } from './body-harness';
import type { JointId } from '../rig-map';

const STEP_MS = 50;
const DEG = 180 / Math.PI;

const UPPER: readonly JointId[] = [
  'chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'wristL', 'wristR',
];

interface Sample {
  t: number;
  hipFlex: number;      // thigh vs pelvis, degrees
  thighElev: number;    // thigh angle above the feet-side horizontal
  pelvisRoll: number;   // measured posterior tilt, degrees
  pelvisLift: number;   // m, pelvis bone origin above its tabletop height
  knee: number;         // interior, degrees (left)
  kneeR: number;
  shinElev: number;     // degrees above horizontal, toward the feet side
  feetMin: number;      // m, lowest of both ankles and toes
  kneeY: number;
  ankleY: number;
  kneeHeadward: number; // m, hip z - knee z (positive = toward the head)
  kneeGap: number;
  ankleGap: number;
  lrDeg: number;        // worst left/right segment direction difference
  kneeToSternum: number;
  lowest: number;       // lowest mapped joint or toe
  upperDrift: number;
  kneeToMarker2D: number;
}

function phaseAt(t: number): 'setup' | 'rise' | 'top' | 'lower' | 'tabletop' {
  if (t < T.LOOP_FROM_MS) return 'setup';
  for (const s of KABADDI_REP_STARTS) {
    const u = t - s;
    if (u < 0 || u >= T.REP_MS) continue;
    if (u < T.RISE_MS) return 'rise';
    if (u < T.RISE_MS + T.HOLD_MS) return 'top';
    if (u < T.RISE_MS + T.HOLD_MS + T.LOWER_MS) return 'lower';
    return 'tabletop';
  }
  return 'tabletop';
}

describe('kabaddi-raiders-haryana · lifted-leg reverse crunch pose check (real rig, real solver)', () => {
  let b: BodyHarness;
  let samples: Sample[] = [];
  let thighLen = 0;
  let marker = new THREE.Vector3();
  let towardViewer = new THREE.Vector3();
  let sternumLocal = new THREE.Vector3();
  let restPelvisY = 0;
  const restUpper: Partial<Record<JointId, THREE.Vector3>> = {};
  let restPivotToHip = new THREE.Vector2();

  const toe = (s: 'L' | 'R'): THREE.Vector3 =>
    b.root.getObjectByName(`Bip01_${s}_Toe0`)!.getWorldPosition(new THREE.Vector3());
  const pivot = (): THREE.Vector3 =>
    b.root.getObjectByName('Bip01_Spine1')!.getWorldPosition(new THREE.Vector3());
  const elev = (from: THREE.Vector3, to: THREE.Vector3): number =>
    Math.atan2(to.y - from.y, to.z - from.z) * DEG;

  beforeAll(async () => {
    b = await loadBody();

    // The sternum: the most anterior skin vertex on the midline at the chest
    // bone's height, in the standing, unposed body (the chest never moves).
    // The bind pose IS that rest pose, so raw vertices are used.
    b.root.updateWorldMatrix(true, true);
    const chestY = b.at('chest').y;
    let best = -Infinity;
    b.root.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      const pos = mesh.geometry.getAttribute('position');
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        if (Math.abs(v.x) < 0.03 && Math.abs(v.y - chestY) < 0.03 && v.z > best) {
          best = v.z;
          sternumLocal = b.root.worldToLocal(v.clone());
        }
      }
    });

    // The reader's camera, in harness space: the world view yaw undone.
    const yaw = framingOf('kabaddi-pitch').viewYawDeg / DEG;
    towardViewer = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);

    b.poseTo(CLIP, T.LOOP_FROM_MS);
    restPelvisY = b.at('pelvis').y;
    thighLen = b.at('hipL').distanceTo(b.at('kneeL'));
    const pv = pivot();
    restPivotToHip = new THREE.Vector2(b.at('pelvis').z - pv.z, b.at('pelvis').y - pv.y);
    for (const j of UPPER) restUpper[j] = b.at(j).clone();

    b.poseTo(CLIP, KABADDI_REP_STARTS[0] + T.RISE_MS + T.HOLD_MS / 2);
    marker = markerPlacement(b.at('kneeL'), b.at('kneeR'), towardViewer, STANDING_HEIGHT);

    const viewPlane = (p: THREE.Vector3): THREE.Vector3 =>
      p.clone().addScaledVector(towardViewer, -p.dot(towardViewer));

    samples = [];
    for (let t = 0; t <= CLIP.durationMs; t += STEP_MS) {
      b.poseTo(CLIP, t);
      const hip = b.at('hipL');
      const knee = b.at('kneeL');
      const ankle = b.at('ankleL');
      const pv2 = pivot();
      const pelvisV = new THREE.Vector2(b.at('pelvis').z - pv2.z, b.at('pelvis').y - pv2.y);
      const pelvisRoll = (Math.atan2(pelvisV.y, pelvisV.x) - Math.atan2(restPivotToHip.y, restPivotToHip.x)) * DEG;
      const thighElev = elev(hip, knee);
      const interior = (h: THREE.Vector3, k: THREE.Vector3, a: THREE.Vector3): number =>
        Math.acos(THREE.MathUtils.clamp(h.clone().sub(k).normalize().dot(a.clone().sub(k).normalize()), -1, 1)) * DEG;
      const segDiff = (a0: THREE.Vector3, a1: THREE.Vector3, b0: THREE.Vector3, b1: THREE.Vector3): number => {
        const u = a1.clone().sub(a0).setX(0).normalize();
        const v = b1.clone().sub(b0).setX(0).normalize();
        return Math.acos(THREE.MathUtils.clamp(u.dot(v), -1, 1)) * DEG;
      };
      const sternum = b.root.localToWorld(sternumLocal.clone());
      const kneeMid = knee.clone().add(b.at('kneeR')).multiplyScalar(0.5);
      let lowest = Infinity;
      for (const j of ['pelvis', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR',
        'wristL', 'wristR', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as const) {
        lowest = Math.min(lowest, b.at(j).y);
      }
      lowest = Math.min(lowest, toe('L').y, toe('R').y);
      let upperDrift = 0;
      for (const j of UPPER) upperDrift = Math.max(upperDrift, b.at(j).distanceTo(restUpper[j]!));

      samples.push({
        t,
        hipFlex: thighElev - pelvisRoll,
        thighElev,
        pelvisRoll,
        pelvisLift: b.at('pelvis').y - restPelvisY,
        knee: interior(hip, knee, ankle),
        kneeR: interior(b.at('hipR'), b.at('kneeR'), b.at('ankleR')),
        shinElev: Math.atan2(ankle.y - knee.y, Math.abs(ankle.z - knee.z)) * DEG,
        feetMin: Math.min(ankle.y, b.at('ankleR').y, toe('L').y, toe('R').y),
        kneeY: knee.y,
        ankleY: ankle.y,
        kneeHeadward: hip.z - knee.z,
        kneeGap: Math.abs(knee.x - b.at('kneeR').x),
        ankleGap: Math.abs(ankle.x - b.at('ankleR').x),
        lrDeg: Math.max(
          segDiff(hip, knee, b.at('hipR'), b.at('kneeR')),
          segDiff(knee, ankle, b.at('kneeR'), b.at('ankleR')),
        ),
        kneeToSternum: Math.min(knee.distanceTo(sternum), b.at('kneeR').distanceTo(sternum)),
        lowest,
        upperDrift,
        kneeToMarker2D: viewPlane(kneeMid).distanceTo(viewPlane(marker)),
      });
    }
  });

  it('prints the pass/fail table and every row passes', () => {
    const at = (p: ReturnType<typeof phaseAt>) => samples.filter((s) => phaseAt(s.t) === p);
    const reps = samples.filter((s) => s.t >= T.SETUP_LIFT_END);
    const table = at('tabletop').concat(samples.filter((s) => s.t >= T.SETUP_LIFT_END && s.t < T.LOOP_FROM_MS));
    const top = at('top');
    const min = (xs: number[]) => Math.min(...xs);
    const max = (xs: number[]) => Math.max(...xs);
    const range = (xs: number[], d = 1) => `${min(xs).toFixed(d)}–${max(xs).toFixed(d)}`;
    const cm = (m: number) => (m * 100).toFixed(1);

    // Marker body clearance: the ring's tube against the leg and trunk
    // segments at the top pose, less a generous limb radius.
    b.poseTo(CLIP, KABADDI_REP_STARTS[0] + T.RISE_MS + T.HOLD_MS / 2);
    const ringR = MARKER_RADIUS * STANDING_HEIGHT;
    const basisU = new THREE.Vector3(0, 1, 0);
    const basisV = new THREE.Vector3().crossVectors(towardViewer, basisU).normalize();
    const segs: [JointId, JointId][] = [['hipL', 'kneeL'], ['kneeL', 'ankleL'], ['hipR', 'kneeR'], ['kneeR', 'ankleR'],
      ['pelvis', 'chest'], ['chest', 'neck']];
    let clearance = Infinity;
    const seg = new THREE.Line3();
    const closest = new THREE.Vector3();
    for (let i = 0; i < 64; i += 1) {
      const a = (i / 64) * Math.PI * 2;
      const p = marker.clone().addScaledVector(basisU, Math.cos(a) * ringR).addScaledVector(basisV, Math.sin(a) * ringR);
      for (const [j0, j1] of segs) {
        seg.set(b.at(j0), b.at(j1));
        seg.closestPointToPoint(p, true, closest);
        clearance = Math.min(clearance, closest.distanceTo(p));
      }
    }
    const LIMB_RADIUS = 0.08;
    const markerHeadward = b.at('hipL').z - marker.z;

    const rise = T.RISE_MS;
    const lower = T.LOWER_MS;

    const rows: [string, boolean, string][] = [
      ['Feet off the mat', min(reps.map((s) => s.feetMin)) >= 0.25,
        `lowest ankle/toe from ${T.SETUP_LIFT_END} ms on: ${cm(min(reps.map((s) => s.feetMin)))} cm (need ≥ 25)`],
      ['Tabletop',
        table.every((s) => s.hipFlex >= 85 && s.hipFlex <= 95 && s.knee >= 85 && s.knee <= 95 && Math.abs(s.pelvisLift) <= 0.01),
        `hip ${range(table.map((s) => s.hipFlex))}°, knee ${range(table.map((s) => s.knee))}°, pelvis ${range(table.map((s) => s.pelvisLift * 100))} cm`],
      ['Top',
        top.every((s) => s.hipFlex >= 115 && s.hipFlex <= 135 && s.knee >= 85 && s.knee <= 95 && s.pelvisLift >= 0.05 && s.pelvisLift <= 0.08),
        `hip ${range(top.map((s) => s.hipFlex))}°, knee ${range(top.map((s) => s.knee))}°, pelvis lift ${range(top.map((s) => s.pelvisLift * 100))} cm, roll ${range(top.map((s) => s.pelvisRoll))}°`],
      ['Knees toward chest', top.every((s) => s.kneeHeadward >= 0.6 * thighLen),
        `knee headward of hip ${range(top.map((s) => s.kneeHeadward * 100))} cm (need ≥ ${cm(0.6 * thighLen)})`],
      ['Shins up at top', top.every((s) => s.shinElev >= 45 && s.ankleY > s.kneeY),
        `shin ${range(top.map((s) => s.shinElev))}° above horizontal; ankle − knee ${range(top.map((s) => (s.ankleY - s.kneeY) * 100))} cm`],
      ['Upper body still', max(samples.map((s) => s.upperDrift)) < 0.005,
        `worst head/chest/shoulder/elbow/wrist drift ${cm(max(samples.map((s) => s.upperDrift)))} cm, whole clip`],
      ['Legs together',
        max(samples.map((s) => s.kneeGap)) < 0.03 && max(samples.map((s) => s.ankleGap)) < 0.03
          && max(samples.map((s) => s.lrDeg)) < 2 && max(samples.map((s) => Math.abs(s.knee - s.kneeR))) < 2,
        `knee gap ≤ ${cm(max(samples.map((s) => s.kneeGap)))} cm, ankle gap ≤ ${cm(max(samples.map((s) => s.ankleGap)))} cm, L/R ≤ ${max(samples.map((s) => Math.max(s.lrDeg, Math.abs(s.knee - s.kneeR)))).toFixed(2)}°`],
      ['No self-collision',
        min(samples.map((s) => s.kneeToSternum)) >= 0.12 && min(samples.map((s) => s.lowest)) >= -0.002,
        `knee to sternum ≥ ${cm(min(samples.map((s) => s.kneeToSternum)))} cm; lowest joint ${cm(min(samples.map((s) => s.lowest)))} cm`],
      ['Marker',
        max(top.map((s) => s.kneeToMarker2D)) <= 0.05 && clearance - LIMB_RADIUS > 0 && markerHeadward > 0.1,
        `knees ${range(top.map((s) => s.kneeToMarker2D * 100))} cm from ring centre (side view); ring tube ${cm(clearance)} cm from the nearest bone line (> ${cm(LIMB_RADIUS)} limb radius); ring ${cm(markerHeadward)} cm headward of the hips`],
      ['Pacing', lower > rise, `rise ${rise} ms, hold ${T.HOLD_MS} ms, lower ${lower} ms`],
    ];

    console.log('\n=== Kabaddi Raiders · lifted-leg Reverse Crunch pose check (50 ms, whole clip) ===');
    for (const [name, ok, detail] of rows) console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name.padEnd(20)} ${detail}`);
    const tab = samples.find((s) => s.t === T.LOOP_FROM_MS)!;
    const tp = samples.find((s) => s.t === CLIP.stillAtMs)!;
    console.log('--- pose numbers (left leg) ---');
    for (const [label, s] of [['tabletop', tab], ['top', tp]] as const) {
      console.log(`${label.padEnd(8)} hip flex ${s.hipFlex.toFixed(1)}°, thigh ${s.thighElev.toFixed(1)}° above feet-side horizontal, pelvis roll ${s.pelvisRoll.toFixed(1)}°, `
        + `knee ${s.knee.toFixed(1)}°, shin ${s.shinElev.toFixed(1)}°, knee headward ${cm(s.kneeHeadward)} cm, `
        + `feet ${cm(s.ankleY)} cm (knee ${cm(s.kneeY)} cm), pelvis lift ${cm(s.pelvisLift)} cm, knee-sternum ${cm(s.kneeToSternum)} cm`);
    }
    console.log(`thigh length ${cm(thighLen)} cm`);
    console.log('=================================================================================\n');

    for (const [name, ok, detail] of rows) expect(ok, `${name}: ${detail}`).toBe(true);
  });

  it('the setup lift starts with the feet on the mat and never dips below it', () => {
    const setup = samples.filter((s) => s.t <= T.SETUP_LIFT_START);
    expect(Math.min(...setup.map((s) => s.ankleY))).toBeLessThan(0.02);
    expect(Math.min(...samples.map((s) => s.lowest))).toBeGreaterThanOrEqual(-0.002);
  });

  it('the demo tally copies the engine\'s streak rule', () => {
    expect(DEMO_STREAK_WINDOW).toBe(GAME.STREAK_WINDOW);
    expect(DEMO_RAID_POINTS_MAX).toBe(REACHABLE_RAID_POINTS);
  });

  it('never returns the feet to the mat once the loop runs', () => {
    for (let t = T.LOOP_FROM_MS; t <= CLIP.durationMs; t += 10) {
      const hip = poseAt(CLIP, t).joints.hipL?.flex ?? 0;
      expect(hip, `hip flex at ${t} ms`).toBeGreaterThan(100);
    }
  });
});
