import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  PhoneActionDropdown,
  formatTelNumber,
  formatWhatsAppUrl,
  getWhatsAppDemoMessage,
} from './phone-action-dropdown';
import { ToastProvider, toast } from '../../components/ui/toast';

describe('Phone number formatting utilities', () => {
  it('formatTelNumber keeps leading plus and strips non-digits', () => {
    expect(formatTelNumber('+91 90789 40221')).toBe('+919078940221');
    expect(formatTelNumber('+1 (555) 234-5678')).toBe('+15552345678');
    expect(formatTelNumber('0674-2301234')).toBe('06742301234');
    expect(formatTelNumber('9876543210')).toBe('9876543210');
  });

  it('getWhatsAppDemoMessage creates a personalized message with business name', () => {
    const msg = getWhatsAppDemoMessage('Blue Lagoon Dhaba');
    expect(msg).toBe(
      'Hi Blue Lagoon Dhaba, I found your business on LeadSphere and would like to connect regarding your services.',
    );
  });

  it('getWhatsAppDemoMessage creates a generic message when business name is omitted', () => {
    const msg = getWhatsAppDemoMessage();
    expect(msg).toBe(
      'Hi, I found your business on LeadSphere and would like to connect regarding your services.',
    );
  });

  it('formatWhatsAppUrl generates correct wa.me link with digits and encoded message', () => {
    const url = formatWhatsAppUrl('+91 90789 40221', 'Uptown Vibes');
    expect(url).toContain('https://wa.me/919078940221?text=');
    expect(url).toContain(
      encodeURIComponent('Hi Uptown Vibes, I found your business on LeadSphere'),
    );
  });

  it('formatWhatsAppUrl prepends country code 91 for 10-digit numbers', () => {
    const url = formatWhatsAppUrl('9876543210', 'Test Cafe');
    expect(url).toContain('https://wa.me/919876543210?text=');
  });

  it('formatWhatsAppUrl removes leading 0 for 11-digit numbers and prepends 91', () => {
    const url = formatWhatsAppUrl('09876543210', 'Test Cafe');
    expect(url).toContain('https://wa.me/919876543210?text=');
  });
});

describe('PhoneActionDropdown Component', () => {
  let writeTextMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    toast.clear();
    writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });
  });

  afterEach(() => {
    cleanup();
    toast.clear();
    vi.clearAllMocks();
  });

  it('renders disabled state when phone is not provided', () => {
    render(
      <ToastProvider>
        <PhoneActionDropdown phone={null} businessName="Empty Phone Co" />
      </ToastProvider>,
    );

    const button = screen.getByRole('button', { name: /no phone available/i });
    expect(button).toBeDisabled();
  });

  it('renders enabled dropdown button when phone is present and toggles menu', () => {
    render(
      <ToastProvider>
        <PhoneActionDropdown phone="+91 9876543210" businessName="Oditech Global" />
      </ToastProvider>,
    );

    const trigger = screen.getByRole('button', { name: /phone options/i });
    expect(trigger).toBeInTheDocument();
    expect(trigger).not.toBeDisabled();

    // Menu should initially not be in document
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    // Click to open
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    // Options should be visible
    expect(screen.getByRole('menuitem', { name: /copy phone/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /call/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /whatsapp/i })).toBeInTheDocument();

    // Click to close
    fireEvent.click(trigger);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('triggers copy to clipboard and toast when clicking Copy Phone option', async () => {
    render(
      <ToastProvider>
        <PhoneActionDropdown phone="+91 9876543210" businessName="Oditech Global" />
      </ToastProvider>,
    );

    const trigger = screen.getByRole('button', { name: /phone options/i });
    fireEvent.click(trigger);

    const copyOption = screen.getByRole('menuitem', { name: /copy phone/i });
    fireEvent.click(copyOption);

    expect(writeTextMock).toHaveBeenCalledWith('+91 9876543210');
    expect(await screen.findByText('Phone Number Copied')).toBeInTheDocument();
    expect(screen.getByText('Copied "+91 9876543210" to clipboard.')).toBeInTheDocument();

    // Menu should be closed
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('renders Call option with tel: href that invokes dialer', () => {
    render(
      <ToastProvider>
        <PhoneActionDropdown phone="+91 98765 43210" businessName="Oditech Global" />
      </ToastProvider>,
    );

    const trigger = screen.getByRole('button', { name: /phone options/i });
    fireEvent.click(trigger);

    const callLink = screen.getByRole('menuitem', { name: /call/i });
    expect(callLink).toHaveAttribute('href', 'tel:+919876543210');

    callLink.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(callLink);
    expect(screen.getByText('Opening Phone Dialer')).toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('renders WhatsApp option with wa.me href and demo message', () => {
    render(
      <ToastProvider>
        <PhoneActionDropdown phone="+91 98765 43210" businessName="Oditech Global" />
      </ToastProvider>,
    );

    const trigger = screen.getByRole('button', { name: /phone options/i });
    fireEvent.click(trigger);

    const whatsappLink = screen.getByRole('menuitem', { name: /whatsapp/i });
    const href = whatsappLink.getAttribute('href') ?? '';
    expect(href).toContain('https://wa.me/919876543210');
    expect(href).toContain('Oditech%20Global');
    expect(whatsappLink).toHaveAttribute('target', '_blank');

    whatsappLink.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(whatsappLink);
    expect(screen.getByText('Opening WhatsApp')).toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes menu on Escape key press', () => {
    render(
      <ToastProvider>
        <PhoneActionDropdown phone="+91 98765 43210" businessName="Oditech Global" />
      </ToastProvider>,
    );

    const trigger = screen.getByRole('button', { name: /phone options/i });
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes menu when clicking outside', () => {
    render(
      <ToastProvider>
        <div>
          <span data-testid="outside">Outside Area</span>
          <PhoneActionDropdown phone="+91 98765 43210" businessName="Oditech Global" />
        </div>
      </ToastProvider>,
    );

    const trigger = screen.getByRole('button', { name: /phone options/i });
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTestId('outside'));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
