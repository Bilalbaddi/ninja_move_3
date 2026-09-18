// Ported from kriya-v3-main/src/stores/demographics-store.ts. Adapted: none.
/**
 * demographics-store.ts — Persisted store for user age/gender.
 *
 * Purpose:
 *   The game shell used to ask every visitor for age + gender at the start of
 *   every single game because authenticated users' age/gender lived on a
 *   Drizzle `profiles` row that the client never hydrated, and anonymous
 *   users had no persistence at all.
 *
 * This store fixes the "asked every game" bug for ANONYMOUS users. It holds
 * { age, gender } in localStorage so a visitor who plays three games in a row
 * only answers once. For authenticated users, the source of truth is still the
 * `profiles` table via /api/user/profile — this store's anon data gets claimed
 * into that row on signup/login (see src/hooks/use-demographics.ts).
 *
 * Why a separate store rather than piggy-backing on the auth store:
 *   - auth-store is keyed by the logged-in User; this must survive BEFORE login
 *   - clearing auth on logout should NOT forget the anon demographics the user
 *     provided before signing up (so a lapsed user still doesn't get re-asked)
 *   - separation of concerns matches the existing stores/ directory pattern
 *     (score-store, streak-store, preferences-store are all standalone)
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Gender values accepted by the scoring engine */
export type Gender = 'male' | 'female' | 'other';

/** Demographic pair collected from anonymous users */
export interface Demographics {
  age: number;
  gender: Gender;
  /** ISO timestamp of when the user first provided this data */
  capturedAt: string;
  /** Whether this data has been claimed into the authed user's profile yet */
  claimed: boolean;
}

interface DemographicsState {
  /** The locally-held demographics (null if never provided) */
  demographics: Demographics | null;

  /**
   * Save demographics for an anonymous user.
   * Sets claimed=false so a later signup/login can push to the profile API.
   */
  setDemographics: (age: number, gender: Gender) => void;

  /**
   * Mark the currently-held demographics as claimed (after a successful
   * signup/login has persisted them into the profiles table). Data is kept
   * so subsequent anonymous reads still work (e.g., on logout → logged-out
   * game play in the same browser).
   */
  markClaimed: () => void;

  /**
   * Wipe local demographics entirely. Use when the user explicitly requests
   * a reset or the data is known to be stale (e.g., migration bump).
   */
  clearDemographics: () => void;
}

/**
 * Persisted Zustand store for anonymous demographics.
 * Persisted key: 'kriya-demographics' in localStorage.
 *
 * @example
 *   const { demographics, setDemographics } = useDemographicsStore();
 *   if (!demographics) {
 *     // show age/gender modal
 *   } else {
 *     skipToInstructions(demographics);
 *   }
 */
export const useDemographicsStore = create<DemographicsState>()(
  persist(
    (set) => ({
      demographics: null,

      setDemographics: (age, gender) =>
        set({
          demographics: {
            age,
            gender,
            capturedAt: new Date().toISOString(),
            claimed: false,
          },
        }),

      markClaimed: () =>
        set((state) =>
          state.demographics
            ? { demographics: { ...state.demographics, claimed: true } }
            : state
        ),

      clearDemographics: () => set({ demographics: null }),
    }),
    {
      name: 'kriya-demographics',
      partialize: (state) => ({ demographics: state.demographics }),
      version: 1,
    }
  )
);
