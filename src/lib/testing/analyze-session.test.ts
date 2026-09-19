/**
 * analyze-session.test.ts — turn a recorded session file into an answer.
 *
 *   KRIYA_SESSION=path/to/kriya-<game>-<stamp>.json npx vitest run src/lib/testing/analyze-session.test.ts
 *
 * Replays the file through the real, unmodified engine for its game, prints the
 * per-rep log and the count, checks the replay reproduces what the live run
 * logged, and reports the camera's real frame-to-frame jitter (in thigh-lengths
 * and in the harness's own units) and which synthetic column it matches.
 *
 * The report is printed AND written to KRIYA_SESSION_OUT (default
 * `session-analysis.txt` beside the session file). Skipped when KRIYA_SESSION
 * is not set, so it costs nothing in a normal run.
 */
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

vi.mock('@/games/bhangra-kickback/audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));
vi.mock('@/games/kabaddi-raiders-haryana/audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { replaySession, type ReplayCallbacks, type ReplayEngine } from './session-replay';
import { describeJitter, measureSessionJitter } from './jitter-analysis';
import { SESSION_FORMAT, type RecordedSession } from '@/lib/game/session-recorder';
import { createActivityEngine as createBhangra, type ActivityCallbacks as BhangraCb } from '@/games/bhangra-kickback/activity';
import { createActivityEngine as createKabaddi, type ActivityCallbacks as KabaddiCb } from '@/games/kabaddi-raiders-haryana/activity';

type AnyRaw = {
  repLog: { mode: string; idx: number; result: string; faultReason?: string; cueElapsedMs: number; reachedAtMs?: number }[];
};
type Factory = (cb: ReplayCallbacks<AnyRaw>) => ReplayEngine<never>;
const ENGINES: Record<string, Factory> = {
  'bhangra-kickback': (cb) => createBhangra(cb as unknown as BhangraCb) as unknown as ReplayEngine<never>,
  'kabaddi-raiders-haryana': (cb) => createKabaddi(cb as unknown as KabaddiCb) as unknown as ReplayEngine<never>,
};

const file = process.env.KRIYA_SESSION;

describe.skipIf(!file)('analyze a recorded session', () => {
  it('replays it, prints the per-rep log and the count, and measures the real jitter', () => {
    const session = JSON.parse(readFileSync(file as string, 'utf8')) as RecordedSession<never, AnyRaw, unknown>;
    expect(session.format).toBe(SESSION_FORMAT);
    const make = ENGINES[session.game];
    expect(make, `no engine registered for game "${session.game}"`).toBeTruthy();

    const a = replaySession(session, make);
    const b = replaySession(session, make);
    expect(JSON.stringify(b.raw)).toBe(JSON.stringify(a.raw)); // same file, same answer, every time
    expect(a.completed).toBe(true);

    const log = a.raw!.repLog;
    const credited = log.filter((r) => r.result === 'clean').length;
    const live = session.result?.repLog ?? [];
    const liveCredited = live.filter((r) => r.result === 'clean').length;
    const jitter = measureSessionJitter(session);

    const lines = [
      `game            ${session.game}`,
      `frames          ${session.frames.length} (${session.events.length} pause/resume events)`,
      `replay credited ${credited} of ${log.length} cues`,
      `live run said   ${live.length ? `${liveCredited} of ${live.length}` : '(no result stored in the file)'}`,
      `replay = live   ${live.length ? String(JSON.stringify(live.map((r) => [r.mode, r.idx, r.result])) === JSON.stringify(log.map((r) => [r.mode, r.idx, r.result]))) : 'n/a'}`,
      '',
      'cue  mode      result   reason                 cue@ms   reached@ms',
      ...log.map((r, i) =>
        `${String(i + 1).padStart(3)}  ${r.mode.padEnd(9)} ${r.result.padEnd(8)} ${(r.faultReason ?? '').padEnd(22)} ${String(Math.round(r.cueElapsedMs)).padStart(6)}   ${r.reachedAtMs === undefined ? '-' : Math.round(r.reachedAtMs)}`),
      '',
      `REAL CAMERA JITTER: ${describeJitter(jitter)}`,
      `  thigh length ${jitter.thighLength.toFixed(3)} of the frame; per-landmark sigma: ${Object.entries(jitter.perLandmark).map(([k, v]) => `${k}=${(v * 1000).toFixed(2)}`).join(' ')} (x1000)`,
    ];
    const report = lines.join('\n');
    process.stdout.write(`\n${report}\n`);
    const out = process.env.KRIYA_SESSION_OUT ?? join(dirname(file as string), 'session-analysis.txt');
    writeFileSync(out, report, 'utf8');
    expect(existsSync(out)).toBe(true);
  });
});
