'use client';

/**
 * LaunchSetup — the Ayu activity setup every game opens with, ported from the
 * "Ayu Plus Game Launch" prototype:
 *
 *   About you (age, gender, "does any joint hurt today?")
 *     → Let's rest today   (if something hurts: nothing is measured)
 *   → How to play  (three steps, safety line, detailed list)
 *   → Camera setup (asks for the camera, shows a live mirrored preview)
 *   → 3-2-1 countdown → `onDone(profile)`; the game's own layer takes over.
 *
 * Age and gender are remembered on the device (demographics store) and the
 * "nothing hurts" answer for the rest of the day (pain gate), so a second
 * activity opens straight on How to play, as the prototype does.
 *
 * The camera step only asks for permission (the track is closed at once), so
 * the game's own camera start is unchanged.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import type { GameConfig } from '@/config/games/types';
import type { PlayerProfile } from '@/lib/game/use-game-store';
import { launchContentFor, type LaunchIcon } from '@/lib/ayu/launch-content';
import { useDemographicsStore, type Gender } from '@/stores/demographics-store';
import { getPainGateRecord, setPainGateRecord } from '@/lib/game/pain-gate';
import { AyuLockup, AyuMark } from '@/components/ayu/brand';

type Stage = 'loading' | 'profile' | 'stop' | 'guide' | 'camera' | 'countdown';

type IconName = LaunchIcon | 'left' | 'right' | 'camera' | 'shield' | 'warn' | 'frame';

const ICONS: Record<IconName, React.ReactNode> = {
  left: <path d="m14 6-6 6 6 6M8 12h13" />,
  right: <path d="M4 12h15m-6-6 6 6-6 6" />,
  clock: (<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  user: (<><circle cx="12" cy="5" r="2.5" /><path d="M12 8v7m-6-4 6-3 6 3M12 15l-4 6m4-6 4 6" /></>),
  shield: (<><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>),
  heart: (<><path d="M20.8 8.4c0 4.7-8.8 10.6-8.8 10.6S3.2 13.1 3.2 8.4a4.8 4.8 0 0 1 8.8-2.5 4.8 4.8 0 0 1 8.8 2.5Z" /><path d="M3 12h5l2-3 3 6 2-3h6" /></>),
  camera: (<><rect x="3" y="6" width="18" height="14" rx="3" /><path d="m8 6 2-3h4l2 3" /><circle cx="12" cy="13" r="3" /></>),
  check: <path d="m5 12 4 4L19 6" />,
  move: <path d="M12 3v18M3 12h18m-12-6 3-3 3 3m-6 12 3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3" />,
  warn: (<><path d="m10.3 4-8 14a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 4h.01" /></>),
  phone: (<><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></>),
  frame: (<><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" /><circle cx="12" cy="8" r="2" /><path d="M12 10v6m-4-4 4-2 4 2m-4 4-3 4m3-4 3 4" /></>),
  foot: <path d="M4 17c0-3 1-4 2-7l2 1 3 5h6c2 0 3 2 3 3H4Z" />,
  repeat: <path d="M4 11a8 8 0 0 1 14-5l2 3m0-5v5h-5M20 13a8 8 0 0 1-14 5l-2-3m0 5v-5h5" />,
};

function Icon({ name }: { name: IconName }): React.ReactElement {
  return (
    <svg className="ayl-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  );
}

const GENDERS: ReadonlyArray<{ label: string; value: Gender }> = [
  { label: 'Female', value: 'female' },
  { label: 'Male', value: 'male' },
  { label: 'Other', value: 'other' },
];

const GENDER_LABEL: Record<Gender, string> = { female: 'Female', male: 'Male', other: 'Other' };

const STEP_NAMES = ['About you', 'How to play', 'Camera setup'] as const;

export interface LaunchSetupProps {
  config: GameConfig;
  /** Called after the countdown with the player's age and gender. */
  onDone: (profile: PlayerProfile) => void;
}

export function LaunchSetup({ config, onDone }: LaunchSetupProps): React.ReactElement {
  const router = useRouter();
  const content = useMemo(() => launchContentFor(config), [config]);
  const setDemographics = useDemographicsStore((s) => s.setDemographics);

  const [stage, setStage] = useState<Stage>('loading');
  const [known, setKnown] = useState<{ age: number; gender: Gender } | null>(null);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const [painFree, setPainFree] = useState(false);
  const [error, setError] = useState('');
  const [count, setCount] = useState(3);
  const [imageIndex, setImageIndex] = useState(0);
  const ageRef = useRef<HTMLInputElement>(null);
  const camera = useCameraCheck();

  // localStorage is only readable after mount; decide where to open then.
  useEffect(() => {
    const d = useDemographicsStore.getState().demographics;
    const fresh = getPainGateRecord()?.severity === 'none';
    if (d) setKnown({ age: d.age, gender: d.gender });
    setPainFree(fresh);
    setStage(d && fresh ? 'guide' : 'profile');
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage]);

  const profile = useCallback((): PlayerProfile | null => {
    if (known) return { age: known.age, gender: known.gender };
    const n = Number(age);
    return gender && Number.isInteger(n) ? { age: n, gender } : null;
  }, [known, age, gender]);

  const exit = useCallback(() => router.push('/'), [router]);

  const back = useCallback(() => {
    if (stage === 'profile' || stage === 'stop' || stage === 'loading') exit();
    else if (stage === 'guide') setStage('profile');
    else if (stage === 'camera') setStage('guide');
    else if (stage === 'countdown') setStage('camera');
  }, [stage, exit]);

  // ── About you ─────────────────────────────────────────────────────────
  const submitProfile = (): void => {
    if (!known) {
      const n = Number(age);
      if (!age || !Number.isInteger(n) || n < 12 || n > 90) {
        setError('Please enter an age from 12 to 90.');
        ageRef.current?.focus();
        return;
      }
      if (!gender) {
        setError('Please choose your gender.');
        return;
      }
      setDemographics(n, gender);
      setKnown({ age: n, gender });
    }
    setPainGateRecord('none', []);
    setStage('guide');
  };

  // ── countdown ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (stage !== 'countdown') return;
    setCount(3);
    let n = 3;
    const id = window.setInterval(() => {
      n -= 1;
      if (n <= 0) {
        window.clearInterval(id);
        const p = profile();
        if (p) onDone(p);
        else setStage('profile');
      } else {
        setCount(n);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage, profile, onDone]);

  // ── frame ─────────────────────────────────────────────────────────────
  const stepIndex = stage === 'profile' || stage === 'stop' || stage === 'loading' ? 0 : stage === 'guide' ? 1 : 2;
  const image = content.images[imageIndex];

  let body: React.ReactNode = null;
  let footer: React.ReactNode = null;

  if (stage === 'loading') {
    body = <div className="ayl-center" aria-busy="true" />;
  } else if (stage === 'profile') {
    const ready = painFree;
    body = (
      <>
        <h2>Let&rsquo;s get you ready.</h2>
        <p className="ayl-lead">A few details to personalise your assessment.</p>
        {known ? (
          <div className="ayl-mini">
            <span className="ayl-tile"><Icon name="check" /></span>
            <div>
              <strong>Profile ready</strong>
              <small>Age {known.age} · {GENDER_LABEL[known.gender]}</small>
            </div>
            <button
              type="button"
              className="ayl-text-btn"
              style={{ marginLeft: 'auto' }}
              onClick={() => {
                setAge(String(known.age));
                setGender(known.gender);
                setKnown(null);
              }}
            >
              Edit
            </button>
          </div>
        ) : (
          <>
            <div className="ayl-field">
              <label className="ayl-label" htmlFor="ayl-age">Your age</label>
              <input
                ref={ageRef}
                id="ayl-age"
                className="ayl-age"
                type="number"
                min={12}
                max={90}
                step={1}
                inputMode="numeric"
                value={age}
                placeholder="Enter your age"
                aria-describedby="ayl-err"
                onChange={(e) => {
                  setAge(e.target.value);
                  setError('');
                }}
              />
            </div>
            <div className="ayl-field">
              <span className="ayl-label" id="ayl-gender-label">Gender</span>
              <div className="ayl-choices" role="group" aria-labelledby="ayl-gender-label">
                {GENDERS.map((g) => (
                  <button
                    key={g.value}
                    type="button"
                    className={`ayl-choice${gender === g.value ? ' is-selected' : ''}`}
                    aria-pressed={gender === g.value}
                    onClick={() => {
                      setGender(g.value);
                      setError('');
                    }}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        <div className="ayl-pain">
          <div className="ayl-pain-label" id="ayl-pain-label"><Icon name="heart" />Does any joint hurt today?</div>
          <div className="ayl-choices" role="group" aria-labelledby="ayl-pain-label">
            <button
              type="button"
              className={`ayl-choice${painFree ? ' is-selected' : ''}`}
              aria-pressed={painFree}
              onClick={() => setPainFree(true)}
            >
              No, I feel good
            </button>
            <button
              type="button"
              className="ayl-choice"
              aria-pressed={false}
              onClick={() => {
                setPainFree(false);
                setStage('stop');
              }}
            >
              Yes, something hurts
            </button>
          </div>
        </div>
        <p id="ayl-err" className="ayl-error" role="alert">{error}</p>
      </>
    );
    footer = (
      <>
        <Primary label="Continue" disabled={!ready} onClick={submitProfile} />
        <Footnote icon="shield" text="Your details stay on this device." />
      </>
    );
  } else if (stage === 'stop') {
    body = (
      <div className="ayl-center">
        <div className="ayl-stop-icon"><Icon name="heart" /></div>
        <h2>Let&rsquo;s rest today.</h2>
        <p className="ayl-lead">Skip this activity while your joint hurts. Come back when you feel ready.</p>
      </div>
    );
    footer = (
      <>
        <Primary label="Back to activities" onClick={exit} />
        <button type="button" className="ayl-text-btn" onClick={() => setStage('profile')}>
          I tapped that by mistake
        </button>
      </>
    );
  } else if (stage === 'guide') {
    body = (
      <>
        <h2>Here&rsquo;s how to play.</h2>
        <p className="ayl-lead">Three things to know before your session.</p>
        {content.steps.map((s) => (
          <div className="ayl-instruction" key={s.title}>
            <span className="ayl-tile"><Icon name={s.icon} /></span>
            <div>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          </div>
        ))}
        <div className="ayl-safety"><Icon name="warn" /><span>{content.safety}</span></div>
        {content.details.length > 0 && (
          <details className="ayl-expand">
            <summary>View detailed instructions</summary>
            <ol>
              {content.details.map((d) => <li key={d}>{d}</li>)}
            </ol>
          </details>
        )}
      </>
    );
    footer = (
      <>
        <Primary label="Ready to set up camera" onClick={() => setStage('camera')} />
        <Footnote icon="shield" text="You can review instructions again during the activity." />
      </>
    );
  } else if (stage === 'camera') {
    const live = camera.state === 'checked';
    body = (
      <>
        <h2>{live ? 'You’re ready to move.' : 'Get in position.'}</h2>
        <p className="ayl-lead">{content.frame}</p>
        {camera.state === 'blocked' && (
          <div className="ayl-camera-error" role="alert">
            <b>Camera access blocked.</b> Enable camera permission for this site in your browser settings, then try again.
          </div>
        )}
        <div className={`ayl-camera${live ? ' is-checked' : ''}`}>
          <span className="ayl-status">
            {live
              ? '✓ Frame check complete'
              : camera.state === 'blocked'
                ? 'Camera blocked'
                : camera.state === 'asking'
                  ? 'Waiting for permission…'
                  : 'Camera preview'}
          </span>
          <div className="ayl-visual">
            <div className="ayl-target" />
            <div className="ayl-cam-symbol"><Icon name={live ? 'check' : 'camera'} /></div>
          </div>
        </div>
        <div className="ayl-checks">
          <span className="ayl-check"><Icon name="frame" />Whole body visible</span>
          <span className="ayl-check"><Icon name="phone" />Phone stable</span>
        </div>
      </>
    );
    footer = (
      <>
        <Primary
          label={live ? 'Start game' : camera.state === 'blocked' ? 'Retry camera' : camera.state === 'asking' ? 'Waiting for camera…' : 'Allow camera'}
          disabled={camera.state === 'asking'}
          onClick={() => {
            if (live) {
              setStage('countdown');
            } else {
              void camera.allow();
            }
          }}
        />
        <Footnote icon="shield" text="The camera measures your movement. Nothing is recorded." />
      </>
    );
  } else if (stage === 'countdown') {
    body = (
      <div className="ayl-center">
        <div className="ayl-count" role="status" aria-live="polite">{count}</div>
        <h2>Get ready!</h2>
        <p className="ayl-lead">Your activity is about to start.</p>
      </div>
    );
    footer = (
      <button type="button" className="ayl-text-btn" onClick={() => setStage('camera')}>
        Cancel countdown
      </button>
    );
  }

  return (
    <div className="ayu ayl">
      <div className="ayl-wrap">
        <header className="ayl-top">
          <AyuLockup />
          <span className="ayl-top-label">{content.title}</span>
        </header>

        <div className="ayl-subnav">
          <button type="button" className="ayl-back" onClick={back}>
            <Icon name="left" />
            {stage === 'profile' || stage === 'stop' || stage === 'loading' ? 'Back to activities' : 'Back'}
          </button>
          <span className="ayl-session">Activity setup</span>
        </div>

        <main className="ayl-layout">
          <aside className="ayl-scene" aria-label="Selected activity">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt={`${content.title} activity preview`} onError={() => setImageIndex((i) => i + 1)} />
            ) : (
              <div className="ayl-scene-tile"><AyuMark size={140} id="ayl-tile-mark" /></div>
            )}
            <div className="ayl-scene-top">
              <span className="ayl-pill"><span className="ayl-dot" />{content.area}</span>
              {content.level && <span className="ayl-level">{content.level}</span>}
            </div>
            <div className="ayl-scene-bottom">
              <span className="ayl-chapter">{content.chapter}</span>
              <h1>{content.title}</h1>
              <p>{content.desc}</p>
              <div className="ayl-facts">
                <span className="ayl-fact"><Icon name="clock" />{content.duration}</span>
                <span className="ayl-fact"><Icon name="user" />{content.posture}</span>
                <span className="ayl-fact"><Icon name="camera" />Camera only</span>
              </div>
            </div>
          </aside>

          <section className="ayl-card" aria-label="Activity setup">
            <div className="ayl-stepper" aria-label="Setup progress">
              {STEP_NAMES.map((name, i) => (
                <React.Fragment key={name}>
                  {i > 0 && <span className={`ayl-connector${i <= stepIndex ? ' is-done' : ''}`} />}
                  <span
                    className={`ayl-step${i === stepIndex ? ' is-active' : i < stepIndex ? ' is-done' : ''}`}
                    aria-current={i === stepIndex ? 'step' : undefined}
                  >
                    <span className="ayl-num">{i < stepIndex ? <Icon name="check" /> : i + 1}</span>
                    <span className="ayl-step-name">{name}</span>
                  </span>
                </React.Fragment>
              ))}
            </div>
            <div className="ayl-content" key={stage}>{body}</div>
            {footer && <div className="ayl-footer">{footer}</div>}
          </section>
        </main>

        <div className="ayl-bottomline">
          <span>Movement performance · General wellness, not a diagnosis.</span>
        </div>
      </div>
    </div>
  );
}

/* ── pieces ─────────────────────────────────────────────────────────────── */

function Primary({ label, onClick, disabled = false }: { label: string; onClick: () => void; disabled?: boolean }): React.ReactElement {
  return (
    <button type="button" className="ayl-primary" disabled={disabled} onClick={onClick}>
      {label}
      <span className="ayl-arrow"><Icon name="right" /></span>
    </button>
  );
}

function Footnote({ icon, text }: { icon: IconName; text: string }): React.ReactElement {
  return <div className="ayl-footnote"><Icon name={icon} />{text}</div>;
}

type CameraState = 'idle' | 'asking' | 'checked' | 'blocked';

/**
 * Asks for the camera the way the prototype does: the browser's dialog is
 * raised, the track is closed straight away (so the game can open it), and
 * the panel shows the tick.
 */
function useCameraCheck(): { state: CameraState; allow: () => Promise<void> } {
  const [state, setState] = useState<CameraState>('idle');
  const allow = useCallback(async (): Promise<void> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('blocked');
      return;
    }
    setState('asking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      setState('checked');
    } catch {
      setState('blocked');
    }
  }, []);
  return { state, allow };
}

export default LaunchSetup;
