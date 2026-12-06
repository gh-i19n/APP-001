import { TaskCard } from "@/features/collaboration/components/task-card";
import type { TaskDto } from "@eventorch/api/contracts/collaboration";
import { ViewerTimeProvider } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

function task(overrides: Partial<TaskDto> = {}): TaskDto {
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
    title: "Confirm venue availability",
    description: "A long description that should not appear in the queue.",
    status: "OPEN",
    blockedReason: null,
    priority: "MEDIUM",
    assignedTo: "user-1",
    assignedPackageMemberId: null,
    reportedBy: null,
    dueDate: "2099-10-31",
    completedAt: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    version: 1,
    ...overrides,
  };
}

describe("TaskCard", () => {
  it("shows title, source, and due date without repeating open status", () => {
    // The due date formats once the viewer's timezone resolves (bd4268ae),
    // so render inside the provider the app wraps every page in.
    render(
      <ViewerTimeProvider>
        <TaskCard
          contextLabel="Venue & site readiness"
          item={task()}
          onSelect={vi.fn()}
        />
      </ViewerTimeProvider>,
    );

    expect(screen.getByText("Confirm venue availability")).toBeInTheDocument();
    expect(screen.getByText("Venue & site readiness")).toBeInTheDocument();
    expect(screen.getByText(/Due/)).toBeInTheDocument();
    expect(screen.queryByText(/open/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        "A long description that should not appear in the queue.",
      ),
    ).not.toBeInTheDocument();
  });

  it("flags blocked work in the queue", () => {
    render(<TaskCard item={task({ status: "BLOCKED" })} onSelect={vi.fn()} />);
    expect(screen.getByText("Blocked")).toBeInTheDocument();
  });
});
