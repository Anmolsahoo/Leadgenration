import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchLocations } from '../../lib/api';
import { LocationSearch } from './location-search';

vi.mock('../../lib/api', () => ({
  searchLocations: vi.fn(),
  ApiClientError: class extends Error {},
}));

const acharyaVihar = {
  id: '123',
  displayName: 'Acharya Vihar, Bhubaneswar, Odisha, 751005, India',
  latitude: 20.297,
  longitude: 85.831,
  type: 'neighbourhood',
  address: { suburb: 'Acharya Vihar', city: 'Bhubaneswar', state: 'Odisha' },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LocationSearch', () => {
  it('keeps a selected location and does not geocode its full address again', async () => {
    vi.mocked(searchLocations).mockResolvedValue({
      results: [acharyaVihar],
      attribution: '© OpenStreetMap contributors',
    });
    const onChange = vi.fn();
    render(<LocationSearch onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'Acharya Vihar' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search location' }));
    fireEvent.click(await screen.findByRole('option'));

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ placeId: '123', formattedAddress: acharyaVihar.displayName }),
    );
    expect(searchLocations).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Search location' }));
    await waitFor(() => expect(searchLocations).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('preserves the selected location when the same value is submitted with Enter', async () => {
    vi.mocked(searchLocations).mockResolvedValue({
      results: [acharyaVihar],
      attribution: '© OpenStreetMap contributors',
    });
    const onChange = vi.fn();
    render(<LocationSearch onChange={onChange} />);

    const input = screen.getByLabelText('Location');
    fireEvent.change(input, { target: { value: 'Acharya Vihar' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('option'));
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(searchLocations).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ placeId: '123' }));
  });
});
