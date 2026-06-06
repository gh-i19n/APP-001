import type {
  PlanningIssueAnswerControl,
  PlanningIssueAnswerValueType,
} from '../../types/corporate-planning';

export interface ResolutionOption {
  readonly label: string;
  readonly value: unknown;
}

export interface ResolutionConstraints {
  readonly min?: number;
  readonly max?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly pattern?: string;
}

export interface ResolutionFieldSchema {
  readonly key: string;
  readonly label: string;
  readonly valueType: PlanningIssueAnswerValueType;
  readonly control: PlanningIssueAnswerControl | string;
  readonly required: boolean;
  readonly placeholder: string | null;
  readonly options: readonly ResolutionOption[];
  readonly constraints: ResolutionConstraints;
}

export interface ResolutionAnswerSchema {
  readonly version: number;
  readonly field: ResolutionFieldSchema;
}

const BOOLEAN_OPTIONS: readonly ResolutionOption[] = [
  { label: 'Yes', value: true },
  { label: 'No', value: false },
];

const LONG_TEXT_MISSING_FIELDS = new Set([
  'complianceandgovernance.requireshealthandsafety',
  'complianceandgovernance.requiresinsurance',
  'complianceandgovernance.requireslicensing',
  'sustainability.hassustainabilitypolicy',
]);

export function parseResolutionSchema(
  answerSchemaJson?: string | null,
): ResolutionAnswerSchema | null {
  if (!answerSchemaJson) return null;
  try {
    const value = JSON.parse(answerSchemaJson) as Record<string, unknown>;
    const field = value.field as Record<string, unknown> | undefined;
    if (
      typeof value.version !== 'number' ||
      !field ||
      typeof field.key !== 'string' ||
      typeof field.label !== 'string' ||
      typeof field.valueType !== 'string' ||
      typeof field.control !== 'string'
    ) {
      return null;
    }
    return {
      version: value.version,
      field: {
        key: field.key,
        label: field.label,
        valueType: field.valueType as PlanningIssueAnswerValueType,
        control: field.control,
        required: field.required === true,
        placeholder: typeof field.placeholder === 'string' ? field.placeholder : null,
        options: Array.isArray(field.options)
          ? field.options.filter(isResolutionOption)
          : [],
        constraints: isRecord(field.constraints)
          ? field.constraints as ResolutionConstraints
          : {},
      },
    };
  } catch {
    return null;
  }
}

export function buildMissingFieldResolutionSchema(
  fieldPath: string,
  question: string,
): ResolutionAnswerSchema {
  const path = fieldPath.toLowerCase();
  const leaf = path.split('.').at(-1) ?? path;
  const common = {
    key: 'value',
    label: question,
    required: true,
    constraints: {},
  } as const;

  if (LONG_TEXT_MISSING_FIELDS.has(path)) {
    return {
      version: 1,
      field: {
        ...common,
        valueType: 'STRING',
        control: 'TEXTAREA',
        placeholder: 'Enter requirements and details',
        options: [],
      },
    };
  }

  if (leaf.includes('date')) {
    return {
      version: 1,
      field: {
        ...common,
        valueType: 'DATE',
        control: 'DATE_PICKER',
        placeholder: 'Select date',
        options: [],
      },
    };
  }

  if (
    leaf.startsWith('has') ||
    leaf.startsWith('is') ||
    leaf.startsWith('requires') ||
    leaf.endsWith('required')
  ) {
    return {
      version: 1,
      field: {
        ...common,
        valueType: 'BOOLEAN',
        control: 'RADIO_GROUP',
        placeholder: null,
        options: BOOLEAN_OPTIONS,
      },
    };
  }

  if (
    leaf.includes('count') ||
    leaf.includes('attendance') ||
    leaf.includes('attendee') ||
    leaf.includes('capacity') ||
    leaf.includes('quantity') ||
    leaf.includes('number')
  ) {
    return {
      version: 1,
      field: {
        ...common,
        valueType: 'NUMBER',
        control: 'NUMBER_INPUT',
        placeholder: 'Enter a number',
        options: [],
        constraints: { min: 0 },
      },
    };
  }

  return {
    version: 1,
    field: {
      ...common,
      valueType: 'STRING',
      control: 'TEXT_INPUT',
      placeholder: leaf.includes('timezone') ? 'Enter timezone, e.g. Europe/London' : 'Enter answer',
      options: [],
    },
  };
}

export function coerceResolutionValue(
  rawValue: unknown,
  valueType: PlanningIssueAnswerValueType,
): unknown {
  if (valueType === 'BOOLEAN') {
    if (rawValue === true || rawValue === 'true') return true;
    if (rawValue === false || rawValue === 'false') return false;
    throw new Error('Select Yes or No.');
  }
  if (valueType === 'NUMBER' || valueType === 'INTEGER' || valueType === 'MONEY') {
    const value = Number(rawValue);
    if (!Number.isFinite(value)) throw new Error('Enter a valid number.');
    if (valueType === 'INTEGER' && !Number.isInteger(value)) {
      throw new Error('Enter a whole number.');
    }
    return value;
  }
  if (valueType === 'DATE') {
    const value = new Date(String(rawValue));
    if (Number.isNaN(value.getTime())) throw new Error('Enter a valid date.');
    return value.toISOString();
  }
  return String(rawValue);
}

export function validateResolutionValue(
  rawValue: unknown,
  field: ResolutionFieldSchema,
): string | null {
  const empty =
    rawValue == null ||
    rawValue === '' ||
    (Array.isArray(rawValue) && rawValue.length === 0);
  if (field.required && empty) return 'This field is required.';
  if (empty) return null;

  let value: unknown;
  try {
    value = coerceResolutionValue(rawValue, field.valueType);
  } catch (error) {
    return error instanceof Error ? error.message : 'Enter a valid value.';
  }

  const minimum = field.constraints.min ?? field.constraints.minimum;
  const maximum = field.constraints.max ?? field.constraints.maximum;
  if (typeof value === 'number') {
    if (minimum !== undefined && value < minimum) {
      return `Value must be at least ${minimum}.`;
    }
    if (maximum !== undefined && value > maximum) {
      return `Value must be at most ${maximum}.`;
    }
  }

  const text = typeof value === 'string' ? value : null;
  if (text !== null) {
    if (
      field.constraints.minLength !== undefined &&
      text.length < field.constraints.minLength
    ) {
      return `Enter at least ${field.constraints.minLength} characters.`;
    }
    if (
      field.constraints.maxLength !== undefined &&
      text.length > field.constraints.maxLength
    ) {
      return `Enter no more than ${field.constraints.maxLength} characters.`;
    }
    if (field.constraints.pattern) {
      try {
        if (!new RegExp(field.constraints.pattern).test(text)) {
          return 'Enter a value in the required format.';
        }
      } catch {
        return 'This field has an invalid validation pattern.';
      }
    }
  }
  return null;
}

export function answerValue(answerJson: string | null | undefined, key: string): unknown {
  if (!answerJson) return '';
  try {
    const answer = JSON.parse(answerJson) as Record<string, unknown>;
    return answer[key] ?? '';
  } catch {
    return '';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isResolutionOption(value: unknown): value is ResolutionOption {
  return isRecord(value) && typeof value.label === 'string' && 'value' in value;
}
