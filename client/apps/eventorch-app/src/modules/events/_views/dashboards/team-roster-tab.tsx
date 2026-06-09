"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eventorch/ui/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type {
  AddTeamMemberPayload,
  EventTeamMemberResponse,
  OrgType,
  TeamMemberLayer,
} from "../../types/corporate-planning";
import {
  useAddTeamMemberMutation,
  useEventTeamMembers,
  useRemoveTeamMemberMutation,
  useUpdateTeamMemberMutation,
} from "../../hooks/use-planner-event";

const LAYER_LABELS: Record<TeamMemberLayer, string> = {
  GOVERNANCE: "Governance",
  PLANNING: "Planning & Orchestration",
  DELIVERY: "Service Delivery",
};

const LAYER_DESCRIPTION: Record<TeamMemberLayer, string> = {
  GOVERNANCE: "Client, sponsor, executive stakeholders",
  PLANNING: "Core planning team — workstream leads, coordinators",
  DELIVERY: "Vendors, suppliers, service owners",
};

const ORG_TYPE_LABELS: Record<OrgType, string> = {
  INTERNAL: "Internal",
  AGENCY: "Agency",
  VENDOR: "Vendor",
  FREELANCER: "Freelancer",
};

const ORG_TYPES: OrgType[] = ["INTERNAL", "AGENCY", "VENDOR", "FREELANCER"];
const LAYERS: TeamMemberLayer[] = ["GOVERNANCE", "PLANNING", "DELIVERY"];

interface MemberFormValues {
  name: string;
  email: string;
  role: string;
  orgType: OrgType;
  layer: TeamMemberLayer;
}

const EMPTY_FORM: MemberFormValues = {
  name: "",
  email: "",
  role: "",
  orgType: "INTERNAL",
  layer: "PLANNING",
};

function MemberDialog({
  open,
  onOpenChange,
  initial,
  saving,
  onSave,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initial: MemberFormValues;
  readonly saving: boolean;
  readonly onSave: (values: MemberFormValues) => void;
}) {
  const [values, setValues] = useState<MemberFormValues>(initial);

  function set(patch: Partial<MemberFormValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
  }

  const isEdit = initial.name !== "";
  const canSave = values.name.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl bg-paper border-rule">
        <DialogHeader>
          <DialogTitle className="text-ink font-serif text-2xl font-medium leading-tight">
            {isEdit ? "Edit member" : "Add team member"}
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-3.5 py-1">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Name *
            </label>
            <Input
              value={values.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="Full name"
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Role
            </label>
            <Input
              value={values.role}
              onChange={(e) => set({ role: e.target.value })}
              placeholder="e.g. Venue Manager"
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Email
            </label>
            <Input
              type="email"
              value={values.email}
              onChange={(e) => set({ email: e.target.value })}
              placeholder="email@example.com"
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
                Layer
              </label>
              <Select
                value={values.layer}
                onValueChange={(v) => set({ layer: v as TeamMemberLayer })}
              >
                <SelectTrigger className="w-full bg-eo-card border-rule text-ink">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LAYERS.map((l) => (
                    <SelectItem key={l} value={l}>
                      {LAYER_LABELS[l]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
                Org type
              </label>
              <Select
                value={values.orgType}
                onValueChange={(v) => set({ orgType: v as OrgType })}
              >
                <SelectTrigger className="w-full bg-eo-card border-rule text-ink">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ORG_TYPES.map((o) => (
                    <SelectItem key={o} value={o}>
                      {ORG_TYPE_LABELS[o]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => onSave(values)}
            disabled={!canSave || saving}
          >
            {saving ? "Saving…" : isEdit ? "Save changes" : "Add member"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MemberRow({
  member,
  eventId,
}: {
  readonly member: EventTeamMemberResponse;
  readonly eventId: string;
}) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateTeamMemberMutation(eventId);
  const remove = useRemoveTeamMemberMutation(eventId);

  return (
    <>
      <div className="flex items-center gap-3 py-2.5 px-4 hover:bg-paper transition-colors group">
        <span className="grid place-items-center w-8 h-8 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
          {member.initials}
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-ink truncate">
            {member.name}
          </div>
          {(member.role ?? member.email) ? (
            <div className="text-xs text-ink-4 truncate">
              {[member.role, member.email].filter(Boolean).join(" · ")}
            </div>
          ) : null}
        </div>
        <span className="text-xs text-ink-4 bg-paper-2 border border-rule rounded px-1.5 py-0.5 shrink-0">
          {ORG_TYPE_LABELS[member.orgType]}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Member actions"
              className="grid place-items-center w-7 h-7 rounded text-ink-4 hover:text-ink hover:bg-eo-card transition-colors opacity-0 group-hover:opacity-100"
            >
              <Icon name="MoreHorizontal" size={15} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setEditing(true)}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(member.id)}
            >
              {remove.isPending ? "Removing…" : "Remove"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <MemberDialog
        open={editing}
        onOpenChange={(open) => {
          if (!open) setEditing(false);
        }}
        initial={{
          name: member.name,
          email: member.email ?? "",
          role: member.role ?? "",
          orgType: member.orgType,
          layer: member.layer,
        }}
        saving={update.isPending}
        onSave={(values) => {
          update.mutate(
            {
              memberId: member.id,
              name: values.name,
              email: values.email || null,
              role: values.role || null,
              orgType: values.orgType,
              layer: values.layer,
            },
            { onSuccess: () => setEditing(false) },
          );
        }}
      />
    </>
  );
}

export function TeamRosterTab({ eventId }: { readonly eventId: string }) {
  const { data: members = [], isLoading } = useEventTeamMembers(eventId);
  const [addOpen, setAddOpen] = useState(false);
  const add = useAddTeamMemberMutation(eventId);

  return (
    <div className="px-10 pb-14 pt-6">
      <div className="flex items-end gap-3 mb-6">
        <p className="flex-1 text-ink-4 text-sm">
          Team members assigned to this event. Planning layer members can be set
          as workstream leads and service owners.
        </p>
        <Button
          type="button"
          variant="primaryOutline"
          onClick={() => setAddOpen(true)}
        >
          <Icon name="Plus" size={14} className="mr-1.5" />
          Add member
        </Button>
      </div>

      {isLoading ? (
        <div className="text-ink-4 text-sm py-8 text-center">Loading team…</div>
      ) : members.length === 0 ? (
        <div className="bg-eo-card border border-rule rounded-lg p-8 text-center">
          <div className="text-ink-4 text-sm">No team members added yet.</div>
          <div className="text-ink-5 text-xs mt-1">
            Add members to assign workstream leads and service owners.
          </div>
        </div>
      ) : (
        <div className="grid gap-5">
          {LAYERS.map((layer) => {
            const layerMembers = members.filter(
              (m: EventTeamMemberResponse) => m.layer === layer,
            );
            if (layerMembers.length === 0) return null;
            return (
              <div key={layer}>
                <div className="mb-2">
                  <div className="text-xs font-semibold text-ink uppercase tracking-widest">
                    {LAYER_LABELS[layer]}
                  </div>
                  <div className="text-xs text-ink-4">
                    {LAYER_DESCRIPTION[layer]}
                  </div>
                </div>
                <div className="bg-eo-card border border-rule rounded-lg overflow-hidden divide-y divide-rule">
                  {layerMembers.map((m: EventTeamMemberResponse) => (
                    <MemberRow key={m.id} member={m} eventId={eventId} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <MemberDialog
        open={addOpen}
        onOpenChange={(open) => {
          if (!open) setAddOpen(false);
        }}
        initial={EMPTY_FORM}
        saving={add.isPending}
        onSave={(values) => {
          const payload: AddTeamMemberPayload = {
            name: values.name,
            email: values.email || null,
            role: values.role || null,
            orgType: values.orgType,
            layer: values.layer,
          };
          add.mutate(payload, { onSuccess: () => setAddOpen(false) });
        }}
      />
    </div>
  );
}
