import { getApiErrorMessage } from "@/infrastructure/services/api-error-message";
import { toast } from "sonner";

/**
 * The application's single channel for transient action feedback.
 *
 * Every mutation reports its outcome through here rather than rendering an
 * inline banner, so feedback appears in one predictable place (the toast
 * region) instead of shifting page layout wherever the action happened.
 *
 * The rule this exists to enforce: no action may complete silently. Both the
 * success and the failure path must call one of these — a mutation that only
 * handles `onSuccess` leaves a user staring at an unchanged screen when the
 * request fails.
 *
 * What does NOT belong here:
 * - Field-level validation ("Email is required") — a toast cannot point at the
 *   offending input, so those stay inline next to the field.
 * - Standing conditions ("Awaiting client approval", budget guardrails) — those
 *   describe an ongoing state rather than something that just happened, and
 *   would be lost when the toast auto-dismisses.
 */
export const feedback = {
  /** Confirms a completed action: saved, sent, removed. */
  success(message: string, description?: string) {
    toast.success(message, { description });
  },

  /**
   * Reports a failed action. Accepts a raw error so callers can pass whatever
   * the mutation rejected with; the backend's message is extracted via the
   * shared `getApiErrorMessage` so users see the API's own explanation rather
   * than a generic "Something went wrong".
   */
  error(error: unknown, fallback = "Something went wrong. Please try again.") {
    toast.error(getApiErrorMessage(error) || fallback);
  },

  /** States a failure in the caller's own words, with no error object. */
  errorMessage(message: string, description?: string) {
    toast.error(message, { description });
  },

  /** Flags something that succeeded but needs attention. */
  warning(message: string, description?: string) {
    toast.warning(message, { description });
  },

  /** Neutral, non-blocking notice. */
  info(message: string, description?: string) {
    toast.info(message, { description });
  },

  /**
   * Binds a promise's lifecycle to a single toast that moves from loading to
   * success or error. Preferred for actions slow enough that the user needs to
   * see something is happening — it guarantees the failure path is handled,
   * because sonner requires an error message to be supplied up front.
   */
  promise<T>(
    promise: Promise<T>,
    messages: {
      loading: string;
      success: string | ((value: T) => string);
      error?: string;
    },
  ) {
    return toast.promise(promise, {
      loading: messages.loading,
      success: messages.success,
      error: (thrown: unknown) =>
        getApiErrorMessage(thrown) ||
        messages.error ||
        "Something went wrong. Please try again.",
    });
  },
};
