import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ResolutionEngine, type OpenItem } from './open-items-panel';
import { RESOLUTION_CONTROL_REGISTRY } from './resolution-field-registry';
import {
  buildMissingFieldResolutionSchema,
  coerceResolutionValue,
} from './resolution-schema';

const items: OpenItem[] = [
  {
    kind: 'missing-field',
    id: 'mf1',
    label: 'Expected attendance?',
    severity: 'HIGH',
    fieldPath: 'event.attendance',
  },
  {
    kind: 'issue',
    id: 'iss1',
    label: 'Why does AV depend on Venue?',
    severity: 'MEDIUM',
    status: 'OPEN',
    source: 'AI_INFERRED',
    readinessWeight: 5,
    answerSchemaJson: JSON.stringify({
      version: 1,
      field: {
        key: 'value',
        label: 'Why does AV depend on Venue?',
        valueType: 'STRING',
        control: 'TEXTAREA',
        required: true,
        placeholder: 'Explain the dependency',
        options: null,
        constraints: { minLength: 5 },
      },
    }),
  },
];

describe('ResolutionEngine', () => {
  it.each([
    ['eventIdentity.timezone', 'TEXT_INPUT'],
    ['accessibilityAndInclusion.hasPrayerRoom', 'RADIO_GROUP'],
    ['accommodation.roomsRequired', 'RADIO_GROUP'],
    ['transportAndLogistics.requiresAirportTransfers', 'RADIO_GROUP'],
    ['transportAndLogistics.requiresShuttleService', 'RADIO_GROUP'],
    ['transportAndLogistics.requiresParking', 'RADIO_GROUP'],
    ['sustainability.hasSustainabilityPolicy', 'TEXTAREA'],
    ['registration.hasWaitlist', 'RADIO_GROUP'],
    ['registration.requiresApproval', 'RADIO_GROUP'],
    ['accessibilityAndInclusion.hasQuietRoom', 'RADIO_GROUP'],
    ['registration.openingDate', 'DATE_PICKER'],
    ['registration.closingDate', 'DATE_PICKER'],
    ['complianceAndGovernance.requiresInsurance', 'TEXTAREA'],
    ['complianceAndGovernance.requiresHealthAndSafety', 'TEXTAREA'],
    ['accessibilityAndInclusion.hasSignLanguage', 'RADIO_GROUP'],
    ['complianceAndGovernance.requiresLicensing', 'TEXTAREA'],
  ])('maps snapshot field %s to %s', (fieldPath, control) => {
    expect(
      buildMissingFieldResolutionSchema(fieldPath, 'Dashboard question').field.control,
    ).toBe(control);
  });

  it('builds controls for the actual dashboard missing-field paths', () => {
    expect(
      buildMissingFieldResolutionSchema(
        'registration.hasWaitlist',
        'Will there be a waitlist for registration?',
      ).field,
    ).toMatchObject({
      valueType: 'BOOLEAN',
      control: 'RADIO_GROUP',
      options: [
        { label: 'Yes', value: true },
        { label: 'No', value: false },
      ],
    });
    expect(
      buildMissingFieldResolutionSchema(
        'registration.openingDate',
        'What is the opening date for registration?',
      ).field,
    ).toMatchObject({
      valueType: 'DATE',
      control: 'DATE_PICKER',
    });
    expect(
      buildMissingFieldResolutionSchema(
        'complianceAndGovernance.requiresInsurance',
        'What insurance coverage is required?',
      ).field,
    ).toMatchObject({
      valueType: 'STRING',
      control: 'TEXTAREA',
    });
    expect(
      buildMissingFieldResolutionSchema(
        'eventIdentity.timezone',
        'Please confirm the timezone for the event.',
      ).field,
    ).toMatchObject({
      valueType: 'STRING',
      control: 'TEXT_INPUT',
    });
  });

  it('renders each open item with its label', () => {
    render(
      <ResolutionEngine
        items={items}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    expect(screen.getByText('Expected attendance?')).toBeInTheDocument();
    expect(screen.getByText('Why does AV depend on Venue?')).toBeInTheDocument();
  });

  it('resolves a missing field with the typed value', async () => {
    const onResolveField = vi.fn();
    render(
      <ResolutionEngine
        items={items}
        saving={false}
        onResolveField={onResolveField}
        onResolveIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    // two-step flow: open the resolve form first
    const resolveButtons = screen.getAllByRole('button', { name: /^resolve$/i });
    fireEvent.click(resolveButtons[0]);
    fireEvent.change(screen.getByTestId('value'), {
      target: { value: '250' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'resolve-mf1' }));
    await waitFor(() => {
      expect(onResolveField).toHaveBeenCalledWith({
        fieldPath: 'event.attendance',
        resolvedValue: '250',
      });
    });
  });

  it('renders a boolean snapshot field as Yes/No and submits its value', async () => {
    const onResolveField = vi.fn();
    render(
      <ResolutionEngine
        items={[
          {
            kind: 'missing-field',
            id: 'waitlist',
            label: 'Will there be a waitlist for registration?',
            severity: 'LOW',
            fieldPath: 'registration.hasWaitlist',
          },
        ]}
        saving={false}
        onResolveField={onResolveField}
        onResolveIssue={() => {}}
        onAddService={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /^resolve$/i }));
    fireEvent.click(screen.getByLabelText('Yes'));
    fireEvent.click(screen.getByRole('button', { name: 'resolve-waitlist' }));

    await waitFor(() => {
      expect(onResolveField).toHaveBeenCalledWith({
        fieldPath: 'registration.hasWaitlist',
        resolvedValue: 'true',
      });
    });
  });

  it('resolves an issue with the typed answer', async () => {
    const onResolveIssue = vi.fn();
    render(
      <ResolutionEngine
        items={items}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={onResolveIssue}
        onAddService={() => {}}
      />,
    );
    // open the resolve form for the second item
    const resolveButtons = screen.getAllByRole('button', { name: /^resolve$/i });
    fireEvent.click(resolveButtons[1]);
    fireEvent.change(screen.getByTestId('value'), {
      target: { value: 'Power + rigging' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'resolve-iss1' }));
    await waitFor(() => {
      expect(onResolveIssue).toHaveBeenCalledWith({
        issueId: 'iss1',
        answer: { value: 'Power + rigging' },
      });
    });
  });

  it('renders and submits a boolean answer as a boolean value', async () => {
    const onResolveIssue = vi.fn();
    render(
      <ResolutionEngine
        items={[
          {
            kind: 'issue',
            id: 'sponsor-branding',
            label: 'Is sponsor branding required?',
            severity: 'LOW',
            answerSchemaJson: JSON.stringify({
              version: 1,
              field: {
                key: 'value',
                label: 'Is sponsor branding required?',
                valueType: 'BOOLEAN',
                control: 'RADIO_GROUP',
                required: true,
                placeholder: '',
                options: [
                  { value: true, label: 'Yes' },
                  { value: false, label: 'No' },
                ],
                constraints: {},
              },
            }),
          },
        ]}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={onResolveIssue}
        onAddService={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /^resolve$/i }));
    fireEvent.click(screen.getByLabelText('No'));
    fireEvent.click(screen.getByRole('button', { name: 'resolve-sponsor-branding' }));

    await waitFor(() => {
      expect(onResolveIssue).toHaveBeenCalledWith({
        issueId: 'sponsor-branding',
        answer: { value: false },
      });
    });
  });

  it('renders an empty-workstream gap with an Add service action', () => {
    const onAddService = vi.fn();
    render(
      <ResolutionEngine
        items={[
          {
            kind: 'empty-workstream',
            id: 'ws-budget',
            label: 'Workstream “Budget & Financial Control” has no scoped services',
            severity: 'LOW',
            workstreamId: 'budget-financial-control',
          },
        ]}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={() => {}}
        onAddService={onAddService}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add service' }));
    expect(onAddService).toHaveBeenCalledWith({
      workstreamId: 'budget-financial-control',
    });
  });

  it('shows an empty state when there are no items', () => {
    render(
      <ResolutionEngine
        items={[]}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    expect(screen.getByText('No items.')).toBeInTheDocument();
  });

  it('coerces numeric values by valueType and logs the answer', async () => {
    const onResolveIssue = vi.fn();
    render(
      <ResolutionEngine
        items={[
          {
            kind: 'issue',
            id: 'guest-tier',
            label: 'Choose the guest tier',
            severity: 'HIGH',
            status: 'OPEN',
            source: 'MANUAL',
            readinessWeight: 8,
            answerSchemaJson: JSON.stringify({
              version: 1,
              field: {
                key: 'value',
                label: 'Choose the guest tier',
                valueType: 'NUMBER',
                control: 'NUMBER_INPUT',
                required: true,
                placeholder: 'Choose a tier',
                options: [
                  { value: 100, label: '100 guests' },
                  { value: 250, label: '250 guests' },
                ],
                constraints: { min: 100, max: 250 },
              },
            }),
          },
        ]}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={onResolveIssue}
        onAddService={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /^resolve$/i }));
    fireEvent.change(screen.getByTestId('value'), { target: { value: '250' } });
    fireEvent.click(screen.getByRole('button', { name: 'resolve-guest-tier' }));

    await waitFor(() => {
      expect(onResolveIssue).toHaveBeenCalledWith({
        issueId: 'guest-tier',
        answer: { value: 250 },
      });
    });
    expect(await screen.findByText('Answer log')).toBeInTheDocument();
    expect(screen.getByText(/"value": 250/)).toBeInTheDocument();
    expect(screen.getAllByText('RESOLVED')).toHaveLength(2);
  });

  it('keeps SELECT rendering decoupled from numeric coercion', () => {
    expect(RESOLUTION_CONTROL_REGISTRY.SELECT).toBeDefined();
    expect(coerceResolutionValue('250', 'NUMBER')).toBe(250);
  });

  it('shows inline constraint errors and does not resolve', async () => {
    const onResolveIssue = vi.fn();
    render(
      <ResolutionEngine
        items={[items[1]]}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={onResolveIssue}
        onAddService={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /^resolve$/i }));
    fireEvent.change(screen.getByTestId('value'), {
      target: { value: 'AV' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'resolve-iss1' }));
    expect(await screen.findByText('Enter at least 5 characters.')).toBeInTheDocument();
    expect(onResolveIssue).not.toHaveBeenCalled();
  });

  it('renders an unknown control as a labelled fallback', () => {
    render(
      <ResolutionEngine
        items={[
          {
            kind: 'issue',
            id: 'unknown-control',
            label: 'Upload the signed brief',
            severity: 'MEDIUM',
            status: 'OPEN',
            answerSchemaJson: JSON.stringify({
              version: 1,
              field: {
                key: 'value',
                label: 'Signed brief',
                valueType: 'STRING',
                control: 'FILE_UPLOAD',
                required: true,
                placeholder: null,
                options: null,
                constraints: {},
              },
            }),
          },
        ]}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /^resolve$/i }));
    expect(screen.getByRole('group', { name: 'Signed brief' })).toHaveTextContent(
      'Unsupported input control: FILE_UPLOAD',
    );
  });

  it('filters persisted resolved items and calculates weighted readiness', () => {
    render(
      <ResolutionEngine
        items={[
          {
            ...items[1],
            id: 'resolved-issue',
            label: 'Resolved issue',
            status: 'RESOLVED',
            readinessWeight: 5,
            answerJson: JSON.stringify({ value: 'Venue confirmed' }),
            resolvedAt: '2026-06-06T04:00:00.000Z',
          },
          {
            ...items[1],
            id: 'open-issue',
            label: 'Open issue',
            status: 'OPEN',
            readinessWeight: 5,
          },
        ]}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    expect(screen.getByText('50%')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'RESOLVED' }));
    expect(screen.getByText('Resolved issue')).toBeInTheDocument();
    expect(screen.queryByText('Open issue')).not.toBeInTheDocument();
  });
});
