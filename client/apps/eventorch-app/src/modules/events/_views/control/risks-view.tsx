"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { DesignShell } from "../dashboards/shared/design-shell";
import { useEventAuthorization, useEventRiskActions, useEventRisks, useEventTeamMembers } from "../../hooks/use-planner-event";
import { useCoordinationCommercialWorkspace } from "../../hooks/use-corporate-plan";
import { canEventAction } from "../../lib/event-authorization";
import type { EventRisk, EventRiskDraft, EventRiskStatus, RiskPriority } from "../../types/event-risk";

const priorities: RiskPriority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const openStatuses: EventRiskStatus[] = ["ACTIVE", "TREATING", "MONITORING", "ESCALATED", "REALIZED", "ACCEPTED"];
const emptyDraft: EventRiskDraft = { risk: "", likelihood: "MEDIUM", impact: "MEDIUM", mitigation: null,
  ownerUserId: null, affectedPackageId: null, triggerCondition: null, reviewDueDate: null };

function RiskRegister({ eventId }: { readonly eventId: string }) {
  const risksQuery = useEventRisks(eventId);
  const authorization = useEventAuthorization(eventId);
  const team = useEventTeamMembers(eventId);
  const workspace = useCoordinationCommercialWorkspace(eventId);
  const actions = useEventRiskActions(eventId);
  const scannedEvent = useRef<string | null>(null);
  const [editing, setEditing] = useState<EventRisk | "new" | null>(null);
  const [draft, setDraft] = useState<EventRiskDraft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const auth = authorization.data ? { role: authorization.data.myEventRole,
    permissions: authorization.data.myPermissions, actions: authorization.data.myEventActions,
    packageActions: authorization.data.myPackageActions, serviceActions: authorization.data.myServiceActions } : null;
  const canManage = canEventAction(auth, "MANAGE_RISKS");
  const canAccept = canEventAction(auth, "APPROVE_PLAN");

  useEffect(() => {
    if (!canManage || scannedEvent.current === eventId) return;
    scannedEvent.current = eventId;
    actions.analyze.mutateAsync(undefined).catch(() => toast.error("Automatic risk review failed. Retry from this page."));
  }, [actions.analyze, canManage, eventId]);

  const risks = risksQuery.data ?? [];
  const candidates = risks.filter((risk) => risk.status === "CANDIDATE");
  const active = risks.filter((risk) => openStatuses.includes(risk.status));
  const historical = risks.filter((risk) => risk.status === "CLOSED" || risk.status === "DISMISSED");
  const people = (team.data ?? []).filter((person) => person.userId);
  const packages = workspace.data?.packages ?? [];
  const personName = (id: string | null) => people.find((person) => person.userId === id)?.name ?? "Unassigned";
  const packageName = (id: string | null) => packages.find((item) => item.id === id)?.name ?? null;

  const edit = (risk: EventRisk | "new") => {
    setEditing(risk);
    setDraft(risk === "new" ? emptyDraft : { risk: risk.risk, likelihood: risk.likelihood, impact: risk.impact,
      mitigation: risk.mitigation, ownerUserId: risk.ownerUserId, affectedPackageId: risk.affectedPackageId,
      triggerCondition: risk.triggerCondition, reviewDueDate: risk.reviewDueDate });
  };
  const save = async () => {
    if (!draft.risk.trim()) return;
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

  return <PageContainer as="section" className="pb-12 pt-6">
    <PageHeader eyebrow="Control · Risks" title="Risk review"
      description="Delivery and dependency signals become candidates. A planner decides what enters the register and who owns it."
      actions={canManage ? <div className="flex flex-wrap gap-2">
        <MainButton type="button" variant="outline" size="sm" disabled={actions.analyze.isPending}
          onClick={() => actions.analyze.mutateAsync(undefined).then(() => toast.success("Signals refreshed.")).catch(() => toast.error("Risk analysis failed."))}>
          {actions.analyze.isPending ? "Checking…" : "Check current signals"}</MainButton>
        <MainButton type="button" variant="outline" size="sm" disabled={actions.suggest.isPending}
          onClick={() => actions.suggest.mutateAsync(undefined).then(() => toast.success("AI candidates are ready for review.")).catch(() => toast.error("AI risk suggestions are unavailable."))}>
          {actions.suggest.isPending ? "Reviewing…" : "Suggest with AI"}</MainButton>
        <MainButton type="button" size="sm" onClick={() => edit("new")}>Record a risk</MainButton>
      </div> : undefined} />
    {risksQuery.isPending ? <p className="mt-6 text-sm text-foreground-muted">Loading risks…</p> : null}
    {risksQuery.isError ? <div className="mt-6 rounded-lg border border-danger p-4 text-sm">Risk register could not be loaded. <button type="button" className="underline" onClick={() => risksQuery.refetch()}>Try again</button></div> : null}
    {editing && canManage ? <section className="mt-6 rounded-lg border border-border bg-surface p-5" aria-label="Risk details">
      <h2 className="text-base font-semibold">{editing === "new" ? "Record a risk" : "Edit risk and assign an owner"}</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="grid gap-1 text-sm md:col-span-2">What could happen?
          <textarea className="min-h-20 rounded-md border border-border bg-background p-2" maxLength={2000} value={draft.risk}
            onChange={(event) => setDraft({ ...draft, risk: event.target.value })} /></label>
        {(["likelihood", "impact"] as const).map((field) => <label key={field} className="grid gap-1 text-sm capitalize">{field}
          <select className="rounded-md border border-border bg-background p-2" value={draft[field]}
            onChange={(event) => setDraft({ ...draft, [field]: event.target.value as RiskPriority })}>
            {priorities.map((value) => <option key={value}>{value}</option>)}</select></label>)}
        <label className="grid gap-1 text-sm">Affected package
          <select className="rounded-md border border-border bg-background p-2" value={draft.affectedPackageId ?? ""}
            onChange={(event) => setDraft({ ...draft, affectedPackageId: event.target.value || null })}>
            <option value="">Event wide or not set</option>
            {packages.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm">Accountable owner
          <select className="rounded-md border border-border bg-background p-2" value={draft.ownerUserId ?? ""}
            onChange={(event) => setDraft({ ...draft, ownerUserId: event.target.value || null })}>
            <option value="">Assign later</option>
            {people.map((person) => <option key={person.id} value={person.userId ?? ""}>{person.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm md:col-span-2">Treatment or mitigation
          <textarea className="min-h-20 rounded-md border border-border bg-background p-2" maxLength={4000} value={draft.mitigation ?? ""}
            onChange={(event) => setDraft({ ...draft, mitigation: event.target.value || null })} /></label>
        <label className="grid gap-1 text-sm">Trigger to watch
          <input className="rounded-md border border-border bg-background p-2" maxLength={1000} value={draft.triggerCondition ?? ""}
            onChange={(event) => setDraft({ ...draft, triggerCondition: event.target.value || null })} /></label>
        <label className="grid gap-1 text-sm">Next review
          <input type="date" className="rounded-md border border-border bg-background p-2" value={draft.reviewDueDate ?? ""}
            onChange={(event) => setDraft({ ...draft, reviewDueDate: event.target.value || null })} /></label>
      </div>
      {team.isError ? <p className="mt-3 text-xs text-danger">The event team could not be loaded. Retry the page before assigning an owner.</p> : null}
      {editing === "new" && !draft.ownerUserId ? <p className="mt-3 text-xs text-foreground-muted">Assign an accountable owner to record this risk.</p> : null}
      <div className="mt-4 flex gap-2"><MainButton type="button" size="sm" disabled={saving || !draft.risk.trim() || (editing === "new" && !draft.ownerUserId)} onClick={save}>Save risk</MainButton>
        <MainButton type="button" variant="outline" size="sm" onClick={() => setEditing(null)}>Cancel</MainButton></div>
    </section> : null}
    {!risksQuery.isPending && !risksQuery.isError ? <div className="mt-7 space-y-8">
      <RiskSection title={`Needs review · ${candidates.length}`} description="Review evidence, assign an owner, then accept or dismiss each signal."
        risks={candidates} canManage={canManage} canAccept={canAccept} personName={personName} packageName={packageName} onEdit={edit} onDecide={decide} />
      <RiskSection title={`Risk register · ${active.length}`} description="Recorded risks stay visible across Planning, Coordination, and Control."
        risks={active} canManage={canManage} canAccept={canAccept} personName={personName} packageName={packageName} onEdit={edit} onDecide={decide} />
      {historical.length ? <details className="border-t border-border pt-5"><summary className="cursor-pointer text-sm font-semibold">Closed and dismissed · {historical.length}</summary>
        <div className="mt-4"><RiskSection title="History" risks={historical} canManage={canManage} canAccept={canAccept}
          personName={personName} packageName={packageName} onEdit={edit} onDecide={decide} /></div></details> : null}
    </div> : null}
  </PageContainer>;
}

function RiskSection({ title, description, risks, canManage, canAccept, personName, packageName, onEdit, onDecide }: {
  readonly title: string; readonly description?: string; readonly risks: EventRisk[];
  readonly canManage: boolean; readonly canAccept: boolean;
  readonly personName: (id: string | null) => string; readonly packageName: (id: string | null) => string | null;
  readonly onEdit: (risk: EventRisk) => void;
  readonly onDecide: (risk: EventRisk, status: EventRiskStatus, reason: string) => Promise<boolean>;
}) {
  return <section><h2 className="text-lg font-semibold">{title}</h2>
    {description ? <p className="mt-1 text-sm text-foreground-muted">{description}</p> : null}
    <div className="mt-4 grid gap-3">{risks.length ? risks.map((risk) =>
      <RiskCard key={risk.id} risk={risk} canManage={canManage} canAccept={canAccept}
        personName={personName} packageName={packageName} onEdit={onEdit} onDecide={onDecide} />) :
      <p className="rounded-lg border border-border bg-surface p-5 text-sm text-foreground-muted">No risks in this group.</p>}</div>
  </section>;
}

function RiskCard({ risk, canManage, canAccept, personName, packageName, onEdit, onDecide }: {
  readonly risk: EventRisk; readonly canManage: boolean; readonly canAccept: boolean;
  readonly personName: (id: string | null) => string; readonly packageName: (id: string | null) => string | null;
  readonly onEdit: (risk: EventRisk) => void;
  readonly onDecide: (risk: EventRisk, status: EventRiskStatus, reason: string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const choices: EventRiskStatus[] = risk.status === "CANDIDATE" ? ["ACTIVE", "DISMISSED"]
    : risk.status === "CLOSED" || risk.status === "DISMISSED" ? ["ACTIVE"]
    : risk.status === "REALIZED" ? ["CLOSED"]
    : risk.status === "ACCEPTED" ? ["ACTIVE", "CLOSED"]
    : ["TREATING", "MONITORING", "ESCALATED", "REALIZED", "CLOSED", ...(canAccept ? ["ACCEPTED" as const] : [])];
  const label = (status: EventRiskStatus) => ({ ACTIVE: risk.status === "CANDIDATE" ? "Add to register" : "Reopen", DISMISSED: "Dismiss", TREATING: "Treating",
    MONITORING: "Monitor", ESCALATED: "Escalate", REALIZED: "Realized", ACCEPTED: "Accept residual risk", CLOSED: "Close",
    CANDIDATE: "Candidate" })[status];
  return <article className="rounded-lg border border-border bg-surface p-4 md:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0">
      <div className="flex flex-wrap gap-2 text-xs text-foreground-muted"><span className="rounded-full bg-surface-subtle px-2 py-0.5">{risk.status.toLowerCase()}</span>
        <span>{risk.sourceKind?.replaceAll("_", " ").toLowerCase() ?? "Planner"}</span>
        {risk.confidence ? <span>Signal confidence: {risk.confidence.toLowerCase()}</span> : null}</div>
      <h3 className="mt-2 text-sm font-semibold leading-snug">{risk.risk}</h3>
    </div><span className="text-xs text-foreground-muted">Likelihood {risk.likelihood.toLowerCase()} · Impact {risk.impact.toLowerCase()}</span></div>
    {risk.evidence ? <p className="mt-3 rounded-md bg-surface-subtle p-3 text-sm"><strong>Why this appeared:</strong> {risk.evidence}</p> : null}
    <div className="mt-3 grid gap-2 text-sm text-foreground-muted sm:grid-cols-2">
      <p>Owner: <span className="text-foreground">{personName(risk.ownerUserId)}</span></p>
      <p>Package: <span className="text-foreground">{packageName(risk.affectedPackageId) ?? "Event wide"}</span></p>
      <p>Next review: <span className="text-foreground">{risk.reviewDueDate ?? "Not set"}</span></p>
      <p>Trigger: <span className="text-foreground">{risk.triggerCondition ?? "Not set"}</span></p>
    </div>
    {risk.mitigation ? <p className="mt-2 text-sm"><span className="text-foreground-muted">Treatment:</span> {risk.mitigation}</p> : null}
    {risk.decisions.length ? <details className="mt-3 text-xs text-foreground-muted"><summary className="cursor-pointer">Decision history · {risk.decisions.length}</summary>
      <ol className="mt-2 space-y-1">{risk.decisions.map((entry, index) => <li key={`${entry.createdAt}-${index}`}>{new Date(entry.createdAt).toLocaleString()}: {entry.fromStatus ?? "Created"} → {entry.toStatus} — {entry.reason}</li>)}</ol></details> : null}
    {canManage ? <div className="mt-4 border-t border-border pt-4">
      <div className="flex flex-wrap gap-2">{risk.status !== "CLOSED" && risk.status !== "DISMISSED"
        ? <MainButton type="button" variant="outline" size="sm" onClick={() => onEdit(risk)}>Edit details</MainButton> : null}
        {choices.filter((choice) => choice !== risk.status).map((choice) => <MainButton key={choice} type="button" variant="outline" size="sm"
          disabled={pending || !reason.trim()
            || (choice !== "CLOSED" && choice !== "DISMISSED"
              && !(choice === "ACTIVE" && ["CLOSED", "DISMISSED"].includes(risk.status))
              && !risk.ownerUserId)
            || (choice === "MONITORING" && (!risk.mitigation || !risk.reviewDueDate))
            || (choice === "ACCEPTED" && (!risk.mitigation || !risk.reviewDueDate))}
          onClick={async () => { setPending(true); const saved = await onDecide(risk, choice, reason); setPending(false); if (saved) setReason(""); }}>
          {label(choice)}</MainButton>)}</div>
      {choices.length ? <label className="mt-3 block text-xs text-foreground-muted">Reason for decision
        <input className="mt-1 w-full rounded-md border border-border bg-background p-2 text-sm" maxLength={2000} value={reason}
          onChange={(event) => setReason(event.target.value)} placeholder="Record why this decision is appropriate" /></label> : null}
      {!risk.ownerUserId ? <p className="mt-2 text-xs text-foreground-muted">Assign an owner in Edit details before advancing this risk.</p> : null}
      {risk.ownerUserId && (!risk.reviewDueDate || !risk.mitigation) ? <p className="mt-2 text-xs text-foreground-muted">Monitoring or accepting residual risk needs treatment and a next review date.</p> : null}
    </div> : null}
  </article>;
}

export function RisksView() {
  const params = useParams<{ eventId: string }>();
  return <DesignShell active="control"><RiskRegister eventId={params.eventId} /></DesignShell>;
}
