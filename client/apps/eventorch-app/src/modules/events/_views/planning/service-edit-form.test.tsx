import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { ServiceEditForm, type ServiceEditValues } from './service-edit-form';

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
  it('renders the current values and emits changed fields on save', () => {
    const onSave = vi.fn();
    render(
      <ServiceEditForm values={base} workstreams={workstreams} saving={false} onSave={onSave} onCancel={() => {}} />,
    );
    fireEvent.change(screen.getByLabelText('Owner role'), { target: { value: 'Ops Lead' } });
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'SCOPED' } });
    fireEvent.change(screen.getByLabelText('Workstream'), { target: { value: 'ws2' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ ownerRole: 'Ops Lead', status: 'SCOPED', workstreamId: 'ws2' }),
    );
  });

  it('maps the empty workstream option back to null', () => {
    const onSave = vi.fn();
    render(
      <ServiceEditForm values={base} workstreams={workstreams} saving={false} onSave={onSave} onCancel={() => {}} />,
    );
    fireEvent.change(screen.getByLabelText('Workstream'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ workstreamId: null }));
  });

  it('calls onCancel without saving', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(
      <ServiceEditForm values={base} workstreams={workstreams} saving={false} onSave={onSave} onCancel={onCancel} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('disables save while saving', () => {
    render(
      <ServiceEditForm values={base} workstreams={workstreams} saving onSave={() => {}} onCancel={() => {}} />,
    );
    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled();
  });
});
