// @vitest-environment node
import { it, expect } from 'vitest';
import * as THREE from 'three';
import { loadBody } from '../components/games/shared/instruction-scene/__tests__/body-harness';
import { poseAt } from '../components/games/shared/instruction-scene/clip-player';
import { applyPose } from '../components/games/shared/instruction-scene/pose-solver';
import { ADULT_FEMALE } from '../components/games/shared/instruction-scene/rig-map';
import * as NOW_PROPS from '../components/games/shared/instruction-scene/props/stapu-court-props';
import * as NOW_LANE from '../components/games/shared/instruction-scene/stapu-lane';
import * as NOW_CLIP from '../components/games/shared/instruction-scene/clips/stapu-champion-l1';
// The kit as it stood before Level 2 (a copy taken at the start of this work).
import * as OLD_PROPS from '../../../../../BILALB~1/AppData/Local/Temp/claude/c--Users-BILAL-BUDDI-OneDrive-Documents-Kriya-ninja-move-2-Kriya-ninja-move/7f8670ce-9873-4d54-a1b0-61c22db97052/scratchpad/snap/instruction-scene/props/stapu-court-props';
import * as OLD_LANE from '../../../../../BILALB~1/AppData/Local/Temp/claude/c--Users-BILAL-BUDDI-OneDrive-Documents-Kriya-ninja-move-2-Kriya-ninja-move/7f8670ce-9873-4d54-a1b0-61c22db97052/scratchpad/snap/instruction-scene/stapu-lane';

const dump = (o: THREE.Object3D): unknown => {
  const out: unknown[] = [];
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    out.push({
      type: n.type, name: n.name, visible: n.visible, p: n.position.toArray().map((v) => +v.toFixed(6)), r: [n.rotation.x, n.rotation.y, n.rotation.z].map((v) => +v.toFixed(6)),
      s: n.scale.toArray().map((v) => +v.toFixed(6)), ro: n.renderOrder,
      mats: mats.map((mm) => ({ t: mm.type, o: +((mm as THREE.MeshBasicMaterial).opacity ?? 1).toFixed(6), c: (mm as THREE.MeshBasicMaterial).color?.getHexString?.() })),
      geo: m.geometry ? { t: m.geometry.type, n: m.geometry.getAttribute?.('position')?.count } : null,
    });
  });
  return out;
};

it('Level 1 props and the afternoon room draw exactly as before', async () => {
  const fakeRig = {
    viewport: { width: 390, height: 844 }, screenPlaneDistance: 1500,
    pixelToWorld: (x: number, y: number, z: number, into: THREE.Vector3) => into.set(x - 195, 422 - y, z),
  };
  const run = (PROPS: typeof NOW_PROPS | typeof OLD_PROPS, LANE: typeof NOW_LANE | typeof OLD_LANE) => async (): Promise<string> => {
    const b = await loadBody();
    const scene = new THREE.Scene();
    const stage = new THREE.Group();
    scene.add(stage);
    stage.add(b.root);
    const clip = NOW_CLIP.STAPU_CHAMPION_L1_CLIP;
    const bodyHeight = 422;
    const floorY = -844 * 0.08;
    b.root.scale.setScalar(bodyHeight / 1.7);
    const viewYaw = THREE.MathUtils.degToRad(10);
    const room = LANE.buildStapuLaneRoom({ scene, rig: fakeRig } as never, stage, 0.08, 0.5, 'afternoon');
    room.setBody(new THREE.Vector3(0, floorY, 0), viewYaw, bodyHeight / 1.7);
    const props = PROPS.stapuChampionL1StageProps()();
    const ctx = {
      scene, stage, rig: fakeRig, reducedMotion: false, root: b.root,
      bone: (n: string) => b.root.getObjectByName(n) ?? null,
      joint: (id: string) => b.root.getObjectByName((ADULT_FEMALE.bones as Record<string, string>)[id]) ?? null,
      poseAt: (t: number) => { const s = poseAt(clip, t); applyPose(b.rig, s.joints); b.root.updateWorldMatrix(true, true); },
      bodyHeight: () => bodyHeight, floorY: () => floorY,
      toCamera: (w: THREE.Vector3, into = new THREE.Vector3()) => { const c = Math.cos(-viewYaw); const s = Math.sin(-viewYaw); return into.set(w.x * c + w.z * s, w.y - floorY, -w.x * s + w.z * c).divideScalar(bodyHeight); },
      fromCamera: (cam: THREE.Vector3, into = new THREE.Vector3()) => { const c = Math.cos(viewYaw); const s = Math.sin(viewYaw); const x = cam.x * bodyHeight; const z = cam.z * bodyHeight; return into.set(x * c + z * s, cam.y * bodyHeight + floorY, -x * s + z * c); },
    };
    props.init(ctx as never);
    const frames: unknown[] = [];
    for (const t of [0, 1450, 2700, 3600, 9000, 16000, 22000, 30000, 40000, 50000]) {
      ctx.poseAt(t);
      room.update(t / 1000);
      props.update({ tMs: t, dtMs: 16, width: 390, height: 844, still: false, card: null });
      frames.push(dump(scene));
    }
    props.resize?.(820, 1180);
    room.resize(820, 1180);
    frames.push(dump(scene));
    return JSON.stringify(frames);
  };
  const before = await run(OLD_PROPS, OLD_LANE)();
  const after = await run(NOW_PROPS, NOW_LANE)();
  console.log(`Level 1 props + afternoon room scene graph over 11 frames: ${before.length} chars before, ${after.length} after, identical: ${before === after}`);
  expect(after).toBe(before);
}, 600000);
