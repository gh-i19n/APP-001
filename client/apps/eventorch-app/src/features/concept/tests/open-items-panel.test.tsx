import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render as renderComponent,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  ResolutionEngine,
  type OpenItem,
} from "@/features/concept/components/open-items-panel";
import { RESOLUTION_CONTROL_REGISTRY } from "@/features/concept/components/resolution-field-registry";
import { coerceResolutionValue } from "@eventorch/event-documents/utilities/resolution-schema";

const items: OpenItem[] = [
  {
    kind: "issue",
    id: "iss1",
    label: "Why does AV depend on Venue?",
    severity: "MEDIUM",
    status: "OPEN",
    source: "AI_INFERRED",
    readinessWeight: 5,
    answerSchemaJson: JSON.stringify({
      version: 1,
      field: {
        key: "value",
        label: "Why does AV depend on Venue?",
        valueType: "STRING",
        control: "TEXTAREA",
        required: true,
        placeholder: "Explain the dependency",
        options: null,
        constraints: { minLength: 5 },
      },
    }),
  },
];

/**
 * Resolution item cards read escalation status through React Query (661f2453),
 * so each render needs the provider the app supplies. Queries stay disabled
 * here because no event id is passed.
 */
function render(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderComponent(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

describe("ResolutionEngine", () => {
  it("renders each open item with its label", () => {
    render(
      <ResolutionEngine
        items={items}
        saving={false}
        onResolveIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    expect(
      screen.getByText("Why does AV depend on Venue?"),
    ).toBeInTheDocument();
  });

  it("resolves an issue with the typed answer", async () => {
    const onResolveIssue = vi.fn();
    render(
      <ResolutionEngine
        items={items}
        saving={false}
        onResolveIssue={onResolveIssue}
        onAddService={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^resolve$/i }));
    fireEvent.change(screen.getByTestId("value"), {
      target: { value: "Power + rigging" },
    });
    fireEvent.click(screen.getByRole("button", { name: "resolve-iss1" }));
    await waitFor(() => {
      // Queue answers never write back to event details (7c34de3a).
      expect(onResolveIssue).toHaveBeenCalledWith({
        issueId: "iss1",
        answer: { value: "Power + rigging" },
        applyToEventDetails: false,
      });
    });
  });

  it("renders and submits a boolean answer as a boolean value", async () => {
    const onResolveIssue = vi.fn();
    render(
      <ResolutionEngine
        items={[
          {
            kind: "issue",
            id: "sponsor-branding",
            label: "Is sponsor branding required?",
            severity: "LOW",
            answerSchemaJson: JSON.stringify({
              version: 1,
              field: {
                key: "value",
                label: "Is sponsor branding required?",
                valueType: "BOOLEAN",
                control: "RADIO_GROUP",
                required: true,
                placeholder: "",
                options: [
                  { value: true, label: "Yes" },
                  { value: false, label: "No" },
                ],
                constraints: {},
              },
            }),
          },
        ]}
        saving={false}
        onResolveIssue={onResolveIssue}
        onAddService={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^resolve$/i }));
    fireEvent.click(screen.getByLabelText("No"));
    fireEvent.click(
      screen.getByRole("button", { name: "resolve-sponsor-branding" }),
    );

    await waitFor(() => {
      expect(onResolveIssue).toHaveBeenCalledWith({
        issueId: "sponsor-branding",
        answer: { value: false },
        applyToEventDetails: false,
      });
    });
  });

  it("renders an empty-workstream gap with an Add service action", () => {
    const onAddService = vi.fn();
    render(
      <ResolutionEngine
        items={[
          {
            kind: "empty-workstream",
            id: "ws-budget",
            label:
              'Workstream "Budget & Financial Control" has no scoped services',
            severity: "LOW",
            workstreamId: "budget-financial-control",
          },
        ]}
        saving={false}
        onResolveIssue={() => {}}
        onAddService={onAddService}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(onAddService).toHaveBeenCalledWith({
      workstreamId: "budget-financial-control",
    });
  });

  it("shows an empty state when there are no items", () => {
    render(
      <ResolutionEngine
        items={[]}
        saving={false}
        onResolveIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    expect(screen.getByText("No items.")).toBeInTheDocument();
  });

  it("coerces numeric values by valueType", async () => {
    const onResolveIssue = vi.fn();
    render(
      <ResolutionEngine
        items={[
          {
            kind: "issue",
            id: "guest-tier",
            label: "Choose the guest tier",
            severity: "HIGH",
            status: "OPEN",
            source: "MANUAL",
            readinessWeight: 8,
            answerSchemaJson: JSON.stringify({
              version: 1,
              field: {
                key: "value",
                label: "Choose the guest tier",
                valueType: "NUMBER",
                control: "NUMBER_INPUT",
                required: true,
                placeholder: "Choose a tier",
                options: [
                  { value: 100, label: "100 guests" },
                  { value: 250, label: "250 guests" },
                ],
                constraints: { min: 100, max: 250 },
              },
            }),
          },
        ]}
        saving={false}
        onResolveIssue={onResolveIssue}
        onAddService={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^resolve$/i }));
    fireEvent.change(screen.getByTestId("value"), { target: { value: "250" } });
    fireEvent.click(screen.getByRole("button", { name: "resolve-guest-tier" }));

    await waitFor(() => {
      expect(onResolveIssue).toHaveBeenCalledWith({
        issueId: "guest-tier",
        answer: { value: 250 },
        applyToEventDetails: false,
      });
    });
  });

  it("keeps SELECT rendering decoupled from numeric coercion", () => {
    expect(RESOLUTION_CONTROL_REGISTRY.SELECT).toBeDefined();
    expect(coerceResolutionValue("250", "NUMBER")).toBe(250);
  });

  it("shows inline constraint errors and does not resolve", async () => {
    const onResolveIssue = vi.fn();
    render(
      <ResolutionEngine
        items={[items[0]]}
        saving={false}
        onResolveIssue={onResolveIssue}
        onAddService={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^resolve$/i }));
    fireEvent.change(screen.getByTestId("value"), {
      target: { value: "AV" },
    });
    fireEvent.click(screen.getByRole("button", { name: "resolve-iss1" }));
    expect(
      await screen.findByText("Enter at least 5 characters."),
    ).toBeInTheDocument();
    expect(onResolveIssue).not.toHaveBeenCalled();
  });

  it("renders an unknown control as a labelled fallback", () => {
    render(
      <ResolutionEngine
        items={[
          {
            kind: "issue",
            id: "unknown-control",
            label: "Upload the signed brief",
            severity: "MEDIUM",
            status: "OPEN",
            answerSchemaJson: JSON.stringify({
              version: 1,
              field: {
                key: "value",
                label: "Signed brief",
                valueType: "STRING",
                control: "FILE_UPLOAD",
                required: true,
                placeholder: null,
                options: null,
                constraints: {},
              },
            }),
          },
        ]}
        saving={false}
        onResolveIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^resolve$/i }));
    expect(
      screen.getByRole("group", { name: "Signed brief" }),
    ).toHaveTextContent("Unsupported input control: FILE_UPLOAD");
  });

  it("filters persisted resolved items", () => {
    render(
      <ResolutionEngine
        items={[
          {
            ...items[0],
            id: "resolved-issue",
            label: "Resolved issue",
            status: "RESOLVED",
            readinessWeight: 5,
            answerJson: JSON.stringify({ value: "Venue confirmed" }),
            resolvedAt: "2026-06-06T04:00:00.000Z",
          },
          {
            ...items[0],
            id: "open-issue",
            label: "Open issue",
            status: "OPEN",
            readinessWeight: 5,
          },
        ]}
        saving={false}
        showHeader={false}
        onResolveIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    // The readiness header was removed (d49b0a38); the filter bar shows when
    // the header is hidden, and "Resolved" became "Finished" (661f2453).
    fireEvent.click(screen.getByRole("button", { name: "Finished 1" }));
    expect(screen.getByText("Resolved issue")).toBeInTheDocument();
    expect(screen.queryByText("Open issue")).not.toBeInTheDocument();
  });
});
