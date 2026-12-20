/**
 * chai-fonts.ts — the faces of The Chai Stall.
 *
 * Baloo Chettan 2, a round, friendly display face drawn for Latin and
 * Malayalam alike (the look of a hand-painted Kerala shop board), for titles,
 * the clock and ചായ ("chaya", tea); Cormorant Garamond (shared with Walk Speed)
 * for the story lines. Self-hosted through next/font/local (files in ./fonts,
 * full character set, Latin and Malayalam): fetching it from Google at build
 * time broke the Vercel build when Google returned a font URL without a file
 * extension, which next/font's Google loader cannot read.
 */
import localFont from 'next/font/local';
import { ghatDisplay } from './ghat-fonts';

export const chaiDisplay = localFont({
  src: [
    { path: './fonts/BalooChettan2-500.ttf', weight: '500', style: 'normal' },
    { path: './fonts/BalooChettan2-700.ttf', weight: '700', style: 'normal' },
    { path: './fonts/BalooChettan2-800.ttf', weight: '800', style: 'normal' },
  ],
  display: 'swap',
});

export const CHAI_DISPLAY = `${chaiDisplay.style.fontFamily}, 'Trebuchet MS', system-ui, sans-serif`;
export const CHAI_STORY = `${ghatDisplay.style.fontFamily}, Georgia, serif`;
export const CHAI_BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
