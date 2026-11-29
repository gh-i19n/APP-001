import type { TourStep } from "@eventorch/ui/hooks/index";

export const PLANNER_TOUR_STEPS: TourStep[] = [
  {
    element: "[data-tour='event-prompt']",
    popover: {
      title: "Describe your event",
      description:
        "Paste a brief or type a few words. The planner turns it into services, risks, and an estimate.",
      side: "bottom",
    },
  },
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
        "Master Plan organises the event into accountable delivery lanes and internal responsibilities.",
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
    element: "[data-tour='add-organization-member']",
    popover: {
      title: "Add organization members",
      description:
        "Add an existing account or invite a new person to your organization first. Then assign active members to this event from the People page.",
      side: "bottom",
    },
  },
];
