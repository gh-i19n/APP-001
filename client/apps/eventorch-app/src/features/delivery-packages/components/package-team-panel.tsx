"use client";

import {
  PACKAGE_TEAM_ROLE_DESCRIPTIONS,
  PACKAGE_TEAM_ROLE_LABELS,
} from "@/features/delivery-packages/utilities/planner-language";
import type {
  PackageTeamMember,
  PackageTeamRole,
} from "@eventorch/api/contracts/coordination-commercial";
import type { EventTeamMemberResponse } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { cn } from "@eventorch/ui/lib/utils";
import { Avatar, AvatarFallback } from "@eventorch/ui/primitives/avatar";
import { Badge } from "@eventorch/ui/primitives/badge";
import { Field, FieldGroup, FieldLabel } from "@eventorch/ui/primitives/field";
import { Input } from "@eventorch/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/primitives/select";
import { useState } from "react";

interface PackageTeamPanelProps {
  readonly packageTeam: readonly PackageTeamMember[];
  readonly eventTeam: readonly EventTeamMemberResponse[];
  readonly canManage: boolean;
  readonly pending: boolean;
  readonly compact?: boolean;
  readonly hideTrigger?: boolean;
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly onSave: (
    teamMemberId: string,
    role: PackageTeamRole,
    responsibility: string,
  ) => Promise<void>;
}

const PACKAGE_ROLES: readonly PackageTeamRole[] = [
  "ACCOUNTABLE",
  "RESPONSIBLE",
  "CONTRIBUTOR",
  "REVIEWER",
  "OBSERVER",
];

/** Shows the operating team and keeps administration in a focused dialog. */
export function PackageTeamPanel({
  packageTeam,
  eventTeam,
  canManage,
  pending,
  compact = false,
  hideTrigger = false,
  open: controlledOpen,
  onOpenChange,
  onSave,
}: PackageTeamPanelProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [teamMemberId, setTeamMemberId] = useState("");
  const [role, setRole] = useState<PackageTeamRole>("RESPONSIBLE");
  const [responsibility, setResponsibility] = useState("");
  const rows = packageTeam.map((packageMember) => ({
    packageMember,
    person: eventTeam.find((item) => item.id === packageMember.teamMemberId),
  }));
  const open = controlledOpen ?? uncontrolledOpen;

  function setOpen(next: boolean) {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
    if (!next) {
      setEditing(false);
      resetEditor();
    }
  }

  function resetEditor() {
    setTeamMemberId("");
    setRole("RESPONSIBLE");
    setResponsibility("");
  }

  function selectPerson(nextTeamMemberId: string) {
    setTeamMemberId(nextTeamMemberId);
    const existing = packageTeam.find(
      (member) => member.teamMemberId === nextTeamMemberId,
    );
    setRole(existing?.role ?? "RESPONSIBLE");
    setResponsibility(existing?.responsibility ?? "");
  }

  async function savePerson() {
    if (!teamMemberId || !responsibility.trim()) return;
    try {
      await onSave(teamMemberId, role, responsibility.trim());
    } catch {
      return;
    }
    resetEditor();
    setEditing(false);
  }

  return (
    <>
      {!hideTrigger ? (
        <div
          className={cn(compact ? "flex justify-start" : "flex justify-end")}
        >
          <ActionButton
            type="button"
            aria-label={compact ? "View delivery team" : undefined}
            className={cn(
              "font-medium",
              compact &&
                "h-auto justify-start px-0 text-foreground hover:bg-transparent",
            )}
            onClick={() => setOpen(true)}
            size="sm"
            variant="ghost"
            title={compact ? "View delivery team" : undefined}
          >
            {compact ? (
              <>
                {packageTeam.length}{" "}
                {packageTeam.length === 1 ? "member" : "members"}
              </>
            ) : (
              <>
                View delivery team
                <Badge className={cn("ml-1")} variant="info">
                  {packageTeam.length}
                </Badge>
              </>
            )}
          </ActionButton>
        </div>
      ) : null}

      <AppDialog
        className="max-w-xl!"
        description={
          editing
            ? "Assign a package role and a clear responsibility to an event team member."
            : "Review the people accountable for preparing and approving this package."
        }
        footer={
          editing ? (
            <div className={cn("flex w-full justify-between gap-2")}>
              <ActionButton
                type="button"
                onClick={() => {
                  resetEditor();
                  setEditing(false);
                }}
                variant="outline"
              >
                Back to team
              </ActionButton>
              <ActionButton
                type="button"
                isDisabled={!teamMemberId || !responsibility.trim() || pending}
                onClick={() => void savePerson()}
              >
                {pending ? "Saving…" : "Save responsibility"}
              </ActionButton>
            </div>
          ) : (
            <div className={cn("flex w-full justify-end gap-2")}>
              <ActionButton
                type="button"
                onClick={() => setOpen(false)}
                variant="outline"
              >
                Close
              </ActionButton>
              {canManage ? (
                <ActionButton
                  type="button"
                  icon={<Icon name="Edit" size={14} />}
                  isLeftIconVisible
                  onClick={() => setEditing(true)}
                >
                  Manage team
                </ActionButton>
              ) : null}
            </div>
          )
        }
        open={open}
        title={editing ? "Manage package team" : "Package delivery team"}
        onOpenChange={(next) => {
          setOpen(next);
        }}
      >
        {editing ? (
          <FieldGroup>
            <Field>
              <FieldLabel>Person</FieldLabel>
              <Select value={teamMemberId} onValueChange={selectPerson}>
                <SelectTrigger className={cn("w-full")}>
                  <SelectValue placeholder="Choose from the event team" />
                </SelectTrigger>
                <SelectContent>
                  {eventTeam.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Package authority</FieldLabel>
              <Select
                value={role}
                onValueChange={(value) => setRole(value as PackageTeamRole)}
              >
                <SelectTrigger className={cn("w-full")}>
                  <SelectValue>{PACKAGE_TEAM_ROLE_LABELS[role]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {PACKAGE_ROLES.map((option) => (
                    <SelectItem key={option} value={option}>
                      <div className={cn("flex flex-col items-start gap-0.5")}>
                        <span className={cn("text-sm text-foreground")}>
                          {PACKAGE_TEAM_ROLE_LABELS[option]}
                        </span>
                        <span className={cn("text-xs text-foreground-muted")}>
                          {PACKAGE_TEAM_ROLE_DESCRIPTIONS[option]}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="package-team-responsibility">
                Responsibility in this package
              </FieldLabel>
              <Input
                id="package-team-responsibility"
                onChange={(event) => setResponsibility(event.target.value)}
                placeholder="For example: coordinates venue access and site readiness"
                value={responsibility}
              />
            </Field>
          </FieldGroup>
        ) : rows.length ? (
          <ul
            aria-label="Package delivery team members"
            className={cn(
              "divide-y divide-border rounded-lg border border-border",
            )}
          >
            {rows.map(({ packageMember, person }) => (
              <li
                className={cn(
                  "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between",
                )}
                key={packageMember.id}
              >
                <div className={cn("flex min-w-0 items-start gap-3")}>
                  <Avatar className={cn("size-10 border border-border")}>
                    <AvatarFallback
                      className={cn(
                        "bg-primary-subtle text-xs font-semibold text-primary",
                      )}
                    >
                      {person?.initials ?? "—"}
                    </AvatarFallback>
                  </Avatar>
                  <div className={cn("min-w-0")}>
                    <p className={cn("font-medium text-foreground")}>
                      {person?.name ?? "Unknown team member"}
                    </p>
                    {/* {person?.email ? (
                      <p
                        className={cn(
                          'mt-0.5 truncate text-xs text-foreground-muted',
                        )}
                      >
                        {person.email}
                      </p>
                    ) : null} */}
                    <p className={cn("text-xs text-foreground-muted")}>
                      {PACKAGE_TEAM_ROLE_LABELS[packageMember.role]}
                    </p>
                  </div>
                </div>
                {/* <Badge
                  className={cn('self-start sm:self-center')}
                  variant="outline"
                >
                  {PACKAGE_TEAM_ROLE_LABELS[packageMember.role]}
                </Badge> */}
              </li>
            ))}
          </ul>
        ) : (
          <div
            className={cn(
              "flex items-center gap-3 py-6 text-sm text-foreground-muted",
            )}
          >
            <Icon name="Profile2User" size={18} />
            No package team has been established yet.
          </div>
        )}
      </AppDialog>
    </>
  );
}
