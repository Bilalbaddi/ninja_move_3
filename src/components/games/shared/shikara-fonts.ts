/**
 * shikara-fonts.ts — the faces of Dal Lake.
 *
 * Cormorant Garamond, a graceful old-style serif, for the story and the cue
 * cards; Noto Nastaliq Urdu, the flowing hand of the signboards and the
 * painted shikara names of Srinagar, for the word شکارہ on the lake's plate.
 * Both through next/font like the app's other faces (no new dependency).
 * Importing this module also hands the serif to the canvas, so the countdown
 * is set in the same face.
 */
import { Cormorant_Garamond, Noto_Nastaliq_Urdu } from 'next/font/google';
import { setShikaraDisplayFont } from '@/lib/shikara/shikara-fx';

export const shikaraSerif = Cormorant_Garamond({ weight: ['500', '600', '700'], style: ['normal', 'italic'], subsets: ['latin'], display: 'swap' });
export const shikaraNastaliq = Noto_Nastaliq_Urdu({ weight: ['600'], subsets: ['arabic'], display: 'swap', preload: false });

export const SHIKARA_SERIF = shikaraSerif.style.fontFamily;
export const SHIKARA_NASTALIQ = shikaraNastaliq.style.fontFamily;

setShikaraDisplayFont(SHIKARA_SERIF);
