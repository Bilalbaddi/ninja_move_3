/**
 * pushkar-fonts.ts — the faces of The Rope Walkers of Pushkar.
 *
 * Rozha One, a high-contrast display face drawn for Latin and Devanagari alike
 * (the look of a hand-painted fair signboard), for titles, the drum count and
 * पुष्कर; Cormorant Garamond (shared with Walk Speed) for the story lines.
 * Through next/font like the app's other faces (no new dependency).
 */
import { Rozha_One } from 'next/font/google';
import { ghatDisplay } from './ghat-fonts';

export const pushkarDisplay = Rozha_One({ weight: ['400'], subsets: ['latin', 'devanagari'], display: 'swap' });

export const PK_DISPLAY = `${pushkarDisplay.style.fontFamily}, Georgia, serif`;
export const PK_STORY = `${ghatDisplay.style.fontFamily}, Georgia, serif`;
export const PK_BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
