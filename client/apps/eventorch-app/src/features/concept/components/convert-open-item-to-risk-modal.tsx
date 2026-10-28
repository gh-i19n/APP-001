"use client";

import type { ResolvableOpenItem } from "@/features/concept/types/resolution-engine-types";
import type {
  ConvertOpenItemToRiskInput,
  PlanningServiceNode,
} from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import {
  CheckboxControl,
  FormControl,
  FormControlLabel,
  TextAreaInput,
} from "@eventorch/ui/components/form-controls";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { ScrollableRegion } from "@eventorch/ui/components/workflow-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { useEffect, useState } from "react";

const PRIORITIES = [
  { value: "CRITICAL", label: "Critical" },
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
] as const;

interface ConvertOpenItemToRiskModalProps {
  readonly item: ResolvableOpenItem | null;
  readonly open: boolean;
  readonly services: readonly PlanningServiceNode[];
  readonly saving: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSubmit: (input: ConvertOpenItemToRiskInput) => void;
}

function answerText(item: ResolvableOpenItem | null): string {
  if (!item?.answerJson) return "";
  try {
    const answer = JSON.parse(item.answerJson) as Record<string, unknown>;
    const value = answer.value;
    if (typeof value === "string") return value;
    if (value !== undefined) return JSON.stringify(value);
    return JSON.stringify(answer);
  } catch {
    return item.answerJson;
  }
}

export function ConvertOpenItemToRiskModal({
  item,
  open,
  services,
  saving,
  onOpenChange,
  onSubmit,
}: ConvertOpenItemToRiskModalProps) {
  const [riskDescription, setRiskDescription] = useState("");
  const [likelihood, setLikelihood] = useState("MEDIUM");
  const [impact, setImpact] = useState("MEDIUM");
  const [mitigation, setMitigation] = useState("");
  const [linkedServiceIds, setLinkedServiceIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setRiskDescription(answerText(item));
    setLikelihood("MEDIUM");
    setImpact("MEDIUM");
    setMitigation("");
    setLinkedServiceIds([]);
  }, [item, open]);

  const canSubmit = riskDescription.trim().length > 0;

  const toggleService = (id: string) => {
    setLinkedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );
  };

  const submit = () => {
    if (!item || !canSubmit) return;
    onSubmit({
      sourceType: "PLANNING_ISSUE",
      sourceId: item.id,
      riskDescription: riskDescription.trim(),
      likelihood,
      impact,
      mitigation: mitigation.trim() || null,
      linkedServiceIds: linkedServiceIds.length > 0 ? linkedServiceIds : null,
    });
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Convert to risk"
      description="Add the resolved answer as a risk to the plan's risk graph."
      className="max-w-lg"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <ActionButton
            type="button"
            variant="primaryOutline"
            size="sm"
            isDisabled={saving}
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            Cancel
          </ActionButton>
          <ActionButton
            type="button"
            variant="primary"
            size="sm"
            isDisabled={!canSubmit || saving}
            onClick={submit}
            className="w-full sm:w-auto"
          >
            {saving ? "Converting..." : "Convert"}
          </ActionButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="min-w-0">
          <p className="m-0 break-words text-xs font-medium text-foreground">
            {item?.label}
          </p>
          <p className="m-0 mt-1 text-xs text-foreground-muted">
            Add the resolved answer as a risk to the plan&apos;s risk graph.
          </p>
        </div>

        <FormControl className=" ">
          <FormControlLabel htmlFor="risk-description">
            Risk description
          </FormControlLabel>
          <TextAreaInput
            id="risk-description"
            value={riskDescription}
            disabled={saving}
            onChange={(e) => setRiskDescription(e.target.value)}
            className="min-h-24 border-border bg-surface"
            placeholder="Describe the risk…"
          />
        </FormControl>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormControl className="flex min-w-0 ">
            <FormControlLabel htmlFor="risk-likelihood">
              Likelihood
            </FormControlLabel>
            <SelectControl
              value={likelihood}
              onValueChange={setLikelihood}
              disabled={saving}
            >
              <SelectControlTrigger
                id="risk-likelihood"
                className="min-w-0 w-full border-border bg-surface"
              >
                <SelectControlValue className="min-w-0 truncate" />
              </SelectControlTrigger>
              <SelectControlContent>
                {PRIORITIES.map(({ value, label }) => (
                  <SelectControlItem key={value} value={value}>
                    {label}
                  </SelectControlItem>
                ))}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
          <FormControl className="flex min-w-0 ">
            <FormControlLabel htmlFor="risk-impact">Impact</FormControlLabel>
            <SelectControl
              value={impact}
              onValueChange={setImpact}
              disabled={saving}
            >
              <SelectControlTrigger
                id="risk-impact"
                className="min-w-0 w-full border-border bg-surface"
              >
                <SelectControlValue className="min-w-0 truncate" />
              </SelectControlTrigger>
              <SelectControlContent>
                {PRIORITIES.map(({ value, label }) => (
                  <SelectControlItem key={value} value={value}>
                    {label}
                  </SelectControlItem>
                ))}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
        </div>

        <FormControl className=" ">
          <FormControlLabel htmlFor="risk-mitigation">
            Mitigation{" "}
            <span className="font-normal text-foreground-muted">
              (optional)
            </span>
          </FormControlLabel>
          <TextAreaInput
            id="risk-mitigation"
            value={mitigation}
            disabled={saving}
            onChange={(e) => setMitigation(e.target.value)}
            className="min-h-16 border-border bg-surface"
            placeholder="Describe how this risk can be mitigated…"
          />
        </FormControl>

        {services.length > 0 ? (
          <div className="flex flex-col gap-2">
            <FormControlLabel>
              Linked services{" "}
              <span className="font-normal text-foreground-muted">
                (optional)
              </span>
            </FormControlLabel>
            <ScrollableRegion className="h-28 rounded-md border border-border bg-surface px-3 py-2">
              <div className="flex flex-col gap-2">
                {services.map((s) => (
                  <div key={s.id} className="flex items-center gap-2">
                    <CheckboxControl
                      id={`risk-service-${s.id}`}
                      checked={linkedServiceIds.includes(s.id)}
                      onCheckedChange={() => toggleService(s.id)}
                      disabled={saving}
                    />
                    <label
                      htmlFor={`risk-service-${s.id}`}
                      className="cursor-pointer text-xs text-foreground"
                    >
                      {s.label}
                    </label>
                  </div>
                ))}
              </div>
            </ScrollableRegion>
          </div>
        ) : null}

        <InlineNotice className="min-w-0" tone="info" role="status">
          <Icon name="Info" size={16} />
          <InlineNoticeTitle>This closes the open item</InlineNoticeTitle>
          <InlineNoticeDescription className="min-w-0 break-words">
            After conversion, this item will appear as a risk in the plan&apos;s
            risk graph. To edit or remove it later, open the Risk Register.
          </InlineNoticeDescription>
        </InlineNotice>
      </div>
    </AppDialog>
  );
}
