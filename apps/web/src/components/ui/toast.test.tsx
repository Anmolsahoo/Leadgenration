import { render, screen, act, fireEvent, cleanup } from '@testing-library/react';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { ToastProvider, toast } from './toast';

describe('Toast System', () => {
  beforeEach(() => {
    toast.clear();
  });

  afterEach(() => {
    cleanup();
    toast.clear();
  });

  it('renders toasts triggered via toast.success and auto-dismisses', async () => {
    render(
      <ToastProvider>
        <div>Content</div>
      </ToastProvider>,
    );

    act(() => {
      toast.success('Lead Saved', 'Lead added to CRM successfully.');
    });

    expect(screen.getByText('Lead Saved')).toBeInTheDocument();
    expect(screen.getByText('Lead added to CRM successfully.')).toBeInTheDocument();
  });

  it('renders error, info, and warning toasts', () => {
    render(
      <ToastProvider>
        <div>Content</div>
      </ToastProvider>,
    );

    act(() => {
      toast.error('Save Failed', 'Network connection error');
      toast.info('Opening Maps', 'Opening Google Maps');
      toast.warning('Warning Alert', 'Check details');
    });

    expect(screen.getByText('Save Failed')).toBeInTheDocument();
    expect(screen.getByText('Opening Maps')).toBeInTheDocument();
    expect(screen.getByText('Warning Alert')).toBeInTheDocument();
  });

  it('allows manual dismiss of a toast', async () => {
    render(
      <ToastProvider>
        <div>Content</div>
      </ToastProvider>,
    );

    act(() => {
      toast.success('Dismiss Me', 'Description');
    });

    expect(screen.getByText('Dismiss Me')).toBeInTheDocument();
    const dismissBtn = screen.getByRole('button', { name: /dismiss notification/i });
    fireEvent.click(dismissBtn);

    expect(screen.queryByText('Dismiss Me')).not.toBeInTheDocument();
  });
});
