// form-coach.ts — live form analysis for FA6 Flamingo Shoulder Sunrise.
//
// The activity engine owns the game (balls, reps, score). This module only
// WATCHES: the engine tells it about arm-up / ball-hit / arm-down / foot-drop
// events and hands it the smoothed landmarks each frame. From that it builds:
//   • live measurements (arm raise angles, torso lean, hip tilt, foot height),
//   • a per-rep record with seven scored checks and a 0–100 form score,
//   • one coaching cue at a time (red for faults), spoken aloud when it matters,
//   • a 15 s trace of arm height and lifted-foot height for the chart.
// It never changes the game's scoring.
//
// Distances in cm are ESTIMATES: one camera cannot measure depth, so the
// person's own shoulder-to-hip length is used as a ruler (TORSO_CM).

import type { NormalizedLandmark } from './types';
import { speakCue } from './audio';

export type Side = 'left' | 'right';
export type Tone = 'good' | 'warn' | 'bad' | 'wait';
export type CueTone = 'good' | 'info' | 'warn' | 'bad';
export type MovePhase = 'ready' | 'raise' | 'touch' | 'lower';

export interface RepCheck { key: string; label: string; value: string; tone: Tone }
export interface RepNumbers {
  peakDeg: number | null;
  reachS: number | null;
  overheadS: number | null;
  lowerS: number | null;
  drops: number;
  vsFirstPct: number | null;
}
export interface RepView {
  key: string;
  leg: 1 | 2;
  index: number;
  done: boolean;
  started: boolean;
  score: number | null;
  checks: RepCheck[];
  numbers: RepNumbers;
}
export interface LiveMetric { key: string; label: string; value: string; tone: Tone | 'plain' }
export interface SeriesPoint { t: number; arm: number | null; foot: number | null; down: boolean }
export interface RepMark { t: number; label: string; tone: Tone }
export interface CoachCue { key: string; text: string; tone: CueTone }

export interface CoachSnapshot {
  now: number;
  windowMs: number;
  leg: 1 | 2;
  liftedSide: Side | null;
  phase: MovePhase;
  armDeg: number | null;
  armTrend: 'up' | 'down' | 'still';
  live: LiveMetric[];
  reps: RepView[];
  focusKey: string | null;
  series: SeriesPoint[];
  marks: RepMark[];
  cue: CoachCue;
  poseLost: boolean;
}

export interface CoachFrame {
  now: number;
  leg: 1 | 2;
  landmarks: NormalizedLandmark[] | null;
  w: number;
  h: number;
  poseLost: boolean;
  armsUp: boolean;
  footDown: boolean;
  liftedAnkleYNorm: number | null;
  standingAnkleYNorm: number;
  shoulderMidYpx: number | null;
  targetYpx: number | null;
  reachPx: number;
  wristLYpx: number | null;
  wristRYpx: number | null;
}

export interface FormCoach {
  startLeg: (leg: 1 | 2, liftedSide: Side | null, now: number) => void;
  armsUp:   (now: number) => void;
  hit:      (side: Side, now: number) => void;
  armsDown: (now: number, counted: boolean) => void;
  drop:     (now: number) => void;
  frame:    (f: CoachFrame) => void;
}

// ── tuning ─────────────────────────────────────────────────────────────────
const TORSO_CM      = 50;     // average adult shoulder-to-hip length, the cm ruler
const WINDOW_MS     = 15000;  // chart window
const EMIT_MS       = 100;    // snapshot rate (10 Hz) — keeps React re-renders cheap
const EMA           = 0.3;
const SUSTAIN_MS    = 450;    // a live fault must hold this long before it is shown
const EVENT_MS      = 3500;   // how long a rep-event cue stays up
const VOICE_GAP_MS  = 2600;   // minimum gap between any two spoken cues
const VOICE_SAME_MS = 7000;   // minimum gap before the same cue is spoken again

const OVERHEAD_GOOD = 150, OVERHEAD_OK = 130;   // degrees of arm raise
const EVEN_GOOD = 12,      EVEN_OK = 22;        // L/R difference, degrees
const LEAN_GOOD = 8,       LEAN_OK = 14;        // torso from vertical, degrees
const TILT_GOOD = 7,       TILT_OK = 12;        // hip line from horizontal, degrees
// Lowering is timed from leaving the top until the wrists pass the game's
// arms-down line (well below the shoulder) — about two-thirds of the way down,
// so these are shorter than the full 1–2 s we ask for.
const LOWER_GOOD = 0.6,    LOWER_OK = 0.35;     // lowering time, seconds

const LEAN_CUE = 15, TILT_CUE = 12, UNEVEN_CUE = 25, REACH_CUE_MS = 2200;

const WEIGHTS: Record<string, number> = {
  touch: 25, overhead: 20, even: 10, foot: 20, lean: 10, hips: 5, lower: 10,
};
const TIPS: Record<string, string> = {
  touch:    'Touch both balls on the first reach',
  overhead: 'Reach fully overhead, arms by your ears',
  even:     'Lift both arms to the same height',
  foot:     'Keep the lifted foot off the floor',
  lean:     'Keep your torso upright',
  hips:     'Keep your hips level',
  lower:    'Lower your arms slowly, about 1 s',
};

interface Work {
  leg: 1 | 2;
  index: number;
  started: boolean;
  upT: number | null;
  hitL: boolean;
  hitR: boolean;
  touchT: number | null;
  peakL: number;
  peakR: number;
  peakRel: number;
  nearPeakT: number | null;
  misses: number;
  drops: number;
  maxLean: number;
  maxTilt: number;
  reachS: number | null;
  overheadS: number | null;
  lowerS: number | null;
  done: boolean;
  score: number | null;
}

interface EventCue extends CoachCue { until: number; voice?: string }

// ── geometry helpers (all in canvas pixels so the aspect ratio is honest) ──
function vis(lm: NormalizedLandmark | undefined, min = 0.2): lm is NormalizedLandmark {
  return !!lm && (lm.visibility ?? 0) >= min;
}
function angleAt(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark, w: number, h: number): number {
  const ax = (a.x - b.x) * w, ay = (a.y - b.y) * h;
  const cx = (c.x - b.x) * w, cy = (c.y - b.y) * h;
  const m = Math.hypot(ax, ay) * Math.hypot(cx, cy);
  if (m === 0) return 0;
  return Math.acos(Math.max(-1, Math.min(1, (ax * cx + ay * cy) / m))) * 180 / Math.PI;
}
const deg = (v: number | null) => (v === null ? '—' : `${Math.round(v)}°`);
const secs = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)} s`);
const signed = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v))}`;
function band(v: number, good: number, ok: number, lowerIsBetter: boolean): Tone {
  if (lowerIsBetter) return v <= good ? 'good' : v <= ok ? 'warn' : 'bad';
  return v >= good ? 'good' : v >= ok ? 'warn' : 'bad';
}

export function createFormCoach(
  emit: (s: CoachSnapshot) => void,
  opts: { repsPerLeg: number },
): FormCoach {
  let leg: 1 | 2 = 1;
  let liftedSide: Side | null = null;
  let done: Work[] = [];
  let cur: Work | null = null;
  let series: SeriesPoint[] = [];
  let marks: RepMark[] = [];
  let lastEmit = 0;
  let forceEmit = true;
  let event: EventCue | null = null;
  let lowerUntil = 0;
  let prevArmRel: number | null = null;
  let prevT = 0;

  // smoothed live values
  const sm: Record<string, number | null> = {
    flexL: null, flexR: null, lean: null, tilt: null, foot: null, hands: null, armRel: null, vel: null,
  };
  function ema(key: string, v: number | null): number | null {
    if (v === null || !isFinite(v)) { sm[key] = null; return null; }
    const p = sm[key];
    sm[key] = p === null ? v : EMA * v + (1 - EMA) * p;
    return sm[key];
  }

  // live-fault sustain timers and voice bookkeeping
  const since: Record<string, number> = {};
  function sustained(key: string, on: boolean, now: number): boolean {
    if (!on) { delete since[key]; return false; }
    if (since[key] === undefined) since[key] = now;
    return now - since[key] >= SUSTAIN_MS;
  }
  let lastVoiceT = -Infinity;
  const lastVoiceByKey: Record<string, number> = {};
  function voice(key: string, text: string, now: number): void {
    if (now - lastVoiceT < VOICE_GAP_MS) return;
    if (now - (lastVoiceByKey[key] ?? -Infinity) < VOICE_SAME_MS) return;
    if (speakCue(text)) { lastVoiceT = now; lastVoiceByKey[key] = now; }
  }

  function newWork(index: number): Work {
    return {
      leg, index, started: false, upT: null, hitL: false, hitR: false, touchT: null,
      peakL: 0, peakR: 0, peakRel: -Infinity, nearPeakT: null, misses: 0, drops: 0,
      maxLean: 0, maxTilt: 0, reachS: null, overheadS: null, lowerS: null, done: false, score: null,
    };
  }

  function checksFor(w: Work): RepCheck[] {
    const touched = w.hitL && w.hitR;
    const judged = w.done || touched;
    const minPeak = Math.min(w.peakL, w.peakR);
    const diff = Math.abs(w.peakL - w.peakR);
    const misses = `${w.misses} miss${w.misses === 1 ? '' : 'es'}`;
    return [
      {
        key: 'touch', label: 'Both green balls touched',
        value: w.done ? (w.misses ? `after ${misses}` : 'first try') : `L ${w.hitL ? '✓' : '–'} · R ${w.hitR ? '✓' : '–'}`,
        tone: judged ? (w.misses ? 'warn' : 'good') : 'wait',
      },
      {
        key: 'overhead', label: 'Arms fully overhead',
        value: w.upT === null && !w.done ? '—' : deg(minPeak),
        tone: judged ? band(minPeak, OVERHEAD_GOOD, OVERHEAD_OK, false) : 'wait',
      },
      {
        key: 'even', label: 'Arms raised evenly',
        value: w.upT === null && !w.done ? '—' : deg(diff),
        tone: judged ? band(diff, EVEN_GOOD, EVEN_OK, true) : 'wait',
      },
      {
        key: 'foot', label: 'Lifted foot stayed up',
        value: `${w.drops} drop${w.drops === 1 ? '' : 's'}`,
        tone: !w.started ? 'wait' : w.drops ? 'bad' : 'good',
      },
      {
        key: 'lean', label: 'Torso upright',
        value: w.started ? deg(w.maxLean) : '—',
        tone: w.started ? band(w.maxLean, LEAN_GOOD, LEAN_OK, true) : 'wait',
      },
      {
        key: 'hips', label: 'Hips level',
        value: w.started ? deg(w.maxTilt) : '—',
        tone: w.started ? band(w.maxTilt, TILT_GOOD, TILT_OK, true) : 'wait',
      },
      {
        key: 'lower', label: 'Slow, controlled lowering',
        value: secs(w.lowerS),
        tone: w.lowerS === null ? 'wait' : band(w.lowerS, LOWER_GOOD, LOWER_OK, false),
      },
    ];
  }

  function scoreOf(checks: RepCheck[]): number | null {
    let got = 0, max = 0;
    for (const c of checks) {
      if (c.tone === 'wait') continue;
      const wt = WEIGHTS[c.key] ?? 0;
      max += wt;
      got += c.tone === 'good' ? wt : c.tone === 'warn' ? wt / 2 : 0;
    }
    return max === 0 ? null : Math.round((got / max) * 100);
  }

  function numbersOf(w: Work): RepNumbers {
    const peakDeg = w.upT !== null || w.done ? Math.round((w.peakL + w.peakR) / 2) : null;
    const first = done.find(d => d.leg === w.leg && d.index === 1);
    const firstPeak = first ? (first.peakL + first.peakR) / 2 : null;
    const vsFirstPct = peakDeg !== null && firstPeak && first !== w
      ? Math.round(((peakDeg - firstPeak) / firstPeak) * 100) : null;
    const reachS = w.touchT !== null && w.upT !== null ? (w.touchT - w.upT) / 1000 : w.reachS;
    return { peakDeg, reachS, overheadS: w.overheadS, lowerS: w.lowerS, drops: w.drops, vsFirstPct };
  }

  function view(w: Work): RepView {
    const checks = checksFor(w);
    return {
      key: `${w.leg}-${w.index}`, leg: w.leg, index: w.index, done: w.done, started: w.started,
      score: w.done ? w.score : null, checks, numbers: numbersOf(w),
    };
  }

  function setEvent(e: EventCue, now: number): void {
    event = e;
    forceEmit = true;
    if (e.voice) voice(e.key, e.voice, now);
  }

  // ── public API ────────────────────────────────────────────────────────────
  return {
    startLeg(n, side, now) {
      leg = n;
      liftedSide = side;
      done = done.filter(d => d.leg !== n);
      cur = newWork(1);
      series = [];
      marks = [];
      event = null;
      lowerUntil = 0;
      prevArmRel = null;
      for (const k of Object.keys(since)) delete since[k];
      for (const k of Object.keys(sm)) sm[k] = null;
      lastEmit = 0;
      forceEmit = true;
      void now;
    },

    armsUp(now) {
      if (!cur) return;
      cur.started = true;
      cur.upT = now;
      cur.hitL = false;
      cur.hitR = false;
      cur.touchT = null;
      cur.peakRel = -Infinity;
      cur.nearPeakT = null;
      forceEmit = true;
    },

    hit(side, now) {
      if (!cur) return;
      if (side === 'left') cur.hitL = true; else cur.hitR = true;
      if (cur.hitL && cur.hitR && cur.touchT === null) cur.touchT = now;
      forceEmit = true;
    },

    armsDown(now, counted) {
      if (!cur) return;
      lowerUntil = now + 700;
      if (!counted) {
        cur.misses++;
        cur.hitL = cur.hitR = false;
        cur.touchT = null;
        cur.upT = null;
        setEvent({
          key: 'miss', text: 'Touch both green balls before you lower your arms', tone: 'bad',
          until: now + EVENT_MS, voice: 'Reach all the way up and touch both balls',
        }, now);
        return;
      }
      cur.lowerS = cur.nearPeakT !== null ? (now - cur.nearPeakT) / 1000 : null;
      cur.overheadS = cur.upT !== null ? (now - cur.upT) / 1000 : null;
      cur.reachS = cur.touchT !== null && cur.upT !== null ? (cur.touchT - cur.upT) / 1000 : null;
      cur.done = true;
      cur.score = scoreOf(checksFor(cur));

      const finished = cur;
      const prevScore = done.filter(d => d.leg === leg).slice(-1)[0]?.score ?? null;
      done.push(finished);
      marks.push({ t: now, label: String(finished.index), tone: band(finished.score ?? 0, 85, 65, false) });

      // Rep-event cue: praise, or the one thing that cost the most points.
      const checks = checksFor(finished);
      const worst = checks
        .filter(c => c.tone === 'bad' || c.tone === 'warn')
        .sort((a, b) => (WEIGHTS[b.key] ?? 0) * (b.tone === 'bad' ? 2 : 1) - (WEIGHTS[a.key] ?? 0) * (a.tone === 'bad' ? 2 : 1))[0];
      const score = finished.score ?? 0;
      if (worst?.key === 'lower' && finished.lowerS !== null) {
        setEvent({
          key: 'lower', tone: worst.tone === 'bad' ? 'bad' : 'warn',
          text: `Lower slower: ${finished.lowerS.toFixed(1)} s down, aim for about 1 s`,
          until: now + EVENT_MS, voice: 'Lower your arms more slowly',
        }, now);
      } else if (worst && (score < 85 || worst.tone === 'bad')) {
        setEvent({
          key: `tip-${worst.key}`, tone: worst.tone === 'bad' ? 'bad' : 'warn',
          text: `Rep ${finished.index} · ${score} — ${TIPS[worst.key]}`,
          until: now + EVENT_MS, voice: TIPS[worst.key],
        }, now);
      } else {
        setEvent({
          key: 'good', tone: 'good', text: `Rep ${finished.index} · ${score} — great form, keep it up!`,
          until: now + 2500, voice: prevScore !== null && prevScore < 70 ? 'Better! Keep that form' : undefined,
        }, now);
      }

      const legReps = done.filter(d => d.leg === leg).length;
      cur = legReps < opts.repsPerLeg ? newWork(legReps + 1) : null;
      forceEmit = true;
    },

    drop(now) {
      if (cur) { cur.drops++; cur.started = true; }
      forceEmit = true;
      void now;
    },

    frame(f) {
      const { now, landmarks: lm, w, h } = f;
      leg = f.leg;

      // ── measurements ─────────────────────────────────────────────────────
      let flexL: number | null = null, flexR: number | null = null;
      let lean: number | null = null, tilt: number | null = null, torsoPx: number | null = null;
      if (lm) {
        if (vis(lm[11]) && vis(lm[23]) && vis(lm[15], 0.15)) flexL = angleAt(lm[23], lm[11], lm[15], w, h);
        if (vis(lm[12]) && vis(lm[24]) && vis(lm[16], 0.15)) flexR = angleAt(lm[24], lm[12], lm[16], w, h);
        if (vis(lm[11]) && vis(lm[12]) && vis(lm[23]) && vis(lm[24])) {
          const sx = (lm[11].x + lm[12].x) / 2 * w, sy = (lm[11].y + lm[12].y) / 2 * h;
          const hx = (lm[23].x + lm[24].x) / 2 * w, hy = (lm[23].y + lm[24].y) / 2 * h;
          torsoPx = Math.hypot(sx - hx, sy - hy);
          lean = Math.atan2(Math.abs(sx - hx), Math.max(1, hy - sy)) * 180 / Math.PI;
          const dx = (lm[24].x - lm[23].x) * w, dy = (lm[24].y - lm[23].y) * h;
          tilt = Math.atan2(Math.abs(dy), Math.max(1, Math.abs(dx))) * 180 / Math.PI;
        }
      }
      const footCmRaw = torsoPx && f.liftedAnkleYNorm !== null
        ? Math.max(0, ((f.standingAnkleYNorm - f.liftedAnkleYNorm) * h / torsoPx) * TORSO_CM) : null;
      const wristY = f.wristLYpx !== null && f.wristRYpx !== null ? (f.wristLYpx + f.wristRYpx) / 2 : null;
      const handsCmRaw = torsoPx && wristY !== null && f.targetYpx !== null
        ? ((f.targetYpx - wristY) / torsoPx) * TORSO_CM : null;
      const armRelRaw = wristY !== null && f.shoulderMidYpx !== null && f.reachPx > 0
        ? (f.shoulderMidYpx - wristY) / f.reachPx : null;

      const sFlexL = ema('flexL', flexL), sFlexR = ema('flexR', flexR);
      const sLean = ema('lean', lean), sTilt = ema('tilt', tilt);
      const sFoot = ema('foot', footCmRaw), sHands = ema('hands', handsCmRaw);
      const armRel = ema('armRel', armRelRaw);
      let vel: number | null = null;
      if (armRel !== null && prevArmRel !== null && now > prevT) {
        vel = ema('vel', (armRel - prevArmRel) / ((now - prevT) / 1000));
      }
      prevArmRel = armRel;
      prevT = now;

      // ── fold into the rep in progress ───────────────────────────────────
      if (cur && lm && !f.poseLost) {
        if (sLean !== null || sFlexL !== null) cur.started = true;
        if (sLean !== null) cur.maxLean = Math.max(cur.maxLean, sLean);
        if (sTilt !== null) cur.maxTilt = Math.max(cur.maxTilt, sTilt);
        if (cur.upT !== null) {
          if (sFlexL !== null) cur.peakL = Math.max(cur.peakL, sFlexL);
          if (sFlexR !== null) cur.peakR = Math.max(cur.peakR, sFlexR);
          if (armRel !== null) {
            if (armRel > cur.peakRel) { cur.peakRel = armRel; cur.nearPeakT = now; }
            else if (armRel >= cur.peakRel - 0.12) cur.nearPeakT = now;
          }
        }
      }

      // ── movement phase ──────────────────────────────────────────────────
      const v = vel ?? 0;
      const bothHit = !!cur && cur.hitL && cur.hitR;
      let phase: MovePhase;
      if (!f.armsUp) phase = now < lowerUntil && v < -0.2 ? 'lower' : v > 0.5 ? 'raise' : 'ready';
      else if (!bothHit) phase = v < -0.6 ? 'lower' : 'raise';
      else phase = v < -0.4 ? 'lower' : 'touch';

      // ── choose the cue ──────────────────────────────────────────────────
      const diffNow = sFlexL !== null && sFlexR !== null ? Math.abs(sFlexL - sFlexR) : null;
      const leanOn   = sustained('lean', sLean !== null && sLean > LEAN_CUE, now);
      const tiltOn   = sustained('tilt', sTilt !== null && sTilt > TILT_CUE, now);
      const unevenOn = sustained('uneven', f.armsUp && diffNow !== null && diffNow > UNEVEN_CUE, now);
      const reachOn  = !!cur && f.armsUp && !bothHit && cur.upT !== null && now - cur.upT > REACH_CUE_MS;
      if (event && now > event.until) event = null;

      let cue: CoachCue;
      let spoken: string | undefined;
      if (f.poseLost) {
        cue = { key: 'lost', tone: 'bad', text: 'Step back into the frame — keep your full body visible' };
        spoken = 'Step back into the frame';
      } else if (f.footDown) {
        cue = { key: 'foot', tone: 'bad', text: 'Lift your foot back up — keep it off the floor' };
        spoken = 'Keep your foot off the floor';
      } else if (event && event.tone === 'bad') {
        cue = event;
      } else if (leanOn) {
        cue = { key: 'lean', tone: 'bad', text: `Stand tall — your torso is leaning ${Math.round(sLean ?? 0)}°` };
        spoken = "Stand tall, don't lean";
      } else if (tiltOn) {
        cue = { key: 'tilt', tone: 'warn', text: `Keep your hips level — tilted ${Math.round(sTilt ?? 0)}°` };
        spoken = 'Keep your hips level';
      } else if (unevenOn) {
        cue = {
          key: 'uneven', tone: 'warn',
          text: `Raise both arms together — left ${deg(sFlexL)} · right ${deg(sFlexR)}`,
        };
        spoken = 'Raise both arms together';
      } else if (reachOn) {
        cue = { key: 'reach', tone: 'warn', text: 'Reach higher — stretch up to both green balls' };
        spoken = 'Reach higher';
      } else if (event) {
        cue = event;
      } else if (!cur) {
        cue = { key: 'leg-done', tone: 'good', text: 'All reps done on this leg!' };
      } else {
        const text =
          phase === 'raise' ? 'Reach up — touch both green balls'
          : phase === 'touch' ? 'Both touched — now lower your arms slowly'
          : phase === 'lower' ? 'Lower slowly and keep the foot up'
          : cur.index === 1 && !cur.started ? 'Raise both arms overhead to touch the green balls'
          : `Rep ${cur.index} of ${opts.repsPerLeg} — raise both arms overhead`;
        cue = { key: `guide-${phase}`, tone: 'info', text };
      }
      if (spoken) voice(cue.key, spoken, now);

      // ── emit at 10 Hz ───────────────────────────────────────────────────
      if (!forceEmit && now - lastEmit < EMIT_MS) return;
      forceEmit = false;
      lastEmit = now;

      series.push({ t: now, arm: armRel, foot: sFoot, down: f.footDown });
      const cutoff = now - WINDOW_MS;
      while (series.length && series[0].t < cutoff) series.shift();
      while (marks.length && marks[0].t < cutoff) marks.shift();

      const armsActive = armRel !== null && armRel > -0.2;
      const live: LiveMetric[] = [
        { key: 'armL', label: 'Left arm raise', value: deg(sFlexL), tone: 'plain' },
        { key: 'armR', label: 'Right arm raise', value: deg(sFlexR), tone: 'plain' },
        {
          key: 'diff', label: 'Arm difference', value: deg(diffNow),
          tone: diffNow !== null && armsActive ? band(diffNow, EVEN_GOOD, EVEN_OK, true) : 'plain',
        },
        { key: 'lean', label: 'Torso lean', value: deg(sLean), tone: sLean === null ? 'plain' : band(sLean, LEAN_GOOD, LEAN_OK, true) },
        { key: 'tilt', label: 'Hip tilt', value: deg(sTilt), tone: sTilt === null ? 'plain' : band(sTilt, TILT_GOOD, TILT_OK, true) },
        {
          key: 'foot', label: 'Lifted foot height', value: sFoot === null ? '—' : `≈${Math.round(sFoot)} cm`,
          tone: f.footDown ? 'bad' : sFoot === null ? 'plain' : sFoot < 4 ? 'warn' : 'good',
        },
        {
          key: 'hands', label: 'Hands vs green balls',
          value: sHands === null ? '—' : armsActive ? `${signed(sHands)} cm` : 'arms down',
          tone: sHands === null || !f.armsUp ? 'plain' : sHands >= -4 ? 'good' : 'warn',
        },
      ];

      const reps = [...done.map(view), ...(cur ? [view(cur)] : [])];
      const lastDone = done.filter(d => d.leg === leg).slice(-1)[0];
      const focusKey = cur && cur.upT !== null ? `${cur.leg}-${cur.index}`
        : lastDone ? `${lastDone.leg}-${lastDone.index}`
        : cur ? `${cur.leg}-${cur.index}` : null;

      const armDeg = sFlexL !== null && sFlexR !== null ? (sFlexL + sFlexR) / 2 : sFlexL ?? sFlexR;
      emit({
        now, windowMs: WINDOW_MS, leg, liftedSide, phase,
        armDeg: armDeg === null ? null : Math.round(armDeg),
        armTrend: v > 0.3 ? 'up' : v < -0.3 ? 'down' : 'still',
        live, reps, focusKey,
        series: series.slice(), marks: marks.slice(),
        cue: { key: cue.key, text: cue.text, tone: cue.tone },
        poseLost: f.poseLost,
      });
    },
  };
}
