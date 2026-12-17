// New for the five-game play-screen house treatment (see FIVE-GAMES-UI-PROMPT).
/**
 * chipShell — the one small-pill treatment every play-screen chip uses:
 * fixed height, a hairline border in the activity's own accent, a bevel
 * (two inset shadows) and the shared glass drop — composed as ONE box-shadow
 * so a bright/dark swap can never leave two competing shadow utilities in
 * the same className.
 *
 * The accent border colour itself is per-activity (`getGamePalette`) and
 * therefore a runtime value, not a build-time Tailwind token — callers pass
 * it via `style={{ borderColor: pal.accentBorder }}`, exactly like every
 * other accent-driven element in these five screens.
 */

export type ChipVariant = 'dark' | 'bright';

const BASE =
  'inline-flex items-center gap-1.5 h-6 sm:h-7 rounded-full border px-2.5 ' +
  'font-heading text-[12px] font-semibold leading-none tabular-nums backdrop-blur-md';

/** Default — dark worlds (night, floodlight, gorge-blue). */
const DARK =
  'bg-black/55 text-white ' +
  'shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_-1px_0_rgba(0,0,0,0.4),0_4px_16px_rgba(0,0,0,0.3)]';

/**
 * Light worlds (Zanskar's grey morning, Bihu's late gold, Bhangra
 * throughout): a near-opaque fill and a firmer, darker hairline ring so the
 * chip does not float on a pale sky.
 */
const BRIGHT =
  'bg-black/78 text-white ring-1 ring-black/65 ' +
  'shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.55),0_4px_16px_rgba(0,0,0,0.3)]';

/** One class string. Border colour is the caller's `style.borderColor`. */
export function chipShell(variant: ChipVariant = 'dark'): string {
  return `${BASE} ${variant === 'bright' ? BRIGHT : DARK}`;
}
