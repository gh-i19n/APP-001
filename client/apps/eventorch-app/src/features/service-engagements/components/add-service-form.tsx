"use client";

import type { EventCapability } from "@eventorch/api/contracts/corporate-planning";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { FormField } from "@eventorch/ui/components/inputs/index";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { z } from "zod";

import type {
  CapabilityOption,
  Priority,
} from "@/features/service-engagements/components/service-edit-form";

const PRIORITY_OPTIONS = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;
const TIMING_OPTIONS = [
  "PRE_EVENT",
  "EVENT_DAY",
  "HYBRID",
  "POST_EVENT",
] as const;
const CATEGORY_OPTIONS = [
  { value: "VENUE_AND_SPACE", label: "Venue & Space" },
  { value: "PROGRAMME_AND_CONTENT", label: "Programme & Content" },
  { value: "SPEAKER_MANAGEMENT", label: "Speaker Management" },
  {
    value: "REGISTRATION_AND_DELEGATE_MANAGEMENT",
    label: "Registration & Delegate Management",
  },
  { value: "CATERING_AND_HOSPITALITY", label: "Catering & Hospitality" },
  { value: "ACCOMMODATION", label: "Accommodation" },
  { value: "TRANSPORT_AND_LOGISTICS", label: "Transport & Logistics" },
  { value: "AV_AND_PRODUCTION", label: "AV & Production" },
  { value: "EVENT_TECHNOLOGY", label: "Event Technology" },
  { value: "BRANDING_AND_SIGNAGE", label: "Branding & Signage" },
  {
    value: "COMMUNICATIONS_AND_MARKETING",
    label: "Communications & Marketing",
  },
  { value: "SECURITY_AND_ACCESS_CONTROL", label: "Security & Access Control" },
  { value: "ACCESSIBILITY_AND_INCLUSION", label: "Accessibility & Inclusion" },
  { value: "SUSTAINABILITY_AND_ESG", label: "Sustainability & ESG" },
  {
    value: "LEGAL_COMPLIANCE_AND_INSURANCE",
    label: "Legal, Compliance & Insurance",
  },
  { value: "AWARDS_AND_ENTERTAINMENT", label: "Awards & Entertainment" },
  { value: "MEDIA_PHOTO_VIDEO", label: "Media, Photo & Video" },
  { value: "FINANCE_AND_PROCUREMENT", label: "Finance & Procurement" },
  {
    value: "GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT",
    label: "Governance & Stakeholder Management",
  },
  { value: "OTHER", label: "Other" },
] as const;

const addServiceSchema = z.object({
  serviceName: z.string().min(1, "Service name is required."),
  capabilityType: z.string().min(1, "Capability is required."),
  priority: z.enum(PRIORITY_OPTIONS),
  category: z.string(),
  timing: z.enum(TIMING_OPTIONS),
  description: z.string().optional(),
  ownerRole: z.string().optional(),
});

export type AddServiceFormValues = z.infer<typeof addServiceSchema>;

export interface AddServiceSubmit {
  readonly serviceName: string;
  readonly capabilityType: EventCapability | null;
  readonly priority: Priority;
  readonly category: string;
  readonly timing: string;
  readonly description: string | null;
  readonly ownerRole: string | null;
}

interface AddServiceFormProps {
  readonly capabilities: readonly CapabilityOption[];
  readonly defaultCapability: string | null;
  readonly saving: boolean;
  readonly onSubmit: (values: AddServiceSubmit) => void;
  readonly onCancel: () => void;
}

/** Converts enum-style option values into readable form labels. */
const humanize = (value: string): string =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

/** Collects the minimum provider-service details beneath an existing lane. */
export function AddServiceForm({
  capabilities,
  defaultCapability,
  saving,
  onSubmit,
  onCancel,
}: AddServiceFormProps) {
  const methods = useForm<AddServiceFormValues>({
    resolver: zodResolver(addServiceSchema),
    defaultValues: {
      serviceName: "",
      capabilityType: defaultCapability ?? capabilities[0]?.id ?? null,
      priority: "MEDIUM",
      category: "OTHER",
      timing: "PRE_EVENT",
      description: "",
      ownerRole: "",
    },
  });

  const handleSubmit = methods.handleSubmit((values) =>
    onSubmit({
      serviceName: values.serviceName.trim(),
      capabilityType: (values.capabilityType || null) as EventCapability | null,
      priority: values.priority,
      category: values.category,
      timing: values.timing,
      description: values.description?.trim() || null,
      ownerRole: values.ownerRole?.trim() || null,
    }),
  );

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
        <FormField
          name="serviceName"
          label="Service name"
          type="text"
          placeholder="e.g. AV Setup & Teardown"
          disabled={saving}
          required
        />
        <div className="grid grid-cols-2 gap-3">
          <FormField
            name="capabilityType"
            label="Workstream"
            type="select"
            options={capabilities.map((item) => ({
              value: item.id,
              label: item.label,
            }))}
            disabled={saving}
            required
          />
          <FormField
            name="category"
            label="Category"
            type="select"
            options={CATEGORY_OPTIONS.map((c) => ({
              value: c.value,
              label: c.label,
            }))}
            disabled={saving}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField
            name="priority"
            label="Priority"
            type="select"
            options={PRIORITY_OPTIONS.map((p) => ({
              value: p,
              label: humanize(p),
            }))}
            disabled={saving}
          />
          <FormField
            name="timing"
            label="Timing"
            type="select"
            options={TIMING_OPTIONS.map((t) => ({
              value: t,
              label: humanize(t),
            }))}
            disabled={saving}
          />
        </div>
        <FormField
          name="ownerRole"
          label="Suggested owner role"
          type="text"
          placeholder="e.g. Production Manager"
          disabled={saving}
        />
        <FormField
          name="description"
          label="Description"
          type="textarea"
          placeholder="Brief description of what this service covers…"
          disabled={saving}
        />
        <div className="flex justify-end gap-2 pt-1">
          <ActionButton
            type="button"
            variant="primaryOutline"
            size="sm"
            onClick={onCancel}
            isDisabled={saving}
          >
            Cancel
          </ActionButton>
          <ActionButton
            type="submit"
            variant="primary"
            size="sm"
            isDisabled={saving}
          >
            {saving ? "Adding…" : "Add service"}
          </ActionButton>
        </div>
      </form>
    </FormProvider>
  );
}
