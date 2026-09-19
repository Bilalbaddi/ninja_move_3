/**
 * kabaddi-raiders-haryana.orbs.ts — this game's green-orb / red-zone rules for
 * the shared Joint Focus orb layer (src/lib/joint-focus/orbs.ts).
 *
 *  GREEN orb   — the tuck target: the point the engine's own knee marker used
 *                (the hip-to-knee vector swung to restThighAngle + the target
 *                sweep, thigh-length out, in the frozen floor frame). It bursts
 *                on the engine's `repScored`. Stage 'tuck'.
 *  RETURN orb  — stage 'lower' (the engine's `repStage`, emitted when the tuck
 *                is confirmed): a dimmer orb at the RESTING knee position, so
 *                the patient knows the rep is not done until they come back.
 *  RED zone    — over the head and shoulders. Lit by the engine's
 *                `compensation` {kind:'shoulder-lift'}: the shoulder-momentum
 *                gate's own sustained-lift decision. Nothing here decides.
 *
 * Supine and side-on, shoulder width is ~0, so the sizes come from the
 * patient's calibrated thigh and torso lengths. The whole plan hangs off the
 * live HIPS (the only anchor), offset by frozen calibration vectors.
 */
import type { CalibrationData } from '@/games/kabaddi-raiders-haryana/types';
import type { OrbPlan, OrbPoint, OrbRules, OrbScale } from '@/lib/joint-focus/orbs';

export const KABADDI_ORB_STAGES = { tuck: 'tuck', lower: 'lower' } as const;

export function kabaddiOrbScale(cal: CalibrationData): OrbScale {
  return { unit: cal.thighLen, thighLen: cal.thighLen, armLen: cal.torsoLen * 1.6, shoulderWidth: cal.torsoLen * 0.8 };
}

const L_HIP = 23, R_HIP = 24;

/** The tuck sweep in radians — the same conversion the engine's _targetAngle uses. */
function targetSweep(cal: CalibrationData): number {
  const k = (cal.restKneeY - cal.targetKneeY) / Math.max(1e-6, cal.thighLen);
  return Math.max(1e-6, Math.asin(Math.min(0.999, Math.max(0, k))));
}

export function createKabaddiOrbRules(cal: CalibrationData): OrbRules {
  const sweep = targetSweep(cal);
  return {
    gameId: 'kabaddi-raiders-haryana',
    landmarks: [L_HIP, R_HIP],
    initialStage: KABADDI_ORB_STAGES.tuck,
    dimGreenWhileRed: true,
    // The engine already plays its own marker/scored/momentum-fault sounds;
    // only the new red nudge is added so nothing double-plays.
    sounds: { red: true },
    burstWord: 'Good tuck',
    compensationLabels: { 'shoulder-lift': 'Shoulders down - curl from the hips' },
    plan(stage, ctx): OrbPlan | null {
      const hips = [L_HIP, R_HIP].map((i) => ctx.lm(i)).filter((p): p is OrbPoint => p !== null);
      if (hips.length === 0) return null; // hidden — never guess
      const hip = { x: hips.reduce((s, p) => s + p.x, 0) / hips.length, y: hips.reduce((s, p) => s + p.y, 0) / hips.length };
      const anchors = [L_HIP, R_HIP];
      const { thighLen } = ctx.scale;
      const radius = ctx.scale.unit * 0.5;
      if (stage === KABADDI_ORB_STAGES.lower) {
        // Back to the resting knee: the calibrated resting thigh offset from the hip.
        return {
          anchors,
          orbs: [{
            id: 'return', kind: 'return',
            x: hip.x + cal.restThighOffset.x, y: hip.y + cal.restThighOffset.y,
            radius, label: 'Lower back down',
          }],
        };
      }
      const a = cal.restThighAngle + sweep;
      const dx = cal.floorFwd.x * Math.cos(a) + cal.floorUp.x * Math.sin(a);
      const dy = cal.floorFwd.y * Math.cos(a) + cal.floorUp.y * Math.sin(a);
      // Head + shoulders, from the frozen shoulder-hip vector, pushed a little past the shoulders.
      const sx = cal.shoulderMid.x - cal.hipMid.x, sy = cal.shoulderMid.y - cal.hipMid.y;
      const sl = Math.max(1e-6, Math.hypot(sx, sy));
      const reach = 1 + (0.3 * cal.torsoLen) / sl;
      return {
        anchors,
        orbs: [{
          id: 'tuck', kind: 'target',
          x: hip.x + (dx * thighLen) / ctx.aspect, y: hip.y + dy * thighLen,
          radius, label: 'Knees to here',
        }],
        red: {
          shape: 'zone',
          x: hip.x + sx * reach, y: hip.y + sy * reach,
          w: (cal.torsoLen * 0.7) / ctx.aspect, h: cal.torsoLen * 0.7,
          label: 'Shoulders down',
        },
      };
    },
  };
}
