"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Textarea } from "@eventorch/ui/components/textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useUpdateUobSection } from "../../hooks/use-corporate-plan";
import { useBudget, useUpsertBudget } from "../../hooks/use-budget";
import type { CorporateEventNormalization } from "../../types/corporate-planning";
import { EditorShell } from "./editor-shell";

const CURRENCY_OPTIONS = [
  { value: "GBP", label: "GBP — Pound sterling" },
  { value: "USD", label: "USD — US dollar" },
  { value: "EUR", label: "EUR — Euro" },
  { value: "AED", label: "AED — UAE dirham" },
  { value: "NGN", label: "NGN — Nigerian naira" },
  { value: "SGD", label: "SGD — Singapore dollar" },
  { value: "AUD", label: "AUD — Australian dollar" },
  { value: "CAD", label: "CAD — Canadian dollar" },
];

const EVENT_TYPE_OPTIONS = [
  { value: "CONFERENCE", label: "Conference" },
  { value: "SUMMIT", label: "Summit" },
  { value: "GALA", label: "Gala / awards dinner" },
  { value: "EXHIBITION", label: "Exhibition / trade show" },
  { value: "PRODUCT_LAUNCH", label: "Product launch" },
  { value: "INCENTIVE", label: "Incentive / retreat" },
  { value: "TRAINING", label: "Training / workshop" },
  { value: "WEBINAR", label: "Webinar / virtual event" },
  { value: "HYBRID", label: "Hybrid event" },
  { value: "CORPORATE_PARTY", label: "Corporate party" },
  { value: "OTHER", label: "Other" },
];

// ─── Event Identity ───────────────────────────────────────────────────────────

interface EventIdentityEditorProps {
  readonly planId: string;
  readonly content: CorporateEventNormalization["eventIdentity"];
}

interface EventIdentityDraft {
  eventName: string;
  hostOrganisation: string;
  eventType: string;
  duration: string;
  timezone: string;
}

export function EventIdentityEditor({
  planId,
  content,
}: EventIdentityEditorProps) {
  const mutation = useUpdateUobSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<EventIdentityDraft>({
    eventName: "",
    hostOrganisation: "",
    eventType: "",
    duration: "",
    timezone: "",
  });

  function startEditing() {
    setDraft({
      eventName: content?.eventName ?? "",
      hostOrganisation: content?.hostOrganisation ?? "",
      eventType: content?.eventType ?? "",
      duration: content?.duration ?? "",
      timezone: content?.timezone ?? "",
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function handleSave() {
    mutation.mutate(
      {
        sectionKey: "eventIdentity",
        fields: {
          eventName: draft.eventName.trim() || null,
          hostOrganisation: draft.hostOrganisation.trim() || null,
          eventType: draft.eventType || null,
          duration: draft.duration.trim() || null,
          timezone: draft.timezone.trim() || null,
        },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  const field = (key: keyof EventIdentityDraft) => (value: string) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  return (
    <EditorShell
      editing={editing}
      isPending={mutation.isPending}
      label="Event identity"
      onCancel={cancelEditing}
      onEdit={startEditing}
      onSave={handleSave}
    >
      {editing ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs text-ink-4">Event name</p>
              <Input
                className="h-9 border-rule bg-paper-2 text-sm shadow-none"
                onChange={(e) => field("eventName")(e.target.value)}
                placeholder="Event name"
                value={draft.eventName}
              />
            </div>
            <div>
              <p className="mb-1.5 text-xs text-ink-4">Host organisation</p>
              <Input
                className="h-9 border-rule bg-paper-2 text-sm shadow-none"
                onChange={(e) => field("hostOrganisation")(e.target.value)}
                placeholder="Host organisation"
                value={draft.hostOrganisation}
              />
            </div>
            <div>
              <p className="mb-1.5 text-xs text-ink-4">Event type</p>
              <Select
                onValueChange={field("eventType")}
                value={draft.eventType || undefined}
              >
                <SelectTrigger className="h-9 w-full border-rule bg-paper-2 text-sm shadow-none">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <p className="mb-1.5 text-xs text-ink-4">Duration</p>
              <Input
                className="h-9 border-rule bg-paper-2 text-sm shadow-none"
                onChange={(e) => field("duration")(e.target.value)}
                placeholder="e.g. 1 day, 2.5 hours"
                value={draft.duration}
              />
            </div>
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-xs text-ink-4">Timezone</p>
              <Input
                className="h-9 border-rule bg-paper-2 text-sm shadow-none"
                onChange={(e) => field("timezone")(e.target.value)}
                placeholder="e.g. Europe/London"
                value={draft.timezone}
              />
            </div>
          </div>
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── UOB Objectives ───────────────────────────────────────────────────────────

interface UobObjectivesEditorProps {
  readonly planId: string;
  readonly content: CorporateEventNormalization["objectives"];
}

interface ObjectivesDraft {
  primaryObjective: string;
  successCriteria: string;
}

export function UobObjectivesEditor({
  planId,
  content,
}: UobObjectivesEditorProps) {
  const mutation = useUpdateUobSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ObjectivesDraft>({
    primaryObjective: "",
    successCriteria: "",
  });

  function startEditing() {
    setDraft({
      primaryObjective:
        (content?.["primaryObjective"] as string | null | undefined) ?? "",
      successCriteria:
        (content?.["successCriteria"] as string | null | undefined) ?? "",
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function handleSave() {
    mutation.mutate(
      {
        sectionKey: "objectives",
        fields: {
          primaryObjective: draft.primaryObjective.trim() || null,
          successCriteria: draft.successCriteria.trim() || null,
        },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <EditorShell
      editing={editing}
      isPending={mutation.isPending}
      label="Objectives"
      onCancel={cancelEditing}
      onEdit={startEditing}
      onSave={handleSave}
    >
      {editing ? (
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-xs text-ink-4">Primary objective</p>
            <Textarea
              className="min-h-20 resize-none border-rule bg-paper-2 text-sm shadow-none placeholder:text-ink-5"
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  primaryObjective: e.target.value,
                }))
              }
              placeholder="The primary objective of this event…"
              value={draft.primaryObjective}
            />
          </div>
          <div>
            <p className="mb-1.5 text-xs text-ink-4">Success criteria</p>
            <Textarea
              className="min-h-20 resize-none border-rule bg-paper-2 text-sm shadow-none placeholder:text-ink-5"
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  successCriteria: e.target.value,
                }))
              }
              placeholder="How success will be measured…"
              value={draft.successCriteria}
            />
          </div>
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── Scope ────────────────────────────────────────────────────────────────

interface UobScopeEditorProps {
  readonly planId: string;
  readonly content: CorporateEventNormalization["scope"];
}

interface ScopeDraft {
  inclusions: string[];
  exclusions: string[];
  deliverables: string[];
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)) : [];
}

interface ScopeListEditorProps {
  readonly label: string;
  readonly placeholder: string;
  readonly items: readonly string[];
  readonly onChange: (items: string[]) => void;
}

function ScopeListEditor({
  label,
  placeholder,
  items,
  onChange,
}: ScopeListEditorProps) {
  function updateItem(index: number, value: string) {
    onChange(items.map((item, i) => (i === index ? value : item)));
  }

  function removeItem(index: number) {
    onChange(items.filter((_, i) => i !== index));
  }

  function addItem() {
    onChange([...items, ""]);
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <p className="m-0 text-xs text-ink-4">{label}</p>
        <Button
          className="ml-auto h-6 text-xs"
          onClick={addItem}
          size="sm"
          type="button"
          variant="ghost"
        >
          <Icon name="Plus" size={12} />
          Add
        </Button>
      </div>
      <div className="space-y-2">
        {items.length === 0 ? (
          <p className="m-0 text-xs text-ink-5">No items yet.</p>
        ) : (
          items.map((item, index) => (
            <div className="flex items-center gap-2" key={index}>
              <Input
                className="h-9 flex-1 border-rule bg-paper-2 text-sm shadow-none"
                onChange={(e) => updateItem(index, e.target.value)}
                placeholder={placeholder}
                value={item}
              />
              <Button
                className="shrink-0"
                onClick={() => removeItem(index)}
                size="icon"
                type="button"
                variant="ghost"
              >
                <Icon name="CloseCircle" size={14} />
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function UobScopeEditor({ planId, content }: UobScopeEditorProps) {
  const mutation = useUpdateUobSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ScopeDraft>({
    inclusions: [],
    exclusions: [],
    deliverables: [],
  });

  function startEditing() {
    setDraft({
      inclusions: toStringArray(content?.["inclusions"]),
      exclusions: toStringArray(content?.["exclusions"]),
      deliverables: toStringArray(content?.["deliverables"]),
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function handleSave() {
    const clean = (items: readonly string[]) =>
      items.map((item) => item.trim()).filter(Boolean);
    mutation.mutate(
      {
        sectionKey: "scope",
        fields: {
          inclusions: clean(draft.inclusions),
          exclusions: clean(draft.exclusions),
          deliverables: clean(draft.deliverables),
        },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <EditorShell
      editing={editing}
      isPending={mutation.isPending}
      label="Scope"
      onCancel={cancelEditing}
      onEdit={startEditing}
      onSave={handleSave}
    >
      {editing ? (
        <div className="space-y-4">
          <ScopeListEditor
            items={draft.inclusions}
            label="In scope"
            onChange={(items) =>
              setDraft((prev) => ({ ...prev, inclusions: items }))
            }
            placeholder="Keynote stage…"
          />
          <ScopeListEditor
            items={draft.exclusions}
            label="Out of scope"
            onChange={(items) =>
              setDraft((prev) => ({ ...prev, exclusions: items }))
            }
            placeholder="Post-event content editing…"
          />
          <ScopeListEditor
            items={draft.deliverables}
            label="Deliverables"
            onChange={(items) =>
              setDraft((prev) => ({ ...prev, deliverables: items }))
            }
            placeholder="Final run-of-show document…"
          />
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── UOB Audience ─────────────────────────────────────────────────────────────

interface UobAudienceEditorProps {
  readonly planId: string;
  readonly content: CorporateEventNormalization["audience"];
}

interface AudienceSegmentDraft {
  label: string;
  count: string;
}

interface AudienceDraft {
  audienceProfile: string;
  onsitePlanningCount: string;
  segments: readonly AudienceSegmentDraft[];
}

/**
 * When the brief carries an audience breakdown, the segments are the source
 * of truth: the planner edits segment counts and the backend recomputes the
 * derived values (on-site attendees, online audience, total reach). Only
 * briefs without a breakdown expose the single on-site count directly.
 */
export function UobAudienceEditor({ planId, content }: UobAudienceEditorProps) {
  const mutation = useUpdateUobSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AudienceDraft>({
    audienceProfile: "",
    onsitePlanningCount: "",
    segments: [],
  });
  const breakdown = content?.breakdown ?? [];
  const hasBreakdown = breakdown.length > 0;

  function startEditing() {
    setDraft({
      audienceProfile: content?.audienceProfile ?? "",
      onsitePlanningCount:
        content?.onsitePlanningCount != null
          ? String(content.onsitePlanningCount)
          : "",
      segments: breakdown.map((segment) => ({
        label: segment.label ?? "",
        count: segment.count != null ? String(segment.count) : "",
      })),
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function updateSegment(index: number, patch: Partial<AudienceSegmentDraft>) {
    setDraft((prev) => ({
      ...prev,
      segments: prev.segments.map((segment, segmentIndex) =>
        segmentIndex === index ? { ...segment, ...patch } : segment,
      ),
    }));
  }

  function handleSave() {
    if (hasBreakdown) {
      mutation.mutate(
        {
          sectionKey: "audience",
          fields: {
            audienceProfile: draft.audienceProfile.trim() || null,
            breakdown: breakdown.map((segment, index) => {
              const edited = draft.segments[index];
              const parsedCount = edited?.count.trim()
                ? parseInt(edited.count, 10)
                : null;
              return {
                label: edited?.label.trim() || segment.label,
                count:
                  parsedCount != null && !isNaN(parsedCount)
                    ? parsedCount
                    : null,
                mode: segment.mode,
                planningUses: segment.planningUses,
              };
            }),
          },
        },
        { onSuccess: () => setEditing(false) },
      );
      return;
    }

    const parsedAttendance = draft.onsitePlanningCount.trim()
      ? parseInt(draft.onsitePlanningCount, 10)
      : null;
    mutation.mutate(
      {
        sectionKey: "audience",
        fields: {
          audienceProfile: draft.audienceProfile.trim() || null,
          onsitePlanningCount:
            parsedAttendance != null && !isNaN(parsedAttendance)
              ? parsedAttendance
              : null,
        },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <EditorShell
      editing={editing}
      isPending={mutation.isPending}
      label="Audience"
      onCancel={cancelEditing}
      onEdit={startEditing}
      onSave={handleSave}
    >
      {editing ? (
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-xs text-ink-4">Audience profile</p>
            <Textarea
              className="min-h-20 resize-none border-rule bg-paper-2 text-sm shadow-none placeholder:text-ink-5"
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  audienceProfile: e.target.value,
                }))
              }
              placeholder="Describe the target audience…"
              value={draft.audienceProfile}
            />
          </div>
          {hasBreakdown ? (
            <div>
              <p className="mb-1.5 text-xs text-ink-4">
                Audience segments — derived counts recompute from these
              </p>
              <div className="space-y-2">
                {draft.segments.map((segment, index) => (
                  <div className="flex items-center gap-2" key={index}>
                    <Input
                      aria-label={`Segment ${index + 1} label`}
                      className="h-9 flex-1 border-rule bg-paper-2 text-sm shadow-none"
                      onChange={(e) =>
                        updateSegment(index, { label: e.target.value })
                      }
                      placeholder="Segment"
                      value={segment.label}
                    />
                    <Input
                      aria-label={`Segment ${index + 1} count`}
                      className="h-9 w-32 border-rule bg-paper-2 text-sm shadow-none"
                      inputMode="numeric"
                      onChange={(e) =>
                        updateSegment(index, {
                          count: e.target.value.replace(/\D/g, ""),
                        })
                      }
                      placeholder="Count"
                      value={segment.count}
                    />
                    <span className="w-16 shrink-0 text-xs uppercase tracking-wider text-ink-5">
                      {breakdown[index]?.mode ?? "ONSITE"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <p className="mb-1.5 text-xs text-ink-4">On-site attendees</p>
              <Input
                className="h-9 w-40 border-rule bg-paper-2 text-sm shadow-none"
                inputMode="numeric"
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    onsitePlanningCount: e.target.value.replace(/\D/g, ""),
                  }))
                }
                placeholder="e.g. 250"
                value={draft.onsitePlanningCount}
              />
            </div>
          )}
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── Budget ───────────────────────────────────────────────────────────────────

interface BudgetDraft {
  total: string;
  currency: string;
  notes: string;
}

function formatBudgetAmount(amount: number | null, currency: string): string {
  if (amount === null) return "—";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Budget is a shared, single-source-of-truth domain: this section edits the
 * exact same canonical record as the Budget page and the Event details form
 * (same query cache, same mutation), it just doesn't manage budget lines or
 * financial records — those stay on the Budget page via the link below.
 *
 * Reads the event identifier from the URL rather than a prop: pages
 * canonicalize between the event's UUID and slug, and this must stay on
 * whichever identifier the Budget page and Event details form also use so
 * all three share one cache entry.
 */
export function BudgetEditor() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const { data: budget } = useBudget(eventId);
  const mutation = useUpsertBudget(eventId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<BudgetDraft>({
    total: "",
    currency: "GBP",
    notes: "",
  });

  function startEditing() {
    setDraft({
      total: budget?.totalAmount != null ? String(budget.totalAmount) : "",
      currency: budget?.currency ?? "GBP",
      notes: budget?.notes ?? "",
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function handleSave() {
    const parsedTotal = draft.total.trim()
      ? parseFloat(draft.total.replace(/,/g, ""))
      : null;
    mutation.mutate(
      {
        totalAmount:
          parsedTotal != null && !isNaN(parsedTotal) ? parsedTotal : null,
        currency: draft.currency || undefined,
        notes: draft.notes.trim() || null,
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <EditorShell
      editing={editing}
      isPending={mutation.isPending}
      label="Planning budget"
      onCancel={cancelEditing}
      onEdit={startEditing}
      onSave={handleSave}
    >
      {editing ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs text-ink-4">Total budget</p>
              <Input
                className="h-9 border-rule bg-paper-2 text-sm shadow-none"
                inputMode="decimal"
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, total: e.target.value }))
                }
                placeholder="e.g. 150000"
                value={draft.total}
              />
            </div>
            <div>
              <p className="mb-1.5 text-xs text-ink-4">Currency</p>
              <Select
                onValueChange={(v) =>
                  setDraft((prev) => ({ ...prev, currency: v }))
                }
                value={draft.currency}
              >
                <SelectTrigger className="h-9 w-full border-rule bg-paper-2 text-sm shadow-none">
                  <SelectValue placeholder="Currency" />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs text-ink-4">Budget notes</p>
            <Textarea
              className="min-h-16 resize-none border-rule bg-paper-2 text-sm shadow-none placeholder:text-ink-5"
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Any notes or caveats about the budget…"
              value={draft.notes}
            />
          </div>
        </div>
      ) : (
        <div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs text-ink-4">Total budget</p>
              <p className="m-0 text-sm text-ink">
                {formatBudgetAmount(
                  budget?.totalAmount ?? null,
                  budget?.currency ?? "GBP",
                )}
              </p>
            </div>
            <div>
              <p className="mb-1.5 text-xs text-ink-4">Currency</p>
              <p className="m-0 text-sm text-ink">{budget?.currency ?? "—"}</p>
            </div>
          </div>
          {budget?.notes ? (
            <div className="mt-3">
              <p className="mb-1.5 text-xs text-ink-4">Budget notes</p>
              <p className="m-0 text-sm text-ink-2">{budget.notes}</p>
            </div>
          ) : null}
          {eventId ? (
            <Link
              className="mt-3 flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              href={`/events/${eventId}/budget`}
            >
              Manage budget lines and financial records
              <Icon name="ChevronRight" size={12} />
            </Link>
          ) : null}
        </div>
      )}
    </EditorShell>
  );
}
