"use client";

import { createContext, useContext, useReducer, type ReactNode } from "react";
import type {
  VenueRequirements,
  WizardAction,
  WizardState,
  WizardStep,
} from "./types";

function makeInitialState(seed: Partial<VenueRequirements> = {}): WizardState {
  return {
    step: "requirements",
    requirements: null,
    seedRequirements: seed,
    rfpDocument: "",
    candidates: [],
    selectedVenueId: null,
    decisionNotes: "",
  };
}

function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case "SET_STEP":
      return { ...state, step: action.step };
    case "SET_REQUIREMENTS":
      return { ...state, requirements: action.requirements };
    case "SET_RFP":
      return { ...state, rfpDocument: action.document };
    case "ADD_CANDIDATE":
      return { ...state, candidates: [...state.candidates, action.candidate] };
    case "UPDATE_CANDIDATE":
      return {
        ...state,
        candidates: state.candidates.map((c) =>
          c.id === action.id ? { ...c, ...action.patch } : c,
        ),
      };
    case "REMOVE_CANDIDATE":
      return {
        ...state,
        candidates: state.candidates.filter((c) => c.id !== action.id),
      };
    case "SET_SELECTED_VENUE":
      return { ...state, selectedVenueId: action.id };
    case "SET_DECISION_NOTES":
      return { ...state, decisionNotes: action.notes };
    case "RESET":
      return makeInitialState(state.seedRequirements);
    default:
      return state;
  }
}

interface WizardContextValue {
  state: WizardState;
  dispatch: React.Dispatch<WizardAction>;
  canAdvanceTo: (step: WizardStep) => boolean;
}

const WizardContext = createContext<WizardContextValue | null>(null);

const STEP_ORDER: WizardStep[] = [
  "requirements",
  "candidates",
  "rfp",
  "proposals",
  "decision",
];

function canAdvanceTo(state: WizardState, target: WizardStep): boolean {
  const targetIdx = STEP_ORDER.indexOf(target);
  const currentIdx = STEP_ORDER.indexOf(state.step);
  if (targetIdx <= currentIdx) return true;
  if (target === "candidates") return state.requirements !== null;
  if (target === "rfp")
    return state.requirements !== null && state.candidates.length > 0;
  if (target === "proposals") return state.rfpDocument.trim().length > 0;
  if (target === "decision")
    return state.candidates.some((c) => c.proposalReceivedAt !== null);
  return false;
}

export function WizardProvider({
  children,
  seed = {},
}: {
  readonly children: ReactNode;
  readonly seed?: Partial<VenueRequirements>;
}) {
  const [state, dispatch] = useReducer(wizardReducer, makeInitialState(seed));

  return (
    <WizardContext.Provider
      value={{
        state,
        dispatch,
        canAdvanceTo: (step) => canAdvanceTo(state, step),
      }}
    >
      {children}
    </WizardContext.Provider>
  );
}

export function useWizard(): WizardContextValue {
  const ctx = useContext(WizardContext);
  if (!ctx) throw new Error("useWizard must be used inside WizardProvider");
  return ctx;
}

export { STEP_ORDER };
