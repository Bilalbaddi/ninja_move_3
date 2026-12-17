/**
 * Third-party asset attributions — the ones a LICENCE requires, not the ones
 * courtesy suggests.
 *
 * `public/models/CREDITS.md` records the provenance of every third-party asset
 * in the repository. THIS file is the subset a reader of the product has a
 * right to see, because the licence says so, and it is data rather than prose
 * so that whatever renders it cannot drift from the obligation.
 *
 * Nothing renders this table yet — no `/legal/attributions` route exists in
 * this app — which is a known gap, not an oversight: see the note in
 * `public/models/CREDITS.md`. Until that route exists, the MIT notice this row
 * points at still ships beside the asset it credits
 * (`public/models/instruction-body/ROCKETBOX-LICENSE.txt`), which is what MIT
 * actually requires ("the copyright notice and this permission notice shall be
 * included in all copies").
 */

export interface AssetAttribution {
  /** The path in `public/` this credit is for. */
  readonly file: string;
  /** The work's title, as its author gives it. */
  readonly title: string;
  /** The author, as they wish to be credited. */
  readonly author: string;
  /** Where the original came from. */
  readonly sourceUrl: string;
  /** Human-readable licence name. */
  readonly licence: string;
  /** The licence deed. */
  readonly licenceUrl: string;
  /** What we changed, or null if nothing. */
  readonly modification: string | null;
}

export const ASSET_ATTRIBUTIONS: readonly AssetAttribution[] = Object.freeze([
  {
    // The instruction-scene demonstration body. MIT requires the copyright
    // and permission notice to travel with the work: it ships beside the
    // file as ROCKETBOX-LICENSE.txt and is linked from here.
    file: 'models/instruction-body/adult-female.glb',
    title: 'Microsoft Rocketbox Avatar Library — Female_Adult_09',
    author: 'Microsoft (Copyright (c) 2020 Microsoft)',
    sourceUrl: 'https://github.com/microsoft/Microsoft-Rocketbox',
    licence: 'MIT',
    licenceUrl: '/models/instruction-body/ROCKETBOX-LICENSE.txt',
    modification:
      'Converted from FBX to glTF (node names normalised, vertices welded, materials '
      + 'simplified, animation removed); colour textures re-coloured (top, trousers, '
      + 'shoes, skin and hair) and re-encoded as WebP; a waist sash added at runtime. '
      + 'Skeleton and skin weights unchanged.',
  },
]);
