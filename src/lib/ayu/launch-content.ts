/**
 * launch-content.ts — what the Ayu setup flow (About you → How to play →
 * Camera setup → 3-2-1) says for one activity.
 *
 * Three activities carry the exact copy from the "Ayu Plus Game Launch"
 * prototype (Stapu Champion L1, Kathak Chakkar L1, Mango Season L1). Every
 * other activity's copy is built from its own config: the level name, the
 * one-line deck sentence, the quick steps (or Great Warrior "how to play"),
 * the safety notice and the calibration line. Client-safe: no fs.
 */
import type { GameConfig } from '@/config/games/types';
import { DECK_COPY } from '@/config/isotropy/deck-copy';
import { activityParam } from '@/config/isotropy/five-activities';
import { introMediaFor } from '@/config/isotropy/intro-media';

export type LaunchIcon = 'phone' | 'user' | 'foot' | 'move' | 'repeat' | 'frame' | 'clock' | 'heart' | 'check';

export interface LaunchStep {
  icon: LaunchIcon;
  title: string;
  text: string;
}

export interface LaunchContent {
  /** "Stapu Champion". */
  title: string;
  /** "Level 1", or null for a game with no levels. */
  level: string | null;
  /** "Lane Practice" — the small line above the title. */
  chapter: string;
  /** "2 min". */
  duration: string;
  /** One or two sentences under the title. */
  desc: string;
  /** "Balance", "Reflex", … */
  area: string;
  /** "Standing", "Seated", "Standing or seated". */
  posture: string;
  /** Exactly three. */
  steps: LaunchStep[];
  safety: string;
  /** The camera step's lead: how to stand for the frame check. */
  frame: string;
  /** The full list behind "View detailed instructions". */
  details: string[];
  /** Pictures to try, best first. The screen falls back to a drawn tile. */
  images: string[];
}

/* ── the prototype's own copy ─────────────────────────────────────────── */

type Curated = Pick<LaunchContent, 'chapter' | 'duration' | 'desc' | 'steps' | 'safety' | 'frame' | 'details'>;

const CURATED: Readonly<Record<string, Curated>> = {
  'stapu-champion-l1': {
    chapter: 'Lane Practice',
    duration: '2 min',
    desc: 'Tap glowing chalk boxes with one foot while balancing on the other.',
    steps: [
      { icon: 'phone', title: 'Set up your space', text: 'Phone upright, about 3 metres away. Keep a chair within reach.' },
      { icon: 'user', title: 'Stand on one leg', text: 'Hands on hips. Keep your supporting foot planted.' },
      { icon: 'foot', title: 'Tap the glowing boxes', text: 'Tap lightly with the other foot, without putting weight on it. Switch legs after five rounds.' },
    ],
    safety: 'Keep a chair within reach. Stop if anything feels sore.',
    frame: 'Stand tall, hands on hips. Whole body in view.',
    details: [
      'Keep your chair a little behind you, on the side of the tapping foot.',
      'Start on both feet while the camera measures you.',
      'Stand on your right leg, tap with your left foot, and bring it back.',
      'Rest the tapping foot between taps if needed.',
      'Five rounds of two boxes, then swap legs.',
    ],
  },
  'kathak-chakkar-l1': {
    chapter: 'First Lesson',
    duration: '3½ min',
    desc: 'Turn halfway around in small steps, then finish in stillness.',
    steps: [
      { icon: 'phone', title: 'Clear your space', text: 'Phone upright, about 3 metres away. Keep a chair within reach and a clear 1 m circle.' },
      { icon: 'repeat', title: 'Turn with the tabla', text: 'Take small steps until your back faces the camera.' },
      { icon: 'user', title: 'Finish in stillness', text: 'Feet together, hands joined at chest. Hold for 3 seconds. Turn back on the next call.' },
    ],
    safety: 'Turn slowly. If dizzy, pause. Active vertigo requires clinician clearance.',
    frame: 'Face the camera with your arms relaxed.',
    details: [
      'Stand facing the camera and allow it to measure you.',
      'Turn half-way in the direction called.',
      'When the tabla stops, hold still for 3 seconds.',
      'On the next call turn back to the front. Rest before the next turn.',
    ],
  },
  'mango-season-l1': {
    chapter: 'Low Branches',
    duration: '1½ min',
    desc: 'Reach for a mango, land softly and squat to place it in the basket.',
    steps: [
      { icon: 'phone', title: 'Prepare your space', text: 'Phone upright, 3 metres away. Use a non-slippery floor.' },
      { icon: 'move', title: 'Jump, reach and land', text: 'Touch the glowing mango with both hands. Land softly and hold for 2 seconds.' },
      { icon: 'user', title: 'Squat to collect', text: 'Lower the mango into the basket, stand tall and repeat for 3 mangoes.' },
    ],
    safety:
      'Skip if you have knee, hip, ankle or back pain, or have been advised to avoid jumping or deep squats. Use bare feet or shoes, never socks.',
    frame: 'Stand tall with hands and feet visible. Raise both arms once.',
    details: [
      'The camera learns your reach when you raise both arms.',
      'Jump from both feet and land on both feet with your knees slightly bent.',
      'Hold the landing steady for 2 seconds.',
      'Squat until hips are about level with knees, then stand tall.',
    ],
  },
};

/* ── helpers ──────────────────────────────────────────────────────────── */

/** "Stapu Champion · Level 1" → "Stapu Champion". */
export function launchBaseName(name: string): string {
  return name.split(' · ')[0].trim();
}

function levelOf(name: string): string | null {
  const part = name.split(' · ')[1];
  return part ? part.trim() : null;
}

/** "Stapu Champion · Level 1 — Lane Practice" → "Lane Practice". */
function chapterOf(config: GameConfig): string | null {
  const title = config.detailedInstructions?.title ?? '';
  const i = title.indexOf(' — ');
  if (i >= 0) return title.slice(i + 3).trim() || null;
  const lt = config.missionInfo?.story.levelTitle ?? '';
  const j = lt.indexOf(' — ');
  return j >= 0 ? lt.slice(j + 3).trim() || null : null;
}

/** 120 → "2 min", 90 → "1½ min", 30 → "30 sec". */
export function formatDuration(secs: number): string {
  if (secs <= 0) return 'Your pace';
  if (secs < 60) return `${secs} sec`;
  const whole = Math.floor(secs / 60);
  const rest = secs % 60;
  if (rest === 0) return `${whole} min`;
  if (rest === 30) return `${whole}½ min`;
  return `${Math.round(secs / 60)} min`;
}

function firstSentence(s: string): string {
  const m = /^.*?[.!?](\s|$)/.exec(s.trim());
  return (m ? m[0] : s).trim();
}

/** Drop the "STEP 1"-style shouting some old copy carries. */
function tidy(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

const SETUP_RE = /\b(phone|camera|metres?|meters?|in view|visible|in frame|in the picture|lit|space)\b/i;
const POSITION_RE = /\b(stand|sit|lie|kneel|feet|hands? on|arms?|position|face the|chair|mat)\b/i;
const REPEAT_RE = /\b(switch|swap|repeat|again|other (leg|side|arm)|rounds?)\b/i;
const FOOT_RE = /\b(foot|feet|toe|step|hop|march|kick|walk)\b/i;

function iconFor(text: string, slot: number): LaunchIcon {
  if (slot === 0 && SETUP_RE.test(text)) return 'phone';
  if (REPEAT_RE.test(text) && slot === 2) return 'repeat';
  if (slot === 1 && POSITION_RE.test(text)) return 'user';
  if (FOOT_RE.test(text)) return 'foot';
  return slot === 0 ? 'phone' : slot === 1 ? 'user' : 'move';
}

const SLOT_TITLES: readonly [string, string, string] = ['Set up your space', 'Get into position', 'Play the activity'];

/** The full step list, from the richest source the config has. */
function stepListOf(config: GameConfig): string[] {
  const lists = [
    config.detailedInstructions?.quickSteps,
    config.missionInfo?.howToPlay,
    config.instructions?.map((i) => i.text),
  ];
  for (const l of lists) {
    const clean = (l ?? []).map(tidy).filter(Boolean);
    if (clean.length > 0) return Array.from(new Set(clean));
  }
  return [];
}

/**
 * Three summary steps from the full list: the first one about the phone or
 * space, the first one about how to stand after it, and the first action
 * after that. Gaps are filled in list order; missing ones get plain defaults.
 */
function summarise(list: string[], config: GameConfig): LaunchStep[] {
  const used = new Set<number>();
  const pick = (re: RegExp | null, from: number): number => {
    for (let i = from; i < list.length; i += 1) {
      if (used.has(i)) continue;
      if (!re || re.test(list[i])) return i;
    }
    return -1;
  };

  let setup = pick(SETUP_RE, 0);
  if (setup < 0) setup = list.length > 0 ? 0 : -1;
  if (setup >= 0) used.add(setup);

  let position = pick(POSITION_RE, Math.max(0, setup + 1));
  if (position < 0) position = pick(null, Math.max(0, setup + 1));
  if (position < 0) position = pick(null, 0);
  if (position >= 0) used.add(position);

  let action = pick(null, Math.max(0, position + 1));
  if (action < 0) action = pick(null, 0);
  if (action >= 0) used.add(action);

  const movement =
    config.isotropySetup?.briefing.movementSentence ?? DECK_COPY[config.id]?.does ?? firstSentence(config.description);

  const texts = [
    setup >= 0 ? list[setup] : 'Place your phone upright, about 2–3 metres away, with your whole body in view.',
    position >= 0 ? list[position] : tidy(config.calibration.instruction),
    action >= 0 ? list[action] : movement,
  ];

  // Keep them in the order they happen.
  const order = [setup, position, action];
  const slots = [0, 1, 2].sort((a, b) => {
    const x = order[a] < 0 ? Infinity : order[a];
    const y = order[b] < 0 ? Infinity : order[b];
    return x - y;
  });
  return slots.map((s, i) => ({ icon: iconFor(texts[s], i), title: SLOT_TITLES[i], text: texts[s] }));
}

function postureOf(config: GameConfig): string {
  const p = config.basicInfo?.posture;
  if (p === 'seated') return 'Seated';
  if (p === 'any') return 'Standing or seated';
  return 'Standing';
}

function areaOf(config: GameConfig): string {
  const p = activityParam(config);
  if (p) return p;
  return config.category.charAt(0).toUpperCase() + config.category.slice(1);
}

/** Candidate pictures, best first, placeholders skipped. */
function imagesOf(config: GameConfig): string[] {
  const media = introMediaFor(config.id);
  const still = media?.video ? media.video.replace(/\.mp4$/, '.jpg') : null;
  const list = [
    still,
    media?.poster,
    config.isotropySetup?.levelCard.cardImage,
    config.isotropySetup?.poster.heroImage,
    config.basicInfo?.heroImage,
    config.swipeSlides?.[0]?.image,
    config.instructions[0]?.image,
  ];
  const out: string[] = [];
  for (const src of list) {
    if (!src || !src.startsWith('/') || src.includes('placeholder') || src.endsWith('.svg')) continue;
    if (!out.includes(src)) out.push(src);
  }
  return out;
}

/** Everything the setup flow shows for one activity. */
export function launchContentFor(config: GameConfig): LaunchContent {
  const curated = CURATED[config.id];
  const list = stepListOf(config);
  const base = {
    title: launchBaseName(config.name),
    level: levelOf(config.name),
    area: areaOf(config),
    posture: postureOf(config),
    images: imagesOf(config),
  };
  if (curated) return { ...base, ...curated };

  const desc = DECK_COPY[config.id]?.does ?? firstSentence(config.description);
  return {
    ...base,
    chapter: chapterOf(config) ?? `${base.area} activity`,
    duration: config.basicInfo?.durationLabel
      ? config.basicInfo.durationLabel.replace(/^about\s+/i, '').replace(/\bminutes?\b/, 'min').replace(/\bseconds?\b/, 'sec')
      : formatDuration(config.durationSeconds),
    desc,
    steps: summarise(list, config),
    safety:
      tidy(config.detailedInstructions?.safetyNotice ?? '') ||
      'Clear a little space around you. Stop if anything feels sore.',
    frame: tidy(config.calibration.instruction) || 'Stand so your whole body is in view.',
    details: list,
  };
}
