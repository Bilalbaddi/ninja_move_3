/**
 * chai-fonts.ts — the faces of The Chai Stall.
 *
 * Baloo Chettan 2, a round, friendly display face drawn for Latin and
 * Malayalam alike (the look of a hand-painted Kerala shop board), for titles,
 * the clock and ചായ ("chaya", tea); Cormorant Garamond (shared with Walk Speed)
 * for the story lines. Through next/font like the app's other faces (no new
 * dependency).
 */
import { Baloo_Chettan_2 } from 'next/font/google';
import { ghatDisplay } from './ghat-fonts';

export const chaiDisplay = Baloo_Chettan_2({ weight: ['500', '700', '800'], subsets: ['latin', 'malayalam'], display: 'swap' });

export const CHAI_DISPLAY = `${chaiDisplay.style.fontFamily}, 'Trebuchet MS', system-ui, sans-serif`;
export const CHAI_STORY = `${ghatDisplay.style.fontFamily}, Georgia, serif`;
export const CHAI_BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
