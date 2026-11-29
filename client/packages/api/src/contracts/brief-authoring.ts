import type { BriefIngestionResponse } from "./corporate-planning";

export type BriefFieldDisposition =
  | "PROVIDED"
  | "PROPOSED"
  | "ADOPTED"
  | "UNKNOWN"
  | "NOT_APPLICABLE";
export interface AuthoredBriefField {
  readonly key: string;
  readonly value: string | null;
  readonly disposition: BriefFieldDisposition;
  readonly origin: "USER_INPUT" | "USER_EDIT" | "AI_SUGGESTION" | "TEMPLATE";
  readonly evidence: string | null;
}
export interface AuthoredBriefContent {
  readonly schemaVersion: "event-brief-v1" | "event-brief-v2";
  readonly fields: readonly AuthoredBriefField[];
}
export interface BriefDraftView {
  readonly id: string;
  readonly intent: string;
  readonly lifecycle: "ACTIVE" | "CONVERTED" | "DELETED";
  readonly revision: number;
  readonly expiresAt: string;
  readonly content: AuthoredBriefContent | null;
  readonly eligibility: {
    readonly status: "SUPPORTED" | "UNSUPPORTED" | "NEEDS_CLARIFICATION";
    readonly message: string;
  };
  readonly attempt: {
    readonly id: string;
    readonly status:
      | "QUEUED"
      | "RUNNING"
      | "VALIDATING"
      | "SUCCEEDED"
      | "FAILED_RETRYABLE"
      | "FAILED_FINAL"
      | "CANCELLED"
      | "SUPERSEDED";
    readonly active: boolean;
    readonly applied: boolean;
    readonly errorCode: string | null;
    readonly message: string | null;
    readonly proposal: AuthoredBriefContent | null;
  } | null;
  readonly definitions: readonly {
    readonly key: string;
    readonly chapter: number;
    readonly label: string;
    readonly guidance?: string;
  }[];
  readonly history: readonly {
    readonly revision: number;
    readonly createdAt: string;
  }[];
  readonly generationAvailable: boolean;
}
export interface BriefFieldEdit {
  readonly key: string;
  readonly value: string | null;
  readonly disposition: BriefFieldDisposition;
}
export type BriefDraftImportReceipt = BriefIngestionResponse;

export const BRIEF_CHAPTERS = [
  { id: 1, title: "Event overview and objectives", shortTitle: "Overview" },
  { id: 2, title: "Audience and experience", shortTitle: "Audience" },
  { id: 3, title: "Scope and requirements", shortTitle: "Scope" },
  { id: 4, title: "Delivery and constraints", shortTitle: "Delivery" },
] as const;
