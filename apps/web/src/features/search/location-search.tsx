import type { LocationSearchResult, SelectedLocation } from '@leadsphere/contracts';
import { MapPin, Search } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { ApiClientError, searchLocations } from '../../lib/api';

interface LocationSearchProps {
  onChange: (location: SelectedLocation | undefined) => void;
}

export function LocationSearch({ onChange }: LocationSearchProps) {
  const [query, setQuery] = useState('');
  const [selectedQuery, setSelectedQuery] = useState<string>();
  const [results, setResults] = useState<LocationSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  async function submit() {
    const trimmedQuery = query.trim();
    if (
      selectedQuery &&
      (trimmedQuery === selectedQuery || selectedQuery.startsWith(trimmedQuery))
    ) {
      setError(undefined);
      setResults([]);
      return;
    }
    if (trimmedQuery.length < 3) {
      setError('Enter at least 3 characters.');
      return;
    }
    setLoading(true);
    setError(undefined);
    try {
      const nextResults = (await searchLocations(trimmedQuery)).results;
      setResults(nextResults);
      if (nextResults.length === 0)
        setError('No matching locations were found. Try a nearby landmark, postal code, or city.');
    } catch (requestError) {
      const message =
        requestError instanceof ApiClientError ? requestError.message : String(requestError);
      if (message.includes('429') || message.includes('Rate limit')) {
        setError('Too many search requests. Please wait a few seconds and try again.');
      } else {
        setError(
          message && message !== 'Location search failed.'
            ? message
            : 'Could not find location. Try typing a city or landmark name.',
        );
      }
    } finally {
      setLoading(false);
    }
  }

  function select(result: LocationSearchResult) {
    setQuery(result.displayName);
    setSelectedQuery(result.displayName);
    setResults([]);
    setError(undefined);
    onChange({
      placeId: result.id,
      name: result.displayName.split(',')[0] ?? result.displayName,
      formattedAddress: result.displayName,
      latitude: result.latitude,
      longitude: result.longitude,
    });
  }

  return (
    <div className="relative">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <MapPin className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-sky-300" />
          <Input
            aria-label="Location"
            className="pl-10"
            id="lead-location"
            onChange={(event) => {
              const nextQuery = event.target.value;
              setQuery(nextQuery);
              setError(undefined);
              setResults([]);
              if (nextQuery !== selectedQuery) {
                setSelectedQuery(undefined);
                onChange(undefined);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                if (query.trim() === selectedQuery) return;
                event.preventDefault();
                void submit();
              }
            }}
            placeholder="Bhubaneswar, Odisha"
            value={query}
          />
        </div>
        <Button
          aria-label="Search location"
          disabled={loading}
          onClick={() => void submit()}
          type="button"
          variant="outline"
        >
          <Search className="h-4 w-4" />
        </Button>
      </div>
      {error ? (
        <p className="mt-2 text-sm text-rose-300" role="alert">
          {error}
        </p>
      ) : null}
      {results.length > 0 ? (
        <div
          className="absolute z-[1001] mt-2 max-h-60 w-full overflow-y-auto rounded-xl border border-white/15 bg-slate-900 shadow-2xl [scrollbar-width:thin]"
          role="listbox"
        >
          {results.map((result) => (
            <button
              className="block w-full border-b border-white/10 px-4 py-3 text-left text-sm text-slate-200 last:border-0 hover:bg-white/10"
              key={result.id}
              onClick={() => select(result)}
              role="option"
              type="button"
            >
              {result.displayName}
            </button>
          ))}
          <p className="px-4 py-2 text-xs text-slate-500">
            {results[0]?.type === 'google_geocode'
              ? 'Powered by Google Maps'
              : '© OpenStreetMap contributors'}
          </p>
        </div>
      ) : null}
    </div>
  );
}
