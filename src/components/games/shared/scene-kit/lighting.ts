/**
 * lighting — the presets the release's worlds are lit by.
 *
 * ── WHY PRESETS AND NOT A LIGHT PER WORLD ──
 *
 * A preset is a small piece of shared taste: `water` is what being under
 * water does to a colour, `lamp` is a warm interior key, `dawn` is the Final
 * Run's valley light, `torch` is a fort courtyard's firelight, and a world
 * that wants none of them can still add its own lights on top.
 *
 * ── WHY THE LIGHTS ARE CHEAP ONES ──
 *
 * A hemisphere light and one directional light cost a mid-range Android
 * nothing: no shadow map, no light probe, no per-pixel cost beyond the terms
 * already in the material's shader. Shadows are deliberately absent — a prop
 * layer floating in front of a camera feed has nothing to cast a shadow ONTO,
 * and a shadow map is the single most expensive thing a scene this size could
 * ask for. If a world later wants contact shadows it should fake them with a
 * darkened sprite, not turn `castShadow` on.
 */

import * as THREE from 'three';

/** The presets the release's worlds are lit by. */
export type LightingPresetName = 'water' | 'lamp' | 'dawn' | 'torch' | 'floodlight' | 'evening';

export interface LightingPreset {
  /** Lights to add to the scene. */
  lights: THREE.Light[];
  /**
   * Distance fog, or null.
   *
   * Fog in a composited scene is subtle and important: it is what makes a prop
   * at the back read as being BEHIND the player rather than merely smaller.
   * The colour is the water/room/sky the props fade into.
   */
  fog: THREE.Fog | null;
}

/**
 * Depth over which fog goes from clear to full, as a multiple of the camera's
 * distance to the screen plane.
 *
 * Expressed as a multiple rather than in world units because a world unit is a
 * CSS pixel here, so a fixed distance would fog a phone in portrait completely
 * differently from a desktop window (see `camera-rig.ts`).
 */
const FOG_NEAR_FACTOR = 0.55;
const FOG_FAR_FACTOR = 1.9;

/**
 * Build a preset.
 *
 * @param name                The preset.
 * @param screenPlaneDistance `CameraRig.screenPlaneDistance`, so the fog
 *                            distances scale with the container.
 * @returns Lights and fog. The caller owns disposal — see `disposeLighting`.
 */
export function createLighting(
  name: LightingPresetName,
  screenPlaneDistance: number,
): LightingPreset {
  const near = screenPlaneDistance * FOG_NEAR_FACTOR;
  const far = screenPlaneDistance * FOG_FAR_FACTOR;

  switch (name) {
    case 'water': {
      // Green-blue from above, deep teal from below: the two colours a body of
      // fresh water actually has, and the reason a fish's belly reads pale.
      const hemi = new THREE.HemisphereLight(0xbfeede, 0x0d3a3a, 2.1);
      const key = new THREE.DirectionalLight(0xdff5e0, 1.15);
      key.position.set(-0.35, 1, 0.5);
      return { lights: [hemi, key], fog: new THREE.Fog(0x0b2b2f, near, far) };
    }
    case 'lamp': {
      const hemi = new THREE.HemisphereLight(0xffe7c2, 0x241505, 1.5);
      const key = new THREE.DirectionalLight(0xffcf8f, 1.35);
      key.position.set(0.6, 0.8, 0.7);
      return { lights: [hemi, key], fog: new THREE.Fog(0x1a1008, near, far) };
    }
    case 'torch': {
      // The Nagada Duel fort courtyard: a night sky overhead (the hemisphere's
      // sky term is a dim indigo, not daylight) and two braziers' combined
      // glow as the key, low and warm — the two torches this world draws in
      // `desert-fort.ts` are the reason this key sits low rather than
      // overhead like `lamp`'s hanging light. The ground term is the warm
      // sand itself, bounced back up.
      //
      // The "How it Works" plank demonstration reads this scene up close, at
      // a near-profile angle, specifically to show arm and hand placement —
      // a reader has to be able to see where the hands and forearms actually
      // are, which the original torch-height key (1.05, mostly toward the
      // camera already but dim) left too dark on a phone screen. Brightened
      // here (2.0, up from 1.05) and pushed further toward the CAMERA side
      // (z raised to 1.3) and a touch higher (y 0.55, up from 0.35) so it
      // catches the tops of the arms/hands rather than skimming past them —
      // colour and the low, warm angle (the two torches, not an overhead sun)
      // are unchanged, so the room still reads as firelit, just legible. The
      // hemisphere fill is nudged up too (1.1 -> 1.35) to soften the shadow
      // side without flattening the torch-lit mood. `torch` is used ONLY by
      // this scene (`instruction-world.ts`), so this tuning cannot affect any
      // other world.
      const hemi = new THREE.HemisphereLight(0x2a3550, 0x2b1c10, 1.35);
      const key = new THREE.DirectionalLight(0xffb878, 2.0);
      key.position.set(0.5, 0.55, 1.3);
      return { lights: [hemi, key], fog: new THREE.Fog(0x11162a, near, far) };
    }
    case 'floodlight': {
      // The Kabaddi Raiders' mud pitch: two floodlights overhead (the
      // hemisphere's sky term is a cool night-blue, not daylight; the ground
      // term is the warm mud bounced back up, matching `kabaddi-pitch.ts`'s
      // own ground colour). The key sits high and close to the camera side —
      // this scene reads a demonstrator lying flat, side-on, so a light from
      // nearly overhead is what actually rakes across the legs, hips, arms
      // and face rather than skimming past a horizontal body edge-on the way
      // a low torch-height key would. Brighter and cooler-white than `lamp`
      // or `torch` (a floodlight is not firelight), so the whole supine
      // figure — every joint the cards ask a reader to watch — stays legible
      // on a phone screen, matching this scene's own explicit brief (see
      // `kabaddi-pitch.ts`'s header): "a clear key light... so the legs,
      // hips, arms and head are easy to see."
      const hemi = new THREE.HemisphereLight(0x2a3560, 0x3a2c18, 1.4);
      const key = new THREE.DirectionalLight(0xfff2d0, 2.1);
      key.position.set(0.35, 1.0, 0.9);
      return { lights: [hemi, key], fog: new THREE.Fog(0x0b1230, near, far) };
    }
    case 'evening': {
      // The Bihu riverbank at early evening. The key comes from the reader's
      // side and above, warm but bright, so a prone body's arms, elbows and
      // hands read clearly; the sky fill keeps the far side out of shadow.
      const hemi = new THREE.HemisphereLight(0xe6eeff, 0x7a5a3c, 2.3);
      const key = new THREE.DirectionalLight(0xffe6c2, 2.8);
      key.position.set(-0.25, 1.0, 1.1);
      return { lights: [hemi, key], fog: new THREE.Fog(0x3a4a5e, near, far) };
    }
    case 'dawn':
    default: {
      const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x3a2a20, 1.4);
      const key = new THREE.DirectionalLight(0xffd9a8, 1.5);
      key.position.set(0.2, 0.75, 0.9);
      return { lights: [hemi, key], fog: new THREE.Fog(0x1b2230, near, far) };
    }
  }
}

/**
 * Release a preset.
 *
 * `THREE.Light` carries a `dispose` on some subclasses and not on others, and
 * a scene kit whose whole reason for existing is that worlds mount and
 * unmount inside one loop cannot afford to remember which. `Fog` holds only a
 * colour and needs nothing.
 */
export function disposeLighting(preset: LightingPreset): void {
  for (const light of preset.lights) {
    light.parent?.remove(light);
    (light as unknown as { dispose?: () => void }).dispose?.();
  }
  preset.lights.length = 0;
}
