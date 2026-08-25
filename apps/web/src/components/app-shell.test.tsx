import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from './app-shell';
import { AppSplash } from './app-splash';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

const logout = vi.fn().mockResolvedValue(undefined);

vi.mock('../features/auth/auth-hooks', () => ({
  useCurrentUser: () => ({
    data: { user: { displayName: 'Preeti', email: 'preeti@example.test' } },
  }),
  useLogout: () => ({ isPending: false, mutateAsync: logout }),
}));

describe('application navigation and splash', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    logout.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the branded splash once and then renders the application', () => {
    vi.useFakeTimers();
    render(
      <AppSplash>
        <p>Application ready</p>
      </AppSplash>,
    );

    expect(screen.getByRole('status', { name: 'LeadSphere is starting' })).toBeInTheDocument();
    void act(() => vi.advanceTimersByTime(1100));
    expect(screen.getByText('Application ready')).toBeInTheDocument();
    expect(sessionStorage.getItem('leadsphere:splash-seen')).toBe('true');
  });

  it('provides primary routes and an accessible mobile menu', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppShell>
            <p>Dashboard content</p>
          </AppShell>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getAllByRole('link', { name: 'Find Leads' })).not.toHaveLength(0);
    expect(screen.getAllByRole('link', { name: 'Saved Leads' })).not.toHaveLength(0);
    const toggle = screen.getByRole('button', { name: 'Toggle navigation' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Dashboard content')).toBeInTheDocument();
  });

  it('ends an authenticated session after 25 minutes without activity', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-12T10:25:01.000Z'));
    localStorage.setItem(
      'leadsphere:last-activity-at',
      String(new Date('2026-08-12T10:00:00.000Z').getTime()),
    );
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppShell>
            <p>Dashboard content</p>
          </AppShell>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await act(async () => Promise.resolve());
    expect(logout).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('leadsphere:last-activity-at')).toBeNull();
  });
});
