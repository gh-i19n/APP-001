"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTour } from "@eventorch/ui/hooks";
import { useCompleteOnboardingMutation } from "../../services/onboarding.service";
import { PLANNER_TOUR_STEPS } from "../../tour/planner-tour-steps";

type Role = "PLANNER" | "CLIENT" | "PROVIDER";

interface RoleCard {
  readonly role: Role;
  readonly title: string;
  readonly description: string;
  readonly hint: string;
}

const ROLES: RoleCard[] = [
  {
    role: "PLANNER",
    title: "Event Planner",
    description:
      "I plan and coordinate events on behalf of clients or my organization.",
    hint: "You'll get access to the full planning workspace.",
  },
  {
    role: "CLIENT",
    title: "Event Host / Client",
    description:
      "I'm hosting an event and working with a planner to make it happen.",
    hint: "Your planner will invite you to the client portal.",
  },
  {
    role: "PROVIDER",
    title: "Service Provider",
    description:
      "I provide services for events — venue, catering, AV, photography, and more.",
    hint: "Accept an invitation from your event planner to get started.",
  },
];

const PLANNER_EVENT_TYPES = [
  "Corporate events",
  "Conferences & summits",
  "Weddings & social",
  "Festivals & entertainment",
  "Product launches",
  "Training & workshops",
];

type Step = "role" | "planner-detail" | "done";

export function OnboardingSetup() {
  const router = useRouter();
  const { start } = useTour({ showProgress: true });
  const completeOnboarding = useCompleteOnboardingMutation();

  const [step, setStep] = useState<Step>("role");
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [selectedEventTypes, setSelectedEventTypes] = useState<Set<string>>(
    new Set(),
  );

  const handleRoleContinue = () => {
    if (!selectedRole) return;
    if (selectedRole === "PLANNER") {
      setStep("planner-detail");
    } else {
      setStep("done");
    }
  };

  const toggleEventType = (type: string) => {
    setSelectedEventTypes((prev) => {
      const next = new Set(prev);
      next.has(type) ? next.delete(type) : next.add(type);
      return next;
    });
  };

  const handleFinish = async () => {
    const userType = selectedRole ?? "PLANNER";
    try {
      await completeOnboarding.mutateAsync({ userType });
    } catch {
      // non-blocking — we still continue
    }
    router.push("/events");
    if (userType === "PLANNER") {
      setTimeout(() => start(PLANNER_TOUR_STEPS), 800);
    }
  };

  const stepLabel = step === "role" ? "Step 1 of 2" : "Step 2 of 2";

  if (step === "role") {
    return (
      <div className="space-y-8">
        <div>
          <div className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
            {stepLabel}
          </div>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-ink m-0">
            What best describes you?
          </h1>
          <p className="text-ink-4 text-sm mt-1.5 m-0">
            We&apos;ll set up your Eventorch experience based on how you plan to
            use it.
          </p>
        </div>

        <div className="space-y-3">
          {ROLES.map(({ role, title, description, hint }) => {
            const isSelected = selectedRole === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setSelectedRole(role)}
                className={`w-full text-left rounded-lg border px-5 py-4 transition-all duration-100 ${
                  isSelected
                    ? "border-ink bg-eo-card shadow-sm"
                    : "border-rule bg-eo-card hover:border-ink/40"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-ink mb-0.5">
                      {title}
                    </div>
                    <div className="text-sm text-ink-3 leading-relaxed">
                      {description}
                    </div>
                  </div>
                  <span
                    className={`flex-shrink-0 mt-0.5 w-4 h-4 rounded-full border-2 transition-colors ${
                      isSelected ? "border-ink bg-ink" : "border-rule"
                    }`}
                  />
                </div>
                {isSelected ? (
                  <div className="mt-3 pt-3 border-t border-rule text-xs text-accent font-medium">
                    {hint}
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={!selectedRole}
            onClick={handleRoleContinue}
            className="w-full h-11 rounded-lg bg-ink text-paper text-sm font-medium disabled:opacity-40 hover:bg-ink/90 transition-colors"
          >
            Continue
          </button>
          <button
            type="button"
            onClick={handleFinish}
            className="w-full h-9 text-sm text-ink-4 hover:text-ink transition-colors"
          >
            Skip for now
          </button>
        </div>
      </div>
    );
  }

  if (step === "planner-detail") {
    return (
      <div className="space-y-8">
        <div>
          <div className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
            {stepLabel}
          </div>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-ink m-0">
            What types of events will you plan?
          </h1>
          <p className="text-ink-4 text-sm mt-1.5 m-0">
            Select all that apply. You can change this any time.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {PLANNER_EVENT_TYPES.map((type) => {
            const isSelected = selectedEventTypes.has(type);
            return (
              <button
                key={type}
                type="button"
                onClick={() => toggleEventType(type)}
                className={`text-left rounded-lg border px-4 py-3 text-sm font-medium transition-all duration-100 ${
                  isSelected
                    ? "border-ink bg-ink text-paper"
                    : "border-rule bg-eo-card text-ink hover:border-ink/40"
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleFinish}
            disabled={completeOnboarding.isPending}
            className="w-full h-11 rounded-lg bg-ink text-paper text-sm font-medium disabled:opacity-40 hover:bg-ink/90 transition-colors"
          >
            {completeOnboarding.isPending
              ? "Setting up…"
              : selectedEventTypes.size > 0
                ? "Get started"
                : "Skip and get started"}
          </button>
        </div>
      </div>
    );
  }

  // done — non-planner roles
  const roleCard = ROLES.find((r) => r.role === selectedRole);
  return (
    <div className="space-y-8 text-center">
      <div>
        <div className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
          All set
        </div>
        <h1 className="font-serif text-3xl font-medium tracking-tight text-ink m-0 mb-3">
          Thanks for letting us know
        </h1>
        <p className="text-ink-4 text-sm leading-relaxed max-w-sm mx-auto m-0">
          {selectedRole === "CLIENT"
            ? "Your planner will send you an invitation to the Eventorch client portal. Check your email once they've set up your event."
            : "Your planner will send you an invitation to the Eventorch vendor portal once they've added you to an event."}
        </p>
      </div>

      {roleCard ? (
        <div className="bg-eo-card border border-rule rounded-lg px-5 py-4 text-left">
          <div className="text-xs text-ink-5 uppercase tracking-widest font-medium mb-1">
            Your role
          </div>
          <div className="text-sm font-semibold text-ink">{roleCard.title}</div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={handleFinish}
        disabled={completeOnboarding.isPending}
        className="w-full h-11 rounded-lg bg-ink text-paper text-sm font-medium disabled:opacity-40 hover:bg-ink/90 transition-colors"
      >
        Go to dashboard
      </button>
    </div>
  );
}
