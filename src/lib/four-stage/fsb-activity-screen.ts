/**
 * fsb-activity-screen.ts — the activity screen before a Four-Stage Balance
 * level that includes a one-leg stand. Pure.
 *
 * Build Spec A7 (Constitution p.13): "An extra activity screen precedes floor
 * rises, jumps, single-leg stands, step tests and eyes-closed stands (relevant
 * to BA3 Level 2, which includes a one-leg stage)"; Part C2: "Show the
 * activity screen before Level 2." The source gives the screen no wording;
 * the four checks below are the level's own conditions (Code X p.13: firm,
 * flat, dry floor, barefoot, a wall or room corner within arm's reach; "stop
 * if you need the wall to stay up") and the readiness questionnaire's
 * spirit, written for this screen [added].
 */

/** The levels shown this screen first: those with a one-leg stage. */
export const FSB_ACTIVITY_SCREEN_LEVELS: readonly string[] = Object.freeze(['four-stage-balance-l2']);

export function needsFsbActivityScreen(gameId: string): boolean {
  return FSB_ACTIVITY_SCREEN_LEVELS.includes(gameId);
}

export const FSB_ACTIVITY_SCREEN_COPY = Object.freeze({
  eyebrow: 'Before the low rope',
  title: 'This lesson ends on one leg',
  lead: 'Dadi Nat asks four things before you step up. Are all four true today?',
  checks: Object.freeze([
    'A wall or a room corner is within arm\'s reach.',
    'You are barefoot, on a firm, flat, dry floor with nothing to trip on.',
    'You feel well today: no dizziness, and no pain in your legs, hips or back.',
    'You can stand up and stand still without holding on to anything.',
  ]),
  note: 'Stop at any moment if you need the wall to stay up.',
  ready: 'Yes, all four are true',
  notToday: 'Not today',
  declinedTitle: 'That is wise',
  declinedLine: 'Rest today. The Lesson on the Sand, Level 1, keeps both feet on the ground and is a good place to practise.',
  toLevel1: 'Go to Level 1',
  back: 'Back to the activities',
});
