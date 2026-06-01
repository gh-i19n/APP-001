import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { OpenItemsPanel, type OpenItem } from './open-items-panel';

const items: OpenItem[] = [
  { kind: 'missing-field', id: 'mf1', label: 'Expected attendance?', severity: 'HIGH', fieldPath: 'event.attendance' },
  { kind: 'issue', id: 'iss1', label: 'Why does AV depend on Venue?', severity: 'MEDIUM' },
];

describe('OpenItemsPanel', () => {
  it('renders each open item with its label', () => {
    render(<OpenItemsPanel items={items} saving={false} onResolveField={() => {}} onResolveIssue={() => {}} onDismissIssue={() => {}} />);
    expect(screen.getByText('Expected attendance?')).toBeInTheDocument();
    expect(screen.getByText('Why does AV depend on Venue?')).toBeInTheDocument();
  });

  it('resolves a missing field with the typed value', () => {
    const onResolveField = vi.fn();
    render(<OpenItemsPanel items={items} saving={false} onResolveField={onResolveField} onResolveIssue={() => {}} onDismissIssue={() => {}} />);
    fireEvent.change(screen.getByLabelText('answer-mf1'), { target: { value: '250' } });
    fireEvent.click(screen.getByRole('button', { name: 'resolve-mf1' }));
    expect(onResolveField).toHaveBeenCalledWith({ fieldPath: 'event.attendance', resolvedValue: '250' });
  });

  it('resolves an issue with the typed answer', () => {
    const onResolveIssue = vi.fn();
    render(<OpenItemsPanel items={items} saving={false} onResolveField={() => {}} onResolveIssue={onResolveIssue} onDismissIssue={() => {}} />);
    fireEvent.change(screen.getByLabelText('answer-iss1'), { target: { value: 'Power + rigging' } });
    fireEvent.click(screen.getByRole('button', { name: 'resolve-iss1' }));
    expect(onResolveIssue).toHaveBeenCalledWith({ issueId: 'iss1', answer: { response: 'Power + rigging' } });
  });

  it('shows an empty state when there are no items', () => {
    render(<OpenItemsPanel items={[]} saving={false} onResolveField={() => {}} onResolveIssue={() => {}} onDismissIssue={() => {}} />);
    expect(screen.getByText(/no open items/i)).toBeInTheDocument();
  });
});
