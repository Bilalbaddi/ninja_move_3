/**
 * zanskar-ice-crossing.orbs.ts — this game's green-orb / red-line rules for the
 * shared Joint Focus orb layer (src/lib/joint-focus/orbs.ts).
 *
 *  GREEN orb — above the called marching knee, at the height it must lift to
 *              (MARCH_ANGLE_THRESHOLD_RAD of thigh rotation ~ that many
 *              thigh-lengths of rise). Placed once per rep, then frozen. It
 *              bursts on the engine's `repScored` (a clean march).
 *  RED LINE  — the hip bridge line at the calibrated target hip height. Drawn
 *              all the time: blue while the hips are up, red (dashed, with a
 *              word) while the engine's own hip-drop display signal
 *              (`compensation` kind 'hip-drop', hysteresis-smoothed in
 *              activity.ts) is on. While it is red the green orb is hidden:
 *              the patient sees why nothing is counting.
 *
 * Everything is sized from the patient's own calibration. The calibration does
 * not store a thigh length, so it is derived from the shoulder-to-hip length
 * (torsoLen); side-on, shoulder width is ~0 so the torso is the size unit.
 */
import { GAME } from '@/games/zanskar-ice-crossing/activity';
import type { CalibrationData } from '@/games/zanskar-ice-crossing/types';
import type { OrbRules, OrbScale } from '@/lib/joint-focus/orbs';

export const ZANSKAR_ORB_STAGES = { march: 'march' } as const;

/** Thigh length as a fraction of the shoulder-to-hip length. */
const THIGH_PER_TORSO = 0.9;

export function zanskarOrbScale(cal: CalibrationData): OrbScale {
  const thighLen = cal.torsoLen * THIGH_PER_TORSO;
  return { unit: thighLen, thighLen, armLen: thighLen * 1.7, shoulderWidth: cal.shoulderW };
}

const L_HIP = 23, R_HIP = 24, L_KNEE = 25, R_KNEE = 26;

export function createZanskarOrbRules(cal: CalibrationData): OrbRules {
  return {
    gameId: 'zanskar-ice-crossing',
    landmarks: [L_HIP, R_HIP, L_KNEE, R_KNEE],
    initialStage: ZANSKAR_ORB_STAGES.march,
    hideGreenWhileRed: true,
    // The engine plays its own mark/scored/fault sounds; only the red nudge is new.
    sounds: { red: true },
    burstWord: 'Good march',
    compensationLabels: { 'hip-drop': 'Lift your hips back to the line' },
    plan(_stage, ctx) {
      const side = ctx.side ?? 'LEFT';
      const kneeI = side === 'LEFT' ? L_KNEE : R_KNEE;
      const knee = ctx.lm(kneeI);
      if (!knee || !ctx.lm(L_HIP) || !ctx.lm(R_HIP)) return null;
      const { thighLen } = ctx.scale;
      // Same x-extent as the engine's own hip line: centred on the calibrated
      // shoulder x, half-width max(0.18, 1.3 shoulder widths) of the canvas.
      const half = Math.max(0.18, cal.shoulderW * 1.3);
      return {
        anchors: [L_HIP, R_HIP, kneeI],
        orbs: [{
          id: `march-${side}`, kind: 'target',
          x: knee.x,
          y: knee.y - GAME.MARCH_ANGLE_THRESHOLD_RAD * thighLen,
          radius: thighLen * 0.4,
          label: `${side === 'LEFT' ? 'Left' : 'Right'} knee up`,
        }],
        red: {
          shape: 'line', alwaysVisible: true,
          x: cal.shoulderMidX, y: cal.targetHipY, w: half * 2, h: 0,
          label: 'Lift your hips back to the line',
        },
      };
    },
  };
}
