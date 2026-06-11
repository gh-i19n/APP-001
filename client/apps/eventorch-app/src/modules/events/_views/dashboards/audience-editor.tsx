"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useAudience,
  useUpdateAudienceMutation,
} from "../../hooks/use-corporate-plan";

interface AudienceEditorProps {
  readonly planId: string;
  readonly eventId?: string;
}

interface DraftState {
  audienceProfile: string;
  segments: string[];
}

export function AudienceEditor({ planId, eventId }: AudienceEditorProps) {
  const { data: audience } = useAudience(planId);
  const updateMutation = useUpdateAudienceMutation(planId, eventId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DraftState>({
    audienceProfile: "",
    segments: [],
  });
  const [newSegment, setNewSegment] = useState("");

  const currentProfile = audience?.audienceProfile ?? null;
  const currentSegments = audience?.audienceSegments ?? [];

  function startEditing() {
    setDraft({
      audienceProfile: currentProfile ?? "",
      segments: [...currentSegments],
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setDraft({ audienceProfile: "", segments: [] });
    setNewSegment("");
  }

  function addSegment() {
    const trimmed = newSegment.trim();
    if (!trimmed || draft.segments.includes(trimmed)) return;
    setDraft((prev) => ({ ...prev, segments: [...prev.segments, trimmed] }));
    setNewSegment("");
  }

  function removeSegment(index: number) {
    setDraft((prev) => ({
      ...prev,
      segments: prev.segments.filter((_, i) => i !== index),
    }));
  }

  function handleSegmentKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      addSegment();
    }
  }

  function handleSave() {
    updateMutation.mutate(
      {
        audienceProfile: draft.audienceProfile.trim() || null,
        audienceSegments: draft.segments,
      },
      {
        onSuccess: () => {
          setEditing(false);
          setDraft({ audienceProfile: "", segments: [] });
          setNewSegment("");
        },
      },
    );
  }

  const hasContent = currentProfile || currentSegments.length > 0;

  return (
    <div className="mt-6">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs font-mono tracking-widest uppercase text-ink-4">
          Target audience
        </span>
        {!editing ? (
          <Button
            className="text-xs ml-auto"
            onClick={startEditing}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Icon name="Edit" size={12} />
            Edit
          </Button>
        ) : (
          <>
            <Button
              className="text-xs ml-auto font-medium text-accent hover:text-accent-ink"
              disabled={updateMutation.isPending}
              onClick={handleSave}
              size="sm"
              type="button"
              variant="ghost"
            >
              {updateMutation.isPending ? "Saving…" : "Save"}
            </Button>
            <Button
              className="text-xs"
              onClick={cancelEditing}
              size="sm"
              type="button"
              variant="ghost"
            >
              Cancel
            </Button>
          </>
        )}
      </div>

      {editing ? (
        <div className="space-y-4">
          <Textarea
            className="min-h-24 text-sm text-ink bg-paper-2 border-rule placeholder:text-ink-5 shadow-none resize-none"
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, audienceProfile: e.target.value }))
            }
            placeholder="Describe the target audience for this event…"
            value={draft.audienceProfile}
          />

          <div>
            <p className="text-xs font-mono tracking-wider text-ink-5 uppercase mb-2">
              Audience segments
            </p>
            {draft.segments.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {draft.segments.map((seg, i) => (
                  <span
                    className="inline-flex items-center gap-1 h-6 px-2 rounded-sm bg-rule text-xs text-ink-3 font-mono"
                    key={i}
                  >
                    {seg}
                    <button
                      className="text-ink-5 hover:text-danger transition-colors"
                      onClick={() => removeSegment(i)}
                      type="button"
                    >
                      <Icon name="CloseCircle" size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2">
              <Input
                className="h-8 text-xs bg-paper-2 border-rule shadow-none"
                onKeyDown={handleSegmentKeyDown}
                onChange={(e) => setNewSegment(e.target.value)}
                placeholder="Add segment (press Enter)"
                value={newSegment}
              />
              <Button
                className="shrink-0"
                disabled={!newSegment.trim()}
                onClick={addSegment}
                size="sm"
                type="button"
                variant="ghost"
              >
                <Icon name="Plus" size={13} />
                Add
              </Button>
            </div>
          </div>
        </div>
      ) : hasContent ? (
        <div className="space-y-3">
          {currentProfile && (
            <p className="font-serif text-sm leading-relaxed text-ink-2 max-w-2xl">
              {currentProfile}
            </p>
          )}
          {currentSegments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {currentSegments.map((seg, i) => (
                <span
                  className="inline-flex items-center h-6 px-2 rounded-sm bg-rule text-xs text-ink-3 font-mono"
                  key={i}
                >
                  {seg}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="font-serif text-base leading-relaxed text-ink-3 mb-[22px] max-w-2xl">
          No audience profile has been defined for this event.
        </p>
      )}
    </div>
  );
}
