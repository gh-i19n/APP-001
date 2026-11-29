import { create } from "zustand";

export type DockNoticeTone = "ok" | "warn" | "risk" | "info";

export interface DockNotice {
  /** Stable identity: re-notifying the same key replaces, never stacks. */
  readonly key: string;
  readonly tone: DockNoticeTone;
  readonly title: string;
  readonly description?: string;
  /** Optional single action, e.g. deep-linking to the surface that resolves it. */
  readonly href?: string;
  readonly hrefLabel?: string;
}

interface NoticeDockState {
  readonly notices: readonly DockNotice[];
  /** Shows a notice, replacing any previous notice under the same key. */
  readonly notify: (notice: DockNotice) => void;
  readonly dismiss: (key: string) => void;
  readonly clear: () => void;
}

/**
 * Routing rule — announcement vs. state (decided with the planner, Sep 2026):
 * fire-and-forget announcements (a confirmation, a heads-up with no required
 * action) go to the sidebar dock where they wait, dismissible, outside the
 * working surface. Anything structural — errors with retry, locked-concept
 * banners, gates, guidance inside dialogs, notices whose action must be taken
 * here — stays an inline `InlineNotice` exactly where it is. Dismissing a
 * dock notice only hides the announcement; every underlying gate keeps
 * enforcing itself wherever it already does (badges, buttons, routes).
 */
const MAX_DOCKED_NOTICES = 5;

export const useNoticeDockStore = create<NoticeDockState>((set) => ({
  notices: [],

  notify: (notice) => {
    set((state) => {
      const remaining = state.notices.filter(
        (entry) => entry.key !== notice.key,
      );
      return { notices: [...remaining, notice].slice(-MAX_DOCKED_NOTICES) };
    });
  },

  dismiss: (key) => {
    set((state) => ({
      notices: state.notices.filter((entry) => entry.key !== key),
    }));
  },

  clear: () => {
    set({ notices: [] });
  },
}));
