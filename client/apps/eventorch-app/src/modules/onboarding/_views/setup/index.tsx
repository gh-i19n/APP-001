"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useTour } from "@eventorch/ui/hooks";
import { useSession } from "@/lib/session";
import { useCompleteOnboardingMutation } from "../../services/onboarding.service";
import { PLANNER_TOUR_STEPS } from "../../tour/planner-tour-steps";
import { OnboardingClientSetup } from "../../_components/onboarding-client-setup";
import { OnboardingTeamSetup } from "../../_components/onboarding-team-setup";
import { requiredPublicEnv } from "@/lib/env";

const PORTAL_URL = requiredPublicEnv(
  "NEXT_PUBLIC_PORTAL_URL",
  process.env.NEXT_PUBLIC_PORTAL_URL,
);
const VENDOR_URL = requiredPublicEnv(
  "NEXT_PUBLIC_VENDOR_URL",
  process.env.NEXT_PUBLIC_VENDOR_URL,
);

const PLANNER_EVENT_TYPES = [
  "Corporate events",
  "Conferences & summits",
  "Weddings & social",
  "Festivals & entertainment",
  "Product launches",
  "Training & workshops",
];

type Step = "event-focus" | "team" | "clients";

const steps: { key: Step; label: string; stepLabel: string }[] = [
  { key: "event-focus", label: "Event focus", stepLabel: "Step 1 of 3" },
  { key: "team", label: "Planning team", stepLabel: "Step 2 of 3" },
  { key: "clients", label: "Client contacts", stepLabel: "Step 3 of 3" },
];

export function OnboardingSetup() {
  const router = useRouter();
  const { data: session } = useSession();
  const { start } = useTour({ showProgress: true });
  const completeOnboarding = useCompleteOnboardingMutation();

  const [currentStep, setCurrentStep] = useState<Step>("event-focus");
  const [selectedEventTypes, setSelectedEventTypes] = useState<Set<string>>(
    new Set(),
  );

  const userType = session?.user?.userType ?? null;
  const stepIndex = steps.findIndex((s) => s.key === currentStep);
  const currentStepDef = steps[stepIndex];

  useEffect(() => {
    if (userType === "CLIENT") {
      window.location.href = PORTAL_URL;
    } else if (userType === "VENDOR") {
      window.location.href = VENDOR_URL;
    }
  }, [userType]);

  const toggleEventType = (type: string) => {
    setSelectedEventTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  const goNext = () => {
    const nextIndex = stepIndex + 1;
    if (nextIndex < steps.length) {
      setCurrentStep(steps[nextIndex].key);
    }
  };

  const goBack = () => {
    const prevIndex = stepIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(steps[prevIndex].key);
    }
  };

  const isLastStep = stepIndex === steps.length - 1;

  const handleFinish = async () => {
    try {
      await completeOnboarding.mutateAsync({ userType: userType ?? "PLANNER" });
    } catch {
      // non-blocking
    }
    router.push("/events");
    setTimeout(() => start(PLANNER_TOUR_STEPS), 800);
  };

  if (userType === "CLIENT" || userType === "VENDOR") {
    return (
      <div className="space-y-8 text-center">
        <div>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-ink m-0 mb-3">
            Redirecting to your portal
          </h1>
          <p className="text-ink-4 text-sm leading-relaxed max-w-sm mx-auto m-0">
            {userType === "CLIENT"
              ? "Taking you to the client portal."
              : "Taking you to the vendor portal."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
          {currentStepDef.stepLabel}
        </div>
        <h1 className="font-serif text-3xl font-medium tracking-tight text-ink m-0">
          Set up your planning workspace
        </h1>
        <p className="text-ink-4 text-sm mt-1.5 m-0">
          Add the people you work with now so assignments and client reviews are
          ready from your first event.
        </p>
      </div>

      {/* Step indicators */}
      <div className="flex items-center gap-1.5">
        {steps.map((step, index) => (
          <Fragment key={step.key}>
            {index > 0 ? <span className="h-px w-6 bg-rule" /> : null}
            <span
              className={`grid size-7 place-items-center rounded-full text-xs font-semibold transition-colors ${
                index <= stepIndex
                  ? "bg-ink text-paper"
                  : "border border-rule bg-eo-card text-ink-4"
              }`}
            >
              {index + 1}
            </span>
          </Fragment>
        ))}
      </div>

      {currentStep === "event-focus" ? (
        <Card>
          <CardContent className="space-y-3 p-4 sm:p-5">
            <div>
              <h2 className="m-0 text-sm font-semibold text-ink">
                Event focus
              </h2>
              <p className="m-0 mt-1 text-xs text-ink-4">
                Select the event types your team commonly plans.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {PLANNER_EVENT_TYPES.map((type) => {
                const isSelected = selectedEventTypes.has(type);
                return (
                  <Button
                    className="h-auto justify-start whitespace-normal py-3 text-left"
                    key={type}
                    onClick={() => toggleEventType(type)}
                    type="button"
                    variant={isSelected ? "primary" : "outline"}
                  >
                    {type}
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : currentStep === "team" ? (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <OnboardingTeamSetup />
          </CardContent>
        </Card>
      ) : currentStep === "clients" ? (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <OnboardingClientSetup />
          </CardContent>
        </Card>
      ) : null}

      <div className="flex gap-2.5">
        {stepIndex > 0 ? (
          <Button
            className="flex-1"
            onClick={goBack}
            size="lg"
            type="button"
            variant="outline"
          >
            <Icon name="ArrowLeft" size={14} />
            Back
          </Button>
        ) : null}
        {isLastStep ? (
          <Button
            className="flex-1"
            disabled={completeOnboarding.isPending}
            onClick={handleFinish}
            size="lg"
            type="button"
            variant="primary"
          >
            {completeOnboarding.isPending
              ? "Setting up…"
              : selectedEventTypes.size > 0
                ? "Get started"
                : "Skip and get started"}
          </Button>
        ) : (
          <Button
            className="flex-1"
            onClick={goNext}
            size="lg"
            type="button"
            variant="primary"
          >
            Next
            <Icon name="ArrowRight" size={14} />
          </Button>
        )}
      </div>
    </div>
  );
}
