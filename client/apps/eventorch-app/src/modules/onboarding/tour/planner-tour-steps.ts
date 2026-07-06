import type { TourStep } from "@eventorch/ui/hooks";

export const PLANNER_TOUR_STEPS: TourStep[] = [
  {
    element: "[data-tour='event-list']",
    popover: {
      title: "Your events",
      description:
        "All events you're working on live here. Create a new one to get started.",
      side: "right",
    },
  },
  {
    element: "[data-tour='event-prompt']",
    popover: {
      title: "AI-powered event creation",
      description:
        "The fastest way to start — paste or upload your event brief and we'll generate a full plan automatically.",
      side: "top",
    },
  },
  {
    element: "[data-tour='create-event']",
    popover: {
      title: "Manual create",
      description: "Use this to set up an event step-by-step with a form.",
      side: "bottom",
    },
  },
];

export const INVITEE_TOUR_STEPS: TourStep[] = [
  {
    element: "[data-tour='event-list']",
    popover: {
      title: "Welcome to the workspace",
      description:
        "You've been added to this event. Here's everything happening.",
      side: "right",
    },
  },
  {
    element: "[data-tour='team-tab']",
    popover: {
      title: "Your team",
      description: "See who else is collaborating and their roles.",
      side: "bottom",
    },
  },
];

export const PLANNING_TOUR_STEPS: TourStep[] = [
  {
    element: "[data-tour='workstreams']",
    popover: {
      title: "Workstreams",
      description:
        "Your plan is organised into workstreams — each one is a slice of the event.",
      side: "right",
    },
  },
  {
    element: "[data-tour='team-tab']",
    popover: {
      title: "Build your team",
      description:
        "Go to the Team tab to add collaborators and assign workstream leads.",
      side: "bottom",
    },
  },
  {
    element: "[data-tour='invite-team']",
    popover: {
      title: "Invite by email",
      description:
        "Send workspace invitations directly to people who don't have an account yet.",
      side: "bottom",
    },
  },
];
