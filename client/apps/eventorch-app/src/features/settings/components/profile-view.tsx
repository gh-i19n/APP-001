"use client";

import {
  useUpdateUserProfileMutation,
  useUserProfile,
} from "@/features/settings/hooks/use-user-profile";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { formatTimestamp } from "@eventorch/ui/lib/utils/date-time";
import { UserAvatarProfile } from "@eventorch/ui/components/user-avatar-profile";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { type ReactNode, useState } from "react";

/**
 * Wraps the "Identity info" card with a single Edit/Cancel toggle in its
 * header, so the surrounding view can just switch between read-only and
 * editable content (passed as `children`) without duplicating the header row.
 */
function EditorShell({
  onEdit,
  onCancel,
  editing,
  children,
}: {
  readonly onEdit: () => void;
  readonly onCancel: () => void;
  readonly editing: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Identity info</h3>
        {!editing && (
          <ActionButton
            type="button"
            size="sm"
            variant="ghost"
            onClick={onEdit}
          >
            Edit
          </ActionButton>
        )}
        {editing && (
          <ActionButton
            type="button"
            size="sm"
            variant="ghost"
            onClick={onCancel}
          >
            Cancel
          </ActionButton>
        )}
      </div>
      {children}
    </div>
  );
}

export function ProfileView() {
  const viewerTime = useViewerDateTimeContext();
  const { data: profile, isLoading, isError } = useUserProfile();
  const updateMutation = useUpdateUserProfileMutation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ firstName: "", lastName: "" });

  if (isLoading) {
    return (
      <div className="space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl bg-surface animate-pulse" />
        ))}
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="rounded-lg border border-border bg-danger-subtle px-4 py-3 text-sm text-danger">
        Failed to load profile. Please refresh the page.
      </div>
    );
  }

  const handleEdit = () => {
    setDraft({ firstName: profile.firstName, lastName: profile.lastName });
    setEditing(true);
  };

  const handleCancel = () => {
    setDraft({ firstName: "", lastName: "" });
    setEditing(false);
  };

  const handleSave = () => {
    updateMutation.mutate(
      { firstName: draft.firstName, lastName: draft.lastName },
      {
        onSuccess: () => {
          setEditing(false);
          setDraft({ firstName: "", lastName: "" });
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      {/* Identity header */}
      <div className="rounded-xl border border-border bg-surface p-4">
        <UserAvatarProfile
          name={`${profile.firstName} ${profile.lastName}`}
          email={profile.email}
          size="lg"
        />
      </div>

      {/* Editable identity section */}
      <div className="rounded-xl border border-border bg-surface p-4">
        <EditorShell
          editing={editing}
          onEdit={handleEdit}
          onCancel={handleCancel}
        >
          {!editing && (
            <div className="space-y-3">
              <div>
                <p className="mb-1.5 text-xs text-foreground-muted">
                  First name
                </p>
                <p className="text-sm font-medium text-foreground">
                  {profile.firstName}
                </p>
              </div>
              <div>
                <p className="mb-1.5 text-xs text-foreground-muted">
                  Last name
                </p>
                <p className="text-sm font-medium text-foreground">
                  {profile.lastName}
                </p>
              </div>
            </div>
          )}
          {editing && (
            <div className="space-y-4">
              <FormControl>
                <FormControlLabel htmlFor="profile-first-name">
                  First name
                </FormControlLabel>
                <TextInput
                  id="profile-first-name"
                  value={draft.firstName}
                  onChange={(e) =>
                    setDraft({ ...draft, firstName: e.target.value })
                  }
                  placeholder="First name"
                  disabled={updateMutation.isPending}
                />
              </FormControl>
              <FormControl>
                <FormControlLabel htmlFor="profile-last-name">
                  Last name
                </FormControlLabel>
                <TextInput
                  id="profile-last-name"
                  value={draft.lastName}
                  onChange={(e) =>
                    setDraft({ ...draft, lastName: e.target.value })
                  }
                  placeholder="Last name"
                  disabled={updateMutation.isPending}
                />
              </FormControl>
              <div className="flex gap-2 pt-2">
                <ActionButton
                  type="button"
                  size="sm"
                  onClick={handleSave}
                  isDisabled={updateMutation.isPending}
                  isLoading={updateMutation.isPending}
                >
                  Save
                </ActionButton>
              </div>
              {updateMutation.isError && (
                <p className="text-xs text-danger">
                  {updateMutation.error instanceof Error
                    ? updateMutation.error.message
                    : "Failed to save changes"}
                </p>
              )}
            </div>
          )}
        </EditorShell>
      </div>

      {/* Read-only account info section */}
      <div className="rounded-xl border border-border bg-surface p-4">
        <h3 className="mb-4 text-sm font-semibold text-foreground">
          Account info
        </h3>
        <div className="space-y-3 divide-y divide-rule">
          <div className="flex items-center justify-between">
            <span className="text-xs text-foreground-muted">Email</span>
            <span className="text-sm font-medium text-foreground">
              {profile.email}
            </span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-xs text-foreground-muted">Role</span>
            <StatusPill
              variant={profile.role === "ORG_ADMIN" ? "success" : "secondary"}
            >
              {profile.role === "ORG_ADMIN" ? "Administrator" : "Member"}
            </StatusPill>
          </div>
          <div className="flex items-center justify-between pt-3">
            <span className="text-xs text-foreground-muted">Member since</span>
            <span className="text-sm font-medium text-foreground">
              {formatTimestamp(profile.createdAt, "-", viewerTime)}
            </span>
          </div>
          <div className="flex items-center justify-between pt-3">
            <span className="text-xs text-foreground-muted">Organization</span>
            <span className="text-sm font-medium text-foreground">
              {profile.organization.name}
            </span>
          </div>
          {profile.userType && (
            <div className="flex items-center justify-between pt-3">
              <span className="text-xs text-foreground-muted">User type</span>
              <span className="text-sm font-medium text-foreground">
                {profile.userType}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
