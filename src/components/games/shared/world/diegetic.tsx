'use client';

import React from 'react';

/**
 * diegetic.tsx — small, dependency-free SVG primitives a game skins into its
 * own vocabulary, so the five games' HUDs stop sharing bare, generic chrome.
 * None of these render a number beyond the one a caller already passes in —
 * they never compute or promise a value of their own.
 */

export interface ProgressStripProps {
  segments: number;
  /** 0..1 */
  progress: number;
  palette: { lit: string; unlit: string };
  /** SVG path data for one segment's shape, drawn at unit size (0..1 box) and scaled. */
  shape?: string;
  size?: number;
}

const DEFAULT_FLAME_SHAPE = 'M0.5 0 C0.85 0.35 0.8 0.7 0.5 1 C0.2 0.7 0.15 0.35 0.5 0 Z';

/** A line of small marks that light up left-to-right as `progress` advances — the prayer-flag idea, generalised. */
export function ProgressStrip(p: ProgressStripProps) {
  const size = p.size ?? 16;
  const shape = p.shape ?? DEFAULT_FLAME_SHAPE;
  const lit = Math.round(Math.max(0, Math.min(1, p.progress)) * p.segments);
  return (
    <div className="flex items-center gap-1" role="img" aria-label={`Progress ${lit} of ${p.segments}`} data-testid="progress-strip">
      {Array.from({ length: p.segments }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 1 1" aria-hidden="true">
          <path d={shape} fill={i < lit ? p.palette.lit : p.palette.unlit} opacity={i < lit ? 1 : 0.35} />
        </svg>
      ))}
    </div>
  );
}

export interface TallyVesselProps {
  /** 0..1 */
  fill: number;
  /** SVG path data for the vessel outline, drawn at unit size. */
  sprite?: string;
  size?: number;
  color: string;
}

const DEFAULT_VESSEL_SHAPE = 'M0.25 0.15 H0.75 L0.65 0.95 H0.35 Z';

/** A vessel that visibly fills as `fill` rises — never renders a number itself. */
export function TallyVessel(p: TallyVesselProps) {
  const size = p.size ?? 40;
  const shape = p.sprite ?? DEFAULT_VESSEL_SHAPE;
  const level = Math.max(0, Math.min(1, p.fill));
  const clipY = 1 - level;
  return (
    <svg width={size} height={size} viewBox="0 0 1 1" data-testid="tally-vessel" aria-hidden="true">
      <defs>
        <clipPath id="tally-vessel-clip">
          <rect x="0" y={clipY} width="1" height={level} />
        </clipPath>
      </defs>
      <path d={shape} fill="none" stroke={p.color} strokeWidth={0.04} opacity={0.5} />
      <path d={shape} fill={p.color} clipPath="url(#tally-vessel-clip)" />
    </svg>
  );
}

export interface StakeBarProps {
  /** -1..1 — negative leans left, positive leans right. */
  value: number;
  leftLabel: string;
  rightLabel: string;
  palette: { left: string; right: string; track: string };
  reducedMotion?: boolean;
}

/** A two-sided meter for a stake with an opponent. Display only — a caller
 *  must never feed this a scored value. */
export function StakeBar(p: StakeBarProps) {
  const v = Math.max(-1, Math.min(1, p.value));
  const leanPct = 50 + v * 50;
  return (
    <div
      className="relative h-2 w-full max-w-[220px] overflow-hidden rounded-full"
      style={{ background: p.palette.track }}
      role="img"
      aria-label={`${p.leftLabel} versus ${p.rightLabel}`}
      data-testid="stake-bar"
    >
      <div
        className="absolute inset-y-0 left-0 rounded-full"
        style={{
          width: `${leanPct}%`,
          background: `linear-gradient(90deg, ${p.palette.left}, ${p.palette.right})`,
          transition: p.reducedMotion ? undefined : 'width 0.4s ease-out',
        }}
      />
    </div>
  );
}
