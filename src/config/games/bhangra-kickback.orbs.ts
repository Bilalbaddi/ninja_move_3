/**
 * bhangra-kickback.orbs.ts — this game's green-orb / red-zone rules for the
 * shared Joint Focus orb layer (src/lib/joint-focus/orbs.ts).
 *
 *  GREEN orb  — behind the called leg's hip at the calibrated kick target: the
 *               same point the engine's own marker used (EXTENSION_TARGET_K
 *               thigh-lengths back, at the calibrated rest knee height). It
 *               bursts on the engine's `repScored`.
 *  RED band   — in front of the hips (where a forward lean pushes them). Lit by
 *               the engine's `compensation` signals: 'lean' (the B1 gate) and
 *               'wrong-leg' (the other leg reached the marker instead). While
 *               it is lit the green orb dims: leaning is not the movement.
 *
 * Everything is sized from the patient's own calibration (thigh length), so a
 * short and a tall patient are asked for the same relative movement. Side-on,
 * shoulder width is ~0, so thigh length is the size unit here.
 */
import { GAME } from '@/games/bhangra-kickback/activity';
import type { CalibrationData } from '@/games/bhangra-kickback/types';
import type { OrbRules, OrbScale } from '@/lib/joint-focus/orbs';

export const BHANGRA_ORB_STAGES = { kick: 'kick', lower: 'lower' } as const;

export function bhangraOrbScale(cal: CalibrationData): OrbScale {
  return { unit: cal.thighLen, thighLen: cal.thighLen, armLen: cal.thighLen * 1.7, shoulderWidth: cal.thighLen * 1.4 };
}

const L_HIP = 23, R_HIP = 24, L_KNEE = 25, R_KNEE = 26;

export function createBhangraOrbRules(cal: CalibrationData): OrbRules {
  return {
    gameId: 'bhangra-kickback',
    landmarks: [L_HIP, R_HIP, L_KNEE, R_KNEE],
    initialStage: BHANGRA_ORB_STAGES.kick,
    dimGreenWhileRed: true,
    // The engine already plays its own mark/scored/incomplete sounds; only the
    // new red nudge is added so nothing double-plays.
    sounds: { red: true },
    burstWord: 'Good kick',
    compensationLabels: {
      lean: 'Hips steady - kick from the leg',
      'wrong-leg': 'Use the leg shown',
    },
    plan(stage, ctx) {
      const leg = ctx.side ?? 'RIGHT';
      const hipI = leg === 'RIGHT' ? R_HIP : L_HIP;
      const kneeI = leg === 'RIGHT' ? R_KNEE : L_KNEE;
      const anchors = [hipI, kneeI];
      if (stage === BHANGRA_ORB_STAGES.lower) return { orbs: [], anchors, keep: true, keepLabel: 'Now lower slowly' };
      const hip = ctx.lm(hipI);
      if (!hip) return null;
      const { thighLen } = ctx.scale;
      const sign = cal.facingSign;
      const restY = leg === 'RIGHT' ? cal.rightKneeRestOffsetY : cal.leftKneeRestOffsetY;
      const targetX = hip.x - (sign * GAME.EXTENSION_TARGET_K * thighLen) / ctx.aspect;
      const side = leg === 'RIGHT' ? 'Right' : 'Left';
      return {
        anchors,
        orbs: [{ id: `kick-${leg}`, kind: 'target', x: targetX, y: hip.y + restY, radius: thighLen * 0.5, label: `${side} leg back` }],
        red: {
          shape: 'zone',
          // From the lean allowance to a full thigh-length forward of the hip.
          x: hip.x + (sign * (GAME.LEAN_ALLOWANCE_K + 0.2) * thighLen) / ctx.aspect,
          y: hip.y,
          w: (0.4 * thighLen) / ctx.aspect,
          h: thighLen * 0.9,
          label: 'Hips steady',
        },
      };
    },
  };
}
