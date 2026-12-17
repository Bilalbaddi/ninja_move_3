'use client';

/**
 * IsotropyFlowShell — the whole flow for activities with
 * `config.usesIsotropySetup === true`, from the poster to the report.
 *
 * It mirrors the reference flow for "the twelve"
 * (kriya-v3-main/src/components/games/game-shell.tsx, the `isTwelveIntake`
 * branches), with the workspace's existing poster + briefing in front:
 *
 *   poster (PosterBriefingLayer's first screen only — the mission-brief
 *           screen and the intro film screen are not part of this flow)
 *   → intake       glass card over the film: age + gender (once per device),
 *                  pain yes/no (once per day). Skipped when both are known.
 *   → instructions swipeable deck over the dimmed film
 *   → camera       permission gate (asking / blocked screens)
 *   → playing      the activity's own GameLayer (it calibrates itself),
 *                  pause menu, read-instructions detour + frame check,
 *                  auto-pause after 5 s with nobody in frame
 *   → score        ActivityScoreCard: score, Muscle Age, detailed report,
 *                  Next activity with a 10 s countdown
 *   → report       the activity's existing ReportView
 *
 * It keeps its own step state rather than the shared game store, so no other
 * game's flow can be affected by it. Every hook sits above the first return,
 * so the hook order never changes between steps.
 */

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';

import type { GameConfig } from '@/config/games/types';
import { VISIBLE_GAME_CONFIGS } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import type { GameResult, PlayerProfile } from '@/lib/game/use-game-store';
import { GAME_COMPONENTS } from '@/components/games/registry';
import { PosterBriefingLayer } from '@/components/games/isotropy-setup/poster-briefing-layer';

import ActivityPreview from '@/components/games/shared/activity-preview';
import DemonstrationBackdrop from '@/components/games/shared/instruction-scene/demonstration-backdrop';
import { showsDemonstration } from '@/components/games/shared/instruction-scene/settings';
import IntakeCard, { type IntakeAnswer } from '@/components/games/shared/intake-card';
import InstructionCards from '@/components/games/shared/instruction-cards';
import { CameraAskingScreen, CameraBlockedScreen } from '@/components/games/camera-permission-screens';
import PauseControls from '@/components/games/shared/pause-controls';
import FrameCheckOverlay from '@/components/games/shared/frame-check-overlay';
import ActivityScoreCard from '@/components/games/shared/activity-score-card';

import { introMediaFor } from '@/config/isotropy/intro-media';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { nextActivity } from '@/config/isotropy/five-activities';
import { AUTO_FLOW_ADVANCE_SECONDS } from '@/lib/isotropy/auto-flow';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { useDemographicsStore } from '@/stores/demographics-store';
import { getPainGateRecord, setPainGateRecord } from '@/lib/game/pain-gate';
import { useCameraPermission } from '@/lib/game/use-camera-permission';
import {
  activeActivityFraming,
  getPausableActivity,
  pauseActiveActivity,
  resumeActiveActivity,
  subscribeToPausableActivity,
} from '@/lib/game/pause-contract';
import {
  DETOUR_IDLE,
  finishReading,
  isDetourOpen,
  openDetour,
  stepFrameCheck,
  stepReframing,
  type DetourState,
} from '@/lib/game/instructions-detour';
import { ABSENCE_IDLE, stepAbsence, type AbsenceState } from '@/lib/game/absence-pause';
import FiveReportScreen from '@/components/isotropy/screens/five-report';
import { measuredRowsFor, practiceVerdictFor, resultVerdictFor } from '@/lib/isotropy/five-report-model';

/** The steps of this flow, in order. */
export type IsotropyFlowStep =
  | 'poster'
  | 'intake'
  | 'instructions'
  | 'camera'
  | 'playing'
  | 'score'
  | 'report';

export interface IsotropyFlowShellProps {
  config: GameConfig;
}

/** The close control every in-flow screen carries (reference `ExitButton`). */
function ExitButton({ onExit, label = 'Exit' }: { onExit: () => void; label?: string }): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onExit}
      aria-label={label}
      className="absolute top-3 right-3 z-50 w-9 h-9 rounded-full bg-black/50 border border-white/10 text-slate-300 hover:text-white hover:bg-black/70 active:scale-95 transition-all duration-200 flex items-center justify-center"
    >
      <X size={18} />
    </button>
  );
}

/**
 * The seven balance activities, every level: the landing deck card already
 * shows the film, the name and what to do, so the poster screen (story,
 * "Start …" button, share row) is skipped and the flow opens on the intake.
 */
const SKIPS_POSTER =
  /^(stapu-champion|kathak-chakkar|mango-season|monsoon-lane|shikara-dal-lake|tea-garden-darjeeling|boulders-hampi|walk-speed|four-stage-balance|arm-curl|push-up-test)-l\d$/;

/** The root every step renders inside, so the scoped Isotropy styles apply. */
function Frame({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <div className="iso relative" style={{ minHeight: '100svh' }}>
      {children}
    </div>
  );
}

export function IsotropyFlowShell({ config }: IsotropyFlowShellProps): React.ReactElement {
  const router = useRouter();
  const media = introMediaFor(config.id);
  const components = GAME_COMPONENTS[config.id];
  const next = nextActivity(VISIBLE_GAME_CONFIGS, config.id);

  // ── state ──────────────────────────────────────────────────────────────
  const [step, setStep] = useState<IsotropyFlowStep>('poster');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [askPain, setAskPain] = useState(true);
  const [result, setResult] = useState<GameResult | null>(null);
  const [paused, setPaused] = useState(false);
  const [detour, setDetour] = useState<DetourState>(DETOUR_IDLE);
  const [absencePaused, setAbsencePaused] = useState(false);
  /** Bumped by "Try again" so the GameLayer remounts with a fresh round. */
  const [round, setRound] = useState(0);
  // Which instruction card is up and whether its clock runs, for a 3D
  // demonstration that plays one card at a time (others ignore it).
  const [deckState, setDeckState] = useState<{ card: number; running: boolean } | null>(null);

  const pauseButtonRef = useRef<HTMLButtonElement>(null);
  const absenceRef = useRef<AbsenceState>(ABSENCE_IDLE);
  const cameraAskedRef = useRef(false);

  const { status: cameraStatus, request: requestCamera } = useCameraPermission();
  const setDemographics = useDemographicsStore((s) => s.setDemographics);

  const canPause = useSyncExternalStore(
    subscribeToPausableActivity,
    () => getPausableActivity() !== null,
    () => false,
  );

  // ── leaving ────────────────────────────────────────────────────────────
  const handleExit = useCallback(() => {
    if (getPausableActivity()) resumeActiveActivity();
    router.push('/');
  }, [router]);

  // ── poster → intake, or straight to instructions when nothing needs asking ──
  const handleEnter = useCallback(() => {
    const known = useDemographicsStore.getState().demographics;
    const painFresh = getPainGateRecord()?.severity === 'none';
    if (known) setProfile({ age: known.age, gender: known.gender });
    setAskPain(!painFresh);
    setStep(known && painFresh ? 'instructions' : 'intake');
  }, []);

  // ── intake ─────────────────────────────────────────────────────────────
  const handleIntake = useCallback(
    (answer: IntakeAnswer) => {
      if (askPain) setPainGateRecord('none', []);
      setDemographics(answer.age, answer.gender);
      setProfile({ age: answer.age, gender: answer.gender });
      setStep('instructions');
    },
    [askPain, setDemographics],
  );

  /** "Yes, something hurts": nothing is measured and no pain record is written. */
  const handleIntakeStop = useCallback(() => {
    router.push('/');
  }, [router]);

  // ── camera gate ────────────────────────────────────────────────────────
  useEffect(() => {
    if (step !== 'camera') return;
    if (cameraStatus === 'granted') {
      setStep('playing');
      return;
    }
    if (cameraStatus !== 'unknown' || cameraAskedRef.current) return;
    cameraAskedRef.current = true;
    void requestCamera();
  }, [step, cameraStatus, requestCamera]);

  // ── warm the 3D demonstration's body, off the critical path ───────────
  // Only for an activity that actually shows one, and only while the poster
  // or intake screen is up — well before the instructions deck needs it, and
  // idle so it never competes with the camera/MediaPipe screens right after.
  useEffect(() => {
    if (!showsDemonstration(config.id)) return;
    if (step !== 'poster' && step !== 'intake') return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (h: number) => void;
    };
    let cancelled = false;
    const warm = (): void => {
      if (cancelled) return;
      void import('@/components/games/shared/instruction-scene/prefetch')
        .then((m) => m.prefetchDemonstration(config.id))
        .catch(() => undefined);
    };
    if (typeof win.requestIdleCallback === 'function') {
      const h = win.requestIdleCallback(warm, { timeout: 3000 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(h);
      };
    }
    const t = window.setTimeout(warm, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [step, config.id]);

  // ── pause, resume, detour ──────────────────────────────────────────────
  const handlePause = useCallback(() => {
    if (!getPausableActivity()) return;
    pauseActiveActivity();
    setPaused(true);
  }, []);

  const handleResume = useCallback(() => {
    resumeActiveActivity();
    setPaused(false);
    setDetour(DETOUR_IDLE);
    pauseButtonRef.current?.focus();
  }, []);

  const handlePauseInstructions = useCallback(() => {
    setDetour(openDetour(performance.now()));
  }, []);

  const handleDetourReadDone = useCallback(() => {
    setDetour(finishReading(performance.now()));
  }, []);

  const handleDetourCancel = useCallback(() => {
    setDetour(DETOUR_IDLE);
  }, []);

  // Drive the frame check (reference: 100 ms poll of the engine's framing probe).
  useEffect(() => {
    if (detour.stage !== 'frame_check' && detour.stage !== 'reframing') return;
    const stepFn = detour.stage === 'frame_check' ? stepFrameCheck : stepReframing;
    const id = window.setInterval(() => {
      setDetour((current) => {
        const { state, outcome } = stepFn(current, activeActivityFraming(), performance.now());
        if (outcome === 'resume') {
          resumeActiveActivity();
          setPaused(false);
        }
        return state;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [detour.stage]);

  // Nobody in frame for 5 s pauses the round; the frame check resumes it.
  useEffect(() => {
    if (step !== 'playing' || paused || !canPause || isDetourOpen(detour)) {
      absenceRef.current = ABSENCE_IDLE;
      return;
    }
    const id = window.setInterval(() => {
      const now = performance.now();
      const { state, pause } = stepAbsence(absenceRef.current, activeActivityFraming(), now);
      absenceRef.current = state;
      if (!pause) return;
      handlePause();
      setAbsencePaused(true);
      setDetour({ stage: 'reframing', since: now, framedSince: null });
    }, 250);
    return () => window.clearInterval(id);
  }, [step, paused, canPause, detour, handlePause]);

  useEffect(() => {
    if (!isDetourOpen(detour)) setAbsencePaused(false);
  }, [detour]);

  // Escape toggles pause; inside the detour it backs out of the detour.
  useEffect(() => {
    if (step !== 'playing') return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (isDetourOpen(detour)) handleDetourCancel();
      else if (paused) handleResume();
      else handlePause();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, detour, paused, handlePause, handleResume, handleDetourCancel]);

  // ── the round ends ─────────────────────────────────────────────────────
  const handleComplete = useCallback((r: GameResult) => {
    setResult(r);
    setPaused(false);
    setDetour(DETOUR_IDLE);
    setStep('score');
  }, []);

  const handleNext = useCallback(() => {
    if (next) router.push(`/app/games/${next.id}`);
  }, [next, router]);

  const handleRetake = useCallback(() => {
    setResult(null);
    setRound((n) => n + 1);
    setStep('playing');
  }, []);

  // ── render ─────────────────────────────────────────────────────────────
  if (step === 'poster') {
    // The intake decision reads localStorage, so it is made after mount; the
    // film holds the screen for that one frame instead of the poster.
    if (SKIPS_POSTER.test(config.id)) {
      return (
        <Frame>
          <ActivityPreview gameId={config.id} video={media?.video} poster={media?.poster} />
          <AdvanceOnMount onAdvance={handleEnter} />
        </Frame>
      );
    }
    return (
      <div className="min-h-screen bg-[#0A0E17]">
        <PosterBriefingLayer
          config={config}
          palette={getGamePalette(config.id)}
          onContinue={handleEnter}
          skipBriefing
        />
      </div>
    );
  }

  if (step === 'intake') {
    return (
      <Frame>
        <ActivityPreview gameId={config.id} video={media?.video} poster={media?.poster} />
        <IntakeCard
          knownAge={profile?.age ?? null}
          knownGender={profile?.gender ?? null}
          knownLifestyles={null}
          asksLifestyle={false}
          asksPain={askPain}
          onSubmit={handleIntake}
          onStop={handleIntakeStop}
          onClose={handleExit}
        />
      </Frame>
    );
  }

  if (step === 'instructions') {
    const deck = buildActivityDeck(config.id);
    return (
      <Frame>
        {showsDemonstration(config.id) ? (
          <DemonstrationBackdrop gameId={config.id} film={media?.video} poster={media?.poster} deck={deckState} />
        ) : (
          <ActivityPreview gameId={config.id} video={media?.video} poster={media?.poster} dim={0.42} />
        )}
        <ExitButton onExit={handleExit} />
        {deck ? (
          <InstructionCards cards={deck} onDone={() => setStep('camera')} onDeckChange={setDeckState} />
        ) : (
          <AdvanceOnMount onAdvance={() => setStep('camera')} />
        )}
      </Frame>
    );
  }

  if (step === 'camera') {
    return (
      <Frame>
        {cameraStatus === 'denied' ? (
          <CameraBlockedScreen onAllow={requestCamera} onExit={handleExit} />
        ) : (
          <CameraAskingScreen revealAfterMs={250} />
        )}
      </Frame>
    );
  }

  if (step === 'playing') {
    const GameLayer = components?.GameLayer;
    const deck = buildActivityDeck(config.id);
    return (
      <Frame>
        {GameLayer && profile ? (
          <GameLayer key={round} age={profile.age} gender={profile.gender} onComplete={handleComplete} />
        ) : (
          <p className="p-6 text-red-400 text-[14px]">
            {GameLayer ? 'Missing age and gender.' : `Activity "${config.id}" is not in the registry.`}
          </p>
        )}
        <ExitButton onExit={handleExit} />

        {(canPause || paused) && !isDetourOpen(detour) && (
          <PauseControls
            paused={paused}
            onPause={handlePause}
            onResume={handleResume}
            onInstructions={handlePauseInstructions}
            onExit={handleExit}
            activityName={config.name}
            buttonRef={pauseButtonRef}
          />
        )}

        {detour.stage === 'reading' && (
          <div className="absolute inset-0 z-[65] overflow-y-auto" style={{ background: 'var(--bg)' }}>
            <div className="relative" style={{ minHeight: '100%' }}>
              {showsDemonstration(config.id) ? (
                <DemonstrationBackdrop gameId={config.id} film={media?.video} poster={media?.poster} deck={deckState} />
              ) : (
                <ActivityPreview gameId={config.id} video={media?.video} poster={media?.poster} dim={0.42} />
              )}
              <ExitButton onExit={handleDetourCancel} label="Back to the pause menu" />
              {deck ? (
                <InstructionCards cards={deck} onDone={handleDetourReadDone} onDeckChange={setDeckState} />
              ) : (
                <AdvanceOnMount onAdvance={handleDetourReadDone} />
              )}
            </div>
          </div>
        )}

        {(detour.stage === 'frame_check' || detour.stage === 'reframing') && (
          <FrameCheckOverlay
            stage={detour.stage}
            activityName={config.name}
            onCancel={handleDetourCancel}
            reason={absencePaused ? 'absent' : 'detour'}
          />
        )}
      </Frame>
    );
  }

  if (step === 'score' && result && profile) {
    const inputs = scoreCardInputsFor(config, result.rawData, profile.age);
    if (inputs) {
      return (
        <Frame>
          <ActivityScoreCard
            parameter={inputs.parameter}
            score={inputs.score}
            muscleAge={inputs.muscleAge}
            muscleAgeDelta={null}
            muscleAgeDeltaBasis="first_reading"
            level="one-run"
            nextLabel={next ? next.name : null}
            autoAdvanceSeconds={next ? AUTO_FLOW_ADVANCE_SECONDS : null}
            onViewReport={() => setStep('report')}
            onNext={handleNext}
            onStop={handleExit}
            pendingCount={0}
            onRetake={handleRetake}
            shortfall={inputs.shortfall}
            takeaway={inputs.takeaway}
            signedIn={false}
          />
        </Frame>
      );
    }
  }

  if ((step === 'score' || step === 'report') && result && profile) {
    const inputs = scoreCardInputsFor(config, result.rawData, profile.age);
    return (
      <FiveReportScreen
        config={config}
        allConfigs={VISIBLE_GAME_CONFIGS}
        age={profile.age}
        score={inputs?.score ?? null}
        musculage={inputs?.muscleAge ?? null}
        rows={measuredRowsFor(config.id, result.rawData)}
        practice={practiceVerdictFor(config.id, result.rawData)}
        result={resultVerdictFor(config.id, result.rawData)}
        onRetake={handleRetake}
        onHome={handleExit}
        next={next}
        onNext={handleNext}
      />
    );
  }

  return (
    <Frame>
      <p className="p-6 text-slate-400 text-[14px]">Loading {config.name}…</p>
    </Frame>
  );
}

/** Calls `onAdvance` once, on mount. */
function AdvanceOnMount({ onAdvance }: { onAdvance: () => void }): null {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    onAdvance();
  }, [onAdvance]);
  return null;
}
