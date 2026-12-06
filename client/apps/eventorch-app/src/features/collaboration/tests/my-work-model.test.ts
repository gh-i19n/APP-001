import {
  formatWorkDate,
  isWorkOverdue,
  resolveSelectedWorkId,
  sortMyWork,
  workSourceLabel,
} from "@/features/collaboration/utilities/my-work-model";
import type { TaskDto } from "@eventorch/api/contracts/collaboration";
import { describe, expect, it } from "vitest";

function task(overrides: Partial<TaskDto>): TaskDto {
  return {
    id: "task-1",
    eventId: "event-1",
    conversationId: null,
    contextType: "AD_HOC",
    contextId: "ctx-1",
    parentContextType: null,
    parentContextId: null,
    itemType: "TASK",
    stage: "COORDINATION",
    title: "Task",
    description: null,
    status: "OPEN",
    blockedReason: null,
    priority: "MEDIUM",
    assignedTo: "user-1",
    assignedPackageMemberId: null,
    reportedBy: null,
    dueDate: "2026-10-31",
    completedAt: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    version: 1,
    ...overrides,
  };
}

describe("my-work-model", () => {
  it("sorts blocked and overdue work ahead of open and done items", () => {
    const done = task({ id: "done", title: "Done", status: "DONE" });
    const open = task({ id: "open", title: "Open", dueDate: "2099-01-01" });
    const overdue = task({
      id: "overdue",
      title: "Overdue",
      dueDate: "2020-01-01",
    });
    const blocked = task({
      id: "blocked",
      title: "Blocked",
      status: "BLOCKED",
    });

    expect(
      sortMyWork([done, open, overdue, blocked]).map((item) => item.id),
    ).toEqual(["blocked", "overdue", "open", "done"]);
  });

  it("keeps a deep-linked task selected when it is still in the queue", () => {
    const items = [task({ id: "a" }), task({ id: "b" })];
    expect(resolveSelectedWorkId(items, "a", "b")).toBe("b");
  });

  it("selects the next unfinished item when the current selection is gone", () => {
    const items = [
      task({ id: "done", status: "DONE" }),
      task({ id: "open", dueDate: "2099-01-01" }),
    ];
    expect(resolveSelectedWorkId(items, "missing", null)).toBe("open");
  });

  it("labels package tasks with the owning package name", () => {
    expect(
      workSourceLabel(
        {
          contextType: "DELIVERY_PACKAGE_TASK",
          itemType: "TASK",
          parentContextId: "pkg-1",
        },
        new Map([["pkg-1", "Venue & site readiness"]]),
      ),
    ).toBe("Venue & site readiness");
  });

  // The server decides overdue in the event's own timezone and sends it as
  // `overdue` (bd4268ae); the client no longer compares dates itself.
  it("treats unfinished work before today as overdue", () => {
    expect(
      isWorkOverdue({ dueDate: "2020-01-01", status: "OPEN", overdue: true }),
    ).toBe(true);
    expect(
      isWorkOverdue({ dueDate: "2020-01-01", status: "DONE", overdue: false }),
    ).toBe(false);
  });

  // Dates format only once the viewer's locale and timezone are known
  // (bd4268ae), so the test supplies a resolved viewer context.
  it("formats due dates for display", () => {
    const viewerTime = { locale: "en-GB", timeZone: "UTC" };
    expect(formatWorkDate("2026-10-31", viewerTime)).toMatch(/2026/);
    expect(formatWorkDate(null, viewerTime)).toBeNull();
  });
});
