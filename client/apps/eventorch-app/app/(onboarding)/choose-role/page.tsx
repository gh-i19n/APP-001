"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  RoleSelector,
  type RoleOption,
} from "@eventorch/ui/components/role-selector";
import { MainButton } from "@eventorch/ui/lib/button";
import { useSetUserTypeMutation } from "@/modules/onboarding/services/onboarding.service";
import { requiredPublicEnv } from "@/lib/env";

const PORTAL_URL = requiredPublicEnv(
  "NEXT_PUBLIC_PORTAL_URL",
  process.env.NEXT_PUBLIC_PORTAL_URL,
);
const VENDOR_URL = requiredPublicEnv(
  "NEXT_PUBLIC_VENDOR_URL",
  process.env.NEXT_PUBLIC_VENDOR_URL,
);

const ROLES: readonly RoleOption[] = [
  {
    value: "PLANNER",
    title: "Event Planner",
    description:
      "I plan and coordinate events on behalf of clients or my organization.",
    hint: "You will set up your planning workspace.",
  },
  {
    value: "CLIENT",
    title: "Event Host / Client",
    description:
      "I am hosting an event and working with a planner to make it happen.",
    hint: "Your planner will invite you to the client portal.",
  },
  {
    value: "VENDOR",
    title: "Service Provider",
    description:
      "I provide services for events — venue, catering, AV, photography, and more.",
    hint: "Accept an invitation from your event planner to get started.",
  },
];

export default function ChooseRolePage() {
  const router = useRouter();
  const setUserType = useSetUserTypeMutation();
  const [selected, setSelected] = useState<string>("PLANNER");

  const handleContinue = async () => {
    try {
      await setUserType.mutateAsync(selected);
    } catch {
      // continue even if the backend call fails
    }
    if (selected === "CLIENT") {
      window.location.href = PORTAL_URL;
    } else if (selected === "VENDOR") {
      window.location.href = VENDOR_URL;
    } else {
      router.push("/setup");
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
          Organization created
        </div>
        <h1 className="font-serif text-3xl font-medium tracking-tight text-ink m-0">
          What best describes you?
        </h1>
        <p className="text-ink-4 text-sm mt-1.5 m-0">
          We will set up your Eventorch experience based on your role.
        </p>
      </div>

      <RoleSelector options={ROLES} value={selected} onChange={setSelected} />

      <MainButton
        type="button"
        onClick={handleContinue}
        isDisabled={setUserType.isPending}
        isLoading={setUserType.isPending}
        className="h-11 w-full rounded-lg bg-ink text-sm font-medium text-paper shadow-none hover:bg-ink/90"
        variant="ghost"
      >
        Continue
      </MainButton>
    </div>
  );
}
