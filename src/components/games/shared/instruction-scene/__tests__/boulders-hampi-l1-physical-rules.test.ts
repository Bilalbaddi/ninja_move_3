// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The "How it Works" pose check for Boulders of Hampi Level 1 (The River
 * Bank) — DEV-ONLY verification (a test file: never bundled, never shipped),
 * built on `__tests__/body-harness.ts`.
 *
 * Samples the clip on the REAL rig and checks the brief's steps: standing on
 * one leg on the glowing boulder, hands on hips; the next boulder lights to
 * her side and she steps sideways onto it, landing on the other foot only,
 * one foot always on the ground; the hold, still, the free foot off the rock;
 * then back the other way, five landings on each leg. Physically: the
 * standing foot never moves, no foot goes below a rock's top or over the
 * water, every foot that stands is on a rock, the hands stay on the hips.
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, 3 m
 * in front of her, at hip height, centred where she stood for the camera
 * check) and feeds them through the REAL, unmodified camera check
 * (`evaluateGate`) and the REAL `HampiLandingMachine` the round runs, with the
 * rocks placed exactly as the round places them: every crossing must land on
 * the lit rock on the right leg, become steady (the rock turning gold) before
 * the demo shows it gold, and be filed clean with no slide.
 *
 * Frame: harness world, which is the clip's frame: the origin half-way
 * between the two rocks (`hampi-layout.ts`), her left +X, facing +Z, the rock
 * tops at y = 0.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import {
  BOULDERS_HAMPI_L1_CLIP as CLIP, HAMPI_L1_MOMENTS, HAMPI_L1_TIMELINE, type HampiCrossing,
} from '../clips/boulders-hampi-l1';
import { HAMPI_LAYOUT, hampiRockTop } from '../hampi-layout';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import {
  FULL_FRAME, IDX, SIDE_IDX, ankleSeen, bodySizes, dist, fitFirstBoulder, hipMidX, leftDirOf, liftAboveOther, shoulderMidX, toU,
  type Lm,
} from '@/lib/hampi/hampi-geometry';
import { evaluateGate } from '@/lib/hampi/hampi-calibration';
import { HampiLandingMachine, type LandEvent, type LandFrame } from '@/lib/hampi/hampi-landing';
import { LEVEL1_SCRIPT, ROUND } from '@/lib/hampi/hampi-round';
import { poseAt } from '../clip-player';
import { loadBody, type BodyHarness } from './body-harness';

const FRAME_MS = 33;
const ASPECT = 9 / 16;
/** The phone: upright, 3 m in front of her hips, at hip height, centred where she stood for the camera check. */
const PHONE = { x: HAMPI_LAYOUT.startX, z: 0.1194 + 3, y: 0.9, focal: 1.45 };

let body: BodyHarness;
const W = (n: string): THREE.Vector3 => body.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());

/** The phone's normalized image point of a world point (x right, y down), unmirrored as MediaPipe gives it. */
function view(p: THREE.Vector3): { x: number; y: number } {
  const d = PHONE.z - p.z;
  // Facing her, her left (+X) is on the phone's right.
  return { x: 0.5 + ((p.x - PHONE.x) / (PHONE.focal * d)) / ASPECT, y: 0.5 + (PHONE.y - p.y) / (PHONE.focal * d) };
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
  put(IDX.L_WRIST, 'Bip01_L_Hand');
  put(IDX.R_WRIST, 'Bip01_R_Hand');
  put(IDX.L_HIP, 'Bip01_L_Thigh');
  put(IDX.R_HIP, 'Bip01_R_Thigh');
  put(IDX.L_KNEE, 'Bip01_L_Calf');
  put(IDX.R_KNEE, 'Bip01_R_Calf');
  put(IDX.L_ANKLE, 'Bip01_L_Foot');
  put(IDX.R_ANKLE, 'Bip01_R_Foot');
  put(IDX.L_TOE, 'Bip01_L_Toe0');
  put(IDX.R_TOE, 'Bip01_R_Toe0');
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

beforeAll(async () => {
  body = await loadBody();
  body.poseTo(CLIP, 0);
  body.root.updateMatrixWorld(true);
  const meshes: THREE.SkinnedMesh[] = [];
  body.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
  const groups = new Map<THREE.Object3D, THREE.Vector3[]>();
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
      if (!/_(L|R)_(Foot|Toe0)$/.test(bone.name)) continue;
      const p = m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      if (!groups.has(bone)) groups.set(bone, []);
      groups.get(bone)!.push(bone.worldToLocal(p));
    }
  }
  for (const [bone, local] of Array.from(groups.entries())) FEET[/_L_/.test(bone.name) ? 'L' : 'R'].push({ bone, local });
}, 60000);

/**
 * The rock under a point, if any: inside its flat top, a rounded slab
 * (`hampiRockTop`: a squarish superellipse, its inner side reaching the crack 6 mm
 * either side of the middle).
 */
function onRock(p: THREE.Vector3): 'A' | 'B' | null {
  for (const [id, r] of [['A', HAMPI_LAYOUT.rockA], ['B', HAMPI_LAYOUT.rockB]] as const) {
    if (hampiRockTop(r, p.x, p.z) <= 1) return id;
  }
  // The hairline crack between two tops at the same height: a sole bridging it
  // stands on both (the camera check's right foot reaches it, 17 cm from the left).
  if (Math.abs(p.x) <= 0.006 && Math.abs(p.z - HAMPI_LAYOUT.rockA.z) < HAMPI_LAYOUT.rockA.hd * 0.9) return p.x >= 0 ? 'A' : 'B';
  return null;
}

describe('boulders-hampi-l1 · leap, land, be still', () => {
  it('the clip is played by the deck, one chapter per card', () => {
    const deck = buildActivityDeck('boulders-hampi-l1');
    const chapters = CLIP.chapters ?? [];
    expect(deck?.length).toBe(chapters.length);
    deck?.forEach((card, i) => {
      const ch = chapters[i];
      const spanMs = (ch.toMs - ch.fromMs) / (ch.rate ?? 1);
      expect(card.ms ?? 0, `card ${card.id} (${i}) shows its whole chapter`).toBeGreaterThanOrEqual(spanMs);
    });
    const ns = HAMPI_L1_TIMELINE.crossings.map((c) => c.n);
    expect(ns, 'the landings shown, in the round').toEqual([1, 2, 5, 6, 10]);
    // Landings alternate legs from the right: odd on B (the right leg), even on A (the left).
    for (const c of HAMPI_L1_TIMELINE.crossings) expect(c.to, `landing ${c.n}`).toBe(c.n % 2 === 1 ? 'B' : 'A');
    expect(LEVEL1_SCRIPT.perLeg * 2, 'ten landings in the round').toBe(10);
    expect(HAMPI_L1_MOMENTS.golds.map((g) => g.count)).toEqual(ns);
  });

  it('steps from rock to rock and holds still on one leg the way the activity reads it', () => {
    // ── The camera check: standing tall on the rock, hands on hips. ──
    const lm0 = landmarks(600);
    const gate = evaluateGate(lm0, ASPECT, FULL_FRAME);
    row('camera check: all five checks pass (evaluateGate)', gate.checks.map((c) => (c ? 'Y' : 'n')).join(''), gate.checks.every(Boolean));
    const sizes = bodySizes(lm0, ASPECT);
    const LL = sizes.LL;
    const SW = sizes.SW;
    const leftDir = leftDirOf(lm0);
    const wristBaseL = dist(lm0[SIDE_IDX.left.wrist], lm0[SIDE_IDX.left.hip], ASPECT) / SW;
    const wristBaseR = dist(lm0[SIDE_IDX.right.wrist], lm0[SIDE_IDX.right.hip], ASPECT) / SW;
    const ankleMidX = (lm0[IDX.L_ANKLE].x + lm0[IDX.R_ANKLE].x) / 2;
    const ankleFloorY = (lm0[IDX.L_ANKLE].y + lm0[IDX.R_ANKLE].y) / 2;
    const u = (x: number): number => toU(x, ASPECT, leftDir, LL);
    // The rock spacing as the phone sees it, against the layout's.
    const uA = u(view(new THREE.Vector3(HAMPI_LAYOUT.rockA.x, 0.0978, 0.1134)).x);
    const uB = u(view(new THREE.Vector3(HAMPI_LAYOUT.rockB.x, 0.0978, 0.1134)).x);
    row('the rocks stand 0.55 LL apart as the phone sees them (LL)', (uA - uB).toFixed(3), Math.abs(uA - uB - LEVEL1_SCRIPT.gapLL) < 0.01);

    // ── Physically, on the rig, over every chapter. ──
    let plantSlip = 0;
    let below = 9;
    let offRock = 0;
    let bothUp = 0;
    let handsOff = 0;
    const planted: Record<'L' | 'R', THREE.Vector3 | null> = { L: null, R: null };
    const ankleRest = 0.0978;
    for (const ch of CLIP.chapters ?? []) {
      planted.L = null;
      planted.R = null;
      for (let t = ch.fromMs; t <= ch.toMs; t += 20) {
        body.poseTo(CLIP, t);
        let down = 0;
        for (const s of ['L', 'R'] as const) {
          const pts = footPoints(s);
          const low = Math.min(...pts.map((p) => p.y));
          below = Math.min(below, low);
          if (low < 0.006) {
            down += 1;
            // Every point of a foot that touches is over a rock's top.
            for (const p of pts) if (p.y < 0.006 && !onRock(p)) offRock += 1;
          }
          // Planted: the foot flat on its rock (a heel only 0.2 degrees up lifts the ankle 0.5 mm).
          const a = W(`Bip01_${s}_Foot`);
          if (a.y < ankleRest + 0.0005) {
            if (planted[s]) plantSlip = Math.max(plantSlip, Math.hypot(a.x - planted[s]!.x, a.z - planted[s]!.z));
            else planted[s] = a.clone();
          } else {
            planted[s] = null;
          }
        }
        if (down === 0) bothUp += 1;
        const lm = landmarks(t);
        const ex = Math.max(
          dist(lm[IDX.L_WRIST], lm[IDX.L_HIP], ASPECT) / SW - wristBaseL,
          dist(lm[IDX.R_WRIST], lm[IDX.R_HIP], ASPECT) / SW - wristBaseR,
        );
        if (ex >= ROUND.HANDS_OFF_SW) handsOff += 1;
      }
    }
    row('a standing foot never moves on its rock (slip, mm)', (plantSlip * 1000).toFixed(2), plantSlip < 0.001);
    row('no foot goes into a rock (lowest skin point, mm)', (below * 1000).toFixed(1), below > -0.002);
    row('a foot that touches down is on a rock, never on the bank or the water (points off)', String(offRock), offRock === 0);
    row('one foot is always on the ground (frames with both up)', String(bothUp), bothUp === 0);
    row('the hands never leave the hips (frames off)', String(handsOff), handsOff === 0);

    // ── The step itself, sampled finely: the free foot clears its own rock, then lands on the new one. ──
    let swingClear = 9;
    let contactP = -1;
    let contactLow = 9;
    let ballSlide = 0;
    let ballAt: THREE.Vector3 | null = null;
    /** The solve puts the ball on the rock 55% of the way through the first half of the step. */
    const CONTACT = 0.55 / 2;
    let standKnee = 180;
    const knee = (s: 'L' | 'R'): number => {
      const h = W(`Bip01_${s}_Thigh`); const k = W(`Bip01_${s}_Calf`); const a = W(`Bip01_${s}_Foot`);
      return THREE.MathUtils.radToDeg(h.clone().sub(k).angleTo(a.clone().sub(k)));
    };
    const c1 = HAMPI_L1_TIMELINE.crossings[0];
    for (let i = 0; i <= 400; i += 1) {
      const p = i / 400;
      const t = c1.from + (c1.end - c1.from) * p;
      body.poseTo(CLIP, t);
      const r = footPoints('R');
      const low = Math.min(...r.map((q) => q.y));
      if (contactP < 0 && low < 0.0025) contactP = p;
      // Clear of its own rock, the crack and most of the new rock, until the ankle is within 8 cm of where it lands.
      if (Math.abs(W('Bip01_R_Foot').x - HAMPI_LAYOUT.rockB.x) > 0.08) swingClear = Math.min(swingClear, low);
      if (p >= CONTACT && p < 0.5) {
        contactLow = Math.min(contactLow, low);
        const b = W('Bip01_R_Toe0');
        if (!ballAt) ballAt = b.clone();
        ballSlide = Math.max(ballSlide, Math.hypot(b.x - ballAt.x, b.z - ballAt.z));
      }
      if (p < 0.5) standKnee = Math.min(standKnee, knee('L'));
    }
    row('the swinging foot stays clear until it reaches the new rock (lowest, cm)', cm(swingClear), swingClear > 0.003);
    row('the ball of the foot lands first, part-way through the step (share of the step)', contactP.toFixed(2), contactP > 0.2 && contactP < 0.35);
    row('from the contact the foot is on the rock, not in it (lowest, mm)', (contactLow * 1000).toFixed(1), contactLow > -0.002 && contactLow < 0.004);
    row('the ball does not slide as the heel lowers (mm)', (ballSlide * 1000).toFixed(2), ballSlide * 1000 < 1);
    row('the standing knee only softens (smallest angle, deg)', standKnee.toFixed(1), standKnee > 140);
    // The step back is the same step, mirrored.
    const c2 = HAMPI_L1_TIMELINE.crossings[1];
    const c10 = HAMPI_L1_TIMELINE.crossings[4];
    let same = 0;
    for (let i = 0; i <= 20; i += 1) {
      const d = ((c2.end - c2.from) * i) / 20;
      const a = poseAt(CLIP, c2.from + d);
      const b = poseAt(CLIP, c10.from + d);
      const ja = a.joints.kneeR?.flex ?? 0;
      const jb = b.joints.kneeR?.flex ?? 0;
      if (Math.abs(a.rootShift - b.rootShift) < 1e-9 && Math.abs(ja - jb) < 1e-9) same += 1;
    }
    row('the tenth step is the second step exactly (samples matched)', `${same}/21`, same === 21);

    // ── Through the real landing machine, chapter stretch by chapter stretch. ──
    // The rocks as the round places them: the first half a gap to her left of where she stood, then settled under her left foot.
    const firstU = u(ankleMidX) + LEVEL1_SCRIPT.gapLL / 2;
    const run = (t0: number, t1: number, expect: readonly HampiCrossing[]): { events: { t: number; e: LandEvent }[]; m: HampiLandingMachine } => {
      const m = new HampiLandingMachine({
        attempts: 10,
        gapLL: LEVEL1_SCRIPT.gapLL,
        firstU,
        holdMs: LEVEL1_SCRIPT.holdMs,
        holdMaxMs: LEVEL1_SCRIPT.holdMaxMs,
        mode: 'step',
        groundY: ankleFloorY / LL,
        fit: (want) => fitFirstBoulder(want, LEVEL1_SCRIPT.gapLL, ASPECT, leftDir, LL, FULL_FRAME),
      });
      void expect;
      const events: { t: number; e: LandEvent }[] = [];
      for (let t = t0; t <= t1; t += FRAME_MS) {
        const lm = landmarks(t);
        const ex = Math.max(
          dist(lm[IDX.L_WRIST], lm[IDX.L_HIP], ASPECT) / SW - wristBaseL,
          dist(lm[IDX.R_WRIST], lm[IDX.R_HIP], ASPECT) / SW - wristBaseR,
        );
        const f: LandFrame = {
          t,
          uL: u(lm[IDX.L_ANKLE].x),
          uR: u(lm[IDX.R_ANKLE].x),
          liftL: liftAboveOther(lm, 'left', LL),
          liftR: liftAboveOther(lm, 'right', LL),
          seenL: ankleSeen(lm, 'left'),
          seenR: ankleSeen(lm, 'right'),
          yL: lm[IDX.L_ANKLE].y / LL,
          yR: lm[IDX.R_ANKLE].y / LL,
          hipU: u(hipMidX(lm)),
          shoulderU: u(shoulderMidX(lm)),
          handsOnHips: ex < ROUND.HANDS_OFF_SW,
        };
        for (const e of m.step(f)) events.push({ t, e: { ...e } as LandEvent });
      }
      return { events, m };
    };

    const T = HAMPI_L1_TIMELINE;
    const [x1, x2, x5, x6] = T.crossings;
    const chapters = CLIP.chapters ?? [];
    const stretches = [
      { from: 0, to: x2.holdEnd + 1200, shown: [x1, x2] },
      { from: chapters[4].fromMs, to: x6.holdEnd + 200, shown: [x5, x6] },
    ];
    const lines: string[] = [];
    let landedOk = 0;
    let cleanOk = 0;
    let goldOk = 0;
    let slides = 0;
    let shown = 0;
    let placedAt = -1;
    const landedAfter: number[] = [];
    const goldAfter: number[] = [];
    for (const s of stretches) {
      const { events } = run(s.from, s.to, s.shown);
      const placed = events.find((x) => x.e.kind === 'placed');
      if (s.from === 0) placedAt = placed?.t ?? -1;
      slides += events.filter((x) => x.e.kind === 'slide').length;
      const landed = events.filter((x) => x.e.kind === 'landed');
      const steady = events.filter((x) => x.e.kind === 'steady');
      const outcomes = events.filter((x) => x.e.kind === 'outcome');
      s.shown.forEach((c, i) => {
        shown += 1;
        const l = landed[i];
        const st = steady[i];
        const o = outcomes[i];
        const legOk = l && l.e.kind === 'landed' && l.e.target === c.to && l.e.leg === (c.to === 'A' ? 'left' : 'right');
        if (legOk) landedOk += 1;
        if (o && o.e.kind === 'outcome' && o.e.outcome === 'clean' && o.e.slides.length === 0) cleanOk += 1;
        if (st && st.t <= c.gold + FRAME_MS) goldOk += 1;
        if (l) landedAfter.push(l.t - c.end);
        if (st) goldAfter.push(st.t - c.end);
        lines.push(`landing ${c.n} on ${c.to}: landed ${l ? l.t - c.end : '-'} ms after the step, steady ${st ? st.t - c.end : '-'} (shown gold ${c.gold - c.end}), ${o && o.e.kind === 'outcome' ? o.e.outcome : '-'}`);
      });
    }
    // eslint-disable-next-line no-console
    console.log(lines.join('\n'));
    row('the first rock settles under her left foot before the other lights (ms; the demo lights it at)', `${placedAt} / ${T.placed}`, placedAt > 0 && placedAt <= T.placed + FRAME_MS);
    row('every step lands on the lit rock, on the leg nearest it (landing machine)', `${landedOk}/${shown}`, landedOk === shown);
    row('the rock turns gold no later than the demo shows it (steady events in time)', `${goldOk}/${shown}`, goldOk === shown);
    row('every landing is filed clean', `${cleanOk}/${shown}`, cleanOk === shown);
    row('no slides', String(slides), slides === 0);
    row('landing / steady after the step ends (ms)', `${landedAfter.join(',')} / ${goldAfter.join(',')}`, true);

    // The ending: both feet down on rock A.
    body.poseTo(CLIP, CLIP.durationMs);
    const endDown = (['L', 'R'] as const).every((s) => Math.min(...footPoints(s).map((p) => p.y)) < 0.004);
    row('the end: both feet down on the rock', String(endDown), endDown);

    // eslint-disable-next-line no-console
    console.log(ROWS.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.rule}: ${r.got}`).join('\n'));
    for (const r of ROWS) expect(r.ok, `${r.rule}: ${r.got}`).toBe(true);
  }, 600000);
});
