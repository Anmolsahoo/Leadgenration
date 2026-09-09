import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SavedLead } from '@leadsphere/contracts';
import { LeadDetailDrawer } from './lead-detail-drawer';
import { ToastProvider, toast } from '../../components/ui/toast';

const mockLead: SavedLead = {
  id: 'lead-101',
  business: {
    id: 'biz-101',
    name: 'Oditech Global Solutions',
    category: 'Information Technology',
    type: 'Software Development',
    scale: 'Small',
    phone: '+91 9876543210',
    mobile: '+91 9876543210',
    email: 'contact@oditechglobal.com',
    website: 'https://oditechglobal.com',
    address: {
      fullAddress: 'Plot 101, Info City, Patia, Bhubaneswar',
      locality: 'Patia',
      city: 'Bhubaneswar',
      district: 'Khordha',
      state: 'Odisha',
      pincode: '751024',
      country: 'India',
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
    searchDate: '2026-09-05T10:00:00.000Z',
    crmStatus: 'NEW',
  },
  status: 'NEW',
  stage: 'QUALIFIED',
  priority: 'HIGH',
  source: 'google_maps',
  locationSource: 'google_places',
  assignedPerson: 'Sarah Manager',
  teamId: null,
  teamName: null,
  assignedToUserId: 'user-2',
  assignedToName: 'Sarah Manager',
  assignedToEmail: 'sarah@leadsphere.com',
  assignedManagerId: 'user-1',
  assignedManagerName: 'Admin',
  supportingExecutives: [],
  approvalStatus: 'NONE',
  approvedAt: null,
  approvedByUserId: null,
  approvedByName: null,
  managerReviewNotes: null,
  assignedByUserId: 'user-1',
  assignedByName: 'Admin',
  assignedAt: '2026-09-05T09:00:00.000Z',
  createdByUserId: 'user-1',
  createdByName: 'Admin',
  followUpAt: '2026-09-06T10:00:00.000Z',
  nextFollowUpAt: '2026-09-06T10:00:00.000Z',
  lastActivityAt: '2026-09-05T09:30:00.000Z',
  lastContactedAt: null,
  estimatedValue: 50000,
  notes: [],
  tags: [],
  createdAt: '2026-09-05T08:30:00.000Z',
};

vi.mock('../auth/auth-hooks', () => ({
  useCurrentUser: () => ({
    data: { user: { id: 'user-1', email: 'admin@leadsphere.com', role: 'ADMIN' } },
  }),
}));

vi.mock('../../lib/api', () => ({
  getSavedLead: vi.fn().mockImplementation(() => Promise.resolve(mockLead)),
  getLeadActivities: vi.fn().mockImplementation(() => Promise.resolve([])),
  getLeadVisits: vi.fn().mockImplementation(() => Promise.resolve([])),
  getLeadAssignments: vi.fn().mockImplementation(() => Promise.resolve([])),
  getLeadFollowUps: vi.fn().mockImplementation(() => Promise.resolve([])),
  getWorkAssignments: vi.fn().mockImplementation(() => Promise.resolve([])),
  addLeadNote: vi.fn().mockImplementation(() => Promise.resolve({ id: 'note-1', body: 'Test note', createdAt: new Date().toISOString() })),
  updateWorkAssignment: vi.fn().mockImplementation(() => Promise.resolve({})),
}));

describe('LeadDetailDrawer Mobile Back Button & Navigation', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
      },
    });
    toast.clear();
  });

  afterEach(() => {
    cleanup();
    toast.clear();
    vi.clearAllMocks();
  });

  function renderDrawer(props: { onClose?: () => void; userRole?: string } = {}) {
    const onClose = props.onClose ?? vi.fn();
    return {
      onClose,
      ...render(
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <LeadDetailDrawer
              leadId="lead-101"
              userRole={props.userRole ?? 'ADMIN'}
              onClose={onClose}
            />
          </ToastProvider>
        </QueryClientProvider>,
      ),
    };
  }

  it('renders top and bottom mobile-responsive Back buttons', async () => {
    renderDrawer();

    const backButtons = await screen.findAllByRole('button', { name: /back/i });
    expect(backButtons.length).toBeGreaterThanOrEqual(2);
    expect(backButtons[0]).toHaveTextContent('Back');
    expect(backButtons[1]).toHaveTextContent('Back to Saved Leads');
  });

  it('triggers onClose when either Back button is clicked', async () => {
    const onClose = vi.fn();
    renderDrawer({ onClose });

    const backButtons = await screen.findAllByRole('button', { name: /back/i });
    fireEvent.click(backButtons[0]!);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(backButtons[1]!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders Quick Action buttons (Copy Phone, Copy Email, Copy Address, etc.)', async () => {
    renderDrawer();

    expect(await screen.findByRole('button', { name: 'Copy Phone' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Copy Email' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Copy Address' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /visit website/i })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /view on google maps/i })).toBeInTheDocument();
  });

  it('triggers onClose when the top-right X close button is clicked', async () => {
    const onClose = vi.fn();
    renderDrawer({ onClose });

    const closeButton = await screen.findByRole('button', { name: /close lead details/i });
    fireEvent.click(closeButton);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('triggers onClose when the backdrop overlay is clicked', async () => {
    const onClose = vi.fn();
    renderDrawer({ onClose });

    const backdropButton = await screen.findByRole('button', { name: /close drawer/i });
    fireEvent.click(backdropButton);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('displays lead details and stage/status header badges', async () => {
    renderDrawer();

    const nameElements = await screen.findAllByText('Oditech Global Solutions');
    expect(nameElements.length).toBeGreaterThanOrEqual(1);

    const stageBadges = await screen.findAllByText('QUALIFIED');
    expect(stageBadges.length).toBeGreaterThanOrEqual(2);

    const statusBadges = await screen.findAllByText('NEW');
    expect(statusBadges.length).toBeGreaterThanOrEqual(2);
  });
});
