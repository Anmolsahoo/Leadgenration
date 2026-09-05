import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  LeadDateFilter,
  toDayKey,
  toMonthKey,
} from './lead-date-filter';
import type { SavedLead } from '@leadsphere/contracts';

describe('Date utility functions in lead-date-filter', () => {
  it('toDayKey converts ISO date string to YYYY-MM-DD', () => {
    expect(toDayKey('2026-03-05T10:30:00.000Z')).toBe('2026-03-05');
    expect(toDayKey(null)).toBe('unknown');
    expect(toDayKey('')).toBe('unknown');
    expect(toDayKey('invalid-date')).toBe('unknown');
  });

  it('toMonthKey converts ISO date string to YYYY-MM', () => {
    expect(toMonthKey('2026-03-05T10:30:00.000Z')).toBe('2026-03');
    expect(toMonthKey(null)).toBe('unknown');
    expect(toMonthKey('')).toBe('unknown');
  });
});

describe('LeadDateFilter Component', () => {
  afterEach(() => {
    cleanup();
  });

  const mockLeads: SavedLead[] = [
    {
      id: 'lead-1',
      business: {
        id: 'p1',
        name: 'Apex Cafe',
        category: 'Cafe',
        type: 'Food',
        address: { city: 'Bhubaneswar' },
        leadScore: 85,
        searchDate: new Date().toISOString(),
      },
      status: 'NEW',
      stage: 'NEW',
      priority: 'HIGH',
      notes: [],
      tags: [],
      createdAt: new Date().toISOString(), // Today
    } as unknown as SavedLead,
    {
      id: 'lead-2',
      business: {
        id: 'p2',
        name: 'Zenith Tech',
        category: 'IT',
        type: 'Services',
        address: { city: 'Cuttack' },
        leadScore: 78,
      },
      status: 'CONTACTED',
      stage: 'CONTACTED',
      priority: 'MEDIUM',
      notes: [],
      tags: [],
      createdAt: new Date(Date.now() - 86400000).toISOString(), // Yesterday
    } as unknown as SavedLead,
    {
      id: 'lead-3',
      business: {
        id: 'p3',
        name: 'Prime Retail',
        category: 'Retail',
        type: 'Store',
        address: { city: 'Bhubaneswar' },
        leadScore: 90,
      },
      status: 'WON',
      stage: 'WON',
      priority: 'CRITICAL',
      notes: [],
      tags: [],
      createdAt: '2026-01-15T09:00:00.000Z', // Specific past date
    } as unknown as SavedLead,
  ];

  it('renders with "All Leads" when selectedFilter is "all"', () => {
    render(
      <LeadDateFilter
        selectedFilter="all"
        customDate=""
        customMonth=""
        onSelectFilter={vi.fn()}
        leads={mockLeads}
      />,
    );

    expect(screen.getByText('All Leads')).toBeDefined();
  });

  it('opens popover calendar on trigger button click and shows quick presets with counts', () => {
    render(
      <LeadDateFilter
        selectedFilter="all"
        customDate=""
        customMonth=""
        onSelectFilter={vi.fn()}
        leads={mockLeads}
      />,
    );

    const triggerButton = screen.getByRole('button', { name: /all leads/i });
    fireEvent.click(triggerButton);

    expect(screen.getByText('Filter Saved Leads by Date')).toBeDefined();
    expect(screen.getByText('Quick Presets')).toBeDefined();
    expect(screen.getAllByText('Today').length).toBeGreaterThan(0);
    expect(screen.getByText('Yesterday')).toBeDefined();
    expect(screen.getByText('This Week')).toBeDefined();
    expect(screen.getByText('This Month')).toBeDefined();
  });

  it('calls onSelectFilter when Today preset is clicked', () => {
    const handleSelect = vi.fn();
    render(
      <LeadDateFilter
        selectedFilter="all"
        customDate=""
        customMonth=""
        onSelectFilter={handleSelect}
        leads={mockLeads}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /all leads/i }));
    const todayElements = screen.getAllByText('Today');
    const todayPresetButton = todayElements[0]!.closest('button')!;
    fireEvent.click(todayPresetButton);

    expect(handleSelect).toHaveBeenCalledWith('today');
  });

  it('navigates months and selects custom month when month name is clicked', () => {
    const handleSelect = vi.fn();
    render(
      <LeadDateFilter
        selectedFilter="all"
        customDate=""
        customMonth=""
        onSelectFilter={handleSelect}
        leads={mockLeads}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /all leads/i }));

    const prevMonthBtn = screen.getByTitle('Previous month');
    fireEvent.click(prevMonthBtn);

    const monthHeaderBtn = screen.getByTitle(/click to view all leads saved in this month/i);
    fireEvent.click(monthHeaderBtn);

    expect(handleSelect).toHaveBeenCalledWith('custom_month', expect.stringMatching(/^\d{4}-\d{2}$/));
  });

  it('resets date filter when Reset button is clicked inside popover', () => {
    const handleSelect = vi.fn();
    render(
      <LeadDateFilter
        selectedFilter="today"
        customDate=""
        customMonth=""
        onSelectFilter={handleSelect}
        leads={mockLeads}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /today/i }));
    const resetButton = screen.getByRole('button', { name: /reset/i });
    fireEvent.click(resetButton);

    expect(handleSelect).toHaveBeenCalledWith('all');
  });
});
