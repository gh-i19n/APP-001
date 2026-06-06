'use client';

import { Label } from '@eventorch/ui/components/label';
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

const textInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    label={field.label}
    type="text"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
  />
);

const textarea = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    label={field.label}
    type="textarea"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
  />
);

const numberInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    label={field.label}
    type="number"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
  />
);

const dateInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    label={field.label}
    type="date"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
  />
);

const emailInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    label={field.label}
    type="email"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
  />
);

const phoneInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    label={field.label}
    type="tel"
    placeholder={field.placeholder ?? undefined}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
  />
);

const selectInput = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <FormField
    name={field.key}
    label={field.label}
    type="select"
    placeholder={field.placeholder ?? undefined}
    options={optionStrings(field)}
    required={field.required}
    disabled={disabled}
    readOnly={disabled}
  />
);

const radioGroup = ({ field, disabled }: ResolutionFieldRendererProps) => (
  <RadioGroupField
    name={field.key}
    label={field.label}
    options={optionStrings(field)}
    required={field.required}
    disabled={disabled}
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
      <Label>{field.label}</Label>
      <p className="m-0 rounded-md border border-rule bg-paper-2 px-3 py-2 text-sm text-ink-4">
        Unsupported input control: {field.control}
      </p>
    </div>
  );
}
