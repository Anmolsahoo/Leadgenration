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

export function formatDistance(distanceMeters: number): string {
  if (distanceMeters < 1000) return `${distanceMeters}m`;
  return `${(distanceMeters / 1000).toFixed(1)}km`;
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
