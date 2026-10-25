import {
  buildPackageConversations,
  filterPackageConversations,
  formatConversationTime,
  isPackageLeadRequest,
  laneThread,
  messageLaneOf,
  messagePreview,
  notifiablePackageMemberIds,
  packageAttention,
  participantSummary,
  resolveMessageRecipients,
  resolveSelectedConversationId,
  sortThreadComments,
  stripLaneFlag,
  stripPackageLeadFlag,
  teamMembershipRole,
} from "@/features/collaboration/utilities/messages-model";
import { describe, expect, it } from "vitest";

describe("messages-model", () => {
  it("sorts conversations by latest activity and keeps empty threads selectable", () => {
    const conversations = buildPackageConversations({
      packages: [
        { id: "quiet", name: "Quiet package", packageCode: "PKG-2" },
        { id: "active", name: "Active package", packageCode: "PKG-1" },
        { id: "older", name: "Older package", packageCode: "PKG-3" },
      ],
      commentsByPackageId: new Map([
        [
          "active",
          [
            {
              id: "a1",
              body: "Latest update",
              createdAt: "2026-09-20T10:00:00Z",
              deletedAt: null,
            },
          ],
        ],
        [
          "older",
          [
            {
              id: "o1",
              body: "Earlier update",
              createdAt: "2026-09-19T10:00:00Z",
              deletedAt: null,
            },
          ],
        ],
      ]),
      participantNamesByPackageId: new Map(),
    });

    expect(conversations.map((item) => item.id)).toEqual([
      "active",
      "older",
      "quiet",
    ]);
    expect(conversations[2]).toMatchObject({
      latestAt: null,
      latestPreview: "No messages yet",
      messageCount: 0,
    });
  });

  it("searches package, participant, and message text together", () => {
    const conversations = buildPackageConversations({
      packages: [{ id: "pkg", name: "Venue readiness", packageCode: "PKG-7" }],
      commentsByPackageId: new Map([
        [
          "pkg",
          [
            {
              id: "m1",
              body: "Generator delivery confirmed",
              createdAt: "2026-09-20T10:00:00Z",
              deletedAt: null,
            },
          ],
        ],
      ]),
      participantNamesByPackageId: new Map([["pkg", ["Amina Bello"]]]),
    });

    expect(filterPackageConversations(conversations, "amina")).toHaveLength(1);
    expect(filterPackageConversations(conversations, "generator")).toHaveLength(
      1,
    );
    expect(filterPackageConversations(conversations, "catering")).toHaveLength(
      0,
    );
  });

  it("orders a thread oldest-first and summarizes participants", () => {
    const comments = sortThreadComments([
      {
        id: "b",
        body: "Second",
        createdAt: "2026-09-20T10:01:00Z",
        deletedAt: null,
      },
      {
        id: "a",
        body: "First",
        createdAt: "2026-09-20T10:00:00Z",
        deletedAt: null,
      },
    ]);

    expect(comments.map((item) => item.id)).toEqual(["a", "b"]);
    expect(participantSummary(["Amina", "Jonas", "Priya"])).toBe(
      "Amina · Jonas +1",
    );
    expect(messagePreview("Removed text", "2026-09-20T10:00:00Z")).toBe(
      "Message removed",
    );
  });

  it("keeps only a still-available conversation selected", () => {
    const conversations = buildPackageConversations({
      packages: [{ id: "pkg", name: "Venue", packageCode: "PKG-1" }],
      commentsByPackageId: new Map(),
      participantNamesByPackageId: new Map(),
    });

    expect(resolveSelectedConversationId(conversations, "pkg")).toBe("pkg");
    expect(resolveSelectedConversationId(conversations, "missing")).toBeNull();
  });

  it("uses clock time for today and a date for older activity", () => {
    const now = new Date("2026-09-20T12:00:00Z");
    expect(formatConversationTime("2026-09-20T09:30:00Z", now)).not.toMatch(
      /2026/,
    );
    expect(formatConversationTime("2026-08-02T09:30:00Z", now)).toMatch(/Aug/);
  });

  it("notifies reachable planning-team members without manual selection", () => {
    expect(
      notifiablePackageMemberIds(
        [
          { id: "pm-1", teamMemberId: "tm-1" },
          { id: "pm-2", teamMemberId: "tm-2" },
          { id: "pm-3", teamMemberId: "tm-3" },
        ],
        new Map([
          ["tm-1", "user-1"],
          ["tm-2", null],
        ]),
      ),
    ).toEqual(["pm-1"]);
  });

  it("flags blocked, review, and at-risk packages from real package state", () => {
    expect(
      packageAttention({
        lifecycleStatus: "ACTIVE",
        health: "BLOCKED",
        hasReviewFeedback: false,
        hasBlockedTask: false,
      }),
    ).toMatchObject({ key: "blocked", tone: "risk" });
    expect(
      packageAttention({
        lifecycleStatus: "PLANNED",
        health: "ON_TRACK",
        hasReviewFeedback: false,
        hasBlockedTask: false,
      }),
    ).toMatchObject({ key: "in-review", tone: "info" });
    expect(
      packageAttention({
        lifecycleStatus: "DRAFT",
        health: "ON_TRACK",
        hasReviewFeedback: true,
        hasBlockedTask: false,
      }),
    ).toMatchObject({ key: "changes-requested", tone: "warn" });
    expect(
      packageAttention({
        lifecycleStatus: "ACTIVE",
        health: "ON_TRACK",
        hasReviewFeedback: false,
        hasBlockedTask: false,
      }),
    ).toBeNull();
  });

  it("keeps each escalation lane to its flagged requests and their replies", () => {
    const thread: {
      readonly id: string;
      readonly body: string;
      readonly createdAt: string;
      readonly deletedAt: null;
      readonly replyToCommentId: string | null;
    }[] = [
      {
        id: "team",
        body: "Team update",
        createdAt: "2026-09-20T10:00:00Z",
        deletedAt: null,
        replyToCommentId: null,
      },
      {
        id: "ask-lead",
        body: "[Package Lead input needed]\nApprove the estimate",
        createdAt: "2026-09-20T10:01:00Z",
        deletedAt: null,
        replyToCommentId: null,
      },
      {
        id: "ask-planner",
        body: "[Lead Planner input needed]\nUnblock the venue",
        createdAt: "2026-09-20T10:02:00Z",
        deletedAt: null,
        replyToCommentId: null,
      },
      {
        id: "answer",
        body: "Approved",
        createdAt: "2026-09-20T10:03:00Z",
        deletedAt: null,
        replyToCommentId: "ask-lead",
      },
    ];

    expect(messageLaneOf(thread[1].body)).toBe("package-lead");
    expect(messageLaneOf(thread[2].body)).toBe("lead-planner");
    expect(messageLaneOf(thread[0].body)).toBeNull();
    expect(isPackageLeadRequest(thread[1].body)).toBe(true);
    expect(stripLaneFlag(thread[1].body)).toBe("Approve the estimate");
    expect(stripPackageLeadFlag(thread[2].body)).toBe("Unblock the venue");
    expect(laneThread(thread, "package-lead").map((item) => item.id)).toEqual([
      "ask-lead",
      "answer",
    ]);
    expect(laneThread(thread, "lead-planner").map((item) => item.id)).toEqual([
      "ask-planner",
    ]);
    expect(messagePreview(thread[1].body, null)).toBe("Approve the estimate");
    expect(messagePreview(thread[2].body, null)).toBe("Unblock the venue");
  });

  it("routes lane requests to the lane target, else the team", () => {
    expect(
      resolveMessageRecipients({
        audience: "package-lead",
        teamMemberIds: ["pm-1", "pm-2"],
        laneMemberId: "pm-lead",
      }),
    ).toEqual(["pm-lead"]);
    expect(
      resolveMessageRecipients({
        audience: "lead-planner",
        teamMemberIds: ["pm-1", "pm-2"],
        laneMemberId: null,
      }),
    ).toEqual(["pm-1", "pm-2"]);
    expect(
      resolveMessageRecipients({
        audience: "team",
        teamMemberIds: ["pm-1", "pm-2"],
        laneMemberId: "pm-lead",
      }),
    ).toEqual(["pm-1", "pm-2"]);
  });

  it("gates package chat on package-team membership, not event role", () => {
    const packageTeam = [
      { role: "ACCOUNTABLE", teamMemberId: "tm-lead" },
      { role: "OBSERVER", teamMemberId: "tm-watch" },
    ];
    expect(teamMembershipRole(packageTeam, "tm-lead")).toBe("ACCOUNTABLE");
    expect(teamMembershipRole(packageTeam, "tm-watch")).toBe("OBSERVER");
    expect(teamMembershipRole(packageTeam, "tm-stranger")).toBeNull();
    expect(teamMembershipRole(packageTeam, null)).toBeNull();
  });
});
