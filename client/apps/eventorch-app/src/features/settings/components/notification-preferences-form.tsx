"use client";

import {
  useNotificationPreferences,
  useUpdateNotificationPreferencesMutation,
} from "@/features/notifications/hooks/use-notification-preferences";
import type { NotificationPreferences } from "@/features/notifications/services/notification-preferences.service";
import { feedback } from "@/infrastructure/services/feedback";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/primitives/alert";
import { Input } from "@eventorch/ui/primitives/input";
import { Skeleton } from "@eventorch/ui/primitives/skeleton";
import { Switch } from "@eventorch/ui/primitives/switch";
import { useEffect, useState } from "react";

interface RowProps {
  readonly id: string;
  readonly icon: Parameters<typeof Icon>[0]["name"];
  readonly label: string;
  readonly description: string;
  readonly checked: boolean;
  readonly onCheckedChange: (v: boolean) => void;
  readonly children?: React.ReactNode;
}

function PreferenceRow({
  id,
  icon,
  label,
  description,
  checked,
  onCheckedChange,
  children,
}: RowProps) {
  return (
    <div>
      <div className="flex items-start gap-4 py-4">
        <div className="shrink-0 grid place-items-center w-8 h-8 rounded-lg bg-surface border border-border text-foreground-muted mt-0.5">
          <Icon name={icon} size={15} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-4">
            <label
              htmlFor={id}
              className="text-sm font-medium text-foreground cursor-pointer select-none"
            >
              {label}
            </label>
            <Switch
              id={id}
              checked={checked}
              onCheckedChange={onCheckedChange}
            />
          </div>
          <p className="mt-0.5 text-xs text-foreground-muted leading-relaxed">
            {description}
          </p>
          {children}
        </div>
      </div>
    </div>
  );
}

interface SectionProps {
  readonly title: string;
  readonly description: string;
  readonly children: React.ReactNode;
}

function Section({ title, description, children }: SectionProps) {
  return (
    <div className="mb-8">
      <div className="mb-3">
        <h2 className="text-xs font-semibold text-foreground-muted">{title}</h2>
        <p className="mt-0.5 text-xs text-foreground-muted">{description}</p>
      </div>
      <div className="rounded-xl border border-border bg-surface divide-y divide-rule overflow-hidden px-4">
        {children}
      </div>
    </div>
  );
}

export function NotificationPreferencesForm() {
  const { data, isLoading, isError, refetch } = useNotificationPreferences();
  const update = useUpdateNotificationPreferencesMutation();

  const [prefs, setPrefs] = useState<NotificationPreferences>({
    notifyOnAssignment: true,
    notifyOnEscalation: true,
    notifyOnApproachingDeadline: true,
    notifyOnOverdue: true,
    deadlineWarningDays: 2,
  });
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data) {
      setPrefs(data);
      setDirty(false);
    }
  }, [data]);

  function set(patch: Partial<NotificationPreferences>) {
    setPrefs((prev) => ({ ...prev, ...patch }));
    setDirty(true);
    setSaved(false);
    update.reset();
  }

  async function handleSave() {
    try {
      await update.mutateAsync(prefs);
      setDirty(false);
      setSaved(true);
      feedback.success("Email preferences saved");
    } catch (error) {
      feedback.error(error, "Couldn't save your email preferences.");
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <Icon name="Danger" />
        <AlertTitle>Email preferences could not load</AlertTitle>
        <AlertDescription>
          <span>Your saved choices are unchanged. Try loading them again.</span>
          <ActionButton
            onClick={() => void refetch()}
            size="sm"
            type="button"
            variant="outline"
          >
            Try again
          </ActionButton>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div>
      <Alert className="mb-6" variant="info">
        <Icon name="InfoCircle" />
        <AlertTitle>Email notifications</AlertTitle>
        <AlertDescription>
          These choices control email only. In-app alerts stay in your
          notification bell.
        </AlertDescription>
      </Alert>
      <Section
        title="Assignments"
        description="Email sent when open items are assigned or escalated."
      >
        <PreferenceRow
          id="notify-assignment"
          icon="Profile"
          label="Item assigned to me"
          description="Receive an email when a planning open item is assigned to you."
          checked={prefs.notifyOnAssignment}
          onCheckedChange={(v) => set({ notifyOnAssignment: v })}
        />
        <PreferenceRow
          id="notify-escalation"
          icon="Sms"
          label="Item escalated to client"
          description="Receive an email when an item assigned to you is escalated to a client contact for their input."
          checked={prefs.notifyOnEscalation}
          onCheckedChange={(v) => set({ notifyOnEscalation: v })}
        />
      </Section>

      <Section
        title="Deadlines"
        description="Daily email reminders at 8 AM for items you own that are at risk or overdue."
      >
        <PreferenceRow
          id="notify-approaching"
          icon="Calendar"
          label="Approaching deadline"
          description="Receive an email when an item you own is due within your warning window."
          checked={prefs.notifyOnApproachingDeadline}
          onCheckedChange={(v) => set({ notifyOnApproachingDeadline: v })}
        >
          <div
            className={cn(
              "mt-3 flex items-center gap-3 transition-opacity duration-160",
              prefs.notifyOnApproachingDeadline
                ? "opacity-100"
                : "opacity-40 pointer-events-none",
            )}
          >
            <span className="text-xs text-foreground-muted">Send</span>
            <Input
              id="deadline-days"
              type="number"
              variant="surface"
              min={1}
              max={7}
              value={prefs.deadlineWarningDays}
              disabled={!prefs.notifyOnApproachingDeadline}
              onChange={(e) =>
                set({
                  deadlineWarningDays: Math.max(
                    1,
                    Math.min(7, Number(e.target.value)),
                  ),
                })
              }
              className="h-8 w-16 px-2 text-center tabular-nums"
            />
            <span className="text-xs text-foreground-muted">
              days before the due date
            </span>
          </div>
        </PreferenceRow>
        <PreferenceRow
          id="notify-overdue"
          icon="Clock"
          label="Overdue items"
          description="Receive a daily digest listing open items assigned to you that have passed their due date."
          checked={prefs.notifyOnOverdue}
          onCheckedChange={(v) => set({ notifyOnOverdue: v })}
        />
      </Section>

      <div className="flex items-center justify-between pt-2">
        {saved && !dirty ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-success">
            <Icon name="TickCircle" size={13} />
            Preferences saved
          </span>
        ) : (
          <span />
        )}
        <ActionButton
          type="button"
          onClick={handleSave}
          isDisabled={!dirty || update.isPending}
          size="sm"
        >
          {update.isPending ? "Saving…" : "Save preferences"}
        </ActionButton>
      </div>
      {update.isError ? (
        <Alert className="mt-4" variant="destructive">
          <Icon name="Danger" />
          <AlertTitle>Preferences were not saved</AlertTitle>
          <AlertDescription>
            Your previous settings are still in place. Review your connection
            and try again.
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
