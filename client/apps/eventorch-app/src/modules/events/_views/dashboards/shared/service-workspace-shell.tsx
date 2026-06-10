"use client";

import { Suspense, useState } from "react";
import { toolRegistry, type ServiceBrief } from "@eventorch/tool-registry";
import { Button } from "@eventorch/ui/components/button";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { PlanningServiceNode } from "../../../types/corporate-planning";

// ---------------------------------------------------------------------------
// Generic brief panel — rendered when no tool is registered for the service
// category. Provides a minimal brief-capture surface that still produces a
// ServiceBrief output through the standard contract.
// ---------------------------------------------------------------------------

function GenericBriefPanel({
  service,
  onBriefGenerated,
}: {
  readonly service: PlanningServiceNode;
  readonly onBriefGenerated: (brief: ServiceBrief) => void;
}) {
  const [scope, setScope] = useState(service.scope?.known.join("\n") ?? "");
  const [saved, setSaved] = useState(false);

  function handleSave() {
    onBriefGenerated({
      serviceId: service.id,
      category: service.category,
      title: service.label,
      fields: [
        { key: "scope", label: "Scope", value: scope },
        { key: "category", label: "Category", value: service.category },
        {
          key: "owner",
          label: "Owner role",
          value: service.owner?.ownerName ?? service.owner?.ownerRole ?? null,
        },
        { key: "timing", label: "Timing", value: service.timing ?? null },
        { key: "priority", label: "Priority", value: service.priority ?? null },
        {
          key: "riskIfMissing",
          label: "Risk if missing",
          value: service.riskIfMissing ?? null,
        },
      ],
      generatedAt: new Date().toISOString(),
    });
    setSaved(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3 p-4 rounded-lg bg-eo-card border border-rule">
        <Icon
          name="Info"
          size={15}
          className="text-ink-4 mt-0.5 flex-shrink-0"
        />
        <p className="text-sm text-ink-3 leading-relaxed m-0">
          No specialised workspace tool is registered for{" "}
          <span className="font-medium text-ink">{service.category}</span>{" "}
          services yet. Use this form to capture the service brief manually.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="p-3 rounded-md bg-paper border border-rule">
          <div className="text-xs text-ink-4 uppercase tracking-wider mb-1">
            Category
          </div>
          <div className="text-sm font-medium text-ink">{service.category}</div>
        </div>
        <div className="p-3 rounded-md bg-paper border border-rule">
          <div className="text-xs text-ink-4 uppercase tracking-wider mb-1">
            Priority
          </div>
          <div className="text-sm font-medium text-ink">{service.priority}</div>
        </div>
        <div className="p-3 rounded-md bg-paper border border-rule">
          <div className="text-xs text-ink-4 uppercase tracking-wider mb-1">
            Timing
          </div>
          <div className="text-sm font-medium text-ink">{service.timing}</div>
        </div>
        <div className="p-3 rounded-md bg-paper border border-rule">
          <div className="text-xs text-ink-4 uppercase tracking-wider mb-1">
            Owner role
          </div>
          <div className="text-sm font-medium text-ink">
            {service.owner?.ownerName ??
              service.owner?.ownerRole ??
              "Unassigned"}
          </div>
        </div>
      </div>

      {service.riskIfMissing ? (
        <div className="p-3 rounded-md bg-risk-tint border border-risk/20">
          <div className="text-xs text-ink-4 uppercase tracking-wider mb-1">
            Risk if missing
          </div>
          <p className="text-sm text-ink-3 m-0">{service.riskIfMissing}</p>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-ink" htmlFor="brief-scope">
          Service scope &amp; brief
        </label>
        <Textarea
          id="brief-scope"
          placeholder="Describe what this service covers, key deliverables, constraints, and anything the provider needs to know…"
          value={scope}
          onChange={(e) => {
            setScope(e.target.value);
            setSaved(false);
          }}
          rows={6}
          className="resize-none"
        />
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-rule">
        {saved ? (
          <span className="flex items-center gap-1.5 text-sm text-ok">
            <Icon name="CheckCircle" size={14} />
            Brief saved
          </span>
        ) : (
          <span />
        )}
        <Button
          type="button"
          variant="default"
          disabled={!scope.trim() || saved}
          onClick={handleSave}
        >
          Save brief
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loading skeleton shown while a tool's lazy chunk is fetching
// ---------------------------------------------------------------------------

function WorkspaceToolSkeleton() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      <div className="h-10 rounded-lg bg-paper-2" />
      <div className="h-32 rounded-lg bg-paper-2" />
      <div className="h-10 rounded-lg bg-paper-2" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// ServiceWorkspaceShell — public component
// ---------------------------------------------------------------------------

interface ServiceWorkspaceShellProps {
  readonly service: PlanningServiceNode;
  readonly planId: string;
  readonly eventId: string;
  // 'planner'     — configuring an external service spec to send to a provider
  // 'team-member' — internal team member executing a virtual service directly
  readonly mode: "planner" | "team-member";
  // Deterministic seed data extracted from the planning snapshot before mount.
  readonly initialData?: Record<string, unknown>;
}

export function ServiceWorkspaceShell({
  service,
  planId,
  eventId,
  mode,
  initialData,
}: ServiceWorkspaceShellProps) {
  const tool = toolRegistry.resolveFor(service.category);

  function handleBriefGenerated(brief: ServiceBrief) {
    // TODO: persist brief to coordination API when the endpoint is ready.
    console.info("[ServiceWorkspaceShell] brief generated", brief);
  }

  if (!tool) {
    return (
      <GenericBriefPanel
        service={service}
        onBriefGenerated={handleBriefGenerated}
      />
    );
  }

  const Tool = tool.component;

  return (
    <Suspense fallback={<WorkspaceToolSkeleton />}>
      <Tool
        serviceId={service.id}
        planId={planId}
        eventId={eventId}
        mode={mode}
        initialData={initialData}
        onBriefGenerated={handleBriefGenerated}
      />
    </Suspense>
  );
}
