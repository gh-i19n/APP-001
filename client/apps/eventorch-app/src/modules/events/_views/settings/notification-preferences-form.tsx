'use client';

import { useEffect, useState } from 'react';
import { Switch } from '@eventorch/ui/components/switch';
import { Label } from '@eventorch/ui/components/label';
import { Button } from '@eventorch/ui/components/button';
import { useNotificationPreferences, useUpdateNotificationPreferencesMutation } from '../../hooks/use-notification-preferences';
import type { NotificationPreferences } from '../../services/notification-preferences.service';

interface PreferenceRowProps {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
}

function PreferenceRow({ id, label, description, checked, onCheckedChange }: PreferenceRowProps) {
  return (
    <div className="flex items-start justify-between gap-6 py-4 border-b border-rule last:border-b-0">
      <div className="space-y-0.5">
        <Label htmlFor={id} className="text-sm font-medium text-ink cursor-pointer">
          {label}
        </Label>
        <p className="text-xs text-ink-4 leading-relaxed">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

export function NotificationPreferencesForm() {
  const { data, isLoading } = useNotificationPreferences();
  const update = useUpdateNotificationPreferencesMutation();

  const [prefs, setPrefs] = useState<NotificationPreferences>({
    notifyOnAssignment: true,
    notifyOnEscalation: true,
    notifyOnApproachingDeadline: true,
    notifyOnOverdue: true,
    deadlineWarningDays: 2,
  });

  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (data) {
      setPrefs(data);
      setDirty(false);
    }
  }, [data]);

  function set(patch: Partial<NotificationPreferences>) {
    setPrefs((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  }

  async function handleSave() {
    await update.mutateAsync(prefs);
    setDirty(false);
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-14 rounded-lg bg-rule animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="rounded-xl border border-rule bg-paper divide-y divide-rule overflow-hidden">
        <PreferenceRow
          id="notify-assignment"
          label="Item assigned to me"
          description="Receive an email when a planning open item is assigned to you."
          checked={prefs.notifyOnAssignment}
          onCheckedChange={(v) => set({ notifyOnAssignment: v })}
        />
        <PreferenceRow
          id="notify-escalation"
          label="Item escalated to client"
          description="Receive an email when an item assigned to you is escalated to a client contact."
          checked={prefs.notifyOnEscalation}
          onCheckedChange={(v) => set({ notifyOnEscalation: v })}
        />
        <PreferenceRow
          id="notify-approaching"
          label="Approaching deadline"
          description="Receive an email when an item you own is due within your warning window."
          checked={prefs.notifyOnApproachingDeadline}
          onCheckedChange={(v) => set({ notifyOnApproachingDeadline: v })}
        />
        <div className="flex items-start justify-between gap-6 py-4 px-0">
          <div className="space-y-0.5">
            <Label htmlFor="deadline-days" className="text-sm font-medium text-ink">
              Warning window
            </Label>
            <p className="text-xs text-ink-4 leading-relaxed">
              How many days before the due date to send the approaching-deadline email.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              id="deadline-days"
              type="number"
              min={1}
              max={7}
              value={prefs.deadlineWarningDays}
              disabled={!prefs.notifyOnApproachingDeadline}
              onChange={(e) =>
                set({ deadlineWarningDays: Math.max(1, Math.min(7, Number(e.target.value))) })
              }
              className="w-14 rounded-md border border-rule bg-paper px-2 py-1.5 text-center text-sm tabular-nums text-ink focus:outline-none focus:ring-1 focus:ring-ink disabled:opacity-40"
            />
            <span className="text-xs text-ink-4">days</span>
          </div>
        </div>
        <PreferenceRow
          id="notify-overdue"
          label="Overdue items"
          description="Receive a daily digest email listing open items assigned to you that have passed their due date."
          checked={prefs.notifyOnOverdue}
          onCheckedChange={(v) => set({ notifyOnOverdue: v })}
        />
      </div>

      <div className="mt-5 flex justify-end">
        <Button
          onClick={handleSave}
          disabled={!dirty || update.isPending}
          size="sm"
        >
          {update.isPending ? 'Saving…' : 'Save preferences'}
        </Button>
      </div>
    </div>
  );
}
