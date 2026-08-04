"use client";

import { useMemo, useState } from "react";
import type { ServiceBrief } from "@eventorch/tool-registry";
import { MainButton } from "@eventorch/ui/lib/button";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { PlanningServiceNode } from "../../../types/corporate-planning";

interface GenericServiceBriefPanelProps {
  readonly service: PlanningServiceNode;
  readonly initialBrief?: ServiceBrief | null;
  readonly saving?: boolean;
  readonly onSave: (brief: ServiceBrief) => Promise<void>;
}

export function GenericServiceBriefPanel({
  service,
  initialBrief,
  saving = false,
  onSave,
}: GenericServiceBriefPanelProps) {
  const initialScope = useMemo(() => {
    const savedScope = initialBrief?.fields.find(
      (field) => field.key === "scope",
    )?.value;
    return typeof savedScope === "string"
      ? savedScope
      : (service.scope?.known.join("\n") ?? "");
  }, [initialBrief, service.scope?.known]);
  const [scope, setScope] = useState(initialScope);
  const [saved, setSaved] = useState(Boolean(initialBrief));

  async function handleSave() {
    await onSave({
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
    <section className="rounded-xl border border-border bg-surface p-5">
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Service brief
        </p>
        <h2 className="mt-1 text-lg font-semibold text-foreground">
          Scope and requirements
        </h2>
      </div>

      <div className="mb-5 flex items-start gap-3 rounded-lg border border-border bg-surface p-4">
        <Icon className="mt-0.5 shrink-0 text-foreground-muted" name="Info" size={15} />
        <p className="m-0 text-sm leading-relaxed text-foreground-muted">
          Capture the working service brief here. Specialist tools can replace
          this form while preserving the same saved output.
        </p>
      </div>

      <label className="text-sm font-medium text-foreground" htmlFor="brief-scope">
        Service scope and brief
      </label>
      <Textarea
        className="mt-2 resize-none"
        id="brief-scope"
        onChange={(event) => {
          setScope(event.target.value);
          setSaved(false);
        }}
        placeholder="Describe the scope, deliverables, constraints, and provider requirements."
        rows={7}
        value={scope}
      />

      <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
        <span className="text-sm text-success">
          {saved ? "Brief saved to this service" : ""}
        </span>
        <MainButton
          isDisabled={!scope.trim() || saved || saving}
          onClick={() => void handleSave()}
          type="button"
        >
          {saving ? "Saving..." : "Save brief"}
        </MainButton>
      </div>
    </section>
  );
}
