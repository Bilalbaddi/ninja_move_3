import type { GameEventName } from '../event-bus';

/** One event the real engine emitted, with its round-relative time. */
export interface TimelineEvent { t: number; name: GameEventName; payload: unknown }

/** A sampled frame: landmarks as flat x,y pairs, the working joint, and the engine's HUD snapshot. */
export interface TimelineFrame { t: number; lm: number[]; joint: [number, number] | null; hud: Record<string, unknown> }

/** A recorded round (see record-timeline.test.ts). */
export interface Timeline { slug: string; durationMs: number; events: TimelineEvent[]; frames: TimelineFrame[] }
