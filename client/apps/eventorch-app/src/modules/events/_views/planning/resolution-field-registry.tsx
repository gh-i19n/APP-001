'use client';

import {
  FormField,
  RadioGroupField,
} from '@eventorch/ui/lib/inputs';
import type { ComponentType } from 'react';
import type { ResolutionFieldSchema } from './resolution-schema';

export interface ResolutionFieldRendererProps {
  readonly field: ResolutionFieldSchema;
  readonly disabled: boolean;
}

const optionStrings = (field: ResolutionFieldSchema) =>
  field.options.map((option) => ({
    label: option.label,
    value: String(option.value),
  }));

const COMPACT_INPUT = '[&_input]:!h-7 [&_input]:placeholder:text-xs [&_input]:py-0.5 [&_input]:text-xs';
const COMPACT_BUTTON = '[&_button]:!h-7 [&_button]:py-0.5 [&_button]:text-xs';

const textInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    type="text"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
    className={COMPACT_INPUT}
  />
);

const textarea = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    type="textarea"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
    className="[&_textarea]:text-xs [&_textarea]:min-h-14!"
  />
);

const numberInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    type="number"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
    className={COMPACT_INPUT}
  />
);

const dateInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    type="date"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
    className={COMPACT_BUTTON}
  />
);

const emailInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    type="email"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
    className={COMPACT_INPUT}
  />
);

const phoneInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    type="tel"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
    className={COMPACT_INPUT}
  />
);

const selectInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    type="select"
    placeholder={field.placeholder ?? undefined}
    options={optionStrings(field)}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
    className={COMPACT_BUTTON}
  />
);

const radioGroup = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <RadioGroupField
    name={field.key}
    options={optionStrings(field)}
    required={field.required}
    disabled={disabled}
    className="**:data-[slot=radio-group-item]:border-border-strong **:data-[slot=radio-group-item]:size-3.5 [&_label]:text-xs"
  />
);

export const RESOLUTION_CONTROL_REGISTRY: Readonly<
  Record<string, ComponentType<ResolutionFieldRendererProps>>
> = {
  RADIO_GROUP: radioGroup,
  SELECT: selectInput,
  TEXT_INPUT: textInput,
  TEXTAREA: textarea,
  NUMBER_INPUT: numberInput,
  CURRENCY_INPUT: numberInput,
  DATE_PICKER: dateInput,
  DATE_INPUT: dateInput,
  EMAIL_INPUT: emailInput,
  PHONE_INPUT: phoneInput,
  URL_INPUT: textInput,
};

export function ResolutionField({
  field,
  disabled,
}: ResolutionFieldRendererProps) {
  const Renderer = RESOLUTION_CONTROL_REGISTRY[field.control];
  if (Renderer) return <Renderer field={field} disabled={disabled} />;
  return (
    <div className="space-y-2" role="group" aria-label={field.label}>
      <p className="m-0 rounded-md border border-border bg-surface-subtle px-3 py-2 text-sm text-foreground-muted">
        Unsupported input control: {field.control}
      </p>
    </div>
  );
}
