"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { Separator } from "@eventorch/ui/primitives/separator";
import { Textarea } from "@eventorch/ui/primitives/textarea";
import { useState } from "react";
import { useWizard } from "../context";
import { generateRfpDocument } from "../generate-rfp";

export function RfpStep() {
  const { state, dispatch } = useWizard();
  const [copied, setCopied] = useState(false);

  function handleDocChange(value: string) {
    dispatch({ type: "SET_RFP", document: value });
  }

  function regenerate() {
    if (!state.requirements) return;
    dispatch({
      type: "SET_RFP",
      document: generateRfpDocument(state.requirements),
    });
  }

  async function copyToClipboard() {
    await navigator.clipboard.writeText(state.rfpDocument);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const canAdvance = state.rfpDocument.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-foreground">RFP document</p>
          <p className="text-xs text-foreground-muted mt-0.5">
            Auto-generated from your requirements. Edit freely before sending to
            venues.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={regenerate}
            disabled={!state.requirements}
          >
            <Icon name="RefreshCw" size={12} className="mr-1" />
            Regenerate
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={copyToClipboard}
            disabled={!canAdvance}
          >
            {copied ? (
              <>
                <Icon name="Check" size={12} className="mr-1 text-success" />
                Copied
              </>
            ) : (
              <>
                <Icon name="Copy" size={12} className="mr-1" />
                Copy
              </>
            )}
          </Button>
        </div>
      </div>

      <Textarea
        value={state.rfpDocument}
        onChange={(e) => handleDocChange(e.target.value)}
        rows={18}
        className="resize-none font-mono text-xs leading-relaxed"
        placeholder="Your RFP document will appear here after saving requirements…"
      />

      <div className="flex items-center gap-2 p-3 rounded-md bg-surface border border-border text-xs text-foreground-muted">
        <Icon name="Info" size={12} className="flex-shrink-0" />
        Paste or email this document to each venue in your candidates list, then
        record their proposals in the next step.
      </div>

      <Separator />

      <div className="flex items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          onClick={() => dispatch({ type: "SET_STEP", step: "candidates" })}
        >
          <Icon name="ArrowLeft" size={14} className="mr-1.5" />
          Back
        </Button>
        <Button
          type="button"
          disabled={!canAdvance}
          onClick={() => dispatch({ type: "SET_STEP", step: "proposals" })}
        >
          Record proposals
          <Icon name="ArrowRight" size={14} className="ml-1.5" />
        </Button>
      </div>
    </div>
  );
}
