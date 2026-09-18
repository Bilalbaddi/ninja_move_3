'use client';
// Ported from kriya-v3-main/src/components/isotropy/body-silhouette.tsx. Adapted: none.

/**
 * BodySilhouette — the figure the whole product draws on.
 *
 * WHAT CHANGED, AND WHY (ADR-140)
 *
 * The previous body was a single hand-authored outline path inherited from the
 * prototype. At 72px it read as a grey blob, and Govind said so: "the body image
 * has to be changed to almost human looking one", with references — a glowing
 * low-poly human. The path could not get there; its proportions were wrong
 * (short legs, wide hips, stub arms, no neck) and a bezier outline is the
 * hardest possible thing to tune anatomically.
 *
 * So the figure is no longer an outline. It is the UNION of anatomical
 * primitives — head, neck, trunk, deltoids, pelvis, and tapered capsules for
 * every limb segment — laid out on the 8-head canon: crown 8, chin 31,
 * shoulder 46, navel 80, crotch 103, knee 147, sole 191, on a 120x200 box.
 * Proportions are now numbers you can read and adjust one at a time, which is
 * why this one looks human and the last one did not.
 *
 * THE UNION IS DRAWN WITH MASKS, NOT WITH A PATH.
 *
 * `<clipPath>` unions only fills, so a stroked capsule cannot join one. A
 * `<mask>` renders normally, so strokes count — which is what lets a limb be a
 * single line with a round cap instead of an outline nobody can edit.
 *
 * The rim is the same trick twice: white at `grow`, black at exact size. The
 * difference is a clean outline of the UNION with no internal seams — the thing
 * you cannot get by stroking the primitives, which draws every hidden edge.
 *
 * THE M54.7 12.3L61.6 11.4M54.7 12.3L54.6 18.2M54.7 12.3L59.1 16.5M54.7 12.3L58.2 8.4M54.7 12.3L53.7 12M54.7 12.3L51.9 16.5M61.6 11.4L59.1 16.5M61.6 11.4L66.4 15.8M61.6 11.4L58.2 8.4M61.6 11.4L63.6 9.3M61.6 11.4L67.2 12.9M54.6 18.2L59.1 16.5M54.6 18.2L59.4 23.2M54.6 18.2L51.9 16.5M54.6 18.2L51.9 21.9M59.1 16.5L66.4 15.8M59.1 16.5L59.4 23.2M66.4 15.8L59.4 23.2M66.4 15.8L67.2 12.9M66.4 15.8L68.1 18.3M59.4 23.2L61.7 31M59.4 23.2L68.1 18.3M59.4 23.2L51.9 21.9M59.4 23.2L68.1 23.7M59.4 23.2L53.7 26.4M59.4 23.2L65.4 28.2M61.7 31L59.3 36.9M61.7 31L53.7 26.4M61.7 31L65.4 28.2M61.7 31L54.6 31.8M61.7 31L65.4 33.6M59.3 36.9L61.2 44.7M59.3 36.9L54.6 31.8M59.3 36.9L65.4 33.6M59.3 36.9L54.6 37.2M59.3 36.9L65.4 39M53.8 45.3L61.2 44.7M53.8 45.3L52.8 51.8M53.8 45.3L59 51.5M53.8 45.3L54.6 37.2M53.8 45.3L51.9 41.7M53.8 45.3L47.4 45.3M61.2 44.7L68.8 45.4M61.2 44.7L59 51.5M61.2 44.7L66.2 51M61.2 44.7L54.6 37.2M61.2 44.7L65.4 39M61.2 44.7L69 42.6M68.8 45.4L66.2 51M68.8 45.4L69 42.6M68.8 45.4L73.5 46.2M46.4 50.9L52.8 51.8M46.4 50.9L44.6 57M46.4 50.9L47.4 45.3M46.4 50.9L42 48.9M52.8 51.8L59 51.5M52.8 51.8L44.6 57M52.8 51.8L54 58.7M52.8 51.8L47.4 45.3M59 51.5L66.2 51M59 51.5L54 58.7M59 51.5L61.7 56.9M66.2 51L75.1 49.7M66.2 51L61.7 56.9M66.2 51L68.1 56.7M66.2 51L73.5 46.2M75.1 49.7L68.1 56.7M75.1 49.7L74 57.3M75.1 49.7L73.5 46.2M75.1 49.7L78 48.9M75.1 49.7L81.6 52.5M44.6 57L54 58.7M44.6 57L44.2 62.3M44.6 57L42 48.9M44.6 57L38.4 52.5M44.6 57L38.4 57.9M54 58.7L61.7 56.9M54 58.7L44.2 62.3M54 58.7L54.3 62.4M61.7 56.9L68.1 56.7M61.7 56.9L54.3 62.4M61.7 56.9L61.1 64.2M61.7 56.9L67.2 64.9M68.1 56.7L74 57.3M68.1 56.7L67.2 64.9M68.1 56.7L73.6 62.7M74 57.3L73.6 62.7M74 57.3L81.6 52.5M74 57.3L81.6 57.9M39.8 63.8L44.2 62.3M39.8 63.8L43.9 70.5M39.8 63.8L38.4 57.9M39.8 63.8L38.4 63.3M39.8 63.8L37.5 68.7M44.2 62.3L54.3 62.4M44.2 62.3L43.9 70.5M44.2 62.3L53.7 69.5M44.2 62.3L38.4 57.9M44.2 62.3L47.4 72.3M54.3 62.4L61.1 64.2M54.3 62.4L53.7 69.5M61.1 64.2L67.2 64.9M61.1 64.2L53.7 69.5M61.1 64.2L59.6 70.1M67.2 64.9L73.6 62.7M67.2 64.9L59.6 70.1M67.2 64.9L68.5 70.7M73.6 62.7L68.5 70.7M73.6 62.7L75.6 71.5M73.6 62.7L81.6 57.9M73.6 62.7L81.6 63.3M73.6 62.7L72.6 72.3M43.9 70.5L39.7 77.1M43.9 70.5L37.5 68.7M43.9 70.5L47.4 72.3M43.9 70.5L36.6 74.1M43.9 70.5L45.6 77.7M53.7 69.5L59.6 70.1M53.7 69.5L53.8 78.3M53.7 69.5L47.4 72.3M59.6 70.1L68.5 70.7M59.6 70.1L53.8 78.3M59.6 70.1L60.9 78M68.5 70.7L60.9 78M68.5 70.7L66.8 78.6M68.5 70.7L72.6 72.3M68.5 70.7L71.7 77.7M75.6 71.5L76.8 78.9M75.6 71.5L81.6 63.3M75.6 71.5L82.5 68.7M75.6 71.5L72.6 72.3M75.6 71.5L83.4 74.1M39.7 77.1L39.2 82.8M39.7 77.1L36.6 74.1M39.7 77.1L45.6 77.7M39.7 77.1L36.6 79.5M39.7 77.1L44.7 83.1M53.8 78.3L60.9 78M53.8 78.3L51.8 82.7M53.8 78.3L60.5 84.7M53.8 78.3L47.4 72.3M53.8 78.3L45.6 77.7M53.8 78.3L49.2 81.3M60.9 78L66.8 78.6M60.9 78L60.5 84.7M66.8 78.6L60.5 84.7M66.8 78.6L69 84.6M66.8 78.6L71.7 77.7M76.8 78.9L82.7 78.2M76.8 78.9L76.7 83.9M76.8 78.9L72.6 72.3M76.8 78.9L83.4 74.1M76.8 78.9L71.7 77.7M76.8 78.9L83.4 79.5M76.8 78.9L74.4 82.2M82.7 78.2L83.4 74.1M82.7 78.2L83.4 79.5M39.2 82.8L36.6 79.5M39.2 82.8L44.7 83.1M39.2 82.8L37.5 84.9M39.2 82.8L43.8 88.5M51.8 82.7L60.5 84.7M51.8 82.7L53.2 89.6M51.8 82.7L49.2 81.3M51.8 82.7L49.2 86.7M60.5 84.7L69 84.6M60.5 84.7L53.2 89.6M60.5 84.7L60.5 90.6M60.5 84.7L68.2 89M69 84.6L68.2 89M69 84.6L71.7 77.7M69 84.6L70.8 85.8M76.7 83.9L83.4 79.5M76.7 83.9L74.4 82.2M76.7 83.9L82.5 84.9M76.7 83.9L76.2 87.6M53.2 89.6L60.5 90.6M53.2 89.6L52 97.6M53.2 89.6L49.2 86.7M53.2 89.6L45.6 93M60.5 90.6L68.2 89M60.5 90.6L52 97.6M60.5 90.6L61.8 96M68.2 89L61.8 96M68.2 89L68.7 95.6M68.2 89L70.8 85.8M68.2 89L72.6 91.2M76.8 90.6L82.3 91.6M76.8 90.6L76.2 87.6M76.8 90.6L83.4 90.3M76.8 90.6L76.2 94.8M82.3 91.6L83.4 90.3M82.3 91.6L76.2 94.8M82.3 91.6L83.4 95.7M39.3 98.6L38.3 102.7M39.3 98.6L44.6 104.3M39.3 98.6L45.6 93M39.3 98.6L36.6 95.7M39.3 98.6L36.6 101.1M52 97.6L61.8 96M52 97.6L44.6 104.3M52 97.6L53.5 104M52 97.6L45.6 93M52 97.6L59.1 104.7M61.8 96L68.7 95.6M61.8 96L61.6 104.3M61.8 96L69 103M61.8 96L59.1 104.7M68.7 95.6L74.2 96.3M68.7 95.6L69 103M68.7 95.6L72.6 91.2M74.2 96.3L69 103M74.2 96.3L76 105M74.2 96.3L72.6 91.2M74.2 96.3L76.2 94.8M74.2 96.3L83.4 101.1M38.3 102.7L44.6 104.3M38.3 102.7L39.2 109.3M38.3 102.7L36.6 101.1M38.3 102.7L35.7 106.5M44.6 104.3L53.5 104M44.6 104.3L39.2 109.3M44.6 104.3L45.3 111.2M44.6 104.3L51.4 109.5M44.6 104.3L45.6 93M53.5 104L51.4 109.5M53.5 104L59.1 104.7M61.6 104.3L69 103M61.6 104.3L69.4 109.3M61.6 104.3L59.1 104.7M61.6 104.3L61.8 109.2M69 103L76 105M69 103L69.4 109.3M76 105L69.4 109.3M76 105L75.2 111.4M76 105L82.6 111.2M76 105L83.4 101.1M76 105L84.3 106.5M39.2 109.3L45.3 111.2M39.2 109.3L39.7 115.8M39.2 109.3L35.7 106.5M39.2 109.3L36.6 111.9M45.3 111.2L51.4 109.5M45.3 111.2L39.7 115.8M45.3 111.2L44.1 118.8M45.3 111.2L52.9 118.1M51.4 109.5L52.9 118.1M51.4 109.5L59.1 104.7M51.4 109.5L58.2 112.8M69.4 109.3L75.2 111.4M69.4 109.3L67.9 117M69.4 109.3L61.8 109.2M75.2 111.4L82.6 111.2M75.2 111.4L67.9 117M75.2 111.4L75.5 115.6M82.6 111.2L75.5 115.6M82.6 111.2L84.3 106.5M82.6 111.2L83.4 111.9M82.6 111.2L83.4 117.3M39.7 115.8L44.1 118.8M39.7 115.8L36.6 111.9M39.7 115.8L36.6 117.3M39.7 115.8L42 120M44.1 118.8L52.9 118.1M44.1 118.8L45.9 123.9M44.1 118.8L42 120M52.9 118.1L45.9 123.9M52.9 118.1L54.6 124.9M52.9 118.1L58.2 112.8M52.9 118.1L58.2 120M67.9 117L75.5 115.6M67.9 117L68.6 124.8M67.9 117L76.3 123.6M67.9 117L61.8 109.2M67.9 117L61.8 116.4M67.9 117L61.8 123.6M75.5 115.6L76.3 123.6M75.5 115.6L83.4 117.3M75.5 115.6L78 120M45.9 123.9L54.6 124.9M45.9 123.9L46.2 130M45.9 123.9L42 120M45.9 123.9L42.9 125.4M54.6 124.9L46.2 130M54.6 124.9L53.5 130.8M54.6 124.9L58.2 120M54.6 124.9L58.2 127.2M68.6 124.8L76.3 123.6M68.6 124.8L69.5 131M68.6 124.8L61.8 123.6M68.6 124.8L77.1 125.4M68.6 124.8L62.7 129M76.3 123.6L78 120M76.3 123.6L77.1 125.4M46.2 130L53.5 130.8M46.2 130L47.3 137.7M46.2 130L42.9 125.4M46.2 130L42 130.8M46.2 130L42 136.2M53.5 130.8L47.3 137.7M53.5 130.8L54 135.8M53.5 130.8L58.2 127.2M53.5 130.8L57.3 132.6M69.5 131L75.9 131.4M69.5 131L66.3 138.7M69.5 131L74 137.1M69.5 131L77.1 125.4M69.5 131L62.7 129M69.5 131L62.7 134.4M75.9 131.4L74 137.1M75.9 131.4L77.1 125.4M75.9 131.4L78 130.8M75.9 131.4L78 136.2M47.3 137.7L54 135.8M47.3 137.7L44.7 142.3M47.3 137.7L51.8 144.7M47.3 137.7L42 136.2M47.3 137.7L42 141.6M54 135.8L51.8 144.7M54 135.8L57.3 132.6M54 135.8L57.3 138M66.3 138.7L74 137.1M66.3 138.7L68.6 142.3M66.3 138.7L62.7 134.4M66.3 138.7L62.7 139.8M74 137.1L68.6 142.3M74 137.1L78 136.2M74 137.1L78 141.6M44.7 142.3L51.8 144.7M44.7 142.3L44.6 149M44.7 142.3L42 141.6M44.7 142.3L42 147M51.8 144.7L44.6 149M51.8 144.7L53.1 149.2M51.8 144.7L57.3 138M51.8 144.7L57.3 143.4M51.8 144.7L57.3 148.8M68.6 142.3L76.9 145.4M68.6 142.3L67.6 149.7M68.6 142.3L62.7 139.8M68.6 142.3L78 141.6M68.6 142.3L62.7 145.2M76.9 145.4L67.6 149.7M76.9 145.4L75.5 150.2M76.9 145.4L78 141.6M76.9 145.4L78 147M44.6 149L53.1 149.2M44.6 149L46.5 156.1M44.6 149L42 147M44.6 149L43.8 152.4M53.1 149.2L46.5 156.1M53.1 149.2L57.3 148.8M53.1 149.2L54.6 153.3M67.6 149.7L75.5 150.2M67.6 149.7L66.2 155.7M67.6 149.7L62.7 145.2M67.6 149.7L63.6 150.6M67.6 149.7L76.2 152.4M67.6 149.7L65.4 155.1M75.5 150.2L78 147M75.5 150.2L76.2 152.4M46.5 156.1L52.1 158.8M46.5 156.1L43.8 152.4M46.5 156.1L54.6 153.3M46.5 156.1L44.7 157.8M52.1 158.8L46.7 164.3M52.1 158.8L53.9 162.9M52.1 158.8L54.6 153.3M52.1 158.8L44.7 157.8M52.1 158.8L55.5 158.7M52.1 158.8L45.6 163.2M66.2 155.7L68.9 163.4M66.2 155.7L76.2 152.4M66.2 155.7L65.4 155.1M66.2 155.7L75.3 157.8M66.2 155.7L64.5 160.5M46.7 164.3L53.9 162.9M46.7 164.3L51.6 169.8M46.7 164.3L45.6 163.2M46.7 164.3L45.6 168.6M53.9 162.9L51.6 169.8M53.9 162.9L55.5 158.7M53.9 162.9L55.5 164.1M68.9 163.4L67.1 169.3M68.9 163.4L75.3 157.8M68.9 163.4L64.5 160.5M68.9 163.4L74.4 163.2M68.9 163.4L64.5 165.9M68.9 163.4L74.4 168.6M51.6 169.8L52.6 176.8M51.6 169.8L55.5 164.1M51.6 169.8L45.6 168.6M51.6 169.8L55.5 169.5M51.6 169.8L45.6 174M51.6 169.8L55.5 174.9M67.1 169.3L68.8 177.3M67.1 169.3L64.5 165.9M67.1 169.3L74.4 168.6M67.1 169.3L64.5 171.3M67.1 169.3L74.4 174M52.6 176.8L51.6 184.3M52.6 176.8L45.6 174M52.6 176.8L55.5 174.9M52.6 176.8L45.6 179.4M52.6 176.8L56.4 180.3M68.8 177.3L68.3 183M68.8 177.3L64.5 171.3M68.8 177.3L74.4 174M68.8 177.3L64.5 176.7M68.8 177.3L74.4 179.4M68.8 177.3L64.5 182.1M46.4 185.2L51.6 184.3M46.4 185.2L45.6 179.4M46.4 185.2L45.6 184.8M46.4 185.2L47.4 190.2M51.6 184.3L45.6 179.4M51.6 184.3L56.4 180.3M51.6 184.3L56.4 185.7M51.6 184.3L47.4 190.2M51.6 184.3L53.7 190.2M68.3 183L74.4 179.4M68.3 183L64.5 182.1M68.3 183L74.4 184.8M68.3 183L63.6 187.5M68.3 183L71.7 190.2M58.2 8.4L63.6 9.3M58.2 8.4L53.7 12M63.6 9.3L67.2 12.9M53.7 12L51.9 16.5M67.2 12.9L68.1 18.3M51.9 16.5L51.9 21.9M68.1 18.3L68.1 23.7M51.9 21.9L53.7 26.4M68.1 23.7L65.4 28.2M53.7 26.4L54.6 31.8M65.4 28.2L65.4 33.6M54.6 31.8L54.6 37.2M65.4 33.6L65.4 39M54.6 37.2L51.9 41.7M65.4 39L69 42.6M51.9 41.7L47.4 45.3M69 42.6L73.5 46.2M42 48.9L38.4 52.5M78 48.9L81.6 52.5M38.4 52.5L38.4 57.9M81.6 52.5L81.6 57.9M38.4 57.9L38.4 63.3M38.4 57.9L37.5 68.7M81.6 57.9L81.6 63.3M81.6 57.9L82.5 68.7M38.4 63.3L37.5 68.7M81.6 63.3L82.5 68.7M37.5 68.7L36.6 74.1M82.5 68.7L83.4 74.1M47.4 72.3L45.6 77.7M72.6 72.3L71.7 77.7M36.6 74.1L36.6 79.5M83.4 74.1L83.4 79.5M45.6 77.7L49.2 81.3M45.6 77.7L44.7 83.1M71.7 77.7L74.4 82.2M36.6 79.5L37.5 84.9M36.6 79.5L36.6 90.3M83.4 79.5L82.5 84.9M83.4 79.5L83.4 90.3M49.2 81.3L49.2 86.7M44.7 83.1L43.8 88.5M37.5 84.9L43.8 88.5M37.5 84.9L36.6 90.3M82.5 84.9L76.2 87.6M82.5 84.9L83.4 90.3M70.8 85.8L72.6 91.2M49.2 86.7L45.6 93M76.2 87.6L83.4 90.3M43.8 88.5L36.6 90.3M43.8 88.5L45.6 93M36.6 90.3L45.6 93M36.6 90.3L36.6 95.7M83.4 90.3L83.4 95.7M72.6 91.2L76.2 94.8M45.6 93L36.6 95.7M76.2 94.8L83.4 95.7M76.2 94.8L83.4 101.1M36.6 95.7L36.6 101.1M36.6 95.7L35.7 106.5M83.4 95.7L83.4 101.1M83.4 95.7L84.3 106.5M36.6 101.1L35.7 106.5M83.4 101.1L84.3 106.5M59.1 104.7L58.2 112.8M35.7 106.5L36.6 111.9M35.7 106.5L36.6 117.3M84.3 106.5L83.4 111.9M84.3 106.5L83.4 117.3M61.8 109.2L61.8 116.4M36.6 111.9L36.6 117.3M83.4 111.9L83.4 117.3M58.2 112.8L58.2 120M61.8 116.4L61.8 123.6M36.6 117.3L42 120M36.6 117.3L42.9 125.4M83.4 117.3L78 120M83.4 117.3L77.1 125.4M42 120L42.9 125.4M58.2 120L58.2 127.2M78 120L77.1 125.4M61.8 123.6L62.7 129M42.9 125.4L42 130.8M77.1 125.4L78 130.8M58.2 127.2L57.3 132.6M62.7 129L62.7 134.4M42 130.8L42 136.2M78 130.8L78 136.2M57.3 132.6L57.3 138M62.7 134.4L62.7 139.8M42 136.2L42 141.6M78 136.2L78 141.6M57.3 138L57.3 143.4M62.7 139.8L62.7 145.2M42 141.6L42 147M78 141.6L78 147M57.3 143.4L57.3 148.8M62.7 145.2L63.6 150.6M42 147L43.8 152.4M42 147L44.7 157.8M78 147L76.2 152.4M78 147L75.3 157.8M57.3 148.8L54.6 153.3M63.6 150.6L65.4 155.1M43.8 152.4L44.7 157.8M76.2 152.4L75.3 157.8M54.6 153.3L55.5 158.7M65.4 155.1L64.5 160.5M44.7 157.8L45.6 163.2M44.7 157.8L45.6 168.6M75.3 157.8L74.4 163.2M75.3 157.8L74.4 168.6M55.5 158.7L55.5 164.1M64.5 160.5L64.5 165.9M45.6 163.2L45.6 168.6M74.4 163.2L74.4 168.6M55.5 164.1L55.5 169.5M64.5 165.9L64.5 171.3M45.6 168.6L45.6 174M74.4 168.6L74.4 174M55.5 169.5L55.5 174.9M64.5 171.3L64.5 176.7M45.6 174L45.6 179.4M74.4 174L74.4 179.4M55.5 174.9L56.4 180.3M64.5 176.7L64.5 182.1M74.4 179.4L74.4 184.8M56.4 180.3L56.4 185.7M64.5 182.1L63.6 187.5M45.6 184.8L47.4 190.2M74.4 184.8L71.7 190.2M56.4 185.7L53.7 190.2M63.6 187.5L71.7 190.2M47.4 190.2L53.7 190.2 is a Delaunay triangulation over points sampled inside that union,
 * generated once offline and shipped as one path. One element, ~11 KB of `d`,
 * no runtime geometry. Every edge lies inside the body by construction, so it
 * never has to be clipped to look right.
 *
 * ONE BODY, ONE SET OF CENTRES. `MiniHeatMap` — the report, the briefing, the
 * world and life screens — draws from these same exports. A muscle that glows
 * at the shoulder in one place and the collarbone in another is two claims
 * about one body.
 */

import React, { useId } from 'react';

import {
  BODY_MESH_D,
  BODY_PRIMS,
  REGION_SPLIT,
  REGION_XY,
} from '@/config/isotropy/body-geometry';

/** Re-exported so the drawing and its numbers stay one import away. */
export { BODY_MESH_D, BODY_PRIMS, REGION_SPLIT, REGION_XY };
export type { BodyPrim } from '@/config/isotropy/body-geometry';

/**
 * The primitives as SVG, optionally fattened.
 *
 * `grow` is what makes the rim possible: the same set at +1.3 and at 0, one
 * masked out of the other.
 */
export function BodyShapes({ grow = 0 }: { grow?: number }): React.ReactElement {
  return (
    <>
      {BODY_PRIMS.map((p, i) => {
        if (p.k === 'e') {
          return (
            <ellipse
              key={i}
              cx={p.x}
              cy={p.y}
              rx={p.rx + grow}
              ry={p.ry + grow}
              transform={p.rot ? `rotate(${p.rot} ${p.x} ${p.y})` : undefined}
            />
          );
        }
        if (p.k === 'c') {
          return (
            <line
              key={i}
              x1={p.x1}
              y1={p.y1}
              x2={p.x2}
              y2={p.y2}
              strokeWidth={p.w + grow * 2}
              strokeLinecap="round"
            />
          );
        }
        return (
          <polygon
            key={i}
            points={p.pts}
            strokeWidth={grow ? grow * 2 : undefined}
            strokeLinejoin="round"
          />
        );
      })}
    </>
  );
}

export interface BodySilhouetteProps {
  /** The region to light. An unknown name lights nothing rather than guessing. */
  region: string;
  /** The bloom colour. */
  colour: string;
  /**
   * Multiplier on the bloom radius. The centres are never scaled — where a
   * region is is not a matter of presentation — but at 72px a radius tuned for
   * a 104px figure covers half the body, so the compact deck passes ~0.8.
   */
  spread?: number;
  className?: string;
}

/**
 * One region lit on the figure.
 *
 * Decorative by construction: the region is named in text beside every use, so
 * the drawing repeats information rather than carrying it, and it is hidden from
 * assistive technology.
 */
export function BodySilhouette({
  region,
  colour,
  spread = 1,
  className,
}: BodySilhouetteProps): React.ReactElement {
  const uid = useId().replace(/:/g, '');
  const body = `bs-b-${uid}`;
  const rim = `bs-r-${uid}`;
  const glow = `bs-g-${uid}`;
  const spot = REGION_XY[region];
  const split = REGION_SPLIT[region];
  const r = spot ? spot[2] * spread : 0;

  return (
    <svg viewBox="0 0 120 200" aria-hidden="true" className={className} focusable="false">
      <defs>
        <mask id={body}>
          <g fill="#fff" stroke="#fff">
            <BodyShapes />
          </g>
        </mask>
        {/* grown minus exact = the union's own outline, seamless */}
        <mask id={rim}>
          <g fill="#fff" stroke="#fff">
            <BodyShapes grow={1.3} />
          </g>
          <g fill="#000" stroke="#000">
            <BodyShapes />
          </g>
        </mask>
        <radialGradient id={glow}>
          <stop offset="0" stopColor={colour} stopOpacity=".95" />
          <stop offset="0.45" stopColor={colour} stopOpacity=".35" />
          <stop offset="1" stopColor={colour} stopOpacity="0" />
        </radialGradient>
      </defs>

      <g mask={`url(#${body})`}>
        <rect x="0" y="0" width="120" height="200" fill="rgba(255,255,255,.05)" />
        <path
          className="bs-mesh"
          d={BODY_MESH_D}
          fill="none"
          stroke="rgba(159,230,255,.42)"
          strokeWidth="0.32"
        />
        {spot ? (
          split ? (
            <g className="bs-bloom">
              <circle cx={spot[0] - split} cy={spot[1]} r={r} fill={`url(#${glow})`} />
              <circle cx={spot[0] + split} cy={spot[1]} r={r} fill={`url(#${glow})`} />
            </g>
          ) : (
            <circle
              className="bs-bloom"
              cx={spot[0]}
              cy={spot[1]}
              r={r}
              fill={`url(#${glow})`}
            />
          )
        ) : null}
      </g>

      <rect
        className="bs-rim"
        x="0"
        y="0"
        width="120"
        height="200"
        fill="rgba(143,216,255,.9)"
        mask={`url(#${rim})`}
      />
    </svg>
  );
}

export default BodySilhouette;
