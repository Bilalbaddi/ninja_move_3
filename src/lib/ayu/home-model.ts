/**
 * home-model.ts — the home page's catalogue, built on the server.
 *
 * Every registered (Next.js) game is shown. Levels of one game ("Stapu
 * Champion · Level 1/2/3") are folded into one collection card, so the page
 * reads as a library of worlds rather than ninety near-duplicate tiles.
 *
 * Images: the first one that exists in /public, in this order: the level's
 * film still (`<id>.mp4` → `<id>.jpg`), the intro poster, the setup card art,
 * the setup poster, then the instruction photo (`step-1.png`, which carries a
 * baked-in "STEP 1" badge and caption, so the card crops it tighter). A game
 * with none of these gets a drawn tile in its movement colour.
 */
import fs from 'fs';
import path from 'path';

import type { GameConfig } from '@/config/games/types';
import { DECK_COPY } from '@/config/isotropy/deck-copy';
import { activityParam } from '@/config/isotropy/five-activities';
import { introMediaFor } from '@/config/isotropy/intro-media';

import { AYU_AREAS, type AyuArea, type AyuCollection, type AyuHomeModel, type AyuLevel } from '@/lib/ayu/home-types';

export { AYU_AREAS };
export type { AyuArea, AyuCollection, AyuHomeModel, AyuLevel };

/** "Stapu Champion · Level 1" → "Stapu Champion". */
function baseName(name: string): string {
  return name.split(' · ')[0].trim();
}

/** "Stapu Champion · Level 1" → "Level 1", or null. */
function levelLabel(name: string): string | null {
  const part = name.split(' · ')[1];
  return part ? part.trim() : null;
}

/** "Stapu Champion · Level 1 — Lane Practice" → "Lane Practice", or null. */
function levelNameOf(config: GameConfig): string | null {
  const title = config.detailedInstructions?.title ?? '';
  const i = title.indexOf(' — ');
  return i < 0 ? null : title.slice(i + 3).trim() || null;
}

function firstSentence(s: string): string {
  const m = /^.*?[.!?](\s|$)/.exec(s.trim());
  return (m ? m[0] : s).trim();
}

function areaOf(config: GameConfig): AyuArea {
  const p = activityParam(config);
  return p && (AYU_AREAS as readonly string[]).includes(p) ? (p as AyuArea) : 'Mobility';
}

const PUBLIC_DIR = path.join(process.cwd(), 'public');
const existsCache = new Map<string, boolean>();

function exists(src: string | undefined | null): src is string {
  if (!src || !src.startsWith('/') || src.includes('placeholder')) return false;
  const hit = existsCache.get(src);
  if (hit !== undefined) return hit;
  let ok = false;
  try {
    ok = fs.statSync(path.join(PUBLIC_DIR, src)).isFile();
  } catch {
    ok = false;
  }
  existsCache.set(src, ok);
  return ok;
}

/** The best picture for one level, or null. */
function imageFor(config: GameConfig): { src: string; tight: boolean } | null {
  const media = introMediaFor(config.id);
  const still = media?.video ? media.video.replace(/\.mp4$/, '.jpg') : null;
  const scenic = [
    still,
    media?.poster,
    config.isotropySetup?.levelCard.cardImage,
    config.isotropySetup?.poster.heroImage,
  ];
  for (const src of scenic) if (exists(src)) return { src, tight: false };
  const step = config.basicInfo?.heroImage ?? config.instructions[0]?.image;
  if (exists(step)) return { src: step, tight: /step-\d/.test(step) };
  return null;
}

function blurbFor(config: GameConfig): string {
  const copy = DECK_COPY[config.id]?.does;
  if (copy) return copy;
  const tagline = config.basicInfo?.tagline?.trim();
  if (tagline) return tagline;
  return firstSentence(config.description);
}

/**
 * Build the home page.
 *
 * @param configs Every visible game config, in registry sort order.
 * @param featuredIds Level ids whose collections lead the page, in order.
 */
export function buildAyuHome(configs: readonly GameConfig[], featuredIds: readonly string[]): AyuHomeModel {
  const byKey = new Map<string, { configs: GameConfig[] }>();
  for (const config of configs) {
    if (config.durationSeconds <= 0) continue;
    const key = baseName(config.name);
    const entry = byKey.get(key) ?? { configs: [] };
    entry.configs.push(config);
    byKey.set(key, entry);
  }

  const library: AyuCollection[] = [];
  let activityCount = 0;
  for (const [key, { configs: levels }] of Array.from(byKey.entries())) {
    levels.sort((a, b) => a.sortOrder - b.sortOrder);
    const first = levels[0];
    const pic = levels.map(imageFor).find((p) => p !== null) ?? null;
    const secs = levels.map((l) => l.durationSeconds);
    const area = areaOf(first);
    const levelModels: AyuLevel[] = levels.map((l, i) => ({
      id: l.id,
      href: `/app/games/${l.id}`,
      label: levelLabel(l.name) ?? (levels.length > 1 ? `Level ${i + 1}` : 'Session'),
      levelName: levelNameOf(l),
      secs: l.durationSeconds,
    }));
    activityCount += levels.length;
    const blurb = blurbFor(first);
    library.push({
      key,
      name: key,
      area,
      blurb,
      image: pic?.src ?? null,
      tightCrop: pic?.tight ?? false,
      levels: levelModels,
      minSecs: Math.min(...secs),
      maxSecs: Math.max(...secs),
      search: [key, area, blurb, first.category, ...levelModels.map((l) => l.levelName ?? '')]
        .join(' ')
        .toLowerCase(),
    });
  }

  const featured: AyuCollection[] = [];
  for (const id of featuredIds) {
    const c = library.find((x) => x.levels.some((l) => l.id === id));
    if (c && !featured.includes(c)) featured.push(c);
  }

  const areaCounts = Object.fromEntries(AYU_AREAS.map((a) => [a, 0])) as Record<AyuArea, number>;
  for (const c of library) areaCounts[c.area] += 1;

  return { featured, library, activityCount, areaCounts };
}
