/**
 * hampi-fonts.ts — the faces of Hampi.
 *
 * Cinzel, a face drawn from inscriptions cut in stone, for the story and the
 * cue cards; Tiro Kannada for Kannada, the language of the Vijayanagara
 * inscriptions on Hampi's own temples (ಹಂಪಿ, "Hampi"). Both through next/font
 * like the app's other faces (no new dependency). Importing this module also
 * hands the display face to the canvas, so the countdown is set in it too.
 */
import { Cinzel, Tiro_Kannada } from 'next/font/google';
import { setHampiDisplayFont } from '@/lib/hampi/hampi-fx';

export const hampiDisplay = Cinzel({ weight: ['500', '600', '700'], subsets: ['latin'], display: 'swap' });
export const hampiKannada = Tiro_Kannada({ weight: ['400'], subsets: ['kannada'], display: 'swap', preload: false });

export const HAMPI_DISPLAY = hampiDisplay.style.fontFamily;
export const HAMPI_KANNADA = hampiKannada.style.fontFamily;

setHampiDisplayFont(HAMPI_DISPLAY);
