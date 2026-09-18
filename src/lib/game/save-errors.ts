// Ported from kriya-v3-main/src/lib/game/save-errors.ts. Adapted: none.
/**
 * save-errors.ts — what a failed save may say to a player, and what it must
 * never say (ADR-218).
 *
 * ── THE DEFECT ──
 *
 * Govind, 10 Sep, on staging: the score card printed
 *
 *   Failed query: insert into "test_sessions" ("id", "user_id", … ) values
 *   ($1, $2, …) params: b5400b95-…, 4a643c7b-…, KS8, rom, complete, …
 *
 * The claim route passed `error.message` straight through to the client, and a
 * Drizzle failure's message IS the SQL and its parameters — the table layout,
 * a session id, a user id and the reading itself, on a player's phone. The
 * completion route answered the same failure with a bare `internal_error`,
 * which the old result screen printed in red.
 *
 * ── THE RULE ──
 *
 * A route answers with one of a short list of CODES. The database's words go
 * to the server log and Sentry (`describeSaveFailure`), never to the response.
 * The client turns a code into one plain sentence (`saveErrorMessage`).
 *
 * Pure and dependency-free: both sides import it.
 */

/** The only failure codes a save route may send to a client. */
export type SaveErrorCode =
  | 'claim_expired'
  | 'claim_invalid_time'
  | 'save_failed'
  | 'network_error';

/** Every code, for tests and exhaustive handling. */
export const SAVE_ERROR_CODES: readonly SaveErrorCode[] = Object.freeze([
  'claim_expired',
  'claim_invalid_time',
  'save_failed',
  'network_error',
]);

/**
 * The code for a failure, from whatever was thrown.
 *
 * The claim window's own rejections (`claimWindowRejection` in
 * sessions.service.ts) are the only thrown messages that are safe AND useful
 * to the player, so they are recognised by their wording; everything else —
 * above all a database error — is `save_failed`.
 *
 * @param error Whatever the save threw.
 */
export function publicSaveError(error: unknown): SaveErrorCode {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  if (/must be claimed within/i.test(message)) return 'claim_expired';
  if (/invalid playedat/i.test(message)) return 'claim_invalid_time';
  if (message === 'network_error') return 'network_error';
  return 'save_failed';
}

/**
 * Everything worth logging about a failure — including the database's own
 * reason, which Drizzle keeps on `cause` beneath its "Failed query" wrapper.
 * For the SERVER log only.
 *
 * @param error Whatever the save threw.
 */
export function describeSaveFailure(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = (error as Error & { cause?: unknown }).cause;
  const causeText =
    cause instanceof Error
      ? `${cause.message}${(cause as Error & { code?: string }).code ? ` [${(cause as Error & { code?: string }).code}]` : ''}`
      : cause
        ? String(cause)
        : '';
  // The first line of a Drizzle message is the statement; the parameters that
  // follow can carry personal data, so they are cut before anything is logged.
  const head = error.message.split(/\s+params:/)[0].slice(0, 300);
  return causeText ? `${head} :: ${causeText}` : head;
}

/** The sentence for any failure without a more specific one. */
export const GENERIC_SAVE_FAILURE = 'We could not save this reading just now. Try again in a moment.';

/**
 * Whether a failed save's HTTP status is worth ONE more try (ADR-223).
 *
 * A 5xx or a 408 is the server or the platform in front of it failing to
 * answer in time — the 11 Sep signed-out One Leg Stand sat on "Scoring" for
 * five seconds, the function's limit then, and failed. Those pass. A 4xx is the request
 * itself (a bad payload, the rate limit, an expired claim) and will be refused
 * the same way again, so it is not retried; neither is status 0, the dropped
 * connection, which `api-client.ts` already retries on its own.
 *
 * @param status The HTTP status the save came back with (0 when none).
 */
export function isTransientServerFailure(status: number): boolean {
  return status === 408 || status >= 500;
}

/**
 * One plain sentence for a code, for the score card.
 *
 * @param code A code from a save route, or anything else a client received.
 */
export function saveErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  switch (code) {
    case 'claim_expired':
      return 'This reading is over an hour old, so it can no longer be saved.';
    case 'claim_invalid_time':
      return 'This reading has a bad timestamp, so it cannot be saved.';
    case 'network_error':
      return 'No connection. Check your internet and try again.';
    default:
      return GENERIC_SAVE_FAILURE;
  }
}
