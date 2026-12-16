"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { FormField } from "@eventorch/ui/components/inputs/form-field";
import {
  CheckboxControl,
  FormControlLegend,
  FormControlSet,
  FormControlLabel,
  TextInput,
} from "@eventorch/ui/components/form-controls";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { z } from "zod";
import { useWizard } from "../context";
import { generateRfpDocument } from "../generate-rfp";
import {
  VENUE_TYPE_LABELS,
  type VenueRequirements,
  type VenueType,
} from "../types";

const schema = z
  .object({
    eventType: z.string().min(1, "Event type is required"),
    estimatedAttendance: z.coerce.number().int().min(1, "Must be at least 1"),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
    preferredLocation: z.string().min(1, "Location is required"),
    budgetMin: z.coerce.number().min(0),
    budgetMax: z.coerce.number().min(0),
    venueTypes: z.array(z.string()).min(1, "Select at least one venue type"),
    breakoutRoomsNeeded: z.boolean(),
    breakoutRoomCount: z.coerce.number().int().min(0),
    cateringRequired: z.boolean(),
    accommodationRequired: z.boolean(),
    avEquipmentRequired: z.boolean(),
    accessibilityRequirements: z.string(),
    additionalNotes: z.string(),
  })
  .refine((d) => d.budgetMax >= d.budgetMin, {
    message: "Max budget must be ≥ min budget",
    path: ["budgetMax"],
  });

type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;

const EVENT_TYPE_OPTIONS = [
  "Corporate Conference",
  "Team Away Day",
  "Annual General Meeting (AGM)",
  "Product Launch",
  "Training & Development",
  "Awards Ceremony",
  "Board Meeting",
  "Gala Dinner",
  "Trade Exhibition",
  "Incentive Trip",
  "Other",
].map((t) => ({ value: t, label: t }));

const ALL_VENUE_TYPES = Object.entries(VENUE_TYPE_LABELS) as [
  VenueType,
  string,
][];

const FACILITY_FIELDS = [
  { name: "breakoutRoomsNeeded", label: "Breakout rooms" },
  { name: "cateringRequired", label: "Catering" },
  { name: "accommodationRequired", label: "Accommodation" },
  { name: "avEquipmentRequired", label: "AV equipment" },
] as const;

// First step of the venue-RFP wizard: collects the event's venue
// requirements (type, dates, budget, facilities, etc.) via a validated form,
// then generates the RFP document text and advances to the candidates step.
export function RequirementsStep() {
  const { state, dispatch } = useWizard();

  const form = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: state.requirements ?? {
      eventType: state.seedRequirements.eventType ?? "",
      estimatedAttendance: state.seedRequirements.estimatedAttendance ?? 0,
      startDate: state.seedRequirements.startDate ?? "",
      endDate: state.seedRequirements.endDate ?? "",
      preferredLocation: state.seedRequirements.preferredLocation ?? "",
      budgetMin: state.seedRequirements.budgetMin ?? 0,
      budgetMax: state.seedRequirements.budgetMax ?? 0,
      venueTypes: state.seedRequirements.venueTypes ?? [],
      breakoutRoomsNeeded: state.seedRequirements.breakoutRoomsNeeded ?? false,
      breakoutRoomCount: state.seedRequirements.breakoutRoomCount ?? 2,
      cateringRequired: state.seedRequirements.cateringRequired ?? false,
      accommodationRequired:
        state.seedRequirements.accommodationRequired ?? false,
      avEquipmentRequired: state.seedRequirements.avEquipmentRequired ?? false,
      accessibilityRequirements:
        state.seedRequirements.accessibilityRequirements ?? "",
      additionalNotes: state.seedRequirements.additionalNotes ?? "",
    },
  });

  const breakoutRoomsNeeded = form.watch("breakoutRoomsNeeded");
  const venueTypes = form.watch("venueTypes");

  function onSubmit(values: FormValues) {
    const requirements = values as VenueRequirements;
    dispatch({ type: "SET_REQUIREMENTS", requirements });
    dispatch({ type: "SET_RFP", document: generateRfpDocument(requirements) });
    dispatch({ type: "SET_STEP", step: "candidates" });
  }

  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-6"
      >
        <div className="grid grid-cols-2 gap-4">
          <FormField
            name="eventType"
            label="Event type"
            type="select"
            required
            options={EVENT_TYPE_OPTIONS}
          />
          <FormField
            name="estimatedAttendance"
            label="Expected attendance"
            type="number"
            required
            placeholder="150"
          />
          <FormField name="startDate" label="Start date" type="date" required />
          <FormField name="endDate" label="End date" type="date" required />
          <div className="col-span-2">
            <FormField
              name="preferredLocation"
              label="Preferred location / city"
              required
              placeholder="e.g. London, UK"
            />
          </div>
          <FormField
            name="budgetMin"
            label="Budget min (£)"
            type="number"
            placeholder="5000"
          />
          <FormField
            name="budgetMax"
            label="Budget max (£)"
            type="number"
            placeholder="15000"
          />
        </div>

        {/* Venue types — multi-checkbox; no FormField equivalent */}
        <FormControlSet className="flex flex-col gap-3">
          <FormControlLegend>Preferred venue types *</FormControlLegend>
          <div className="grid grid-cols-3 gap-2">
            {ALL_VENUE_TYPES.map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2 p-2.5 rounded-md border border-border bg-surface hover:bg-surface-subtle cursor-pointer text-sm text-foreground"
              >
                <CheckboxControl
                  checked={venueTypes.includes(key)}
                  onCheckedChange={(checked) => {
                    const next = checked
                      ? [...venueTypes, key]
                      : venueTypes.filter((v) => v !== key);
                    form.setValue("venueTypes", next, { shouldValidate: true });
                  }}
                />
                {label}
              </label>
            ))}
          </div>
          {form.formState.errors.venueTypes && (
            <p className="text-xs text-danger">
              {form.formState.errors.venueTypes.message}
            </p>
          )}
        </FormControlSet>

        {/* Facilities — boolean checkboxes; no FormField equivalent */}
        <FormControlSet className="flex flex-col gap-3">
          <FormControlLegend>Facilities required</FormControlLegend>
          <div className="grid grid-cols-2 gap-2">
            {FACILITY_FIELDS.map(({ name, label }) => (
              <label
                key={name}
                className="flex items-center gap-2 p-2.5 rounded-md border border-border bg-surface cursor-pointer text-sm text-foreground"
              >
                <CheckboxControl
                  checked={form.watch(name)}
                  onCheckedChange={(val) => form.setValue(name, !!val)}
                />
                {label}
              </label>
            ))}
          </div>

          {breakoutRoomsNeeded && (
            <div className="flex items-center gap-3 pl-1">
              <FormControlLabel
                htmlFor="breakoutRoomCount"
                className="text-sm whitespace-nowrap"
              >
                Number of breakout rooms
              </FormControlLabel>
              <TextInput
                id="breakoutRoomCount"
                type="number"
                min={1}
                className="w-20"
                {...form.register("breakoutRoomCount")}
              />
            </div>
          )}
        </FormControlSet>

        <FormField
          name="accessibilityRequirements"
          label="Accessibility & special requirements"
          type="textarea"
          placeholder="Wheelchair access, hearing loops, dietary requirements, etc."
        />

        <FormField
          name="additionalNotes"
          label="Additional notes"
          type="textarea"
          placeholder="Anything else venues should know about this event…"
        />

        <div className="flex justify-end pt-2">
          <ActionButton
            type="submit"
            icon={<Icon name="ArrowRight" size={14} />}
            isRightIconVisible
          >
            Save requirements
          </ActionButton>
        </div>
      </form>
    </FormProvider>
  );
}
