import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import {
  ServiceEditForm,
  UNASSIGNED_WORKSTREAM_VALUE,
  buildServiceEditFormSchema,
  toServiceEditValues,
  type ServiceEditValues,
} from './service-edit-form';

const base: ServiceEditValues = {
  status: 'IDENTIFIED',
  priority: 'MEDIUM',
  timing: 'PRE_EVENT',
  workstreamId: 'ws1',
  ownerRole: '',
};
const workstreams = [
  { id: 'ws1', label: 'Hospitality' },
  { id: 'ws2', label: 'Venue' },
];

describe('ServiceEditForm', () => {
  it('builds a dynamic schema from the available workstreams', () => {
    const schema = buildServiceEditFormSchema(workstreams);
    expect(schema.map((field) => field.name)).toEqual([
      'status',
      'priority',
      'timing',
      'workstreamId',
      'ownerRole',
    ]);
    expect(schema.find((field) => field.name === 'workstreamId')?.options).toContainEqual({
      value: 'ws2',
      label: 'Venue',
    });
  });

  it('renders schema fields and emits changed text fields on save', async () => {
    const onSave = vi.fn();
    render(
      <ServiceEditForm
        values={base}
        workstreams={workstreams}
        saving={false}
        onSave={onSave}
        onCancel={() => {}}
      />,
    );
    fireEvent.change(screen.getByLabelText('Owner role'), {
      target: { value: 'Ops Lead' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ ownerRole: 'Ops Lead' }),
      );
    });
  });

  it('maps the empty workstream option back to null', () => {
    expect(
      toServiceEditValues({
        ...base,
        workstreamId: UNASSIGNED_WORKSTREAM_VALUE,
      }),
    ).toEqual(expect.objectContaining({ workstreamId: null }));
  });

  it('calls onCancel without saving', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(
      <ServiceEditForm
        values={base}
        workstreams={workstreams}
        saving={false}
        onSave={onSave}
        onCancel={onCancel}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('disables save while saving', () => {
    render(
      <ServiceEditForm
        values={base}
        workstreams={workstreams}
        saving
        onSave={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled();
  });
});
