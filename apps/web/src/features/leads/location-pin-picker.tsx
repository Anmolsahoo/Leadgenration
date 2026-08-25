import L from 'leaflet';
import { Crosshair, MapPin } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Button } from '../../components/ui/button';

interface LocationPinPickerProps {
  latitude: number;
  longitude: number;
  onChange: (coords: { latitude: number; longitude: number }) => void;
}

const pinIcon = L.divIcon({
  className: 'custom-pin-marker',
  html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;background:rgba(239,68,68,0.9);border:2px solid #ffffff;border-radius:50%;box-shadow:0 0 12px rgba(239,68,68,0.6);color:white;">
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
  </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

function MapClickHandler({ onChange }: { onChange: (coords: { latitude: number; longitude: number }) => void }) {
  useMapEvents({
    click(e) {
      onChange({
        latitude: Number(e.latlng.lat.toFixed(6)),
        longitude: Number(e.latlng.lng.toFixed(6)),
      });
    },
  });
  return null;
}

function CenterUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, Math.max(map.getZoom(), 15), { duration: 0.8 });
  }, [center, map]);
  return null;
}

export function LocationPinPicker({ latitude, longitude, onChange }: LocationPinPickerProps) {
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const center = useMemo<[number, number]>(() => [latitude, longitude], [latitude, longitude]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }
    setIsLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        onChange({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      (err) => {
        setIsLocating(false);
        setGeoError(err.message || 'Unable to retrieve your current location.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const eventHandlers = useMemo(
    () => ({
      dragend(e: L.DragEndEvent) {
        const marker = e.target as L.Marker;
        const pos = marker.getLatLng();
        onChange({
          latitude: Number(pos.lat.toFixed(6)),
          longitude: Number(pos.lng.toFixed(6)),
        });
      },
    }),
    [onChange],
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <MapPin className="h-3.5 w-3.5 text-rose-400" />
          Location Pin & Coordinates (Drag or click to adjust)
        </label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleLocateMe}
          disabled={isLocating}
          className="h-7 text-xs gap-1.5 border-rose-500/30 text-rose-300 hover:bg-rose-500/10 hover:text-rose-200"
        >
          <Crosshair className={`h-3 w-3 ${isLocating ? 'animate-spin' : ''}`} />
          {isLocating ? 'Locating...' : 'Use My GPS Location'}
        </Button>
      </div>

      {geoError && (
        <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-800/40 rounded-lg p-2">
          {geoError}
        </p>
      )}

      <div className="relative h-56 w-full overflow-hidden rounded-xl border border-white/10 shadow-inner">
        <MapContainer
          center={center}
          zoom={15}
          scrollWheelZoom={false}
          className="h-full w-full bg-slate-950"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker
            position={center}
            icon={pinIcon}
            draggable={true}
            eventHandlers={eventHandlers}
          />
          <MapClickHandler onChange={onChange} />
          <CenterUpdater center={center} />
        </MapContainer>

        <div className="absolute bottom-2 left-2 z-[400] flex items-center gap-2 rounded-lg bg-slate-900/90 px-2.5 py-1 text-[11px] font-mono text-slate-300 backdrop-blur-md border border-white/10 shadow-lg">
          <span className="text-slate-400">Lat:</span> {latitude.toFixed(6)},
          <span className="text-slate-400">Lon:</span> {longitude.toFixed(6)}
        </div>
      </div>
    </div>
  );
}
