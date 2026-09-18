// Ported from kriya-v3-main/src/components/shared/health-disclaimer.tsx. Adapted: none.
/**
 * Shared health disclaimer — the single source of the product's medical
 * disclaimer copy. Every result surface (game reports, Kriya360 composite
 * report, future profile/heatmap views) must render this component rather
 * than carrying its own inline copy.
 *
 * Framing rules (Isotropy health-product rules):
 *  - Performance-assessment framing: this product measures movement
 *    performance. It is explicitly NOT a medical diagnosis.
 *  - Never pathology language, never injury or diagnosis implications.
 *
 * CLINICAL REVIEW REQUIRED — the copy below was consolidated from the
 * inline disclaimers that existed in the codebase before Phase 0 stripped
 * the Scan/Care/Myo modules. Phase 9 owns clinician sign-off on this copy
 * (see docs/DECISIONS.md).
 */

import Glyph from '@/components/isotropy/glyph';

export interface HealthDisclaimerProps {
  /**
   * 'result'   — full copy for report / result surfaces (default)
   * 'pre-game' — short copy shown before movement begins
   */
  variant?: 'result' | 'pre-game';
  /** Extra classes for the outer container. */
  className?: string;
}

/**
 * Renders the shared, non-dismissable health disclaimer.
 * Server-component safe: no hooks, no browser APIs, no animation deps.
 */
export function HealthDisclaimer({ variant = 'result', className }: HealthDisclaimerProps) {
  const copy =
    variant === 'pre-game'
      ? 'Avoid this activity if you are in pain or have an injury that limits normal movement. Consult a healthcare professional first.'
      : 'This is an assessment of movement performance for general wellness awareness only. It is not a medical diagnosis, and it is not a replacement for professional medical advice. Consult a healthcare professional before starting a new exercise programme, or if you have any concerns about your results.';

  // ADR-218: quiet, not red. A red warning box under every result read as an
  // alarm about the result — the opposite of performance framing — and no
  // product the design takes its cue from (Whoop, Oura, Ultrahuman, Garmin)
  // sets its wellness note in an error colour. The copy, its presence and its
  // non-dismissability are unchanged; only the voice is.
  return (
    <div
      role="note"
      aria-label="Health disclaimer"
      className={`rounded-xl px-4 py-3 flex items-start gap-2.5 ${className ?? ''}`}
      style={{
        background: 'rgba(255, 255, 255, 0.025)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
      }}
    >
      <span className="shrink-0 mt-0.5 text-slate-500">
        <Glyph kind="info" size={13} />
      </span>
      <p className="text-[11px] font-medium text-slate-400 leading-relaxed">{copy}</p>
    </div>
  );
}
