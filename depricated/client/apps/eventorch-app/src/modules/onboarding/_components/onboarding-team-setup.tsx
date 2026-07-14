"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Alert, AlertDescription } from "@eventorch/ui/components/alert";
import {
  useAddOnboardingTeamMemberMutation,
  useOnboardingTeamMembers,
} from "../services/onboarding.service";

export function OnboardingTeamSetup() {
  const members = useOnboardingTeamMembers();
  const addMember = useAddOnboardingTeamMemberMutation();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");

  const canAdd = firstName.trim() && lastName.trim() && email.trim();

  function handleAdd() {
    if (!canAdd) return;
    addMember.mutate(
      {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
      },
      {
        onSuccess: () => {
          setFirstName("");
          setLastName("");
          setEmail("");
        },
      },
    );
  }

  return (
    <section className="space-y-3">
      <div>
        <h2 className="m-0 text-sm font-semibold text-ink">
          Add your planning team
        </h2>
        <p className="m-0 mt-1 text-xs leading-relaxed text-ink-4">
          Add the people you regularly plan with. They will be ready for event
          assignments when you reach the workspace.
        </p>
      </div>

      {addMember.error ? (
        <Alert variant="destructive">
          <AlertDescription>{addMember.error.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          onChange={(event) => setFirstName(event.target.value)}
          placeholder="First name"
          value={firstName}
        />
        <Input
          onChange={(event) => setLastName(event.target.value)}
          placeholder="Last name"
          value={lastName}
        />
        <Input
          className="sm:col-span-2"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Work email"
          type="email"
          value={email}
        />
      </div>

      <Button
        disabled={!canAdd || addMember.isPending}
        onClick={handleAdd}
        size="sm"
        type="button"
        variant="outline"
      >
        <Icon name="Plus" size={14} />
        {addMember.isPending ? "Adding..." : "Add team member"}
      </Button>

      {(members.data ?? []).length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {(members.data ?? []).slice(1).map((member) => (
            <span
              className="rounded-full border border-rule bg-eo-card px-3 py-1 text-xs text-ink"
              key={member.id}
            >
              {member.firstName} {member.lastName}
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}
