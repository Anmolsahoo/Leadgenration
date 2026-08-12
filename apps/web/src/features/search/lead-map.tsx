import type { BusinessResult, SelectedLocation } from '@leadsphere/contracts';
import L from 'leaflet';
import { useEffect } from 'react';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';

interface LeadMapProps {
  location: SelectedLocation | undefined;
  radiusMeters: number;
  businesses?: BusinessResult[];
  selectedBusinessId?: string | undefined;
  onSelectBusiness?: ((id: string) => void) | undefined;
}

const centerIcon = L.divIcon({
  className: 'lead-map-marker center-marker',
  html: '<span></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});
function businessIcon(selected: boolean) {
  return L.divIcon({
    className: `lead-map-marker business-marker${selected ? ' selected' : ''}`,
    html: '<span></span>',
    iconSize: selected ? [26, 26] : [18, 18],
    iconAnchor: selected ? [13, 13] : [9, 9],
  });
}

function FitMap({
  location,
  radiusMeters,
  businesses,
}: {
  location: SelectedLocation | undefined;
  radiusMeters: number;
  businesses: BusinessResult[];
}) {
  const map = useMap();
  useEffect(() => {
    if (!location) return;
    const bounds = L.latLng(location.latitude, location.longitude).toBounds(radiusMeters * 2);
    for (const business of businesses ?? []) bounds.extend([business.latitude, business.longitude]);
    map.fitBounds(bounds, { padding: [35, 35], maxZoom: 15 });
  }, [map, location, radiusMeters, businesses]);
  return null;
}

function FocusSelected({ business }: { business: BusinessResult | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (business) map.flyTo([business.latitude, business.longitude], Math.max(map.getZoom(), 16));
  }, [business, map]);
  return null;
}

export function LeadMap({
  location,
  radiusMeters,
  businesses = [],
  selectedBusinessId,
  onSelectBusiness,
}: LeadMapProps) {
  const tileUrl =
    import.meta.env.VITE_OSM_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  return (
    <div className="relative min-h-[420px] overflow-hidden rounded-2xl border border-white/10 bg-slate-900">
      <MapContainer
        center={[20.5937, 78.9629]}
        className="h-[420px] w-full lg:h-[calc(100vh-10rem)] lg:min-h-[560px]"
        scrollWheelZoom
        zoom={5}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          url={tileUrl}
        />
        <FitMap businesses={businesses} location={location} radiusMeters={radiusMeters} />
        <FocusSelected
          business={businesses.find((business) => business.id === selectedBusinessId)}
        />
        {location ? (
          <>
            <Marker icon={centerIcon} position={[location.latitude, location.longitude]}>
              <Popup>
                Search center
                <br />
                {location.formattedAddress}
              </Popup>
            </Marker>
            <Circle
              center={[location.latitude, location.longitude]}
              pathOptions={{ color: '#38bdf8', fillColor: '#38bdf8', fillOpacity: 0.12 }}
              radius={radiusMeters}
            />
          </>
        ) : null}
        {businesses.map((business) => (
          <Marker
            eventHandlers={{ click: () => onSelectBusiness?.(business.id) }}
            icon={businessIcon(business.id === selectedBusinessId)}
            key={business.id}
            position={[business.latitude, business.longitude]}
          >
            <Popup>
              <strong>{business.name}</strong>
              <br />
              {business.type} · {business.scale}
              <br />
              {business.address.locality ?? business.address.city ?? 'Partial address'}
              <br />
              {formatDistance(business.distanceMeters)}
              <br />
              Phone: {business.phone ?? 'Not listed'}
              <br />
              <button type="button" onClick={() => onSelectBusiness?.(business.id)}>
                View Details
              </button>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      {!location ? (
        <div className="pointer-events-none absolute inset-x-5 bottom-5 z-[500] rounded-xl border border-white/10 bg-slate-950/90 p-4 text-sm text-slate-300">
          Search for and select a location to center the map.
        </div>
      ) : null}
    </div>
  );
}

export function formatDistance(meters: number) {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(2)} KM`;
}
