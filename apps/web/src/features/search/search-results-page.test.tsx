import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportSearchXlsx, getBusinessDetails, getSearch } from '../../lib/api';
import { SearchResultsPage } from './search-results-page';

vi.mock('./lead-map', () => ({
  LeadMap: ({ selectedBusinessId }: { selectedBusinessId?: string }) => (
    <div>Selected marker {selectedBusinessId ?? 'none'}</div>
  ),
  formatDistance: (meters: number) => `${meters} m`,
}));

vi.mock('../../lib/api', () => ({
  ApiClientError: class extends Error {},
  cancelSearch: vi.fn(),
  enrichBusinesses: vi.fn(),
  exportSearchXlsx: vi.fn().mockResolvedValue(undefined),
  getBusinessDetails: vi.fn(),
  saveLead: vi.fn(),
  subscribeToSearchProgress: vi.fn(() => () => undefined),
  getSearch: vi.fn((_id: string, query: { page: number }) =>
    Promise.resolve({
      id: 'search-1',
      status: 'COMPLETED',
      locationName: 'Bhubaneswar, Odisha, India',
      latitude: 20.2961,
      longitude: 85.8245,
      radiusMeters: 5000,
      businessType: 'restaurant',
      category: 'Food & Hospitality',
      scale: 'Small',
      keyword: '',
      progressPercent: 100,
      progressMessage: 'Found businesses',
      summary: {
        discovered: 30,
        duplicatesRemoved: 0,
        withinRadius: 30,
        withPhone: 0,
        withWebsite: 0,
        withoutWebsite: 30,
        withEmail: 0,
        withFullAddress: 0,
        savedLeads: 0,
      },
      places: [
        {
          id: 'openstreetmap:node:1',
          provider: 'OPENSTREETMAP',
          providerId: 'node/1',
          osmType: 'node',
          osmId: 1,
          name: 'Blue Restaurant',
          category: 'Restaurant',
          type: 'Restaurant',
          scale: 'Small',
          phone: null,
          mobile: null,
          website: null,
          email: null,
          openingHours: null,
          address: {
            fullAddress: 'Bhubaneswar',
            locality: null,
            city: 'Bhubaneswar',
            district: null,
            state: 'Odisha',
            pincode: null,
            country: 'India',
          },
          latitude: 20.3,
          longitude: 85.82,
          distanceMeters: 700,
          leadScore: 65,
          dataQuality: 56,
          crmStatus: 'NEW',
          notes: '',
          tags: [],
          source: 'OpenStreetMap',
          searchLocation: 'Bhubaneswar, Odisha, India',
          searchRadiusMeters: 5000,
          searchDate: '2026-08-12T00:00:00.000Z',
        },
      ],
      pagination: { page: query.page, limit: 25, total: 30, pages: 2 },
    }),
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SearchResultsPage', () => {
  it('sends filters, sorting, and pagination to the API and preserves selection', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/search/search-1']}>
          <Routes>
            <Route path="/search/:searchId" element={<SearchResultsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect((await screen.findAllByText('Blue Restaurant')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByText('Blue Restaurant')[0]!);
    expect(
      await screen.findByLabelText('Business details for Blue Restaurant'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getAllByLabelText('Close business details').at(-1)!);
    fireEvent.change(screen.getByLabelText('Website filter'), { target: { value: 'present' } });
    await waitFor(() =>
      expect(getSearch).toHaveBeenCalledWith(
        'search-1',
        expect.objectContaining({ website: 'present', sortBy: 'distance', sortOrder: 'asc' }),
        expect.any(AbortSignal),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: /export all filtered/i }));
    await waitFor(() =>
      expect(exportSearchXlsx).toHaveBeenCalledWith(
        'search-1',
        undefined,
        expect.objectContaining({ website: 'present', sortBy: 'distance', sortOrder: 'asc' }),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: /select all results/i }));
    await waitFor(() =>
      expect(getSearch).toHaveBeenCalledWith(
        'search-1',
        expect.objectContaining({ website: 'present', page: 1, limit: 100 }),
      ),
    );
    expect(await screen.findByRole('button', { name: /export selected \(1\)/i })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: /clear selection/i }));

    const checkboxes = screen.getAllByRole('checkbox', { name: 'Select Blue Restaurant' });
    fireEvent.click(checkboxes.at(-1)!);
    expect(screen.getByRole('button', { name: /export selected \(1\)/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /enrich 1 selected/i }));
    await waitFor(() => expect(getBusinessDetails).toHaveBeenCalledWith('search-1', 'node/1'));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() =>
      expect(getSearch).toHaveBeenCalledWith(
        'search-1',
        expect.objectContaining({ page: 2 }),
        expect.any(AbortSignal),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: /export selected \(1\)/i }));
    expect(exportSearchXlsx).toHaveBeenCalledWith('search-1', ['node/1']);
  });
});
