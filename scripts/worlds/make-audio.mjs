/**
 * make-audio.mjs — renders every file named in src/config/games/audio-spec.json.
 *
 *   node scripts/worlds/make-audio.mjs [slug ...]
 *
 * Sound effects are synthesised here (a small additive/noise synth, deterministic) and encoded to
 * mp3. Voice lines are rendered offline from the text in the spec with the operating system's
 * speech engine (Windows SAPI, "Microsoft Zira") and encoded to mp3 — they are audio FILES, not
 * live text-to-speech in the patient's browser. A studio/native recording can replace any file
 * with the same name and nothing else changes.
 *
 * Needs: ffmpeg on PATH, and (for voice) Windows PowerShell with System.Speech.
 */
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const spec = JSON.parse(fs.readFileSync('src/config/games/audio-spec.json', 'utf8'));
const only = process.argv.slice(2);
const SR = 22050;

// ── tiny synth ──────────────────────────────────────────────────────────
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
const buf = (sec) => new Float32Array(Math.ceil(sec * SR));

/** A pitched note: f0 → f1 glide, waveform, exponential decay. */
function tone(b, start, dur, f0, f1, type, gain, decay) {
  const o = Math.floor(start * SR); const n = Math.floor(dur * SR);
  let ph = 0;
  for (let i = 0; i < n && o + i < b.length; i++) {
    const t = i / SR; const u = i / n;
    const f = f0 + (f1 - f0) * u;
    ph += (2 * Math.PI * f) / SR;
    let s;
    if (type === 'tri') s = (2 / Math.PI) * Math.asin(Math.sin(ph));
    else if (type === 'sq') s = Math.sin(ph) > 0 ? 0.6 : -0.6;
    else if (type === 'saw') s = ((ph / Math.PI) % 2) - 1;
    else s = Math.sin(ph);
    const env = Math.exp(-decay * t) * Math.min(1, t / 0.004) * Math.min(1, (dur - t) / 0.01);
    b[o + i] += s * env * gain;
  }
}

/** Noise burst through a one-pole low-pass (lp 0..1, higher = brighter). */
function noise(b, start, dur, gain, decay, lp, swell = 0) {
  const o = Math.floor(start * SR); const n = Math.floor(dur * SR);
  let y = 0;
  for (let i = 0; i < n && o + i < b.length; i++) {
    const t = i / SR; const u = i / n;
    y += lp * (rnd() * 2 - y);
    const env = swell ? Math.sin(Math.PI * Math.min(1, u)) ** 1.5 : Math.exp(-decay * t);
    b[o + i] += y * env * gain * Math.min(1, t / 0.003);
  }
}

/** A drum hit: pitch-dropping body + a click. */
function drum(b, start, f, gain, ring = 9) {
  tone(b, start, 0.32, f * 1.9, f, 'sin', gain, ring);
  tone(b, start, 0.18, f * 2.7, f * 2.6, 'tri', gain * 0.35, ring * 1.6);
  noise(b, start, 0.03, gain * 0.6, 90, 0.5);
}

const bell = (b, s, f, g = 0.3) => { tone(b, s, 0.7, f, f, 'sin', g, 5); tone(b, s, 0.5, f * 2.76, f * 2.76, 'sin', g * 0.4, 8); };
const ping = (b, s, f, g = 0.3) => { tone(b, s, 0.5, f, f, 'sin', g, 7); tone(b, s, 0.35, f * 1.5, f * 1.5, 'sin', g * 0.5, 9); };
const knock = (b, s, f, g = 0.4) => { tone(b, s, 0.12, f, f * 0.7, 'tri', g, 30); noise(b, s, 0.02, g * 0.5, 120, 0.4); };
const whistle = (b, s, d, g = 0.3) => { tone(b, s, d, 2300, 2500, 'sin', g, 1.5); tone(b, s, d, 2310, 2520, 'sin', g * 0.6, 1.5); };

// ── the sound sets: one distinct voice per game ─────────────────────────
const SFX = {
  'bhangra-kickback': {
    cue: () => { const b = buf(0.4); drum(b, 0, 110, 0.7); drum(b, 0.13, 150, 0.6); return b; },
    scored: () => { const b = buf(0.5); drum(b, 0, 180, 0.8, 7); tone(b, 0.02, 0.4, 720, 760, 'tri', 0.18, 6); return b; },
    fault: () => { const b = buf(0.45); tone(b, 0, 0.4, 130, 85, 'sin', 0.45, 6); return b; },
    collect: () => { const b = buf(0.9); for (let i = 0; i < 9; i++) ping(b, i * 0.045, 2200 + ((i * 397) % 1500), 0.14); bell(b, 0.4, 1568, 0.25); return b; },
    special: () => { const b = buf(1.5); for (let i = 0; i < 12; i++) drum(b, i * (0.2 - i * 0.008), 95 + (i % 3) * 30, 0.6); bell(b, 1.1, 1318, 0.25); return b; },
    complete: () => { const b = buf(1.3); drum(b, 0, 130, 0.7); drum(b, 0.2, 160, 0.7); drum(b, 0.4, 200, 0.8); bell(b, 0.6, 1047, 0.3); bell(b, 0.8, 1568, 0.3); return b; },
    act: () => { const b = buf(1.1); bell(b, 0, 880, 0.3); bell(b, 0.25, 1175, 0.3); return b; },
  },
  'zanskar-ice-crossing': {
    cue: () => { const b = buf(0.55); ping(b, 0, 1320, 0.35); ping(b, 0.16, 1760, 0.3); return b; },
    scored: () => { const b = buf(0.55); tone(b, 0, 0.5, 330, 330, 'tri', 0.4, 6); tone(b, 0.12, 0.42, 495, 495, 'tri', 0.34, 6); return b; },
    fault: () => { const b = buf(0.6); noise(b, 0, 0.5, 0.5, 0, 0.06, 1); tone(b, 0, 0.5, 170, 120, 'sin', 0.18, 5); return b; },
    collect: () => { const b = buf(1.0); [1047, 1319, 1568, 2093].forEach((f, i) => ping(b, i * 0.1, f, 0.3)); return b; },
    special: () => { const b = buf(1.6); noise(b, 0, 1.5, 0.9, 0, 0.05, 1); noise(b, 0.2, 1.3, 0.5, 0, 0.14, 1); tone(b, 0, 1.5, 70, 90, 'sin', 0.25, 0.6); return b; },
    complete: () => { const b = buf(1.3); [523, 659, 784].forEach((f) => bell(b, 0, f, 0.22)); bell(b, 0.5, 1047, 0.3); return b; },
    act: () => { const b = buf(1.2); bell(b, 0, 660, 0.22); bell(b, 0.4, 495, 0.22); return b; },
  },
  'kabaddi-raiders-haryana': {
    cue: () => { const b = buf(0.35); [0, 0.13].forEach((s) => { noise(b, s, 0.05, 0.9, 60, 0.7); tone(b, s, 0.06, 900, 700, 'sq', 0.2, 40); }); return b; },
    scored: () => { const b = buf(0.5); tone(b, 0, 0.35, 90, 60, 'sin', 0.8, 8); tone(b, 0.08, 0.3, 200, 320, 'tri', 0.35, 7); noise(b, 0, 0.04, 0.5, 80, 0.5); return b; },
    fault: () => { const b = buf(0.5); tone(b, 0, 0.2, 300, 260, 'tri', 0.3, 8); tone(b, 0.18, 0.28, 240, 190, 'tri', 0.28, 8); return b; },
    collect: () => { const b = buf(0.7); [[0, 392], [0.14, 494], [0.28, 587]].forEach(([s, f]) => { tone(b, s, 0.16, f, f * 1.03, 'tri', 0.45, 9); tone(b, s, 0.16, f * 2, f * 2, 'sin', 0.12, 9); }); return b; },
    special: () => { const b = buf(1.5); noise(b, 0, 1.4, 1.0, 0, 0.09, 1); noise(b, 0, 1.4, 0.4, 0, 0.3, 1); whistle(b, 0.05, 0.5, 0.22); whistle(b, 0.7, 0.3, 0.22); return b; },
    complete: () => { const b = buf(1.4); whistle(b, 0, 0.25, 0.3); whistle(b, 0.3, 0.55, 0.3); noise(b, 0.2, 1.0, 0.5, 0, 0.09, 1); return b; },
    act: () => { const b = buf(0.7); whistle(b, 0, 0.5, 0.3); return b; },
  },
  'bihu-boat-race': {
    cue: () => { const b = buf(0.45); tone(b, 0, 0.16, 520, 520, 'tri', 0.5, 14); tone(b, 0.16, 0.2, 780, 780, 'tri', 0.5, 14); tone(b, 0, 0.16, 1040, 1040, 'sin', 0.08, 14); return b; },
    scored: () => { const b = buf(0.5); noise(b, 0, 0.35, 0.7, 9, 0.18); tone(b, 0.01, 0.25, 260, 190, 'sin', 0.4, 10); return b; },
    fault: () => { const b = buf(0.35); knock(b, 0, 210, 0.5); return b; },
    collect: () => { const b = buf(0.9); [[0, 587], [0.13, 740], [0.26, 880], [0.42, 1175]].forEach(([s, f]) => { tone(b, s, 0.25, f, f * 1.01, 'sin', 0.32, 6); tone(b, s, 0.25, f * 2, f * 2, 'sin', 0.06, 6); }); return b; },
    special: () => { const b = buf(1.5); for (let i = 0; i < 14; i++) drum(b, i * 0.1, 120, 0.5, 12); tone(b, 0.2, 1.2, 587, 1175, 'sin', 0.22, 0.8); return b; },
    complete: () => { const b = buf(1.3); [587, 740, 880, 1175].forEach((f, i) => tone(b, i * 0.15, 0.6, f, f, 'sin', 0.3, 3)); return b; },
    act: () => { const b = buf(1.0); tone(b, 0, 0.5, 440, 440, 'sin', 0.26, 3); tone(b, 0.25, 0.6, 660, 660, 'sin', 0.26, 3); noise(b, 0, 0.9, 0.2, 0, 0.05, 1); return b; },
  },
  'nagada-duel': {
    cueLow: () => { const b = buf(0.5); drum(b, 0, 80, 0.95, 6); return b; },
    cueHigh: () => { const b = buf(0.3); drum(b, 0, 220, 0.8, 16); return b; },
    cueDecoy: () => { const b = buf(0.3); knock(b, 0, 700, 0.18); knock(b, 0.09, 640, 0.14); return b; },
    scored: () => { const b = buf(0.6); drum(b, 0, 130, 0.9, 6); tone(b, 0.02, 0.5, 520, 520, 'sin', 0.14, 5); return b; },
    fault: () => { const b = buf(0.5); tone(b, 0, 0.45, 150, 95, 'sin', 0.4, 5); noise(b, 0, 0.3, 0.12, 8, 0.05); return b; },
    collect: () => { const b = buf(0.8); for (let i = 0; i < 14; i++) noise(b, i * 0.03 + Math.abs(rnd()) * 0.02, 0.012, 0.35, 200, 0.85); ping(b, 0.3, 1760, 0.3); ping(b, 0.4, 2349, 0.22); return b; },
    special: () => { const b = buf(1.6); for (let i = 0; i < 10; i++) drum(b, i * 0.14, 70 + (i % 2) * 40, 0.7, 5); noise(b, 0, 1.5, 0.5, 0, 0.06, 1); return b; },
    complete: () => { const b = buf(1.4); drum(b, 0, 90, 0.9); drum(b, 0.25, 120, 0.9); drum(b, 0.5, 160, 1.0); bell(b, 0.75, 784, 0.3); return b; },
    act: () => { const b = buf(0.9); drum(b, 0, 100, 0.8); drum(b, 0.16, 100, 0.7); drum(b, 0.32, 140, 0.8); return b; },
  },
};

// ── encode ──────────────────────────────────────────────────────────────
function writeWav(file, b) {
  let peak = 0.0001; for (const v of b) peak = Math.max(peak, Math.abs(v));
  const g = 0.82 / peak;
  const pcm = Buffer.alloc(44 + b.length * 2);
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + b.length * 2, 4); pcm.write('WAVEfmt ', 8);
  pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24);
  pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(b.length * 2, 40);
  for (let i = 0; i < b.length; i++) pcm.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(b[i] * g * 32767))), 44 + i * 2);
  fs.writeFileSync(file, pcm);
}
const ff = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kriya-audio-'));
for (const [slug, g] of Object.entries(spec)) {
  if (only.length && !only.includes(slug)) continue;
  const outDir = path.join('public', g.base);
  fs.mkdirSync(outDir, { recursive: true });
  let total = 0;
  for (const [key, e] of Object.entries(g.sfx)) {
    const make = SFX[slug][key];
    if (!make) throw new Error(`no recipe for ${slug}/${key}`);
    const wav = path.join(tmp, `${slug}-${key}.wav`);
    writeWav(wav, make());
    ff(['-i', wav, '-ac', '1', '-ar', String(SR), '-c:a', 'libmp3lame', '-b:a', '48k', path.join(outDir, e.file)]);
  }
  // voice: one PowerShell run per game, text passed through a JSON file (no quoting problems)
  const jobs = Object.entries(g.voice).map(([key, v]) => ({ wav: path.join(tmp, `${slug}-voice-${key}.wav`), text: v.text }));
  const jobFile = path.join(tmp, `${slug}-voice.json`);
  fs.writeFileSync(jobFile, JSON.stringify(jobs), 'utf8');
  const ps = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice('Microsoft Zira Desktop'); $s.Rate = -1; $jobs = Get-Content -Raw -Encoding UTF8 '${jobFile}' | ConvertFrom-Json; foreach ($j in $jobs) { $s.SetOutputToWaveFile($j.wav); $s.Speak($j.text); $s.SetOutputToNull() }`;
  execFileSync('powershell', ['-NoProfile', '-Command', ps], { stdio: 'inherit' });
  for (const [key, v] of Object.entries(g.voice)) {
    const wav = path.join(tmp, `${slug}-voice-${key}.wav`);
    ff(['-i', wav, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,volume=1.4', '-ac', '1', '-ar', String(SR), '-c:a', 'libmp3lame', '-b:a', '40k', path.join(outDir, v.file)]);
  }
  for (const f of fs.readdirSync(outDir)) total += fs.statSync(path.join(outDir, f)).size;
  console.log(`${slug}: ${Object.keys(g.sfx).length} sfx + ${Object.keys(g.voice).length} voice, ${(total / 1024).toFixed(0)} KB in ${outDir}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
