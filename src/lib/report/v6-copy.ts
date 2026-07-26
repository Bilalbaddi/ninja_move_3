/**
 * v6 report copy — the interpretation layer.
 *
 * The v6 design reframes the SAME data for different life stages instead of
 * maintaining separate pages per age group. This repo has no goal field on
 * the profile (only age and gender), so the lens is derived from age.
 */

export type ReportLens = 'perform' | 'independence';

/** Age at which the framing shifts from performance to everyday capability. */
export const INDEPENDENCE_AGE_THRESHOLD = 55;

export function resolveLens(age: number | null | undefined): ReportLens {
  if (typeof age !== 'number' || !Number.isFinite(age)) return 'perform';
  return age >= INDEPENDENCE_AGE_THRESHOLD ? 'independence' : 'perform';
}

export interface LensCopy {
  label: string;
  /** One sentence: why this result matters to THIS reader. */
  resultMeaning: string;
  /** Fallback focus when the performance data doesn't name a sharper one. */
  focus: string;
}

export const BALANCE_LENS_COPY: Record<ReportLens, LensCopy> = {
  perform: {
    label: 'Perform',
    resultMeaning:
      'Single-side balance is what keeps you stable when you change direction, land, or take an uneven step at speed. It responds quickly to training — a few focused sessions a week show up fast.',
    focus: 'Steadier control on your weaker side',
  },
  independence: {
    label: 'Independence',
    resultMeaning:
      'An uneven single-side balance is one of the earliest, most trainable signals linked to trips and stumbles. Strengthening the weaker side builds everyday confidence.',
    focus: 'Confident, steady footing in daily life',
  },
};

export const REFLEX_LENS_COPY: Record<ReportLens, LensCopy> = {
  perform: {
    label: 'Perform',
    resultMeaning:
      'Reaction speed is what separates a clean response from a fumble, and a recovered stumble from a fall. It is one of the fastest-responding systems you have — a few sessions a week shows up quickly.',
    focus: 'Sharper reaction under speed',
  },
  independence: {
    label: 'Independence',
    resultMeaning:
      'How fast your body answers your eyes is the same system that catches you on a kerb or grabs a rail in time. It is one of the most trainable everyday-confidence signals there is, at any age.',
    focus: 'Quick, confident reactions in daily life',
  },
};

export const MOBILITY_LENS_COPY: Record<ReportLens, LensCopy> = {
  perform: {
    label: 'Perform',
    resultMeaning:
      'Range of motion is what lets you load a movement fully instead of working around a stiff joint. Keeping range on both sides is what keeps training productive and repeatable.',
    focus: 'Full, even range on both sides',
  },
  independence: {
    label: 'Independence',
    resultMeaning:
      'Everyday movements — reaching a high shelf, turning to look behind you, getting up from low — all draw on this range. Keeping it is one of the most direct ways to stay self-sufficient.',
    focus: 'Easy reach and turn in everyday movement',
  },
};

/** Non-dismissable safety line — identical wording across the v6 reports. */
export const V6_SAFETY_LINE =
  'Avoid if you have active pain. This is a wellness snapshot, not a diagnosis.';
