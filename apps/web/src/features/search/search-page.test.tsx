import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSearch } from '../../lib/api';
import { SearchPage } from './search-page';

vi.mock('./location-search', () => ({
  LocationSearch: ({ onChange }: { onChange: (value: unknown) => void }) => (
    <button
      onClick={() =>
        onChange({
          placeId: '42',
          name: 'Bhubaneswar',
          formattedAddress: 'Bhubaneswar, Odisha, India',
          latitude: 20.2961,
          longitude: 85.8245,
        })
      }
      type="button"
    >
      Select Bhubaneswar
    </button>
  ),
}));
vi.mock('./lead-map', () => ({
  LeadMap: ({ radiusMeters }: { radiusMeters: number }) => <div>Map radius {radiusMeters}</div>,
}));
vi.mock('../../lib/api', () => ({
  createSearch: vi.fn().mockResolvedValue({ id: 'search-id', status: 'QUEUED' }),
  ApiClientError: class extends Error {},
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SearchPage', () => {
  it('requires a selected OSM location before creating a search', async () => {
    render(
      <MemoryRouter>
        <SearchPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /find leads/i }));
    expect(
      await screen.findByText(/search for a location and select a suggestion/i),
    ).toBeInTheDocument();
  });
  it('creates a queued search with normalized OSM coordinates', async () => {
    render(
      <MemoryRouter>
        <SearchPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /select bhubaneswar/i }));
    fireEvent.click(screen.getByRole('button', { name: /find leads/i }));
    await waitFor(() => expect(createSearch).toHaveBeenCalledOnce());
    expect(vi.mocked(createSearch).mock.calls[0]?.[0]).toMatchObject({
      location: { placeId: '42', latitude: 20.2961, longitude: 85.8245 },
      businessType: 'restaurant',
      radiusMeters: 5000,
    });
  });
});
