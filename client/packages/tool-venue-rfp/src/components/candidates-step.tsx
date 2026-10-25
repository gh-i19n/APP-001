"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { FormField } from "@eventorch/ui/components/inputs/form-field";
import { Badge } from "@eventorch/ui/primitives/badge";
import { Separator } from "@eventorch/ui/primitives/separator";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { z } from "zod";
import { useWizard } from "../context";
import { VENUE_TYPE_LABELS, type VenueType } from "../types";

const schema = z.object({
  name: z.string().min(1, "Venue name is required"),
  type: z.string().min(1, "Venue type is required"),
  location: z.string().min(1, "Location is required"),
  capacityMin: z.coerce.number().int().min(0),
  capacityMax: z.coerce.number().int().min(1, "Max capacity is required"),
  contactName: z.string(),
  contactEmail: z.string().email("Invalid email").or(z.literal("")),
  contactPhone: z.string(),
});

type FormValues = z.infer<typeof schema>;

// Generates a short random id for a new candidate — good enough for
// client-side list keys since candidates never leave this wizard's local state.
function newId() {
  return Math.random().toString(36).slice(2);
}

const VENUE_TYPE_OPTIONS = (
  Object.entries(VENUE_TYPE_LABELS) as [VenueType, string][]
).map(([value, label]) => ({ value, label }));

// Small read-only badge showing a venue's type (e.g. "Hotel", "Conference
// Centre"). Pulled out so the label lookup only happens in one place.
function VenueTypeChip({ type }: { readonly type: VenueType }) {
  return (
    <Badge variant="secondary" className="text-xs font-normal">
      {VENUE_TYPE_LABELS[type]}
    </Badge>
  );
}

export function CandidatesStep() {
  const { state, dispatch } = useWizard();
  const [adding, setAdding] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      type: "",
      location: "",
      capacityMin: 0,
      capacityMax: 0,
      contactName: "",
      contactEmail: "",
      contactPhone: "",
    },
  });

  function onAdd(values: FormValues) {
    dispatch({
      type: "ADD_CANDIDATE",
      candidate: {
        id: newId(),
        name: values.name,
        type: values.type as VenueType,
        location: values.location,
        capacityMin: values.capacityMin,
        capacityMax: values.capacityMax,
        contactName: values.contactName,
        contactEmail: values.contactEmail,
        contactPhone: values.contactPhone,
        rfpSentAt: null,
        proposalReceivedAt: null,
        proposalValue: null,
        proposalNotes: "",
        shortlisted: false,
        selected: false,
      },
    });
    form.reset();
    setAdding(false);
  }

  function markRfpSent(id: string) {
    dispatch({
      type: "UPDATE_CANDIDATE",
      id,
      patch: { rfpSentAt: new Date().toISOString() },
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {state.candidates.length === 0 && !adding ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center border border-dashed border-border rounded-lg">
          <div className="flex items-center justify-center size-10 rounded-full bg-surface-subtle">
            <Icon
              name="Building2"
              size={18}
              className="text-foreground-muted"
            />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">
              No venues added yet
            </p>
            <p className="text-xs text-foreground-muted mt-0.5">
              Add venues you want to send an RFP to
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {state.candidates.map((c) => (
            <div
              key={c.id}
              className="flex items-start justify-between p-3 rounded-lg border border-border bg-surface gap-3"
            >
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-foreground">
                    {c.name}
                  </span>
                  <VenueTypeChip type={c.type} />
                  {c.rfpSentAt && (
                    <Badge
                      variant="outline"
                      className="text-xs text-success border-success/30"
                    >
                      RFP sent
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-foreground-muted flex items-center gap-1">
                  <Icon name="MapPin" size={11} />
                  {c.location}
                  {c.capacityMax > 0 &&
                    ` · Up to ${c.capacityMax.toLocaleString()} delegates`}
                </p>
                {c.contactName && (
                  <p className="text-xs text-foreground-muted">
                    Contact: {c.contactName}
                    {c.contactEmail && ` · ${c.contactEmail}`}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {!c.rfpSentAt && (
                  <ActionButton
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-xs h-7 px-2"
                    icon={<Icon name="Send" size={11} />}
                    isLeftIconVisible
                    onClick={() => markRfpSent(c.id)}
                  >
                    Mark sent
                  </ActionButton>
                )}
                <ActionButton
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-xs h-7 px-2 text-danger hover:text-danger"
                  icon={<Icon name="Trash2" size={11} />}
                  isIconOnly
                  ariaLabel="Remove candidate"
                  onClick={() =>
                    dispatch({ type: "REMOVE_CANDIDATE", id: c.id })
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {adding ? (
        <FormProvider {...form}>
          <form
            onSubmit={form.handleSubmit(onAdd)}
            className="flex flex-col gap-4 p-4 rounded-lg border border-accent/30 bg-surface"
          >
            <p className="text-sm font-medium text-foreground">Add venue</p>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                name="name"
                label="Venue name"
                required
                placeholder="The Grand Hotel"
                className="col-span-2"
              />
              <FormField
                name="type"
                label="Venue type"
                type="select"
                required
                options={VENUE_TYPE_OPTIONS}
              />
              <FormField
                name="location"
                label="Location"
                required
                placeholder="London, UK"
              />
              <FormField
                name="capacityMin"
                label="Capacity min"
                type="number"
                placeholder="100"
              />
              <FormField
                name="capacityMax"
                label="Capacity max"
                type="number"
                required
                placeholder="500"
              />
              <FormField
                name="contactName"
                label="Contact name"
                placeholder="Jane Smith"
              />
              <FormField
                name="contactEmail"
                label="Contact email"
                type="email"
                placeholder="jane@venue.com"
              />
              <FormField
                name="contactPhone"
                label="Contact phone"
                type="tel"
                placeholder="+44 20 0000 0000"
                className="col-span-2"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <ActionButton
                type="button"
                variant="ghost"
                onClick={() => {
                  form.reset();
                  setAdding(false);
                }}
              >
                Cancel
              </ActionButton>
              <ActionButton type="submit">Add venue</ActionButton>
            </div>
          </form>
        </FormProvider>
      ) : (
        <ActionButton
          type="button"
          variant="outline"
          className="self-start"
          icon={<Icon name="Plus" size={14} />}
          isLeftIconVisible
          onClick={() => setAdding(true)}
        >
          Add venue
        </ActionButton>
      )}

      {state.candidates.length > 0 && (
        <>
          <Separator />
          <div className="flex justify-end">
            <ActionButton
              type="button"
              icon={<Icon name="ArrowRight" size={14} />}
              isRightIconVisible
              onClick={() => dispatch({ type: "SET_STEP", step: "rfp" })}
            >
              Review RFP document
            </ActionButton>
          </div>
        </>
      )}
    </div>
  );
}
