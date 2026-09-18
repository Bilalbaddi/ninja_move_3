/**
 * spotlight.ts — the soft glowing ring(s) on the joint(s) the current cue
 * asks for (Section 6). Game-agnostic: it takes generic joint ids and
 * positions — a game's own adapter maps its mediapipe landmark indices and
 * cue-to-joint-id table (its own theme config) into the calls below.
 *
 * Handles, per Section 6's "where this usually breaks" list:
 *  - low confidence: a joint below `visibilityThreshold` for more than
 *    `fadeAfterMs` fades out over `fadeRampMs`, rather than snapping off or
 *    drawing at a guessed position.
 *  - never draws a position older than `maxStaleMs` — the joint is simply
 *    omitted from the render list rather than shown stale.
 *  - display smoothing (via SpringSmoother2D) — smoothing is INTERNAL to
 *    this renderer and never touches whatever a game's own detection reads.
 *  - at most `maxSpotlights` joints render at once, even if a caller asks
 *    for more (Section 6: "at most 2 spotlighted joints... at once").
 */
import { SpringSmoother2D } from './smoothing';

export interface SpotlightJointSample {
  jointId: string;
  x: number;
  y: number;
  visibility: number;
}

export interface SpotlightRenderJoint {
  jointId: string;
  x: number;
  y: number;
  /** 0-1 fade, for a caller to multiply into the ring's opacity. */
  alpha: number;
}

export interface SpotlightOptions {
  visibilityThreshold?: number;
  fadeAfterMs?: number;
  fadeRampMs?: number;
  maxStaleMs?: number;
  maxSpotlights?: number;
}

interface JointTrack {
  smoother: SpringSmoother2D;
  lastGoodAtMs: number | null;
  lastGoodX: number;
  lastGoodY: number;
  belowThresholdSinceMs: number | null;
}

export class SpotlightRenderer {
  private readonly visibilityThreshold: number;
  private readonly fadeAfterMs: number;
  private readonly fadeRampMs: number;
  private readonly maxStaleMs: number;
  private readonly maxSpotlights: number;
  private readonly tracks = new Map<string, JointTrack>();
  private lastUpdateAtMs: number | null = null;

  constructor(options: SpotlightOptions = {}) {
    this.visibilityThreshold = options.visibilityThreshold ?? 0.5;
    this.fadeAfterMs = options.fadeAfterMs ?? 300;
    this.fadeRampMs = options.fadeRampMs ?? 300;
    this.maxStaleMs = options.maxStaleMs ?? 500;
    this.maxSpotlights = options.maxSpotlights ?? 2;
  }

  private trackFor(jointId: string): JointTrack {
    let t = this.tracks.get(jointId);
    if (!t) {
      t = { smoother: new SpringSmoother2D(), lastGoodAtMs: null, lastGoodX: 0, lastGoodY: 0, belowThresholdSinceMs: null };
      this.tracks.set(jointId, t);
    }
    return t;
  }

  /**
   * @param nowMs Monotonic ms (e.g. the game's own clock.nowMs()) — never
   *   `performance.now()` directly if the round can pause, or the fade/
   *   staleness math would advance while frozen.
   * @param activeJointIds The joints the CURRENT cue wants lit — a game's
   *   own theme config decides this, e.g. up to 2 per Section 6's table.
   * @param samples This frame's live samples for (at least) those joints.
   *   A joint with no sample this frame is treated as invisible, not absent.
   */
  update(nowMs: number, activeJointIds: string[], samples: SpotlightJointSample[]): SpotlightRenderJoint[] {
    const dtMs = this.lastUpdateAtMs === null ? 0 : Math.max(0, nowMs - this.lastUpdateAtMs);
    this.lastUpdateAtMs = nowMs;
    const byId = new Map(samples.map((s) => [s.jointId, s]));
    const limited = activeJointIds.slice(0, this.maxSpotlights);
    const out: SpotlightRenderJoint[] = [];

    for (const jointId of limited) {
      const track = this.trackFor(jointId);
      const sample = byId.get(jointId);
      const visible = !!sample && sample.visibility >= this.visibilityThreshold;

      if (visible) {
        track.lastGoodAtMs = nowMs;
        track.lastGoodX = sample!.x;
        track.lastGoodY = sample!.y;
        track.belowThresholdSinceMs = null;
      } else if (track.belowThresholdSinceMs === null) {
        track.belowThresholdSinceMs = nowMs;
      }

      if (track.lastGoodAtMs === null) continue; // never seen this joint — nothing to draw yet
      const staleMs = nowMs - track.lastGoodAtMs;
      if (staleMs > this.maxStaleMs) continue; // Section 6: never draw a position this old

      const belowDurationMs = track.belowThresholdSinceMs === null ? 0 : nowMs - track.belowThresholdSinceMs;
      const alpha = belowDurationMs <= this.fadeAfterMs
        ? 1
        : Math.max(0, 1 - (belowDurationMs - this.fadeAfterMs) / this.fadeRampMs);

      const pos = track.smoother.update(track.lastGoodX, track.lastGoodY, dtMs);
      out.push({ jointId, x: pos.x, y: pos.y, alpha });
    }
    return out;
  }

  /** Call on calibration/round restart so positions don't fly in from the
   *  previous round's last-known spot. */
  reset(): void {
    this.tracks.clear();
    this.lastUpdateAtMs = null;
  }
}
