'use client';

/**
 * MonsoonGameLayer — the game layer every Monsoon Lane level plays through. A
 * level hands it its id, name, script, engine factory and painted scene; the
 * camera, the pose model, calibration, the countdown and the finish are one
 * piece of code for all three levels, so a fix for a real camera reaches
 * every level at once (the same shape as the Mango Season layer).
 *
 * Phase machine: init → loading → calib → countdown → playing → done
 * Mirror convention: CSS scaleX(-1) on video and canvas; raw lm.x * w in the
 * engines. The canvas is `object-cover`, the same crop as the video, so the
 * puddle and its bar lie exactly at the player's real feet; both engines are
 * told the visible frame on metadata load and on every resize.
 *
 * `demo` asks for no camera and loads no pose model: a scripted performer
 * stands in front of a dusky backdrop and everything after that (calibration,
 * countdown, round, finish) is the real code. Used by /dev/monsoon only.
 *
 * No clock is shown and nothing rewards speed. A framing problem is a pause,
 * never a penalty.
 */

import React, { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  createMonsoonCalibrationEngine, type CheckItem, type MonsoonCalibrationEngine as CalibrationEngine, type MonsoonGateOptions,
} from '@/lib/monsoon-lane/monsoon-calibration';
import { cancelAllSpeech, stopLane } from '@/lib/monsoon-lane/monsoon-audio';
import type { MonsoonCalibration, MonsoonFrameCallback as FrameCallback } from '@/lib/monsoon-lane/monsoon-types';
import type { GameResult } from '@/lib/game/use-game-store';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import type { MonsoonLaneProps, MonsoonScene } from '@/components/games/shared/monsoon-lane-scene';
import { MONSOON_LAYER_ATTR, MonsoonChrome, MonsoonPlayHud } from '@/components/games/shared/monsoon-overlay';
import { initialMonsoonHud, type MonsoonHudState as HUDState } from '@/lib/monsoon-lane/monsoon-hud';
import { visibleFrame } from '@/lib/monsoon-lane/monsoon-geometry';
import type { VisibleFrame } from '@/lib/monsoon-lane/monsoon-geometry';
import type { MonsoonCaption, MonsoonLevelScript } from '@/lib/monsoon-lane/monsoon-round';
import { recordCleanRun } from '@/lib/monsoon-lane/monsoon-lock';
import { MARCH_SCORE_CEILING } from '@/lib/monsoon-lane/monsoon-march-round';
import { DRY_GOLD, PLATE_BLUE_DEEP } from '@/lib/monsoon-lane/monsoon-palette';
import { createPerformer, type Performer } from '@/lib/monsoon-lane/monsoon-test-body';

type Phase = 'init' | 'loading' | 'calib' | 'countdown' | 'playing' | 'done';

interface CalibrationUIState {
  message: string;
  checklist: CheckItem[];
  progress: number;
  showTimeout: boolean;
}

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
  /** Development preview: no camera, no pose model, a scripted performer. */
  demo?: boolean;
}

/** The fields of a level's raw data the layer itself reads (the crossing levels' counts are theirs only). */
export interface MonsoonRawCore {
  cleanRun: 0 | 1;
  elapsedSec: number;
  dryCrossings?: number;
  crossingsPlanned?: number;
}

export interface MonsoonLayerCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: MonsoonRawCore) => void;
}

export interface MonsoonLayerEngine {
  startGame: (cal: MonsoonCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

/** What the layer reads of a level's script: its name and its story cards. */
export type MonsoonLayerScript = Pick<MonsoonLevelScript, 'levelName' | 'introCaption' | 'endingCaptionAll' | 'endingCaptionSome'> & { level: number };

/** What a level hands the shared layer. */
export interface MonsoonLevelSpec {
  gameId: string;
  gameName: string;
  script: MonsoonLayerScript;
  /** How many street lights the plate carries (crossings, or the march's stretches). */
  total: number;
  createActivityEngine: (cb: MonsoonLayerCallbacks, opts: { debugPose?: boolean; debugCross?: boolean }) => MonsoonLayerEngine;
  /** The level's painted lane, and its scene name. */
  Scene: ComponentType<MonsoonLaneProps>;
  scene: MonsoonScene;
  /** Development preview only: the scripted performer that plays the level. */
  createDemoPerformer: () => Performer;
  /** The result's 0..100 raw score (the share of dry crossings when left out). */
  rawScore?: (raw: MonsoonRawCore & Record<string, unknown>) => number;
  /** The level's words and room for the camera check (the crossing levels' when left out). */
  calibration?: MonsoonGateOptions & { countdownLine?: string };
}

/**
 * The march levels' camera check (Levels 1 and 2): marching on the spot needs
 * no room to step across, only the body and a little either side.
 */
export const MARCH_CALIBRATION: NonNullable<MonsoonLevelSpec['calibration']> = {
  roomU: 0.45,
  noBodyMessage: 'Step in front of the camera. Stand about three metres back.',
  roomMessage: 'Step back a little, so the camera sees all of you.',
  tallMessage: 'Stand tall, feet hip-width apart.',
  labels: ['Whole body in view', 'Distance OK', 'Room around you', 'Facing the camera', 'Standing tall'],
  countdownLine: 'March home without a splash',
};

/** The march levels' 0..100 raw score: the base score against its ceiling. */
export function marchRawScore(raw: MonsoonRawCore & Record<string, unknown>): number {
  return Math.round(((typeof raw.baseScore === 'number' ? raw.baseScore : 0) / MARCH_SCORE_CEILING) * 100);
}

/**
 * Development only: the scripted performer for a crossing level, lifting well
 * clear of its bar; `?demoClip=<n>` makes it clip the bar on crossing n.
 */
export function crossingDemoPerformer(barLL: number): Performer {
  const clipAt = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production'
    ? Number(new URLSearchParams(window.location.search).get('demoClip') ?? '0') : 0;
  return createPerformer({ lift: Math.max(0.2, barLL * 1.25), ...(clipAt > 0 ? { clipLead: [clipAt] } : {}) });
}

export interface MonsoonGameLayerProps extends GameLayerProps {
  spec: MonsoonLevelSpec;
}

const DEMO_W = 720;
const DEMO_H = 1280;
const FIRST_MESSAGE = 'Stand so your whole body is visible, facing the camera';

/** Development only: a URL flag such as `?debugCross=1`. */
function devFlag(name: string): boolean {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get(name) === '1';
}

function captionFor(script: MonsoonLayerScript, hud: HUDState): MonsoonCaption | null {
  if (hud.beat === 'lane') return script.introCaption;
  if (hud.beat === 'ending') return hud.allDry ? script.endingCaptionAll : script.endingCaptionSome;
  return null;
}

export function MonsoonGameLayer({ spec, onComplete, demo = false }: MonsoonGameLayerProps) {
  const { gameId: GAME_ID, gameName: GAME_NAME, script: SCRIPT, Scene: PaintedScene, total } = spec;
  // The painted lane redraws only when its own props change, never on every HUD update.
  const Scene = useMemo(() => React.memo(PaintedScene), [PaintedScene]);
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });
  const hudRef = useRef<HUDState>(initialMonsoonHud(total));
  const phaseRef = useRef<Phase>('init');

  const [phase, setPhaseState] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibUI, setCalibUI] = useState<CalibrationUIState>({
    message: 'Setting up camera…',
    checklist: [],
    progress: 0,
    showTimeout: false,
  });
  const [hud, setHud] = useState<HUDState>(() => initialMonsoonHud(total));
  const [poseLost, setPoseLost] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let poseLandmarker: any = null;
    let stream: MediaStream | null = null;
    let animFrameId: number | null = null;
    let detecting = false;
    let frameCallback: FrameCallback | null = null;
    let lastDetectionTime = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let lastLandmarks: any = null;
    let fpsBuffer: number[] = [];
    let adaptiveSkip = 1;
    let frameCount = 0;

    const performer = demo ? spec.createDemoPerformer() : null;
    const demoStart = performance.now();

    const engines: { calib?: CalibrationEngine; activity?: MonsoonLayerEngine } = {};

    function setPhase(p: Phase) {
      phaseRef.current = p;
      setPhaseState(p);
    }

    function pushVisibleFrame() {
      const root = rootRef.current;
      if (!root) return;
      const video = videoRef.current;
      const fw = demo ? DEMO_W : video?.videoWidth ?? 0;
      const fh = demo ? DEMO_H : video?.videoHeight ?? 0;
      if (!fw || !fh) return;
      const vf = visibleFrame(fw, fh, root.clientWidth, root.clientHeight);
      engines.calib?.setVisibleFrame(vf);
      engines.activity?.setVisibleFrame(vf);
    }

    function detectFrame() {
      if (!detecting) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      animFrameId = requestAnimationFrame(detectFrame);
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      frameCount++;
      if (frameCount % adaptiveSkip !== 0) return;

      const now = performance.now();
      if (lastDetectionTime > 0) {
        const dt = now - lastDetectionTime;
        fpsBuffer.push(dt);
        if (fpsBuffer.length > 30) fpsBuffer.shift();
        if (fpsBuffer.length >= 10) {
          const avg = fpsBuffer.reduce((a, b) => a + b, 0) / fpsBuffer.length;
          const fps = 1000 / avg;
          // Capped at 2: a lifted foot needs frequent frames.
          if (fps < 12 && adaptiveSkip < 2) adaptiveSkip++;
          else if (fps > 20 && adaptiveSkip > 1) adaptiveSkip--;
        }
      }

      if (performer) {
        const p = phaseRef.current;
        frameCallback?.(performer.frame({
          phase: p === 'playing' || p === 'done' ? 'play' : 'calib',
          hud: hudRef.current,
          now: now - demoStart,
        }), ctx, canvas.width, canvas.height);
        lastDetectionTime = now;
        return;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (!poseLandmarker || !video || video.readyState < 2) {
        frameCallback?.(null, ctx, canvas.width, canvas.height);
        lastDetectionTime = now;
        return;
      }

      try {
        const result = poseLandmarker.detectForVideo(video, now);
        let fresh = false;
        if (result?.landmarks?.length > 0) { lastLandmarks = result.landmarks[0]; fresh = true; }
        frameCallback?.(fresh ? lastLandmarks : null, ctx, canvas.width, canvas.height);
      } catch {
        frameCallback?.(null, ctx, canvas.width, canvas.height);
      }
      lastDetectionTime = now;
    }

    function startDetLoop(cb: FrameCallback) {
      frameCallback = cb; detecting = true; frameCount = 0;
      fpsBuffer = []; adaptiveSkip = 1; lastDetectionTime = 0;
      if (demo && alive) setDemoRunning(true);
      detectFrame();
    }
    function stopDetLoop() {
      detecting = false; frameCallback = null;
      if (animFrameId !== null) { cancelAnimationFrame(animFrameId); animFrameId = null; }
    }

    function finishGame(rawData: MonsoonRawCore) {
      if (!alive) return;
      stopDetLoop();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      stopLane();
      releaseWakeLock();
      if (rawData.cleanRun === 1 && !demo) recordCleanRun(GAME_ID);

      setPhase('done');
      const raw = rawData as MonsoonRawCore & Record<string, unknown>;
      onCompleteRef.current({
        rawScore: spec.rawScore ? spec.rawScore(raw) : Math.round(((rawData.dryCrossings ?? 0) / Math.max(1, rawData.crossingsPlanned ?? 0)) * 100),
        duration: Math.round(rawData.elapsedSec),
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createMonsoonCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onMessageUpdate: msg => { if (alive) setCalibUI(p => ({ ...p, message: msg })); },
      onChecklistUpdate: items => { if (alive) setCalibUI(p => ({ ...p, checklist: items })); },
      onProgressUpdate: frac => { if (alive) setCalibUI(p => ({ ...p, progress: frac })); },
      onTimerUpdate: () => {},
      onTimeout: () => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      onLocked: () => { if (alive) setPhase('countdown'); },
      onComplete: calData => {
        if (!alive) return;
        setPhase('playing');
        acquireWakeLock();
        engines.activity!.startGame(calData);
      },
    }, spec.calibration ?? {});

    engines.activity = spec.createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: hudState => {
        hudRef.current = hudState;
        if (alive) setHud(hudState);
      },
      onPoseLost: lost => { if (alive) setPoseLost(lost); },
      onComplete: rawData => { if (alive) finishGame(rawData); },
    }, { debugPose: devFlag('debugPose'), debugCross: devFlag('debugCross') });

    async function init() {
      setPhase('loading');
      if (demo) {
        const canvas = canvasRef.current;
        if (canvas) { canvas.width = DEMO_W; canvas.height = DEMO_H; }
        pushVisibleFrame();
        setPhase('calib');
        setCalibUI({ message: FIRST_MESSAGE, checklist: [], progress: 0, showTimeout: false });
        engines.calib!.start();
        return;
      }
      try {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          });
        }

        if (!alive) { stream?.getTracks().forEach(t => t.stop()); return; }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await new Promise<void>(r => { video.onloadedmetadata = () => { video.play(); r(); }; });

        const canvas = canvasRef.current;
        if (canvas) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
        if (!alive) return;
        pushVisibleFrame();

        setCalibUI(p => ({ ...p, message: 'Loading pose model…' }));
        const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
        if (!alive) return;

        const resolver = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
        );
        if (!alive) return;

        poseLandmarker = await PoseLandmarker.createFromOptions(resolver, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO', numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (!alive) return;
        setPhase('calib');
        setCalibUI({ message: FIRST_MESSAGE, checklist: [], progress: 0, showTimeout: false });
        engines.calib!.start();
      } catch (err) {
        console.error(`[MonsoonLaneL${SCRIPT.level}] Init failed:`, err);
        if (alive) setCameraError('Camera access denied or unavailable. Please allow camera access and try again.');
      }
    }

    window.addEventListener('resize', pushVisibleFrame);

    init();
    return () => {
      alive = false;
      window.removeEventListener('resize', pushVisibleFrame);
      engines.calib?.stop();
      engines.activity?.stop();
      stopDetLoop();
      cancelAllSpeech();
      stopLane();
      releaseWakeLock();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showLane = phase === 'countdown' || phase === 'playing' || phase === 'done';
  const showHUD = phase === 'playing';

  return (
    <div
      ref={rootRef}
      {...{ [MONSOON_LAYER_ATTR]: '' }}
      className="relative w-full bg-black overflow-hidden"
      style={{ height: '100dvh' }}
      data-monsoon-demo={demo ? (demoRunning ? 'running' : 'starting') : undefined}
      data-monsoon-stage={demo ? hud.stage : undefined}
      data-monsoon-crossing={demo ? hud.crossing : undefined}
      data-monsoon-beat={demo ? hud.beat ?? '' : undefined}
      data-monsoon-wave={demo ? hud.waveKey : undefined}
      data-monsoon-phase={demo ? phase : undefined}
    >
      <MonsoonChrome />

      {demo ? (
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at 45% 35%, #5A6170 0%, #343A46 60%, #1C2028 100%)' }}
        />
      ) : (
        <video ref={videoRef} autoPlay playsInline muted
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }} />
      )}

      {showLane && (
        <Scene
          scene={spec.scene}
          caption={phase === 'playing' ? captionFor(SCRIPT, hud) : null}
          stage={phase === 'playing' ? hud.stage : 'intro'}
          filed={hud.pips.length}
          total={hud.total}
          dryKey={hud.dryKey}
          splashKey={hud.splashKey}
          ending={hud.stage === 'ending'}
          allDry={hud.allDry}
          held={hud.held}
          waveKey={hud.waveKey}
        />
      )}

      <canvas ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        style={{ transform: 'scaleX(-1)' }} />

      {showCalibOverlay && !cameraError && (
        <CalibrationOverlay
          gameName={GAME_NAME}
          message={calibUI.message}
          checklist={calibUI.checklist}
          progress={calibUI.progress}
          showTimeout={calibUI.showTimeout}
          onRetry={() => { if (typeof window !== 'undefined') window.location.reload(); }}
        />
      )}

      {showHUD && (
        <MonsoonPlayHud hud={hud} poseLost={poseLost} levelNumber={SCRIPT.level} levelName={SCRIPT.levelName} speak={!demo} />
      )}

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-50 gap-5 px-6"
          style={{ background: PLATE_BLUE_DEEP }}>
          <p className="text-red-200 text-[14px] text-center max-w-xs leading-relaxed">{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg text-black font-bold text-[14px]"
            style={{ background: DRY_GOLD }}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
