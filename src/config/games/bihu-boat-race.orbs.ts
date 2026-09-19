/**
 * bihu-boat-race.orbs.ts — this game's green-orb / red-zone rules for the
 * shared Joint Focus orb layer (src/lib/joint-focus/orbs.ts).
 *
 * The player lies FACE DOWN, camera to the side, so the picture is a side
 * profile: shoulder, elbow, wrist only (no hips are tracked).
 *
 *  Stage 'reach' — ONE green orb ahead of the hands, just past a fully
 *                  straight arm from the shoulder.
 *  Stage 'pull'  — (the engine emits `repStage` when the reach is achieved)
 *                  TWO green orbs at the hips, where the elbows/hands finish
 *                  the pull. The stroke bursts at the last one, only on the
 *                  engine's `repScored`.
 *  Red zone      — above the chest, lit by the engine's `compensation`
 *                  {kind:'chest-lift'} signal. NOTE: the Bihu engine has no
 *                  chest-lift decision today (it deliberately reads only the
 *                  elbow angle, so a chest lift changes nothing it can see),
 *                  so this zone stays dark until the engine emits that signal.
 *
 * Scale: side-on, shoulder width is ~0, so the patient's own arm length
 * (shoulder-elbow + elbow-wrist, measured from the smoothed landmarks) sizes
 * every offset and the orb radius; calibration shoulder width is only a floor.
 * Direction: which way is "forward" is read from where the resting elbow
 * sits relative to the shoulder (tucked back toward the hips) and latched.
 */
import type { CalibrationData } from '@/games/bihu-boat-race/types';
import type { OrbRules, OrbScale, OrbPoint } from '@/lib/joint-focus/orbs';

export const BIHU_ORB_STAGES = { reach: 'reach', pull: 'pull' } as const;

const DEFAULT_ARM_LEN = 0.26;
const L_SHOULDER = 11, R_SHOULDER = 12, L_ELBOW = 13, R_ELBOW = 14, L_WRIST = 15, R_WRIST = 16;

export function bihuOrbScale(cal: CalibrationData): OrbScale {
  const shoulderWidth = Math.max(0, cal.shoulderWidth);
  return { unit: Math.max(shoulderWidth, 0.06), thighLen: 0, armLen: DEFAULT_ARM_LEN, shoulderWidth };
}

export function createBihuOrbRules(cal: CalibrationData): OrbRules {
  void cal;
  // Latched per game: forward direction (+1 = +x) and the last good arm length.
  let dir: 1 | -1 | 0 = 0;
  let armLen = 0;

  const mid = (a: OrbPoint | null, b: OrbPoint | null): OrbPoint | null =>
    a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a ?? b;
  const dist = (a: OrbPoint, b: OrbPoint, aspect: number) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);

  return {
    gameId: 'bihu-boat-race',
    landmarks: [L_SHOULDER, R_SHOULDER, L_ELBOW, R_ELBOW, L_WRIST, R_WRIST],
    initialStage: BIHU_ORB_STAGES.reach,
    // Face down, so every state has its own tone. The burst tone is OFF: the
    // engine already plays its stroke-scored chime at that exact moment.
    sounds: { reach: true, pull: true, burst: false, red: true },
    burstWord: 'Good stroke',
    compensationLabels: { 'chest-lift': 'Keep your chest down' },
    plan(stage, ctx) {
      const sh = mid(ctx.lm(L_SHOULDER), ctx.lm(R_SHOULDER));
      if (!sh) return null;
      const anchors = [L_SHOULDER, R_SHOULDER].filter((i) => ctx.lm(i) !== null);
      const el = mid(ctx.lm(L_ELBOW), ctx.lm(R_ELBOW));
      const wr = mid(ctx.lm(L_WRIST), ctx.lm(R_WRIST));
      const a = ctx.aspect;

      if (stage === BIHU_ORB_STAGES.reach) {
        if (el && wr) {
          const measured = dist(sh, el, a) + dist(el, wr, a);
          if (measured > 0.05) armLen = measured;
        }
        // The resting elbow is tucked back toward the hips: forward is away from it.
        if (el && Math.abs(sh.x - el.x) * a > 0.02) dir = sh.x > el.x ? 1 : -1;
      }
      const len = armLen > 0 ? armLen : ctx.scale.armLen;
      const d = dir === 0 ? -1 : dir; // default matches the engine's own target side
      const unit = Math.max(ctx.scale.shoulderWidth, 0.3 * len);
      const radius = Math.max(0.03, 0.7 * unit);

      if (stage === BIHU_ORB_STAGES.pull) {
        const at = (k: number) => ({ x: sh.x - (d * k * len) / a, y: sh.y + 0.05 * len });
        const p1 = at(0.8), p2 = at(1.1);
        return {
          anchors,
          orbs: [
            { id: 'pull-1', kind: 'pull', x: p1.x, y: p1.y, radius, label: 'Pull to your hips' },
            { id: 'pull-2', kind: 'pull', x: p2.x, y: p2.y, radius, label: 'Pull to your hips' },
          ],
        };
      }
      return {
        anchors,
        orbs: [{ id: 'reach', kind: 'reach', x: sh.x + (d * 1.15 * len) / a, y: sh.y, radius, label: 'Reach forward' }],
        red: {
          shape: 'zone',
          x: sh.x - (d * 0.45 * len) / a,
          y: sh.y - 0.6 * len,
          w: (0.6 * len) / a,
          h: 0.5 * len,
          label: 'Keep your chest down',
        },
      };
    },
  };
}
