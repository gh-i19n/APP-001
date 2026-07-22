import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { AddServiceForm } from '../add-service-form';

const workstreams = [
  { id: 'budget-financial-control', label: 'Budget & Financial Control' },
  { id: 'stakeholder-governance', label: 'Stakeholder Governance' },
];

describe('AddServiceForm', () => {
  it('emits the name, preselected workstream, and default priority on submit', async () => {
    const onSubmit = vi.fn();
    render(
      <AddServiceForm
        workstreams={workstreams}
        defaultWorkstreamId="budget-financial-control"
        saving={false}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    fireEvent.change(screen.getByRole('textbox', { name: /service name/i }), {
      target: { value: 'Budget tracking' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add service/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        serviceName: 'Budget tracking',
        workstreamId: 'budget-financial-control',
        priority: 'MEDIUM',
        category: 'OTHER',
        timing: 'PRE_EVENT',
        description: null,
        ownerRole: null,
      });
    });
  });

  it('does not submit when the name is blank', async () => {
    const onSubmit = vi.fn();
    render(
      <AddServiceForm
        workstreams={workstreams}
        defaultWorkstreamId="budget-financial-control"
        saving={false}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /add service/i }));
    await waitFor(() => {
      expect(screen.getByText('Service name is required.')).toBeInTheDocument();
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('calls onCancel without submitting', () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(
      <AddServiceForm
        workstreams={workstreams}
        defaultWorkstreamId={null}
        saving={false}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('disables the submit button while saving', () => {
    render(
      <AddServiceForm
        workstreams={workstreams}
        defaultWorkstreamId="budget-financial-control"
        saving
        onSubmit={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: /adding/i })).toBeDisabled();
  });
});
