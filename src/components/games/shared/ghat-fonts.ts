/**
 * ghat-fonts.ts — the faces of Evening on the Ghats.
 *
 * Cormorant Garamond, a calligraphic old-style serif, for the story and the
 * one line on screen; Tiro Devanagari Hindi for घाट ("ghat") and the
 * Devanagari on the title plate. Both through next/font like the app's other
 * faces (no new dependency).
 */
import { Cormorant_Garamond, Tiro_Devanagari_Hindi } from 'next/font/google';

export const ghatDisplay = Cormorant_Garamond({ weight: ['500', '600', '700'], subsets: ['latin'], display: 'swap' });
export const ghatDevanagari = Tiro_Devanagari_Hindi({ weight: ['400'], subsets: ['devanagari'], display: 'swap', preload: false });

export const GHAT_DISPLAY = `${ghatDisplay.style.fontFamily}, Georgia, serif`;
export const GHAT_DEVANAGARI = `${ghatDevanagari.style.fontFamily}, serif`;
export const GHAT_BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
