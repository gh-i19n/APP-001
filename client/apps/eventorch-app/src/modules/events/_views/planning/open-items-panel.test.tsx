import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import {
  OpenItemsPanel,
  buildOpenItemFormSchema,
  type OpenItem,
} from './open-items-panel';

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
  },
];

describe('OpenItemsPanel', () => {
  it('builds a dynamic answer field schema per item', () => {
    expect(buildOpenItemFormSchema(items[0])).toEqual([
      {
        name: 'response_mf1',
        label: 'Answer for Expected attendance?',
        type: 'number',
        placeholder: 'Enter expected number',
      },
    ]);
  });

  it('renders each open item with its label', () => {
    render(
      <OpenItemsPanel
        items={items}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={() => {}}
        onDismissIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    expect(screen.getByText('Expected attendance?')).toBeInTheDocument();
    expect(screen.getByText('Why does AV depend on Venue?')).toBeInTheDocument();
  });

  it('resolves a missing field with the typed value', async () => {
    const onResolveField = vi.fn();
    render(
      <OpenItemsPanel
        items={items}
        saving={false}
        onResolveField={onResolveField}
        onResolveIssue={() => {}}
        onDismissIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    // two-step flow: open the resolve form first
    const resolveButtons = screen.getAllByRole('button', { name: /^resolve$/i });
    fireEvent.click(resolveButtons[0]);
    fireEvent.change(screen.getByLabelText('Answer for Expected attendance?'), {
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

  it('resolves an issue with the typed answer', async () => {
    const onResolveIssue = vi.fn();
    render(
      <OpenItemsPanel
        items={items}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={onResolveIssue}
        onDismissIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    // open the resolve form for the second item
    const resolveButtons = screen.getAllByRole('button', { name: /^resolve$/i });
    fireEvent.click(resolveButtons[1]);
    fireEvent.change(screen.getByLabelText('Answer for Why does AV depend on Venue?'), {
      target: { value: 'Power + rigging' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'resolve-iss1' }));
    await waitFor(() => {
      expect(onResolveIssue).toHaveBeenCalledWith({
        issueId: 'iss1',
        answer: { response: 'Power + rigging' },
      });
    });
  });

  it('renders an empty-workstream gap with an Add service action', () => {
    const onAddService = vi.fn();
    render(
      <OpenItemsPanel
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
        onDismissIssue={() => {}}
        onAddService={onAddService}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'add-service-ws-budget' }));
    expect(onAddService).toHaveBeenCalledWith({
      workstreamId: 'budget-financial-control',
    });
  });

  it('shows an empty state when there are no items', () => {
    render(
      <OpenItemsPanel
        items={[]}
        saving={false}
        onResolveField={() => {}}
        onResolveIssue={() => {}}
        onDismissIssue={() => {}}
        onAddService={() => {}}
      />,
    );
    expect(screen.getByText(/no open items/i)).toBeInTheDocument();
  });
});
