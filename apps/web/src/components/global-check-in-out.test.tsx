import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalCheckInOut } from './global-check-in-out';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

vi.mock('../features/auth/auth-hooks', () => ({
  useCurrentUser: () => ({
    data: {
      user: {
        id: 'test-exec-id',
        displayName: 'Aarav Sharma',
        email: 'aarav@leadsphere.test',
        role: 'FIELD_EXECUTIVE',
      },
    },
  }),
}));

describe('GlobalCheckInOut Header Component', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('renders Check In button initially when no active session exists', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <GlobalCheckInOut />
      </QueryClientProvider>,
    );

    expect(screen.getByRole('button', { name: 'Check In' })).toBeInTheDocument();
  });

  it('allows user to open Check In dialog and confirm shift start', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <GlobalCheckInOut />
      </QueryClientProvider>,
    );

    // Click Check In button
    const checkInBtn = screen.getByRole('button', { name: 'Check In' });
    fireEvent.click(checkInBtn);

    // Check In dialog should appear
    expect(screen.getByText('Start Work Shift / Check In')).toBeInTheDocument();
    expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();

    // Confirm Check In
    const confirmBtn = screen.getByRole('button', { name: 'Confirm Check In' });
    fireEvent.click(confirmBtn);

    // State should now reflect checked in
    expect(screen.getByText('Checked In')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check Out' })).toBeInTheDocument();

    // Check localStorage
    const saved = localStorage.getItem('leadsphere:active-attendance:test-exec-id');
    expect(saved).not.toBeNull();
    const parsed = JSON.parse(saved!);
    expect(parsed.checkInTime).toBeDefined();
  });

  it('allows user to Check Out and records completed record in history', () => {
    // Seed an active session in localStorage
    const now = new Date(Date.now() - 3600000); // 1 hr ago
    localStorage.setItem(
      'leadsphere:active-attendance:test-exec-id',
      JSON.stringify({
        id: 'test_session_1',
        checkInTime: now.toISOString(),
        checkInNotes: 'Morning route',
      }),
    );

    render(
      <QueryClientProvider client={queryClient}>
        <GlobalCheckInOut />
      </QueryClientProvider>,
    );

    // Should show Checked In and Check Out button
    expect(screen.getByText('Checked In')).toBeInTheDocument();
    const checkOutBtn = screen.getByRole('button', { name: 'Check Out' });
    expect(checkOutBtn).toBeInTheDocument();

    // Click Check Out
    fireEvent.click(checkOutBtn);

    // Check Out modal should appear
    expect(screen.getByText('End Shift / Check Out')).toBeInTheDocument();

    // Enter summary note and confirm
    const noteInput = screen.getByPlaceholderText(/Completed client visits/i);
    fireEvent.change(noteInput, { target: { value: 'Visited 4 prospects' } });

    const confirmOutBtn = screen.getByRole('button', { name: 'Confirm & Check Out' });
    fireEvent.click(confirmOutBtn);

    // Active session should be cleared, returning to Check In button
    expect(screen.getByRole('button', { name: 'Check In' })).toBeInTheDocument();
    expect(localStorage.getItem('leadsphere:active-attendance:test-exec-id')).toBeNull();

    // History should have the record
    const history = JSON.parse(
      localStorage.getItem('leadsphere:attendance-history:test-exec-id')!,
    );
    expect(history).toHaveLength(1);
    expect(history[0].checkOutNotes).toBe('Visited 4 prospects');
    expect(history[0].durationMinutes).toBeGreaterThanOrEqual(59);
  });
});
