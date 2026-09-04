import { APIProvider, Map, AdvancedMarker, Pin } from '@vis.gl/react-google-maps';
import { Crosshair } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/button';

interface LocationPinPickerProps {
  latitude: number;
  longitude: number;
  onChange: (coords: { latitude: number; longitude: number }) => void;
}

export function LocationPinPicker({ latitude, longitude, onChange }: LocationPinPickerProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY || '';
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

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
        setGeoError(`Location access failed: ${err.message}`);
      },
      { timeout: 10000, enableHighAccuracy: true },
    );
  };

  const hasGoogleKey = apiKey && !apiKey.includes('YOUR_') && apiKey.length >= 20;

  const delta = 0.005;
  const bbox = [
    (longitude - delta).toFixed(4),
    (latitude - delta).toFixed(4),
    (longitude + delta).toFixed(4),
    (latitude + delta).toFixed(4),
  ].join('%2C');
  const embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`;

  return (
    <div className="space-y-3">
      <div className="relative min-h-[300px] overflow-hidden rounded-xl border border-white/10 bg-slate-900">
        {hasGoogleKey ? (
          <APIProvider apiKey={apiKey}>
            <Map
              center={{ lat: latitude, lng: longitude }}
              className="h-[300px] w-full"
              defaultZoom={15}
              gestureHandling="greedy"
              mapId={mapId}
              onClick={(e) => {
                if (e.detail.latLng) {
                  onChange({
                    latitude: Number(e.detail.latLng.lat.toFixed(6)),
                    longitude: Number(e.detail.latLng.lng.toFixed(6)),
                  });
                }
              }}
            >
              <AdvancedMarker
                draggable
                onDragEnd={(e) => {
                  if (e.latLng) {
                    onChange({
                      latitude: Number(e.latLng.lat().toFixed(6)),
                      longitude: Number(e.latLng.lng().toFixed(6)),
                    });
                  }
                }}
                position={{ lat: latitude, lng: longitude }}
                title="Pin Location"
              >
                <Pin background="#ef4444" borderColor="#ffffff" glyphColor="#ffffff" scale={1.2} />
              </AdvancedMarker>
            </Map>
          </APIProvider>
        ) : (
          <div className="relative h-[300px] w-full bg-slate-950">
            <iframe
              title="OpenStreetMap Pin Location"
              className="h-full w-full border-0 contrast-[1.05] brightness-90"
              src={embedUrl}
            />
            <div className="absolute top-3 left-3 z-10 rounded-lg border border-sky-400/20 bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-sky-300 backdrop-blur">
              🗺️ OpenStreetMap Active ({latitude.toFixed(4)}, {longitude.toFixed(4)})
            </div>
          </div>
        )}

        <div className="absolute bottom-3 right-3 z-10">
          <Button
            className="border-white/20 bg-slate-900/90 shadow-lg backdrop-blur hover:bg-slate-800 text-xs"
            disabled={isLocating}
            onClick={handleLocateMe}
            size="sm"
            type="button"
            variant="outline"
          >
            <Crosshair
              className={`mr-1.5 h-3.5 w-3.5 text-sky-400 ${isLocating ? 'animate-spin' : ''}`}
            />
            {isLocating ? 'Locating...' : 'Use My Location'}
          </Button>
        </div>
      </div>

      {geoError ? <p className="text-xs text-rose-400">{geoError}</p> : null}
      <p className="text-xs text-slate-400">
        💡{' '}
        {hasGoogleKey
          ? 'Click or drag the pin on the Google Map to pinpoint location.'
          : 'GPS location pin centered at coordinates. Click "Use My Location" to detect GPS.'}
      </p>
    </div>
  );
}
