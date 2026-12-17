/**
 * monsoon-fonts.ts — the faces of the monsoon lane.
 *
 * Fraunces, a warm old-style serif, for the story and the cue cards; Mukta,
 * the clean Devanagari of Mumbai's blue enamel street plates, for the words
 * मान्सून गल्ली on the lane's name plate. Both through next/font like the
 * app's other faces (no new dependency). Importing this module also hands the
 * serif to the canvas, so the countdown is set in the same face.
 */
import { Fraunces, Mukta } from 'next/font/google';
import { setMonsoonDisplayFont } from '@/lib/monsoon-lane/monsoon-fx';

export const monsoonSerif = Fraunces({ weight: ['500', '600', '700', '800'], style: ['normal', 'italic'], subsets: ['latin'], display: 'swap' });
export const monsoonDevanagari = Mukta({ weight: ['600', '800'], subsets: ['devanagari', 'latin'], display: 'swap' });

export const MONSOON_SERIF = monsoonSerif.style.fontFamily;
export const MONSOON_DEVANAGARI = monsoonDevanagari.style.fontFamily;

setMonsoonDisplayFont(MONSOON_SERIF);
