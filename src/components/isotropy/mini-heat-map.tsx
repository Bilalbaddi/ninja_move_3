"use client";
// Ported from kriya-v3-main/src/components/isotropy/mini-heat-map.tsx. Adapted: none.

/**
 * The geometry — the figure, the ten region centres and the left/right split
 * offsets — lives in `body-silhouette.tsx` so the Muscle Library teaser on Home
 * draws the same body from the same numbers (ADR-138).
 *
 * ADR-140 replaced that figure: the outline path became a UNION of anatomical
 * primitives with a triangulated mesh, drawn through masks rather than a
 * clipPath (a clip unions fills only, and every limb here is a stroked capsule).
 * The region centres were re-derived for the new proportions at the same time —
 * so this screen's blooms moved, and they moved onto a body that is recognisably
 * a body. Nothing about which region is lit, or how strongly, changed.
 */
import React, { useId } from "react";

import { BODY_MESH_D, BodyShapes, REGION_SPLIT as SPLIT, REGION_XY as XY } from "./body-silhouette";

export interface MiniHeatMapProps {
  lit: string[];
  colour: string;
  values?: Record<string, number>;
  /** Set when the assessment reads no region at all (reflex). */
  note?: string;
  /** "map" names the regions only. "reading" adds the per-region score. */
  variant?: "map" | "reading";
}

/**
 * The body map in miniature.
 *
 * Heat is drawn as soft blooms over an anatomical silhouette, with intensity
 * carried by the score — so the picture reads at a glance and the numbers are
 * there for anyone who wants them. Regions this assessment does not measure are
 * never given a value and never coloured; they are counted, once, underneath.
 */
export default function MiniHeatMap({ lit, colour, values, note, variant = "map" }: MiniHeatMapProps) {
  const ranked = [...lit].sort((a, b) => (values?.[b] ?? 0) - (values?.[a] ?? 0));
  const unread = 10 - lit.length;
  const uid = useId().replace(/:/g, "");
  const gid = `hmx-g-${uid}`;
  const bid = `hmx-b-${uid}`;
  const rid = `hmx-r-${uid}`;
  const intensity = (r: string) => {
    const v = values?.[r];
    return v == null ? 0.85 : 0.5 + (Math.max(40, Math.min(100, v)) - 40) / 60 * 0.5;
  };

  return (
    <div className="hmx">
      <div className="hmx-fig">
        <svg viewBox="0 0 120 200" aria-hidden="true">
          <defs>
            <radialGradient id={gid}>
              <stop offset="0" stopColor={colour} stopOpacity=".95" />
              <stop offset="0.45" stopColor={colour} stopOpacity=".35" />
              <stop offset="1" stopColor={colour} stopOpacity="0" />
            </radialGradient>
            <mask id={bid}>
              <g fill="#fff" stroke="#fff">
                <BodyShapes />
              </g>
            </mask>
            {/* grown minus exact = the union's own outline, with no seams */}
            <mask id={rid}>
              <g fill="#fff" stroke="#fff">
                <BodyShapes grow={1.3} />
              </g>
              <g fill="#000" stroke="#000">
                <BodyShapes />
              </g>
            </mask>
          </defs>

          <g mask={`url(#${bid})`}>
            <rect x="0" y="0" width="120" height="200" fill="rgba(255,255,255,.05)" />
            <path
              d={BODY_MESH_D}
              fill="none"
              stroke="rgba(159,230,255,.34)"
              strokeWidth="0.32"
            />
            {ranked.map((r) => {
              const p = XY[r];
              if (!p) return null;
              const [x, y, rad] = p;
              const sp = SPLIT[r];
              const op = intensity(r);
              return sp ? (
                <g key={r}>
                  <circle cx={x - sp} cy={y} r={rad} fill={`url(#${gid})`} opacity={op} />
                  <circle cx={x + sp} cy={y} r={rad} fill={`url(#${gid})`} opacity={op} />
                </g>
              ) : (
                <circle key={r} cx={x} cy={y} r={rad} fill={`url(#${gid})`} opacity={op} />
              );
            })}
          </g>

          <rect
            x="0"
            y="0"
            width="120"
            height="200"
            fill="rgba(143,216,255,.85)"
            mask={`url(#${rid})`}
          />
        </svg>
      </div>

      <div className="hmx-read">
        {note ? (
          <p className="hmx-note">{note}</p>
        ) : (
          <>
            {ranked.map((r) => {
              const v = values?.[r];
              return variant === "reading" && v != null ? (
                <div className="hmx-r" key={r}>
                  <span className="hmx-n">{r}</span>
                  <span className="hmx-t"><i style={{ width: `${v}%`, background: colour }} /></span>
                  <span className="hmx-v">{v}</span>
                </div>
              ) : (
                <div className="hmx-r hmx-r-map" key={r}>
                  <i className="hmx-dot" style={{ background: colour }} />
                  <span className="hmx-n">{r}</span>
                </div>
              );
            })}
            {unread > 0 && (
              <p className="hmx-off">
                {unread} {unread === 1 ? "region is" : "regions are"} not read by this assessment.
                We leave them dark rather than guess.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
