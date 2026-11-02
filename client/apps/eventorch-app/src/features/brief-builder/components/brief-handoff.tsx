"use client";

import { useCompleteOnboardingMutation } from "@/features/onboarding/services/onboarding.service";
import { PlanGenerationLoader } from "@/features/concept/components/plan-generation-loader";
import { bffClient } from "@/infrastructure/http/bff-client";
import { tokenManager } from "@/infrastructure/http/token-manager";
import { useSession } from "@/infrastructure/session/index";
import type {
  BriefDraftView,
  BriefDraftImportReceipt,
} from "@eventorch/api/contracts/brief-authoring";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { SelectField } from "@eventorch/ui/components/form-controls";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  briefBuilderService as service,
  BriefBuilderError,
} from "../services/brief-builder.service";

interface Properties {
  readonly draft: BriefDraftView;
  readonly hasUnsavedChanges: boolean;
  readonly continueToPlanning: boolean;
  readonly acceptedRevision?: number;
}

export function BriefHandoff({
  draft,
  hasUnsavedChanges,
  continueToPlanning,
  acceptedRevision,
}: Properties) {
  const { data: session, status, refresh } = useSession();
  const router = useRouter();
  const cache = useQueryClient();
  const onboarding = useCompleteOnboardingMutation();
  const completeOnboarding = onboarding.mutateAsync;
  const [workspace, setWorkspace] = useState("");
  const [navigationError, setNavigationError] = useState<string | null>(null);
  const importKey = useRef<string | null>(null);
  const forwarded = useRef<string | null>(null);
  const selectedWorkspace = workspace || session?.user.organizationId || "";
  const queryKey = [
    "brief-builder",
    "import",
    draft.id,
    session?.user.organizationId,
  ] as const;
  const receipt = useQuery({
    queryKey,
    queryFn: () => service.resolveImport(draft.id),
    enabled: status === "authenticated",
    retry: false,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => (query.state.data?.active ? 1500 : false),
  });
  const create = useMutation({
    mutationKey: ["brief-builder", "import", draft.id],
    mutationFn: async (): Promise<BriefDraftImportReceipt> => {
      if (selectedWorkspace !== session?.user.organizationId) {
        await bffClient.post("auth/switch-org", {
          organizationId: selectedWorkspace,
        });
        tokenManager.invalidate();
        await refresh();
        await cache.invalidateQueries({ queryKey: ["session"] });
      }
      try {
        return await service.import(
          draft.id,
          draft.revision,
          (importKey.current ??= crypto.randomUUID()),
        );
      } catch (error) {
        if (!(error instanceof BriefBuilderError) || error.status >= 500) {
          const existing = await service.resolveImport(draft.id);
          if (existing) return existing;
        }
        throw error;
      }
    },
    onSuccess: (data) => {
      cache.setQueryData(queryKey, data);
      cache.setQueryData<BriefDraftView>(
        ["brief-builder", "draft", draft.id],
        (current) =>
          current ? { ...current, lifecycle: "CONVERTED" } : current,
      );
      void cache.invalidateQueries({
        queryKey: ["brief-builder", "import", draft.id],
      });
      void cache.invalidateQueries({
        queryKey: ["brief-builder", "draft", draft.id],
      });
    },
  });

  useEffect(() => {
    const result = receipt.data;
    if (
      !continueToPlanning ||
      !result ||
      result.status !== "READY_FOR_REVIEW" ||
      forwarded.current === result.id
    )
      return;
    forwarded.current = result.id;
    void (async () => {
      try {
        if (
          !session?.user.onboardingCompleted &&
          (session?.user.userType === null ||
            session?.user.userType === "PLANNER")
        ) {
          await completeOnboarding({ userType: "PLANNER" });
          await refresh();
        }
        router.replace(`/events/${result.eventSlug}/concept/brief`);
      } catch {
        setNavigationError(
          "Your event and brief are saved. Setup could not finish; open the event to continue.",
        );
      }
    })();
  }, [
    receipt.data,
    continueToPlanning,
    session?.user.onboardingCompleted,
    session?.user.userType,
    router,
    refresh,
    completeOnboarding,
  ]);

  const target = `/brief-builder/${draft.id}?continue=1&revision=${draft.revision}`;
  const purpose = draft.content?.fields.find(
    (field) => field.key === "purpose",
  );
  const purposeReady =
    purpose?.value &&
    (purpose.disposition === "PROVIDED" || purpose.disposition === "ADOPTED");
  const active = Boolean(draft.attempt?.active);
  if (receipt.data)
    return (
      <div className="flex flex-col gap-3">
        {receipt.error ? (
          <InlineNotice
            tone="warning"
            title="Could not check analysis progress"
            actions={
              <ActionButton
                size="sm"
                variant="outline"
                onClick={() => void receipt.refetch()}
                isLoading={receipt.isFetching}
              >
                Refresh progress
              </ActionButton>
            }
          >
            Your event and source brief are saved. Analysis may still be
            running. Refresh its status or open the saved event.
          </InlineNotice>
        ) : receipt.data.active ? (
          <PlanGenerationLoader phase="analyzing" compact />
        ) : (
          <InlineNotice
            tone={
              receipt.data.status === "READY_FOR_REVIEW" ? "success" : "warning"
            }
            title={
              receipt.data.status === "READY_FOR_REVIEW"
                ? "Your Brief Understanding is ready to review"
                : "Your source is saved; analysis needs attention"
            }
          >
            {navigationError ??
              receipt.data.message ??
              "Your source brief is saved in the selected workspace."}
          </InlineNotice>
        )}
        <ActionButton
          size="sm"
          variant="outline"
          href={`/events/${receipt.data.eventSlug}/concept/brief`}
        >
          {receipt.data.active ? "View analysis in event" : "Open Brief review"}
        </ActionButton>
      </div>
    );
  if (draft.eligibility.status !== "SUPPORTED")
    return (
      <InlineNotice
        tone="info"
        title="Keep editing or take your brief with you"
      >
        {draft.eligibility.message}
      </InlineNotice>
    );
  if (!continueToPlanning)
    return (
      <div className="flex flex-col gap-3">
        <p className="m-0 text-sm text-foreground-muted">
          Ready to plan this event? We will upload this saved brief and analyze
          it to prepare your Brief Understanding.
        </p>
        <ActionButton
          href={target}
          isDisabled={hasUnsavedChanges || active || !purposeReady}
          icon={<Icon name="ArrowRight" size={16} />}
          isRightIconVisible
        >
          Use in Eventorch
        </ActionButton>
        {!purposeReady ? (
          <p className="m-0 text-xs text-foreground-muted">
            Provide or adopt the event purpose first. Dates, venue and budget
            can remain undecided.
          </p>
        ) : null}
      </div>
    );
  if (acceptedRevision !== undefined && acceptedRevision !== draft.revision)
    return (
      <InlineNotice
        tone="warning"
        title="Review the latest revision"
        actions={
          <ActionButton size="sm" href={`/brief-builder/${draft.id}`}>
            Review brief
          </ActionButton>
        }
      >
        This brief changed since you chose to continue. Review the saved
        revision before creating an event.
      </InlineNotice>
    );
  if (status !== "authenticated")
    return (
      <div className="flex flex-col gap-4">
        <h2 className="m-0 text-lg font-semibold">
          Bring this brief into your workspace
        </h2>
        <p className="m-0 text-sm text-foreground-muted">
          Sign in or create a planner organization to create the event. Your
          draft stays in this browser while you do.
        </p>
        <ActionButton
          href={`/login?returnTo=${encodeURIComponent(target)}`}
          isDisabled={status === "loading"}
        >
          Sign in to continue
        </ActionButton>
        <ActionButton
          variant="outline"
          href={`/register?returnTo=${encodeURIComponent(target)}`}
          isDisabled={status === "loading"}
        >
          Create a planner organization
        </ActionButton>
      </div>
    );
  const memberships = session?.user.memberships ?? [];
  return (
    <div className="flex flex-col gap-4">
      <h2 className="m-0 text-lg font-semibold">Create the event</h2>
      <p className="m-0 text-sm text-foreground-muted">
        Revision {draft.revision} will be uploaded as a Word document and
        analyzed through the brief upload workflow. You will continue to Brief
        review when the analysis is ready.
      </p>
      <SelectField
        id="brief-workspace"
        label="Destination workspace"
        value={selectedWorkspace}
        disabled={create.isPending}
        onValueChange={(value) => {
          setWorkspace(value);
          importKey.current = null;
          create.reset();
        }}
        options={memberships.map((membership) => ({
          value: membership.organizationId,
          label: membership.name ?? "Workspace",
        }))}
      />
      {memberships.length === 0 ? (
        <InlineNotice tone="warning" title="A planner workspace is required">
          You can download this brief while you arrange access to a workspace
          with event creation permission.
        </InlineNotice>
      ) : null}
      {receipt.error || create.error ? (
        <InlineNotice tone="danger" title="Could not create the event">
          {create.error?.message ?? receipt.error?.message}
        </InlineNotice>
      ) : null}
      <ActionButton
        type="button"
        onClick={() => create.mutate()}
        isLoading={create.isPending}
        isDisabled={
          !selectedWorkspace ||
          hasUnsavedChanges ||
          active ||
          !purposeReady ||
          receipt.isFetching
        }
        icon={<Icon name="ArrowRight" size={16} />}
        isRightIconVisible
      >
        Create event and analyze brief
      </ActionButton>
    </div>
  );
}
