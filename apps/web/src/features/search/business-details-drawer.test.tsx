import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import type { BusinessResult } from '@leadsphere/contracts';
import { BusinessDetailsDrawer } from './business-details-drawer';
import { ToastProvider, toast } from '../../components/ui/toast';

const mockBusiness: BusinessResult = {
  id: 'biz-1',
  name: 'Oditech Global Tech Lab',
  category: 'Software & IT',
  type: 'Software Company',
  scale: 'Small',
  phone: '+91 9876543210',
  mobile: '+91 9123456780',
  email: 'info@oditechglobal.com',
  website: 'https://oditechglobal.com',
  address: {
    fullAddress: 'Plot 101, Info City, Patia, Bhubaneswar',
    locality: 'Patia',
    city: 'Bhubaneswar',
    district: 'Khordha',
    state: 'Odisha',
    country: 'India',
    pincode: '751024',
  },
  latitude: 20.2961,
  longitude: 85.8245,
  distanceMeters: 450,
  leadScore: 92,
  dataQuality: 98,
  source: 'Google Places',
  provider: 'GOOGLE',
  providerId: 'ChIJ123456',
  openingHours: null,
  notes: '',
  tags: [],
  searchLocation: 'Bhubaneswar',
  searchRadiusMeters: 5000,
  searchDate: '2026-09-04T10:00:00.000Z',
  crmStatus: 'NEW',
};

describe('BusinessDetailsDrawer Buttons & Toasts', () => {
  beforeEach(() => {
    toast.clear();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  afterEach(() => {
    cleanup();
    toast.clear();
    vi.clearAllMocks();
  });

  it('renders all action buttons properly', () => {
    render(
      <ToastProvider>
        <BusinessDetailsDrawer
          business={mockBusiness}
          enriching={false}
          onClose={vi.fn()}
          onEnrich={vi.fn()}
          onSave={vi.fn()}
          onAddNote={vi.fn()}
          onChangeStatus={vi.fn()}
        />
      </ToastProvider>,
    );

    expect(screen.getByRole('button', { name: /phone options/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy Email' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy Address' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /visit website/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view on google maps/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save lead/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /refresh details/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Note' })).toBeInTheDocument();
  });

  it('triggers toast on Copy Phone click within Phone Options dropdown', async () => {
    render(
      <ToastProvider>
        <BusinessDetailsDrawer
          business={mockBusiness}
          enriching={false}
          onClose={vi.fn()}
          onEnrich={vi.fn()}
          onSave={vi.fn()}
          onAddNote={vi.fn()}
          onChangeStatus={vi.fn()}
        />
      </ToastProvider>,
    );

    const phoneOptionsBtn = screen.getByRole('button', { name: /phone options/i });
    fireEvent.click(phoneOptionsBtn);

    const copyPhoneBtn = screen.getByRole('menuitem', { name: /copy phone/i });
    fireEvent.click(copyPhoneBtn);

    expect(await screen.findByText('Phone Number Copied')).toBeInTheDocument();
    expect(screen.getByText('Copied "+91 9876543210" to clipboard.')).toBeInTheDocument();
  });

  it('triggers toast on Copy Email click', async () => {
    render(
      <ToastProvider>
        <BusinessDetailsDrawer
          business={mockBusiness}
          enriching={false}
          onClose={vi.fn()}
          onEnrich={vi.fn()}
          onSave={vi.fn()}
          onAddNote={vi.fn()}
          onChangeStatus={vi.fn()}
        />
      </ToastProvider>,
    );

    const copyEmailBtn = screen.getByRole('button', { name: 'Copy Email' });
    fireEvent.click(copyEmailBtn);

    expect(await screen.findByText('Email Address Copied')).toBeInTheDocument();
    expect(screen.getByText('Copied "info@oditechglobal.com" to clipboard.')).toBeInTheDocument();
  });

  it('triggers toast on Copy Address click', async () => {
    render(
      <ToastProvider>
        <BusinessDetailsDrawer
          business={mockBusiness}
          enriching={false}
          onClose={vi.fn()}
          onEnrich={vi.fn()}
          onSave={vi.fn()}
          onAddNote={vi.fn()}
          onChangeStatus={vi.fn()}
        />
      </ToastProvider>,
    );

    const copyAddrBtn = screen.getByRole('button', { name: 'Copy Address' });
    fireEvent.click(copyAddrBtn);

    expect(await screen.findByText('Address Copied')).toBeInTheDocument();
  });

  it('calls onAddNote when clicking Add Note button or pressing Enter', () => {
    const handleAddNote = vi.fn().mockResolvedValue(undefined);
    render(
      <ToastProvider>
        <BusinessDetailsDrawer
          business={mockBusiness}
          enriching={false}
          onClose={vi.fn()}
          onEnrich={vi.fn()}
          onSave={vi.fn()}
          onAddNote={handleAddNote}
          onChangeStatus={vi.fn()}
        />
      </ToastProvider>,
    );

    const noteInput = screen.getByPlaceholderText(/add a note/i);
    fireEvent.change(noteInput, { target: { value: 'High interest in annual plan' } });
    fireEvent.keyDown(noteInput, { key: 'Enter', code: 'Enter' });

    expect(handleAddNote).toHaveBeenCalledWith('High interest in annual plan');
  });

  it('calls onClose when clicking the top Back button or bottom Back button', () => {
    const handleClose = vi.fn();
    render(
      <ToastProvider>
        <BusinessDetailsDrawer
          business={mockBusiness}
          enriching={false}
          onClose={handleClose}
          onEnrich={vi.fn()}
          onSave={vi.fn()}
          onAddNote={vi.fn()}
          onChangeStatus={vi.fn()}
        />
      </ToastProvider>,
    );

    const topBackBtn = screen.getByRole('button', { name: /back to results/i });
    fireEvent.click(topBackBtn);
    expect(handleClose).toHaveBeenCalledTimes(1);

    const bottomBackBtn = screen.getByRole('button', { name: /back to search results/i });
    fireEvent.click(bottomBackBtn);
    expect(handleClose).toHaveBeenCalledTimes(2);
  });

  it('calls onClose when pressing Escape key', () => {
    const handleClose = vi.fn();
    render(
      <ToastProvider>
        <BusinessDetailsDrawer
          business={mockBusiness}
          enriching={false}
          onClose={handleClose}
          onEnrich={vi.fn()}
          onSave={vi.fn()}
          onAddNote={vi.fn()}
          onChangeStatus={vi.fn()}
        />
      </ToastProvider>,
    );

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(handleClose).toHaveBeenCalledOnce();
  });
});
