import type { BusinessResult } from '@leadsphere/contracts';
import { ExternalLink, MapPin, RefreshCw, Save, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { toast } from '../../components/ui/toast';
import { copyToClipboard } from '../../lib/clipboard';
import { formatDistance } from './map-utils';

function websiteUrl(value: string): string {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function scoreLabel(score: number): string {
  return score >= 80 ? 'HOT' : score >= 60 ? 'WARM' : score >= 40 ? 'MEDIUM' : 'LOW';
}

const statuses = ['NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'PROPOSAL', 'WON', 'LOST'];

export function BusinessDetailsDrawer({
  business,
  enriching,
  onClose,
  onEnrich,
  onSave,
  onAddNote,
  onChangeStatus,
}: {
  business: BusinessResult;
  enriching: boolean;
  onClose: () => void;
  onEnrich: () => void;
  onSave: () => void;
  onAddNote: (note: string) => Promise<void>;
  onChangeStatus: (status: BusinessResult['crmStatus']) => Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [status, setStatus] = useState(business.crmStatus);
  const address = business.address;

  const handleAddNote = async () => {
    if (!note.trim()) return;
    const noteContent = note.trim();
    setNote('');
    await onAddNote(noteContent);
  };

  const mapsQuery = (() => {
    const namePart = business.name;
    const addressPart = business.address.fullAddress ?? '';
    const query = addressPart
      ? `${namePart} ${addressPart}`
      : `${namePart} ${business.latitude},${business.longitude}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}&query_place_id=${encodeURIComponent(business.providerId || '')}`;
  })();

  return (
    <div className="fixed inset-0 z-[1000] flex justify-end bg-black/55" role="presentation">
      <button
        aria-label="Close business details"
        className="min-w-0 flex-1 cursor-default"
        onClick={onClose}
        type="button"
      />
      <aside
        aria-label={`Business details for ${business.name}`}
        className="h-full w-full max-w-xl overflow-y-auto border-l border-white/10 bg-slate-950 p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-sky-300">
              {business.source}
            </p>
            <h2 className="mt-2 text-2xl font-bold">{business.name}</h2>
            <p className="mt-1 text-slate-400">
              {business.category} · {business.type} · {business.scale}
            </p>
          </div>
          <Button aria-label="Close business details" onClick={onClose} size="icon" variant="ghost">
            <X className="h-5 w-5" />
          </Button>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3">
          <Metric label="Distance" value={formatDistance(business.distanceMeters)} />
          <Metric
            label="Lead Score"
            value={`${business.leadScore}/100 · ${scoreLabel(business.leadScore)}`}
          />
          <Metric label="Data Quality" value={`${business.dataQuality}%`} />
        </div>
        <Section title="Contact">
          <Detail label="Phone" value={business.phone} />
          <Detail label="Mobile" value={business.mobile} />
          <Detail label="Email" value={business.email} />
          <Detail label="Website" value={business.website} missing="No website" />
        </Section>
        <Section title="Address">
          <Detail label="Full Address" value={address.fullAddress} missing="Partial address" />
          <Detail label="Locality" value={address.locality} />
          <Detail label="City" value={address.city} />
          <Detail label="District" value={address.district} />
          <Detail label="State" value={address.state} />
          <Detail label="Pincode" value={address.pincode} />
          <Detail label="Country" value={address.country} />
        </Section>
        <Section title="Location">
          <Detail label="Latitude" value={String(business.latitude)} />
          <Detail label="Longitude" value={String(business.longitude)} />
          <Detail label="Distance" value={formatDistance(business.distanceMeters)} />
        </Section>
        <Section title="Business Information">
          <Detail label="Opening Hours" value={business.openingHours} />
        </Section>
        <Section title="Lead Information">
          <Detail label="CRM Status" value={business.crmStatus} />
          <Detail label="Notes" value={business.notes} />
          <Detail label="Tags" value={business.tags?.length ? business.tags.join(', ') : null} />
        </Section>
        <Section title="Source">
          <Detail label="Source" value={business.source} />
          <Detail label="Provider ID" value={business.providerId} />
          <Detail label="Search Location" value={business.searchLocation} />
          <Detail label="Search Radius" value={`${business.searchRadiusMeters / 1000} KM`} />
          <Detail label="Search Date" value={new Date(business.searchDate).toLocaleString()} />
        </Section>
        <div className="mt-7 grid gap-2 sm:grid-cols-2">
          <Button
            disabled={!business.phone}
            onClick={() => void copyToClipboard(business.phone, 'Phone Number')}
            variant="outline"
          >
            Copy Phone
          </Button>
          <Button
            disabled={!business.email}
            onClick={() => void copyToClipboard(business.email, 'Email Address')}
            variant="outline"
          >
            Copy Email
          </Button>
          <Button
            disabled={!address.fullAddress}
            onClick={() => void copyToClipboard(address.fullAddress, 'Address')}
            variant="outline"
          >
            Copy Address
          </Button>
          <Button
            disabled={!business.website}
            asChild={Boolean(business.website)}
            variant="outline"
          >
            {business.website ? (
              <a
                href={websiteUrl(business.website)}
                rel="noreferrer"
                target="_blank"
                onClick={() =>
                  toast.info('Opening Website', `Opening ${business.website}`)
                }
              >
                <ExternalLink className="h-4 w-4" />
                Visit Website
              </a>
            ) : (
              <span>Visit Website</span>
            )}
          </Button>
          <Button asChild variant="outline">
            <a
              href={mapsQuery}
              rel="noreferrer"
              target="_blank"
              onClick={() =>
                toast.info('Opening Google Maps', `Navigating to ${business.name}...`)
              }
            >
              <MapPin className="h-4 w-4" />
              View on Google Maps
            </a>
          </Button>
          <Button onClick={onSave}>
            <Save className="h-4 w-4" />
            Save Lead
          </Button>
          <Button disabled={enriching} onClick={onEnrich} variant="outline">
            <RefreshCw className={`h-4 w-4 ${enriching ? 'animate-spin' : ''}`} />
            {enriching ? 'Loading…' : 'Refresh Details'}
          </Button>
          <select
            className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm text-white focus:border-sky-500 focus:outline-none"
            value={status}
            onChange={(event) => {
              const next = event.target.value as BusinessResult['crmStatus'];
              setStatus(next);
              void onChangeStatus(next);
            }}
          >
            {statuses.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex gap-2">
          <Input
            placeholder="Add a note (press Enter to save)"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void handleAddNote();
              }
            }}
          />
          <Button
            disabled={!note.trim()}
            onClick={() => void handleAddNote()}
          >
            Add Note
          </Button>
        </div>
      </aside>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="text-xs font-bold uppercase tracking-[.16em] text-sky-300">{title}</h3>
      <dl className="mt-3 grid gap-4 sm:grid-cols-2">{children}</dl>
    </section>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-sky-200">{value}</p>
    </div>
  );
}
function Detail({
  label,
  value,
  missing = 'Not listed',
}: {
  label: string;
  value: string | null;
  missing?: string;
}) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm text-slate-200">{value || missing}</dd>
    </div>
  );
}
