"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@eventorch/ui/components/badge";
import { Field, FieldGroup, FieldLabel } from "@eventorch/ui/components/field";
import { Input } from "@eventorch/ui/components/input";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@eventorch/ui/components/table";
import { DesignShell } from "../dashboards/shared/design-shell";
import { RiskMatrix, type RiskMatrixPosition } from "./risk-matrix";
import { useEventAuthorization, useEventRiskActions, useEventRisks, useEventTeamMembers } from "../../hooks/use-planner-event";
import { useCoordinationCommercialWorkspace } from "../../hooks/use-corporate-plan";
import { canEventAction } from "../../lib/event-authorization";
import type { EventRisk, EventRiskDraft, EventRiskStatus, RiskPriority } from "../../types/event-risk";

const priorities: RiskPriority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const openStatuses: EventRiskStatus[] = ["ACTIVE", "TREATING", "MONITORING", "ESCALATED", "REALIZED", "ACCEPTED"];
const emptyDraft: EventRiskDraft = { risk: "", headline: null, likelihood: "MEDIUM", impact: "MEDIUM", mitigation: null,
  ownerUserId: null, affectedPackageId: null, triggerCondition: null, reviewDueDate: null };

function riskQueueHeadline(risk: EventRisk): string {
  if (risk.headline) return risk.headline;
  return "Summary pending — review the full risk";
}

function RiskRegister({ eventId, stage }: { readonly eventId: string; readonly stage: "coordination" | "control" }) {
  const risksQuery = useEventRisks(eventId);
  const authorization = useEventAuthorization(eventId);
  const team = useEventTeamMembers(eventId);
  const workspace = useCoordinationCommercialWorkspace(eventId);
  const actions = useEventRiskActions(eventId);
  const scannedEvent = useRef<string | null>(null);
  const [editing, setEditing] = useState<EventRisk | "new" | null>(null);
  const [draft, setDraft] = useState<EventRiskDraft>(emptyDraft);
  const [matrixPosition, setMatrixPosition] = useState<RiskMatrixPosition | null>(null);
  const [saving, setSaving] = useState(false);
  const auth = authorization.data ? { role: authorization.data.myEventRole,
    permissions: authorization.data.myPermissions, actions: authorization.data.myEventActions,
    packageActions: authorization.data.myPackageActions, serviceActions: authorization.data.myServiceActions } : null;
  const canManage = canEventAction(auth, "MANAGE_RISKS");
  const canAccept = canEventAction(auth, "APPROVE_PLAN");
  useEffect(() => {
    if (!editing) return;
    const description = document.getElementById("risk-description");
    description?.scrollIntoView({ block: "center" });
    description?.focus({ preventScroll: true });
  }, [editing]);
  useEffect(() => {
    setMatrixPosition(null);
  }, [eventId]);
  useEffect(() => {
    if (!canManage || scannedEvent.current === eventId) return;
    scannedEvent.current = eventId;
    actions.analyze.mutateAsync(undefined).catch(() => toast.error("Automatic risk review failed. Retry from this page."));
  }, [actions.analyze, canManage, eventId]);
  const risks = risksQuery.data ?? [];
  const candidates = risks.filter((risk) => risk.status === "CANDIDATE");
  const active = risks.filter((risk) => openStatuses.includes(risk.status));
  const historical = risks.filter((risk) => risk.status === "CLOSED" || risk.status === "DISMISSED");
  const matrixRisks = [...candidates, ...active];
  const matchesMatrixPosition = (risk: EventRisk) =>
    !matrixPosition ||
    (risk.impact === matrixPosition.impact &&
      risk.likelihood === matrixPosition.likelihood);
  const visibleCandidates = candidates.filter(matchesMatrixPosition);
  const visibleActive = active.filter(matchesMatrixPosition);
  const people = (team.data ?? []).filter((person) => person.userId);
  const packages = workspace.data?.packages ?? [];
  const personName = (id: string | null) => people.find((person) => person.userId === id)?.name ?? "Unassigned";
  const packageName = (id: string | null) => packages.find((item) => item.id === id)?.name ?? null;
  const explainEvidence = (evidence: string) => {
    let explanation = evidence;
    packages.forEach((item) => { explanation = explanation.replaceAll(item.id, item.name); });
    return explanation
      .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi, "a linked package")
      .replace(/non-blocking dependency/gi, "suggested handoff")
      .replace(/active blocking link/gi, "required handoff")
      .replace(/predecessor/gi, "earlier work")
      .replace(/successor/gi, "dependent work")
      .replace(/\s+/g, " ")
      .trim();
  };

  const edit = (risk: EventRisk | "new") => {
    setEditing(risk);
    setDraft(risk === "new" ? emptyDraft : { risk: risk.risk, headline: risk.headline, likelihood: risk.likelihood, impact: risk.impact,
      mitigation: risk.mitigation, ownerUserId: risk.ownerUserId, affectedPackageId: risk.affectedPackageId,
      triggerCondition: risk.triggerCondition, reviewDueDate: risk.reviewDueDate });
  };
  const save = async () => {
    setSaving(true);
    try {
      if (editing === "new") await actions.create.mutateAsync(draft);
      else if (editing) await actions.update.mutateAsync({ risk: editing, draft });
      setEditing(null);
      toast.success("Risk saved.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save risk."); }
    finally { setSaving(false); }
  };
  const decide = async (risk: EventRisk, status: EventRiskStatus, reason: string) => {
    try { await actions.decide.mutateAsync({ risk, status, reason }); toast.success("Decision recorded."); return true; }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not record decision."); return false; }
  };

  return <PageContainer as="section" className={cn("pb-12 pt-6")}>
    {stage === "coordination" ? <div className={cn("mb-4")}>
      <MainButton href={`/events/${eventId}/coordination/readiness`} icon={<Icon name="ArrowLeft" size={15} />}
        isLeftIconVisible variant="ghost" size="sm">Back to readiness</MainButton>
    </div> : null}
    <PageHeader title="Risk review"
      description="Review issues the software finds. Add relevant ones to the risk register and assign an owner."
      />
    {canManage ? <div className={cn("mt-5 flex flex-wrap items-center justify-between gap-3")}>
      <div aria-label="Risk signal actions" className={cn("flex flex-wrap items-center gap-2")} role="group">
        <MainButton type="button" variant="outline" size="sm" disabled={actions.analyze.isPending}
          icon={<Icon name="RefreshCw" size={15} />} isLeftIconVisible
          onClick={() => actions.analyze.mutateAsync(undefined).then(() => toast.success("Signals refreshed.")).catch(() => toast.error("Risk analysis failed."))}>
          {actions.analyze.isPending ? "Checking…" : "Check current signals"}</MainButton>
        <MainButton type="button" variant="outline" size="sm" disabled={actions.suggest.isPending || actions.headlines.isPending}
          icon={<Icon name="MagicStar" size={15} />} isLeftIconVisible
          onClick={async () => {
            try {
              await actions.suggest.mutateAsync(undefined);
            } catch { toast.error("AI suggestions are unavailable. Existing risks remain available."); return; }
            try {
              const updated = await actions.headlines.mutateAsync(undefined);
              const pending = updated.filter((risk) => riskQueueHeadline(risk) === "Summary pending — review the full risk").length;
              if (pending > 0) toast.warning(`${pending} risk ${pending === 1 ? "headline still needs" : "headlines still need"} review.`);
              else toast.success("AI suggestions and headlines are ready for review.");
            } catch { toast.warning("Suggestions are ready. Some risk headlines could not be prepared."); }
          }}>
          {actions.suggest.isPending || actions.headlines.isPending ? "Reviewing…" : "Suggest with AI"}</MainButton>
      </div>
      <MainButton type="button" size="sm" icon={<Icon name="Add" size={15} />} isLeftIconVisible onClick={() => edit("new")}>
        Record a risk
      </MainButton>
    </div> : null}
    {risksQuery.isPending ? <p className={cn("mt-6 text-sm text-foreground-muted")}>Loading risks…</p> : null}
    {risksQuery.isError ? <div className={cn("mt-6 rounded-lg border border-danger p-4 text-sm")}>Risk register could not be loaded. <MainButton className={cn("h-auto px-0 py-0 underline")} onClick={() => risksQuery.refetch()} size="sm" variant="link">Try again</MainButton></div> : null}
    {editing && canManage ? <section className={cn("mt-6 rounded-lg border border-border bg-surface p-5")} aria-label="Risk details">
      <h2 className={cn("text-base font-semibold")}>{editing === "new" ? "Record a risk" : "Edit risk and assign an owner"}</h2>
      <FieldGroup className={cn("mt-4 grid grid-cols-1 gap-4 md:grid-cols-2")}>
        <Field className={cn("md:col-span-2")}>
          <FieldLabel htmlFor="risk-headline">Short headline</FieldLabel>
          <Input id="risk-headline" maxLength={160} value={draft.headline ?? ""}
            placeholder="Brief possible outcome, up to 12 words"
            onChange={(event) => setDraft({ ...draft, headline: event.target.value || null })} />
        </Field>
        <Field className={cn("md:col-span-2")}>
          <FieldLabel htmlFor="risk-description">What could happen?</FieldLabel>
          <Textarea id="risk-description" maxLength={2000} value={draft.risk}
            onChange={(event) => setDraft({ ...draft, risk: event.target.value })} />
        </Field>
        {(["likelihood", "impact"] as const).map((field) => <Field key={field}>
          <FieldLabel id={`risk-${field}-label`} className={cn("capitalize")}>{field}</FieldLabel>
          <Select value={draft[field]} onValueChange={(value) => setDraft({ ...draft, [field]: value as RiskPriority })}>
            <SelectTrigger aria-labelledby={`risk-${field}-label`} className={cn("w-full")}><SelectValue /></SelectTrigger>
            <SelectContent><SelectGroup>{priorities.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectGroup></SelectContent>
          </Select>
        </Field>)}
        <Field>
          <FieldLabel id="risk-package-label">Affected package</FieldLabel>
          <Select value={draft.affectedPackageId ?? "__event__"}
            onValueChange={(value) => setDraft({ ...draft, affectedPackageId: value === "__event__" ? null : value })}>
            <SelectTrigger aria-labelledby="risk-package-label" className={cn("w-full")}><SelectValue /></SelectTrigger>
            <SelectContent><SelectGroup>
              <SelectItem value="__event__">Event-wide or not set</SelectItem>
              {packages.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
            </SelectGroup></SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel id="risk-owner-label">Accountable owner</FieldLabel>
          <Select value={draft.ownerUserId ?? ""} onValueChange={(value) => setDraft({ ...draft, ownerUserId: value })}>
            <SelectTrigger aria-labelledby="risk-owner-label" className={cn("w-full")}>
              <SelectValue placeholder="Choose an event team member" />
            </SelectTrigger>
            <SelectContent><SelectGroup>{people.map((person) => person.userId
              ? <SelectItem key={person.id} value={person.userId}>{person.name}</SelectItem> : null)}</SelectGroup></SelectContent>
          </Select>
        </Field>
        <Field className={cn("md:col-span-2")}>
          <FieldLabel htmlFor="risk-treatment">Treatment or mitigation</FieldLabel>
          <Textarea id="risk-treatment" maxLength={4000} value={draft.mitigation ?? ""}
            onChange={(event) => setDraft({ ...draft, mitigation: event.target.value || null })} />
        </Field>
        <Field>
          <FieldLabel htmlFor="risk-trigger">Trigger to watch</FieldLabel>
          <Input id="risk-trigger" maxLength={1000} value={draft.triggerCondition ?? ""}
            onChange={(event) => setDraft({ ...draft, triggerCondition: event.target.value || null })} />
        </Field>
        <Field>
          <FieldLabel htmlFor="risk-review-date">Next review</FieldLabel>
          <DatePicker
            id="risk-review-date"
            value={draft.reviewDueDate ?? ""}
            onChange={(value) => setDraft({ ...draft, reviewDueDate: value || null })}
          />
        </Field>
      </FieldGroup>
      {team.isError ? <p className={cn("mt-3 text-xs text-danger")}>The event team could not be loaded. Retry the page before assigning an owner.</p> : null}
      <div className={cn("mt-4 flex gap-2")}><MainButton type="button" size="sm" disabled={saving || team.isPending || team.isError} onClick={save}>Save risk</MainButton>
        <MainButton type="button" variant="outline" size="sm" onClick={() => setEditing(null)}>Cancel</MainButton></div>
    </section> : null}
    {!risksQuery.isPending && !risksQuery.isError ? <div className={cn("mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12")}>
      <div className={cn("min-w-0 space-y-8 lg:col-span-8")}>
        <RiskTable
          title={`Current risks and signals · ${visibleCandidates.length + visibleActive.length}${matrixPosition ? ` of ${matrixRisks.length}` : ""}`}
          description="Review each signal, then add it to the register or manage an existing risk."
          risks={[...visibleCandidates, ...visibleActive]}
          emptyMessage={matrixPosition ? "No current risks match this matrix cell." : "No current signals or registered risks."}
          canManage={canManage}
          canAccept={canAccept}
          personName={personName}
          packageName={packageName}
          explainEvidence={explainEvidence}
          onEdit={edit}
          onDecide={decide}
        />
        {historical.length ? <details className={cn("pt-2")}>
          <summary className={cn("cursor-pointer text-sm font-semibold")}>Closed and dismissed · {historical.length}</summary>
          <div className={cn("mt-4")}><RiskTable title="Risk history" risks={historical} canManage={canManage} canAccept={canAccept}
            personName={personName} packageName={packageName} explainEvidence={explainEvidence} onEdit={edit} onDecide={decide} /></div>
        </details> : null}
      </div>
      <aside className={cn("grid content-start gap-5 lg:col-span-4")}>
        <RiskMatrix
          risks={matrixRisks}
          selectedPosition={matrixPosition}
          onPositionSelect={setMatrixPosition}
        />
      </aside>
    </div> : null}
  </PageContainer>;
}

function RiskTable({ title, description, risks, emptyMessage, canManage, canAccept, personName, packageName, explainEvidence, onEdit, onDecide }: {
  readonly title: string; readonly description?: string; readonly risks: EventRisk[];
  readonly emptyMessage?: string;
  readonly canManage: boolean; readonly canAccept: boolean;
  readonly personName: (id: string | null) => string; readonly packageName: (id: string | null) => string | null;
  readonly explainEvidence: (evidence: string) => string;
  readonly onEdit: (risk: EventRisk) => void;
  readonly onDecide: (risk: EventRisk, status: EventRiskStatus, reason: string) => Promise<boolean>;
}) {
  const [expandedRiskId, setExpandedRiskId] = useState<string | null>(null);
  return <section className={cn("min-w-0")}>
    <h2 className={cn("text-lg font-semibold")}>{title}</h2>
    {description ? <p className={cn("mt-1 text-sm text-foreground-muted")}>{description}</p> : null}
    {risks.length ? <Table aria-label={title} className={cn("mt-4 w-full table-fixed")}>
      <colgroup>
        <col className={cn("w-2/5")} />
        <col className={cn("w-1/4")} />
        <col className={cn("w-1/12")} />
        <col className={cn("w-1/12")} />
        <col className={cn("w-1/6")} />
      </colgroup>
      <TableHeader>
        <TableRow className={cn("border-b-0 bg-surface-subtle hover:bg-surface-subtle")}>
          <TableHead className={cn("text-xs normal-case tracking-normal")}>Risk</TableHead>
          <TableHead className={cn("text-xs normal-case tracking-normal")}>Package</TableHead>
          <TableHead className={cn("text-xs normal-case tracking-normal")}>Likelihood</TableHead>
          <TableHead className={cn("text-xs normal-case tracking-normal")}>Impact</TableHead>
          <TableHead className={cn("text-right text-xs normal-case tracking-normal")}>Review</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {risks.map((risk) => <RiskTableRows key={risk.id} risk={risk} canManage={canManage} canAccept={canAccept}
          expanded={expandedRiskId === risk.id}
          onToggle={() => setExpandedRiskId((current) => current === risk.id ? null : risk.id)}
          onClose={() => setExpandedRiskId(null)} personName={personName} packageName={packageName}
          explainEvidence={explainEvidence} onEdit={onEdit} onDecide={onDecide} />)}
      </TableBody>
    </Table> : <p className={cn("mt-4 rounded-lg border border-border bg-surface p-4 text-sm text-foreground-muted")}>{emptyMessage ?? "No risks in this group."}</p>}
  </section>;
}

function RiskTableRows({ risk, canManage, canAccept, expanded, onToggle, onClose, personName, packageName, explainEvidence, onEdit, onDecide }: {
  readonly risk: EventRisk; readonly canManage: boolean; readonly canAccept: boolean;
  readonly expanded: boolean; readonly onToggle: () => void; readonly onClose: () => void;
  readonly personName: (id: string | null) => string; readonly packageName: (id: string | null) => string | null;
  readonly explainEvidence: (evidence: string) => string;
  readonly onEdit: (risk: EventRisk) => void;
  readonly onDecide: (risk: EventRisk, status: EventRiskStatus, reason: string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const isCandidate = risk.status === "CANDIDATE";
  const choices: EventRiskStatus[] = risk.status === "CANDIDATE" ? ["ACTIVE", "DISMISSED"]
    : risk.status === "CLOSED" || risk.status === "DISMISSED" ? ["ACTIVE"]
    : risk.status === "REALIZED" ? ["CLOSED"]
    : risk.status === "ACCEPTED" ? ["ACTIVE", "CLOSED"]
    : ["TREATING", "MONITORING", "ESCALATED", "REALIZED", "CLOSED", ...(canAccept ? ["ACCEPTED" as const] : [])];
  const label = (status: EventRiskStatus) => ({ ACTIVE: risk.status === "CANDIDATE" ? "Add to register" : "Reopen", DISMISSED: "Dismiss", TREATING: "Treating",
    MONITORING: "Monitor", ESCALATED: "Escalate", REALIZED: "Realized", ACCEPTED: "Accept residual risk", CLOSED: "Close",
    CANDIDATE: "Candidate" })[status];
  const sourceLabel = risk.sourceKind === "AI_SUGGESTION" ? "AI suggestion"
    : risk.sourceKind === "DEPENDENCY_GRAPH" ? "Dependency signal"
    : risk.sourceKind === "DELIVERY_HEALTH" ? "Delivery signal"
    : risk.sourceKind === "CONTROL_EXCEPTION" ? "Control signal" : "Planner recorded";
  const statusLabel = risk.status === "CANDIDATE" ? "Needs review"
    : risk.status === "ACTIVE" ? "In risk register"
    : risk.status === "TREATING" ? "Treatment in progress"
    : risk.status === "MONITORING" ? "Monitoring"
    : risk.status === "ESCALATED" ? "Escalated"
    : risk.status === "REALIZED" ? "Occurred"
    : risk.status === "ACCEPTED" ? "Accepted" : risk.status.toLowerCase();
  const availableChoices = choices.filter((choice) => choice !== risk.status);
  const reviewLabel = !canManage || risk.status === "CLOSED" || risk.status === "DISMISSED" ? "View risk"
    : isCandidate ? "Review risk" : "Manage risk";
  const headline = riskQueueHeadline(risk);
  return <>
    <TableRow className={cn("border-b-0 odd:bg-surface-subtle/50 hover:bg-surface-hover")}>
      <TableCell className={cn("min-w-0") }>
        <div className={cn("flex flex-wrap items-center gap-2")}>
          <Badge variant="secondary">{statusLabel}</Badge>
          <span className={cn("text-xs text-foreground-muted")}>{sourceLabel}</span>
        </div>
        <p className={cn("mb-0 mt-2 break-words text-sm font-medium leading-5")}>{headline}</p>
      </TableCell>
      <TableCell className={cn("break-words text-sm")}>{packageName(risk.affectedPackageId) ?? "Event-wide"}</TableCell>
      <TableCell className={cn("text-sm capitalize")}>{risk.likelihood.toLowerCase()}</TableCell>
      <TableCell className={cn("text-sm capitalize")}>{risk.impact.toLowerCase()}</TableCell>
      <TableCell className={cn("text-right")}>
        <MainButton type="button" size="sm" variant="outline" className={cn("min-h-11 whitespace-nowrap sm:min-h-8")} aria-expanded={expanded}
          icon={<Icon name={expanded ? "ArrowDown2" : "ArrowRight2"} size={14} />} isRightIconVisible onClick={onToggle}>
          {expanded ? "Close" : reviewLabel}
        </MainButton>
      </TableCell>
    </TableRow>
    {expanded ? <TableRow className={cn("border-b-0 hover:bg-transparent")}>
      <TableCell className={cn("bg-surface-subtle px-4 pt-0 pb-4")} colSpan={5}>
        <section aria-label="Risk details" className={cn("grid gap-4 rounded-md bg-surface-subtle p-3 sm:p-4")}>
          <div className={cn("flex flex-wrap items-center justify-between gap-3")}>
            <h3 className={cn("m-0 text-sm font-semibold")}>Review context</h3>
            {canManage && risk.status !== "CLOSED" && risk.status !== "DISMISSED"
              ? <MainButton type="button" variant="ghost" size="sm" className={cn("min-h-11 sm:min-h-8")} onClick={() => onEdit(risk)}>Edit details</MainButton> : null}
          </div>
          {headline !== risk.risk ? <p className={cn("m-0 max-w-[70ch] text-sm leading-relaxed")}><span className={cn("font-medium")}>Full description: </span>{risk.risk}</p> : null}
          {risk.evidence ? <p className={cn("m-0 max-w-[70ch] text-sm leading-relaxed")}><span className={cn("font-medium")}>Why it was flagged: </span>{explainEvidence(risk.evidence)}</p> : null}
          {risk.confidence ? <p className={cn("m-0 text-sm text-foreground-muted")}>Signal confidence: <span className={cn("capitalize text-foreground")}>{risk.confidence.toLowerCase()}</span></p> : null}
          <dl className={cn("grid gap-3 text-sm sm:grid-cols-2")}>
            <div><dt className={cn("text-foreground-muted")}>Owner</dt><dd className={cn("mt-1")}>{personName(risk.ownerUserId)}</dd></div>
            <div><dt className={cn("text-foreground-muted")}>Next review</dt><dd className={cn("mt-1")}>{risk.reviewDueDate ?? "Not set"}</dd></div>
            <div><dt className={cn("text-foreground-muted")}>Watch for</dt><dd className={cn("mt-1")}>{risk.triggerCondition ?? "Not set"}</dd></div>
            {risk.mitigation ? <div><dt className={cn("text-foreground-muted")}>Planned response</dt><dd className={cn("mt-1")}>{risk.mitigation}</dd></div> : null}
          </dl>
          {risk.decisions.length ? <details className={cn("text-sm text-foreground-muted")}><summary className={cn("cursor-pointer")}>Decision history · {risk.decisions.length}</summary>
            <ol className={cn("mt-2 grid gap-2")}>{risk.decisions.map((entry, index) => <li key={`${entry.createdAt}-${index}`}>{new Date(entry.createdAt).toLocaleString()}: {entry.fromStatus ?? "Created"} → {entry.toStatus} — {entry.reason}</li>)}</ol></details> : null}
          {canManage && availableChoices.length ? <div className={cn("grid gap-3")}>
            <h4 className={cn("m-0 text-sm font-semibold")}>Record your decision</h4>
            <Field>
              <FieldLabel htmlFor={`risk-decision-${risk.id}`}>Decision note</FieldLabel>
              <Input id={`risk-decision-${risk.id}`} maxLength={2000} value={reason}
                onChange={(event) => setReason(event.target.value)} placeholder="Why are you adding, dismissing, or updating this risk?" />
            </Field>
            <div className={cn("flex flex-wrap gap-2")}>{availableChoices.map((choice) => <MainButton key={choice} type="button"
              variant={choice === "ACTIVE" && isCandidate ? "primary" : "outline"} size="sm" className={cn("min-h-11 sm:min-h-8")} disabled={pending}
              onClick={async () => { setPending(true); const saved = await onDecide(risk, choice, reason); setPending(false); if (saved) { setReason(""); onClose(); } }}>
              {label(choice)}</MainButton>)}</div>
          </div> : null}
        </section>
      </TableCell>
    </TableRow> : null}
  </>;
}

export function RisksView({ stage = "control" }: { readonly stage?: "coordination" | "control" }) {
  const params = useParams<{ eventId: string }>();
  return <DesignShell active={stage}><RiskRegister eventId={params.eventId} stage={stage} /></DesignShell>;
}
