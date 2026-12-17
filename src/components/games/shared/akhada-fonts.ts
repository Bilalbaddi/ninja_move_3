/**
 * akhada-fonts.ts — the faces of The Akhada.
 *
 * Teko, tall and condensed like the lettering on a kusti poster, for the
 * numbers and titles; Yatra One, a bold brush Devanagari, for the akhada's
 * signboard words (आखाडा, दंड); Cormorant Garamond (shared with Walk Speed)
 * for the story lines. Through next/font like the app's other faces (no new
 * dependency).
 */
import { Teko, Yatra_One } from 'next/font/google';
import { ghatDisplay } from './ghat-fonts';

export const akhadaDisplay = Teko({ weight: ['500', '600', '700'], subsets: ['latin'], display: 'swap' });
export const akhadaDevanagari = Yatra_One({ weight: ['400'], subsets: ['devanagari', 'latin'], display: 'swap', preload: false });

export const AKHADA_DISPLAY = `${akhadaDisplay.style.fontFamily}, 'Arial Narrow', system-ui, sans-serif`;
export const AKHADA_DEVANAGARI = `${akhadaDevanagari.style.fontFamily}, 'Noto Sans Devanagari', serif`;
export const AKHADA_STORY = `${ghatDisplay.style.fontFamily}, Georgia, serif`;
export const AKHADA_BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
