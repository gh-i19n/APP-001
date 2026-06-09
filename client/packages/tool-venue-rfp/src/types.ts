export type VenueType =
  | "hotel"
  | "conference-centre"
  | "resort"
  | "outdoor"
  | "unique-venue"
  | "hybrid";

export const VENUE_TYPE_LABELS: Record<VenueType, string> = {
  hotel: "Hotel",
  "conference-centre": "Conference Centre",
  resort: "Resort / Retreat",
  outdoor: "Outdoor / Garden",
  "unique-venue": "Unique Venue",
  hybrid: "Hybrid Space",
};

export interface VenueRequirements {
  eventType: string;
  estimatedAttendance: number;
  startDate: string;
  endDate: string;
  preferredLocation: string;
  budgetMin: number;
  budgetMax: number;
  venueTypes: VenueType[];
  breakoutRoomsNeeded: boolean;
  breakoutRoomCount: number;
  cateringRequired: boolean;
  accommodationRequired: boolean;
  avEquipmentRequired: boolean;
  accessibilityRequirements: string;
  additionalNotes: string;
}

export interface VenueCandidate {
  id: string;
  name: string;
  type: VenueType;
  location: string;
  capacityMin: number;
  capacityMax: number;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  rfpSentAt: string | null;
  proposalReceivedAt: string | null;
  proposalValue: number | null;
  proposalNotes: string;
  shortlisted: boolean;
  selected: boolean;
}

export type WizardStep =
  | "requirements"
  | "candidates"
  | "rfp"
  | "proposals"
  | "decision";

export interface WizardState {
  step: WizardStep;
  requirements: VenueRequirements | null;
  // Deterministic seed extracted from the planning snapshot before the tool
  // mounts. Used as form defaultValues in RequirementsStep when the planner
  // has not yet submitted requirements.
  seedRequirements: Partial<VenueRequirements>;
  rfpDocument: string;
  candidates: VenueCandidate[];
  selectedVenueId: string | null;
  decisionNotes: string;
}

export type WizardAction =
  | { type: "SET_STEP"; step: WizardStep }
  | { type: "SET_REQUIREMENTS"; requirements: VenueRequirements }
  | { type: "SET_RFP"; document: string }
  | { type: "ADD_CANDIDATE"; candidate: VenueCandidate }
  | { type: "UPDATE_CANDIDATE"; id: string; patch: Partial<VenueCandidate> }
  | { type: "REMOVE_CANDIDATE"; id: string }
  | { type: "SET_SELECTED_VENUE"; id: string | null }
  | { type: "SET_DECISION_NOTES"; notes: string }
  | { type: "RESET" };
