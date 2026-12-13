import type {
  CheckLeadDuplicateResponse,
  CreateManualLeadRequest,
  LeadPriority,
  LeadSource,
  LeadStatus,
} from '@leadsphere/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  DollarSign,
  Globe,
  Mail,
  MapPin,
  Phone,
  PlusCircle,
  Tag,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { checkLeadDuplicate, createManualLead, getExecutives } from '../../lib/api';
import { useCurrentUser } from '../auth/auth-hooks';
import { LocationPinPicker } from './location-pin-picker';

interface ManualLeadModalProps {
  onClose: () => void;
  onSuccess?: () => void;
  initialLocation?: { latitude: number; longitude: number; city?: string };
  defaultSource?: LeadSource;
}

const CATEGORIES = [
  'Solar & Energy',
  'Industrial & Commercial',
  'Retail & Shopping',
  'Restaurant & Food',
  'Healthcare & Medical',
  'Software & IT',
  'Education & Coaching',
  'Real Estate & Construction',
  'Automobile & Transport',
  'Manufacturing & Industrial',
  'Finance & Banking',
  'Beauty & Wellness',
  'Hotels & Hospitality',
  'Professional Services',
  'Other',
];

export function ManualLeadModal({
  onClose,
  onSuccess,
  initialLocation,
  defaultSource = 'manual',
}: ManualLeadModalProps) {
  const queryClient = useQueryClient();
  const authQuery = useCurrentUser();
  const user = authQuery.data?.user;
  const isManager = user?.role === 'LEAD_EXECUTIVE_MANAGER';
  const isAdmin = user?.role === 'ADMIN';

  // Form State
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('Retail & Shopping');
  const [type, setType] = useState('Business');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');

  // Location State
  const [fullAddress, setFullAddress] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState(initialLocation?.city || 'Bhubaneswar');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState('Odisha');
  const [pincode, setPincode] = useState('');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number }>({
    latitude: initialLocation?.latitude ?? 20.2961,
    longitude: initialLocation?.longitude ?? 85.8245,
  });

  // CRM State
  const [priority, setPriority] = useState<LeadPriority>('MEDIUM');
  const [status, setStatus] = useState<LeadStatus>('NEW');
  const [estimatedValue, setEstimatedValue] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [assignedToUserId, setAssignedToUserId] = useState<string>('');

  // Duplicate Detection State
  const [duplicateResult, setDuplicateResult] = useState<CheckLeadDuplicateResponse | null>(null);
  const [isCheckingDup, setIsCheckingDup] = useState(false);
  const [acknowledgedDuplicate, setAcknowledgedDuplicate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const executivesQuery = useQuery({
    queryKey: ['executives'],
    queryFn: ({ signal }) => getExecutives(signal),
    enabled: isAdmin || isManager,
  });

  // Debounced duplicate check when businessName, phone, or city changes
  useEffect(() => {
    if (!businessName.trim() || businessName.trim().length < 3) {
      setDuplicateResult(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setIsCheckingDup(true);
        const res = await checkLeadDuplicate({
          businessName: businessName.trim(),
          phoneNumber: phoneNumber.trim() || mobile.trim() || undefined,
          city: city.trim() || undefined,
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
        setDuplicateResult(res);
      } catch {
        // non-blocking
      } finally {
        setIsCheckingDup(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [businessName, phoneNumber, mobile, city, coords.latitude, coords.longitude]);

  const mutation = useMutation({
    mutationFn: async () => {
      const payload: CreateManualLeadRequest = {
        businessName: businessName.trim(),
        category,
        type: type.trim() || 'Business',
        phoneNumber: phoneNumber.trim() || null,
        mobile: mobile.trim() || null,
        email: email.trim() || null,
        website: website.trim() || null,
        fullAddress: fullAddress.trim() || null,
        locality: locality.trim() || null,
        city: city.trim(),
        district: district.trim() || null,
        state: state.trim() || null,
        pincode: pincode.trim() || null,
        country: 'India',
        latitude: coords.latitude,
        longitude: coords.longitude,
        locationSource: 'manual_pin',
        source: defaultSource,
        status,
        stage: 'NEW',
        priority,
        estimatedValue: estimatedValue ? Number(estimatedValue) : null,
        notes: notes.trim() || undefined,
        assignedToUserId: assignedToUserId || undefined,
      };

      return createManualLead(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-performance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] });
      onSuccess?.();
      onClose();
    },
    onError: (err: Error) => {
      setFormError(err.message || 'Failed to capture manual lead.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!businessName.trim()) {
      setFormError('Business name is required.');
      return;
    }
    if (!city.trim()) {
      setFormError('City is required.');
      return;
    }

    if (duplicateResult?.hasDuplicate && !acknowledgedDuplicate) {
      setFormError('Please review the duplicate lead warning before submitting.');
      return;
    }

    mutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
      <div className="relative w-full max-w-2xl rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 p-4 sm:p-5 bg-slate-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
              <PlusCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-white">Manual Lead Capture</h2>
              <p className="text-[11px] sm:text-xs text-slate-400">
                Register a new lead with custom location pin and details
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="overflow-y-auto p-4 sm:p-6 space-y-5 flex-1">
            {formError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-300 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{formError}</span>
              </div>
            )}

            {/* Section 1: Business Identity */}
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Building2 className="h-4 w-4 text-sky-400" />
                Business Identity
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Business Name <span className="text-rose-400">*</span>
                  </label>
                  <Input
                    required
                    placeholder="e.g. Oditech Technologies Pvt Ltd"
                    value={businessName}
                    onChange={(e) => {
                      setBusinessName(e.target.value);
                      setAcknowledgedDuplicate(false);
                    }}
                    className="bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-10 rounded-lg border border-white/10 bg-slate-950/60 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c} className="bg-slate-900 text-white">
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Business Type
                  </label>
                  <Input
                    list="manual-lead-business-types"
                    placeholder="e.g. Clothing Store, Footwear Store, Electrical Store, Hardware Store"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                  />
                  <datalist id="manual-lead-business-types">
                    <option value="Clothing Store" />
                    <option value="Footwear Store" />
                    <option value="Electrical Store" />
                    <option value="Hardware Store" />
                    <option value="Supermarket" />
                    <option value="Electronics Store" />
                    <option value="Restaurant" />
                  </datalist>
                </div>
              </div>
            </div>

            {/* Section 2: Contact Information */}
            <div className="space-y-3.5 pt-2 border-t border-white/5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Phone className="h-4 w-4 text-emerald-400" />
                Contact Information
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Primary Phone
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <Input
                      placeholder="+91 9876543210"
                      value={phoneNumber}
                      onChange={(e) => {
                        setPhoneNumber(e.target.value);
                        setAcknowledgedDuplicate(false);
                      }}
                      className="pl-9 bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Mobile / Secondary
                  </label>
                  <Input
                    placeholder="Alternate phone number"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <Input
                      type="email"
                      placeholder="contact@business.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9 bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Website URL
                  </label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <Input
                      placeholder="https://example.com"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      className="pl-9 bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Location & Interactive Map Pin */}
            <div className="space-y-3.5 pt-2 border-t border-white/5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <MapPin className="h-4 w-4 text-rose-400" />
                Location & Map Pinning
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Full Street Address
                  </label>
                  <Input
                    placeholder="Plot/Shop No, Street name, Landmark"
                    value={fullAddress}
                    onChange={(e) => setFullAddress(e.target.value)}
                    className="bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Locality / Area
                  </label>
                  <Input
                    placeholder="Area / Neighborhood"
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    className="bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    City <span className="text-rose-400">*</span>
                  </label>
                  <Input
                    required
                    placeholder="City name"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">District</label>
                  <Input
                    placeholder="District"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">State</label>
                  <Input
                    placeholder="State"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Postal Code
                  </label>
                  <Input
                    placeholder="751001"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              {/* Interactive Leaflet Pin Picker */}
              <LocationPinPicker
                latitude={coords.latitude}
                longitude={coords.longitude}
                onChange={setCoords}
              />
            </div>

            {/* Section 4: CRM Parameters */}
            <div className="space-y-3.5 pt-2 border-t border-white/5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Tag className="h-4 w-4 text-amber-400" />
                CRM Pipeline & Assignment
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as LeadPriority)}
                    className="w-full h-10 rounded-lg border border-white/10 bg-slate-950/60 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="LOW" className="bg-slate-900 text-white">
                      Low Priority
                    </option>
                    <option value="MEDIUM" className="bg-slate-900 text-white">
                      Medium Priority
                    </option>
                    <option value="HIGH" className="bg-slate-900 text-white">
                      High Priority
                    </option>
                    <option value="URGENT" className="bg-slate-900 text-white">
                      Urgent
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Initial Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as LeadStatus)}
                    className="w-full h-10 rounded-lg border border-white/10 bg-slate-950/60 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="NEW" className="bg-slate-900 text-white">
                      New Lead
                    </option>
                    <option value="CONTACTED" className="bg-slate-900 text-white">
                      Contacted
                    </option>
                    <option value="INTERESTED" className="bg-slate-900 text-white">
                      Interested
                    </option>
                    <option value="FOLLOW_UP" className="bg-slate-900 text-white">
                      Follow Up Required
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Est. Deal Value (₹)
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <Input
                      type="number"
                      min="0"
                      placeholder="50000"
                      value={estimatedValue}
                      onChange={(e) => setEstimatedValue(e.target.value)}
                      className="pl-9 bg-slate-950/60 border-white/10 text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>

                {(isAdmin || isManager) && (
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      {isManager
                        ? 'Assign to Team Executive (Optional)'
                        : 'Assign to Executive / Manager'}
                    </label>
                    <select
                      value={assignedToUserId}
                      onChange={(e) => setAssignedToUserId(e.target.value)}
                      className="w-full h-10 rounded-lg border border-white/10 bg-slate-950/60 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="" className="bg-slate-900 text-white">
                        {isManager ? 'Assign to myself (Manager default)' : 'Leave unassigned'}
                      </option>
                      {executivesQuery.data?.map((exec) => (
                        <option key={exec.id} value={exec.id} className="bg-slate-900 text-white">
                          {exec.displayName} ({exec.role}) - {exec.activeLeads} active leads
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Initial Notes
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Key context, decision maker details, or initial conversation notes..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-slate-950/60 p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Live Duplicate Warning Banner */}
            {duplicateResult?.hasDuplicate && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-amber-300">
                      Potential Duplicate Found ({duplicateResult.matches.length} matches)
                    </h4>
                    <p className="text-xs text-amber-200/80">
                      A lead with similar details already exists in your database:
                    </p>
                  </div>
                </div>

                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {duplicateResult.matches.map((match) => (
                    <div
                      key={match.id}
                      className="flex items-center justify-between rounded-lg border border-amber-500/20 bg-slate-950/60 p-2.5 text-xs text-slate-300"
                    >
                      <div>
                        <p className="font-semibold text-white">{match.businessName}</p>
                        <p className="text-[11px] text-slate-400">
                          {match.city || 'No city'} &bull; {match.phone || 'No phone'} &bull;
                          Status: {match.status}
                        </p>
                        <p className="text-[10px] text-amber-400/90 font-mono mt-0.5">
                          {match.matchReason} ({match.similarityScore}% match)
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <label className="flex items-center gap-2 text-xs text-amber-200 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={acknowledgedDuplicate}
                    onChange={(e) => setAcknowledgedDuplicate(e.target.checked)}
                    className="rounded border-amber-500/40 bg-slate-900 text-amber-500 focus:ring-amber-500"
                  />
                  <span>
                    I understand this may be a duplicate and want to proceed with creation anyway.
                  </span>
                </label>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 p-4 sm:p-5 border-t border-white/10 shrink-0 bg-slate-900/95 backdrop-blur-md">
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || isCheckingDup}
              className="bg-emerald-600 hover:bg-emerald-500 text-white gap-2 font-medium px-5 shadow-lg shadow-emerald-600/20"
            >
              {mutation.isPending ? (
                'Saving Lead...'
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Capture Lead
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
