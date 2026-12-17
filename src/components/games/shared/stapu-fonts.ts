/**
 * stapu-fonts.ts — the chalk handwriting of the Stapu lane.
 *
 * Kalam is an Indian-designed handwriting face with Devanagari, loaded through
 * next/font like the app's other faces (no new dependency). Importing this
 * module also hands the face to the canvas art, so the box numerals and the
 * countdown are written in the same chalk hand as the HUD.
 */
import { Kalam } from 'next/font/google';
import { setStapuChalkFont } from '@/lib/stapu/stapu-fx';

export const stapuChalk = Kalam({ weight: ['400', '700'], subsets: ['latin', 'devanagari'], display: 'swap' });

/** The CSS font-family of the chalk hand. */
export const STAPU_CHALK_FONT = stapuChalk.style.fontFamily;

setStapuChalkFont(STAPU_CHALK_FONT);
