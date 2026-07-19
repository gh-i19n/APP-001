"use client";

import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useState } from "react";
import { useAddOrganizationMemberMutation } from "../hooks/use-planner-event";
import { type OrganizationMember } from "../types/orchestration";

const PLANNER_ROLES = [
  "Lead planner",
  "Senior planner",
  "Planning coordinator",
  "Budget manager",
  "Procurement lead",
  "Creative lead",
  "Production lead",
  "Guest experience lead",
  "Read-only stakeholder",
] as const;

export interface PlanningTeamMember {
  readonly userId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly role: string;
}

export interface PlanningTeamPickerProps {
  readonly members: readonly OrganizationMember[];
  readonly value: readonly PlanningTeamMember[];
  readonly onChange: (team: PlanningTeamMember[]) => void;
}

export function PlanningTeamPicker({
  members,
  value,
  onChange,
}: PlanningTeamPickerProps) {
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>(
    "Planning coordinator",
  );
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const addMemberMutation = useAddOrganizationMemberMutation();

  function addMember() {
    if (!selectedUserId) return;
    if (value.some((m) => m.userId === selectedUserId)) return;
    const member = members.find((m) => m.id === selectedUserId);
    if (!member) return;
    onChange([
      ...value,
      {
        userId: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        email: member.email,
        role: selectedRole,
      },
    ]);
    setSelectedUserId("");
  }

  function handleAddNew() {
    if (!newEmail.trim()) return;
    // Org members must be existing accounts (created via event invites). The
    // backend attaches the identity by email and derives its name; the local
    // name fields are only a hint for the person adding them.
    addMemberMutation.mutate(
      {
        email: newEmail.trim(),
        role: selectedRole,
      },
      {
        onSuccess: () => {
          setNewFirstName("");
          setNewLastName("");
          setNewEmail("");
        },
      },
    );
  }

  function removeMember(userId: string) {
    onChange(value.filter((m) => m.userId !== userId));
  }

  return (
    <div className="space-y-3">
      <div className={`flex justify-end`}>
        <Button
          disabled={!selectedUserId}
          onClick={addMember}
          size="sm"
          type="button"
          variant="outline"
          className={``}
        >
          <Icon name="Plus" size={14} />
          Add
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-1">
          <Select onValueChange={setSelectedUserId} value={selectedUserId}>
            <SelectTrigger className={`w-full h-12! shadow-none`}>
              <SelectValue placeholder="Select a team member" />
            </SelectTrigger>
            <SelectContent>
              {members
                .filter((m) => !value.some((t) => t.userId === m.id))
                .map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-1">
          <Select onValueChange={setSelectedRole} value={selectedRole}>
            <SelectTrigger className={`w-full h-12! shadow-none`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PLANNER_ROLES.map((role) => (
                <SelectItem key={role} value={role}>
                  {role}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Input
          className="h-12!"
          onChange={(e) => setNewFirstName(e.target.value)}
          placeholder="First name"
          value={newFirstName}
        />
        <Input
          className="h-12!"
          onChange={(e) => setNewLastName(e.target.value)}
          placeholder="Last name"
          value={newLastName}
        />
        <Input
          className="h-12!"
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder="Email"
          type="email"
          value={newEmail}
        />
      </div>
      <div className="flex justify-end">
        <Button
          disabled={
            !newFirstName ||
            !newLastName ||
            !newEmail ||
            addMemberMutation.isPending
          }
          onClick={handleAddNew}
          size="sm"
          type="button"
          variant="outline"
        >
          {addMemberMutation.isPending ? "Adding…" : "Add to organization"}
        </Button>
      </div>

      {value.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((member) => (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-eo-card px-2.5 py-1 text-xs"
              key={member.userId}
            >
              <span className="font-medium text-ink">
                {member.firstName} {member.lastName}
              </span>
              <span className="text-ink-4 text-xs">{member.role}</span>
              <button
                className="ml-0.5 grid size-4 place-items-center rounded-full text-ink-4 hover:bg-rule hover:text-ink transition-colors"
                onClick={() => removeMember(member.userId)}
                type="button"
              >
                <Icon name="CloseCircle" size={10} />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-ink-4 text-xs">
          No planning team members added yet.
        </p>
      )}
    </div>
  );
}
