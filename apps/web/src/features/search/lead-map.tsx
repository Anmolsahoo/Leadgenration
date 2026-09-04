import type { BusinessResult, SelectedLocation } from '@leadsphere/contracts';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { useEffect, useState } from 'react';

interface LeadMapProps {
  location: SelectedLocation | undefined;
  radiusMeters: number;
  businesses?: BusinessResult[];
  selectedBusinessId?: string | undefined;
  onSelectBusiness?: ((id: string) => void) | undefined;
}


function MapController({ selectedBusiness }: { selectedBusiness: BusinessResult | undefined }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (selectedBusiness) {
      map.panTo({ lat: selectedBusiness.latitude, lng: selectedBusiness.longitude });
      map.setZoom(16);
    }
  }, [map, selectedBusiness]);

  return null;
}

function MapCircle({
  center,
  radiusMeters,
  hasSelectedBusiness,
}: {
  center: { lat: number; lng: number };
  radiusMeters: number;
  hasSelectedBusiness: boolean;
}) {
  const map = useMap();
  const mapsLibrary = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLibrary || !center.lat || !center.lng || !radiusMeters) return;

    const circle = new mapsLibrary.Circle({
      map,
      center,
      radius: radiusMeters,
      fillColor: '#38bdf8',
      fillOpacity: 0.15,
      strokeColor: '#0284c7',
      strokeOpacity: 0.75,
      strokeWeight: 2,
    });

    if (!hasSelectedBusiness) {
      const bounds = circle.getBounds();
      if (bounds) {
        map.fitBounds(bounds);
      }
    }

    return () => {
      circle.setMap(null);
    };
  }, [map, mapsLibrary, center.lat, center.lng, radiusMeters, hasSelectedBusiness]);

  return null;
}

function OpenStreetMapFallback({
  location,
  radiusMeters,
  businesses = [],
  selectedBusinessId,
  onSelectBusiness,
}: LeadMapProps) {
  const selectedBusiness = businesses.find((b) => b.id === selectedBusinessId);
  const centerLat = selectedBusiness?.latitude ?? location?.latitude ?? 20.2961;
  const centerLng = selectedBusiness?.longitude ?? location?.longitude ?? 85.8245;

  const delta = Math.max(0.01, (radiusMeters || 5000) / 111000);
  const bbox = [
    (centerLng - delta).toFixed(4),
    (centerLat - delta).toFixed(4),
    (centerLng + delta).toFixed(4),
    (centerLat + delta).toFixed(4),
  ].join('%2C');

  const embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${centerLat}%2C${centerLng}`;

  return (
    <div className="relative h-[420px] w-full bg-slate-950 overflow-hidden">
      <iframe
        title="OpenStreetMap Search Area"
        className="h-full w-full border-0 contrast-[1.05] brightness-90"
        src={embedUrl}
      />
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2 rounded-xl border border-sky-400/20 bg-slate-950/90 px-3 py-2 text-xs font-semibold text-sky-300 backdrop-blur shadow-lg">
        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
        OpenStreetMap Live ({businesses.length} businesses in radius)
      </div>
      {selectedBusiness ? (
        <div className="absolute bottom-3 left-3 z-10 rounded-xl border border-white/10 bg-slate-950/90 p-3 text-xs text-white backdrop-blur shadow-xl">
          <p className="font-bold">{selectedBusiness.name}</p>
          <p className="text-[11px] text-slate-400">{selectedBusiness.address.fullAddress}</p>
          {onSelectBusiness && (
            <button
              className="mt-1 text-sky-300 hover:underline text-[11px]"
              onClick={() => onSelectBusiness(selectedBusiness.id)}
            >
              Focus in details
            </button>
          )}
        </div>
      ) : null}
      {!location ? (
        <div className="pointer-events-none absolute inset-x-5 bottom-5 z-[500] rounded-xl border border-white/10 bg-slate-950/90 p-4 text-sm text-slate-300">
          Search for and select a location to center the map.
        </div>
      ) : null}
    </div>
  );
}

export function LeadMap({
  location,
  radiusMeters,
  businesses = [],
  selectedBusinessId,
  onSelectBusiness,
}: LeadMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY || '';
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
  const [activeInfoWindowId, setActiveInfoWindowId] = useState<string | null>(null);

  const selectedBusiness = businesses.find((b) => b.id === selectedBusinessId);
  const centerLat = selectedBusiness?.latitude ?? location?.latitude ?? 20.5937;
  const centerLng = selectedBusiness?.longitude ?? location?.longitude ?? 78.9629;

  // Fallback to OpenStreetMap if Google API key is missing or dummy placeholder
  if (!apiKey || apiKey.trim() === '' || apiKey.includes('YOUR_') || apiKey.length < 20) {
    return (
      <div className="relative min-h-[420px] overflow-hidden rounded-2xl border border-white/10 bg-slate-900">
        <OpenStreetMapFallback
          location={location}
          radiusMeters={radiusMeters}
          businesses={businesses}
          selectedBusinessId={selectedBusinessId}
          onSelectBusiness={onSelectBusiness}
        />
      </div>
    );
  }

  return (
    <div className="relative min-h-[420px] overflow-hidden rounded-2xl border border-white/10 bg-slate-900">
      <APIProvider apiKey={apiKey}>
        <Map
          className="h-[420px] w-full"
          mapId={mapId}
          defaultCenter={{ lat: centerLat, lng: centerLng }}
          defaultZoom={14}
        >
          <MapController selectedBusiness={selectedBusiness} />
          {location ? (
            <MapCircle
              center={{ lat: location.latitude, lng: location.longitude }}
              hasSelectedBusiness={Boolean(selectedBusiness)}
              radiusMeters={radiusMeters}
            />
          ) : null}
          {businesses.map((business) => (
            <AdvancedMarker
              key={business.id}
              onClick={() => setActiveInfoWindowId(business.id)}
              position={{ lat: business.latitude, lng: business.longitude }}
            >
              <Pin background={selectedBusinessId === business.id ? '#fbbf24' : '#3b82f6'} />
              {activeInfoWindowId === business.id && (
                <InfoWindow onCloseClick={() => setActiveInfoWindowId(null)}>
                  <div>
                    <h3 className="font-bold text-slate-900">{business.name}</h3>
                    <p className="text-xs text-slate-600">
                      {business.category} • {business.type}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {business.address.fullAddress || 'Partial address'}
                    </p>
                    <button
                      className="mt-2 w-full rounded bg-blue-600 px-2 py-1 text-xs text-white"
                      onClick={() => onSelectBusiness?.(business.id)}
                    >
                      View Details
                    </button>
                  </div>
                </InfoWindow>
              )}
            </AdvancedMarker>
          ))}
        </Map>
      </APIProvider>
      {!location ? (
        <div className="pointer-events-none absolute inset-x-5 bottom-5 z-[500] rounded-xl border border-white/10 bg-slate-950/90 p-4 text-sm text-slate-300">
          Search for and select a location to center the map.
        </div>
      ) : null}
    </div>
  );
}
