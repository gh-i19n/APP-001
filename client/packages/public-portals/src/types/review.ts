import type { ApiResponse } from "../types/api";

export type BigIdeaReviewData = {
  eventName: string;
  bigIdea: {
    title: string | null;
    status: string | null;
    createdAt: string | null;
    approvedAt: string | null;
    approvedBy: string | null;
    draftJson: Record<string, unknown> | null;
    sections: Array<{
      key: string;
      title: string;
      content: Record<string, unknown> | null;
    }>;
  };
  tokenStatus: "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
  clientComment: string;
  expired: boolean;
  superseded: boolean;
};

export type BriefUnderstandingReviewData = {
  eventName: string;
  understanding: Record<string, unknown>;
  tokenStatus: "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
  clientComment: string;
  expired: boolean;
};
