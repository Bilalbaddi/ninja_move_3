/**
 * mango-fonts.ts — the faces of Grandfather's orchard.
 *
 * Fraunces, a warm old-style serif, for the story and the signboard; Yatra
 * One, a Devanagari display face, for the word आंबा (mango, in Marathi, the
 * language of Ratnagiri). Both through next/font like the app's other faces
 * (no new dependency). Importing this module also hands the serif to the
 * canvas, so the countdown is set in the same face.
 */
import { Fraunces, Yatra_One } from 'next/font/google';
import { setMangoDisplayFont } from '@/lib/mango-season/mango-fx';

export const mangoSerif = Fraunces({ weight: ['500', '600', '700', '800'], style: ['normal', 'italic'], subsets: ['latin'], display: 'swap' });
export const mangoDevanagari = Yatra_One({ weight: '400', subsets: ['devanagari', 'latin'], display: 'swap' });

export const MANGO_SERIF = mangoSerif.style.fontFamily;
export const MANGO_DEVANAGARI = mangoDevanagari.style.fontFamily;

setMangoDisplayFont(MANGO_SERIF);
