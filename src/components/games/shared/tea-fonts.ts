/**
 * tea-fonts.ts — the faces of the tea garden.
 *
 * Fraunces, a warm, soft old-style serif with the look of an old estate's
 * printed tea label, for the story and the cue cards; Tiro Devanagari Hindi
 * for the Nepali spoken on the Darjeeling slopes (चिया बगान, "tea garden").
 * Both through next/font like the app's other faces (no new dependency).
 * Importing this module also hands the serif to the canvas, so the countdown
 * is set in the same face.
 */
import { Fraunces, Tiro_Devanagari_Hindi } from 'next/font/google';
import { setTeaDisplayFont } from '@/lib/tea-garden/tea-fx';

export const teaSerif = Fraunces({ weight: ['500', '600', '700'], style: ['normal', 'italic'], subsets: ['latin'], display: 'swap' });
export const teaDevanagari = Tiro_Devanagari_Hindi({ weight: ['400'], subsets: ['devanagari'], display: 'swap', preload: false });

export const TEA_SERIF = teaSerif.style.fontFamily;
export const TEA_DEVANAGARI = teaDevanagari.style.fontFamily;

setTeaDisplayFont(TEA_SERIF);
