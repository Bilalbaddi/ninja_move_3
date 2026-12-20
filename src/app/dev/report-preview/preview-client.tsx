'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';

import FiveReportScreen from '@/components/isotropy/screens/five-report';
import ActivityScoreCard from '@/components/games/shared/activity-score-card';
import { GameReportV6 } from '@/components/reports/v6/GameReportV6';
import { GAME_COMPONENTS } from '@/components/games/registry';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { V6, buildTrajectory, deltaPill } from '@/lib/report/v6-metrics';

/** Sample numbers for the dev preview only. */
export function ReportPreviewClient(): React.ReactElement {
  const q = useSearchParams();
  const kind = q?.get('kind') ?? 'five';
  const mode = q?.get('mode') ?? 'score';
  const config = getGameConfig(q?.get('game') ?? 'stapu-champion-l1') ?? VISIBLE_GAME_CONFIGS[0];
  const noop = () => {};

  if (kind === 'classic') {
    // An older per-game report with made-up numbers: every field the report
    // asks for that `raw` (JSON) does not give reads as `n` (default 3).
    const id = q?.get('game') ?? 'fish-tap';
    const View = GAME_COMPONENTS[id]?.ReportView;
    if (!View) return <p style={{ padding: 40 }}>No report for {id}.</p>;
    let given: Record<string, unknown> = {};
    try {
      given = JSON.parse(q?.get('raw') ?? '{}') as Record<string, unknown>;
    } catch {
      given = {};
    }
    const n = Number(q?.get('n') ?? '3');
    const raw = new Proxy(given, {
      get: (t, k) => (typeof k === 'symbol' ? undefined : k in t ? t[k] : n),
    });
    return <View rawData={raw} profile={{ age: Number(q?.get('age') ?? '41'), gender: 'female' }} onPlayAgain={noop} />;
  }

  if (kind === 'card') {
    return (
      <div className="iso" style={{ minHeight: '100svh', background: 'linear-gradient(160deg,#5b6f8a,#2c3b52)' }}>
        <ActivityScoreCard
          parameter="Balance"
          score={82}
          muscleAge={36}
          muscleAgeDelta={null}
          muscleAgeDeltaBasis="first_reading"
          level="one-run"
          nextLabel="Stapu Champion · Level 2"
          autoAdvanceSeconds={null}
          onViewReport={noop}
          onNext={noop}
          onStop={noop}
          pendingCount={0}
          onRetake={noop}
          takeaway={{
            kind: 'reading',
            headline: 'Steady on one leg',
            stat: { value: '14/16', label: 'Clean taps', note: 'Both sides even', tone: 'good' },
            tip: 'Keep your eyes on the far box.',
          }}
          signedIn={false}
        />
      </div>
    );
  }

  if (kind === 'v6') {
    return (
      <GameReportV6
        testLabel="Reflex · The Nagada Duel"
        testSubLabel="Just now · 30s round"
        heroEyebrow="Your reflexes today"
        musculage={34}
        userAge={41}
        score={78}
        delta={deltaPill(34, 41)}
        trajectory={buildTrajectory([{ musculage: 37 }, { musculage: 35 }, { musculage: 34 }], 'reflexes')}
        performance={{
          eyebrow: 'How you performed · 30-second round',
          sentence: 'You got quicker as the round went on: your last ten seconds were your sharpest.',
          variant: 'series',
          curve: [
            { t: 0, label: '0–10s', v: 6 },
            { t: 1, label: '10–20s', v: 8 },
            { t: 2, label: '20–30s', v: 9 },
          ],
          curveLabel: 'Hits',
          curveColor: V6.blue,
          stats: [
            { label: 'Hits', value: '23', color: V6.green },
            { label: 'Average reaction', value: '412 ms', color: V6.blue },
            { label: 'Decoys ignored', value: '5 of 6', color: V6.amber },
          ],
        }}
        lensLabel="Independence"
        meaning="Quick reactions are what catch a stumble before it becomes a fall. Keeping them sharp keeps everyday movement confident."
        celebrate="Your reactions held up for the whole round"
        focus="stay just as quick on the decoy beats"
        primaryCta={{ label: 'Back to all activities', href: '/' }}
        onRetake={noop}
        secondaryCta={{ label: 'Home', href: '/' }}
      />
    );
  }

  return (
    <FiveReportScreen
      config={config}
      allConfigs={VISIBLE_GAME_CONFIGS}
      age={mode === 'none' ? null : 41}
      score={mode === 'score' ? 82 : null}
      musculage={mode === 'score' ? 36 : null}
      rows={[
        { label: 'Clean taps', value: '14 of 16' },
        { label: 'Left side', value: '7 of 8' },
        { label: 'Right side', value: '7 of 8' },
        { label: 'Longest hold', value: '4.2 s' },
      ]}
      practice={
        mode === 'practice'
          ? { headline: 'Practice done.', line: 'Keep your eyes forward on the timed walk.', band: 'Practice · not scored' }
          : null
      }
      result={
        mode === 'result'
          ? {
              headline: '16 curls.',
              line: 'Inside the typical range for your age, and both arms were close.',
              band: 'Strength score · coming soon',
              figure: { value: '16', unit: 'curls', caption: 'in 30 seconds, best arm' },
              sides: [
                { label: 'Left arm', value: 15 },
                { label: 'Right arm', value: 16 },
              ],
              range: { lo: 12, hi: 19, label: 'Typical range for ages 40–44' },
            }
          : null
      }
      onRetake={noop}
      onHome={noop}
      next={VISIBLE_GAME_CONFIGS.find((g) => g.id === 'stapu-champion-l2') ?? null}
      onNext={noop}
    />
  );
}
