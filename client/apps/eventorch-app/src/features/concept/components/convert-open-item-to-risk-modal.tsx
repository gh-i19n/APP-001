"use client";

import { Field, FieldLabel } from "@eventorch/ui/primitives/field";

import type { ResolvableOpenItem } from "@/features/concept/types/resolution-engine-types";
import type {
  ConvertOpenItemToRiskInput,
  PlanningServiceNode,
} from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/primitives/alert";
import { Checkbox } from "@eventorch/ui/primitives/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@eventorch/ui/primitives/dialog";
import { Label } from "@eventorch/ui/primitives/label";
import { ScrollArea } from "@eventorch/ui/primitives/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/primitives/select";
import { Textarea } from "@eventorch/ui/primitives/textarea";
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg gap-0 overflow-hidden border-border bg-surface p-0 sm:w-11/12">
        <DialogHeader className="border-b border-border bg-surface px-5 py-4">
          <DialogTitle className="text-sm font-semibold text-foreground">
            Convert to risk
          </DialogTitle>
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <p className="m-0 break-words text-xs font-medium text-foreground">
              {item?.label}
            </p>
            <p className="m-0 mt-1 text-xs text-foreground-muted">
              Add the resolved answer as a risk to the plan&apos;s risk graph.
            </p>
          </div>

          <Field className=" ">
            <FieldLabel htmlFor="risk-description">Risk description</FieldLabel>
            <Textarea
              id="risk-description"
              value={riskDescription}
              disabled={saving}
              onChange={(e) => setRiskDescription(e.target.value)}
              className="min-h-24 border-border bg-surface"
              placeholder="Describe the risk…"
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field className="flex min-w-0 ">
              <FieldLabel htmlFor="risk-likelihood">Likelihood</FieldLabel>
              <Select
                value={likelihood}
                onValueChange={setLikelihood}
                disabled={saving}
              >
                <SelectTrigger
                  id="risk-likelihood"
                  className="min-w-0 w-full border-border bg-surface"
                >
                  <SelectValue className="min-w-0 truncate" />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field className="flex min-w-0 ">
              <FieldLabel htmlFor="risk-impact">Impact</FieldLabel>
              <Select
                value={impact}
                onValueChange={setImpact}
                disabled={saving}
              >
                <SelectTrigger
                  id="risk-impact"
                  className="min-w-0 w-full border-border bg-surface"
                >
                  <SelectValue className="min-w-0 truncate" />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field className=" ">
            <FieldLabel htmlFor="risk-mitigation">
              Mitigation{" "}
              <span className="font-normal text-foreground-muted">
                (optional)
              </span>
            </FieldLabel>
            <Textarea
              id="risk-mitigation"
              value={mitigation}
              disabled={saving}
              onChange={(e) => setMitigation(e.target.value)}
              className="min-h-16 border-border bg-surface"
              placeholder="Describe how this risk can be mitigated…"
            />
          </Field>

          {services.length > 0 ? (
            <div className="flex flex-col gap-2">
              <Label>
                Linked services{" "}
                <span className="font-normal text-foreground-muted">
                  (optional)
                </span>
              </Label>
              <ScrollArea className="h-28 rounded-md border border-border bg-surface px-3 py-2">
                <div className="flex flex-col gap-2">
                  {services.map((s) => (
                    <div key={s.id} className="flex items-center gap-2">
                      <Checkbox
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
              </ScrollArea>
            </div>
          ) : null}

          <Alert className="min-w-0" variant="info">
            <Icon name="Info" size={16} />
            <AlertTitle>This closes the open item</AlertTitle>
            <AlertDescription className="min-w-0 break-words">
              After conversion, this item will appear as a risk in the
              plan&apos;s risk graph. To edit or remove it later, open the Risk
              Register.
            </AlertDescription>
          </Alert>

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
        </div>
      </DialogContent>
    </Dialog>
  );
}
