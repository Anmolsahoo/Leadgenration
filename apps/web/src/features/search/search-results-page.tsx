import type { BusinessResult, SearchResponse, SelectedLocation } from '@leadsphere/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, Phone, RefreshCw, Save, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { toast } from '../../components/ui/toast';
import { copyToClipboard } from '../../lib/clipboard';
import {
  ApiClientError,
  cancelSearch,
  exportSearchXlsx,
  enrichBusinesses,
  getBusinessDetails,
  getSearch,
  saveLead,
  addLeadNote,
  updateSavedLead,
  subscribeToSearchProgress,
  type SearchResultQuery,
} from '../../lib/api';
import { LeadMap } from './lead-map';
import { formatDistance } from './map-utils';
import { BusinessDetailsDrawer } from './business-details-drawer';

const activeStatuses = new Set([
  'QUEUED',
  'SEARCHING',
  'PROCESSING',
  'DEDUPLICATING',
  'FILTERING',
  'SCORING',
]);

function contactLink(value: string) {
  return value.startsWith('http://') || value.startsWith('https://') ? value : `https://${value}`;
}

function websiteLabel(value: string): string {
  try {
    return new URL(contactLink(value)).hostname.replace(/^www\./, '');
  } catch {
    return value;
  }
}

function addressLabel(business: BusinessResult): string {
  const isFullAddress = Boolean(
    business.address.fullAddress &&
    business.address.city &&
    business.address.state &&
    business.address.pincode,
  );
  if (isFullAddress) return business.address.fullAddress ?? 'Partial address';
  return business.address.fullAddress
    ? `${business.address.fullAddress} (Partial address)`
    : 'Partial address';
}

function scoreLabel(score: number): string {
  return score >= 80 ? 'HOT' : score >= 60 ? 'WARM' : score >= 40 ? 'MEDIUM' : 'LOW';
}

export function SearchResultsPage() {
  const { searchId = '' } = useParams();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string>();
  const [page, setPage] = useState(1);
  const [contactFilter, setContactFilter] = useState<'all' | 'phone' | 'noPhone' | 'email'>('all');
  const [websiteFilter, setWebsiteFilter] = useState<'all' | 'present' | 'missing'>('all');
  const [addressQuality, setAddressQuality] = useState<'all' | 'full' | 'partial'>('all');
  const [crmStatus, setCrmStatus] = useState<SearchResultQuery['crmStatus']>('all');
  const [maxDistanceMeters, setMaxDistanceMeters] = useState<number>();
  const [minLeadScore, setMinLeadScore] = useState<number>();
  const [minDataQuality, setMinDataQuality] = useState<number>();
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [pincode, setPincode] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [scaleFilter, setScaleFilter] = useState<SearchResultQuery['scale']>();
  const [selectedProviderIds, setSelectedProviderIds] = useState<Set<string>>(new Set());
  const [savedProviderIds, setSavedProviderIds] = useState<Set<string>>(new Set());
  const [isSavingSelected, setIsSavingSelected] = useState(false);
  const [actionMessage, setActionMessage] = useState<string>();
  const [enrichingIds, setEnrichingIds] = useState<Set<string>>(new Set());
  const [isExporting, setIsExporting] = useState(false);
  const [isSelectingAll, setIsSelectingAll] = useState(false);
  const resultQuery = useMemo<SearchResultQuery>(
    () => ({
      page,
      limit: 25,
      ...(maxDistanceMeters === undefined ? {} : { maxDistanceMeters }),
      ...(minLeadScore === undefined ? {} : { minLeadScore }),
      ...(minDataQuality === undefined ? {} : { minDataQuality }),
      ...(city.trim() ? { city: city.trim() } : {}),
      ...(district.trim() ? { district: district.trim() } : {}),
      ...(stateFilter.trim() ? { state: stateFilter.trim() } : {}),
      ...(pincode.trim() ? { pincode: pincode.trim() } : {}),
      ...(categoryFilter ? { category: categoryFilter } : {}),
      ...(typeFilter ? { type: typeFilter } : {}),
      ...(scaleFilter ? { scale: scaleFilter } : {}),
      contact: contactFilter,
      website: websiteFilter,
      addressQuality,
      crmStatus,
      sortBy: 'distance',
      sortOrder: 'asc',
    }),
    [
      contactFilter,
      maxDistanceMeters,
      minLeadScore,
      minDataQuality,
      city,
      district,
      stateFilter,
      pincode,
      categoryFilter,
      typeFilter,
      scaleFilter,
      page,
      websiteFilter,
      addressQuality,
      crmStatus,
    ],
  );
  const query = useQuery({
    queryKey: ['search', searchId, resultQuery],
    queryFn: ({ signal }) => getSearch(searchId, resultQuery, signal),
    placeholderData: (previous) => previous,
    refetchInterval: (state) =>
      activeStatuses.has(state.state.data?.status ?? '') ? 10_000 : false,
  });
  useEffect(() => {
    if (!searchId) return undefined;
    return subscribeToSearchProgress(searchId, (event) => {
      queryClient.setQueriesData<SearchResponse>({ queryKey: ['search', searchId] }, (current) =>
        current
          ? {
              ...current,
              status: event.status,
              progressPercent: event.progressPercent,
              progressMessage: event.progressMessage,
              summary: {
                ...current.summary,
                discovered: event.discovered,
                duplicatesRemoved: event.duplicatesRemoved,
                withinRadius: event.withinRadius,
              },
              ...(event.errorCode ? { errorCode: event.errorCode } : {}),
            }
          : current,
      );
      if (!activeStatuses.has(event.status)) {
        void queryClient.invalidateQueries({ queryKey: ['search', searchId] });
        void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
        void queryClient.invalidateQueries({ queryKey: ['search-history'] });
      }
    });
  }, [queryClient, searchId]);
  const search = query.data;
  const businesses = search?.places ?? [];
  const selectedBusiness = businesses.find((business) => business.id === selectedId);
  const location: SelectedLocation | undefined = search
    ? {
        placeId: 'search-center',
        name: search.locationName,
        formattedAddress: search.locationName,
        latitude: search.latitude,
        longitude: search.longitude,
      }
    : undefined;

  async function enrich(providerIds: string[]): Promise<void> {
    setEnrichingIds((current) => new Set([...current, ...providerIds]));
    setActionMessage(undefined);
    try {
      const result =
        providerIds.length === 1
          ? {
              businesses: [await getBusinessDetails(searchId, providerIds[0]!)],
              refreshed: 1,
              cached: 0,
              missing: 0,
            }
          : await enrichBusinesses(searchId, providerIds);
      await queryClient.invalidateQueries({ queryKey: ['search', searchId] });
      const msg = `Details ready for ${result.businesses.length} ${result.businesses.length === 1 ? 'business' : 'businesses'}${result.cached ? ` (${result.cached} cached)` : ''}.`;
      setActionMessage(msg);
      toast.success('Details Refreshed', msg);
    } catch (error) {
      const msg =
        error instanceof ApiClientError ? error.message : 'Business details could not be loaded.';
      setActionMessage(msg);
      toast.error('Refresh Failed', msg);
    } finally {
      setEnrichingIds((current) => {
        const next = new Set(current);
        for (const providerId of providerIds) next.delete(providerId);
        return next;
      });
    }
  }

  async function saveSingleLead(business: BusinessResult): Promise<void> {
    if (!search) return;
    try {
      await saveLead(search.id, business);
      setSavedProviderIds((prev) => new Set([...prev, business.providerId, business.id]));
      setActionMessage(`${business.name} saved to your CRM.`);
      toast.success('Lead Saved', `${business.name} has been added to your CRM.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['saved-leads'] }),
        queryClient.invalidateQueries({ queryKey: ['lead-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['search', searchId] }),
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save lead.';
      setActionMessage(msg);
      toast.error('Save Failed', msg);
    }
  }

  async function saveSelectedLeads(): Promise<void> {
    if (!search || selectedProviderIds.size === 0) return;
    setIsSavingSelected(true);
    setActionMessage(undefined);
    try {
      const selectedBusinesses = businesses.filter((b) => selectedProviderIds.has(b.providerId));
      let successCount = 0;
      for (const b of selectedBusinesses) {
        try {
          await saveLead(search.id, b);
          setSavedProviderIds((prev) => new Set([...prev, b.providerId, b.id]));
          successCount++;
        } catch {
          // continue saving remaining
        }
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['saved-leads'] }),
        queryClient.invalidateQueries({ queryKey: ['lead-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['search', searchId] }),
      ]);
      const msg = `Successfully saved ${successCount} ${successCount === 1 ? 'lead' : 'leads'} to your CRM.`;
      setActionMessage(msg);
      toast.success('Leads Saved', msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save selected leads.';
      setActionMessage(msg);
      toast.error('Save Failed', msg);
    } finally {
      setIsSavingSelected(false);
    }
  }

  function currentExportFilters() {
    return {
      ...(resultQuery.name ? { name: resultQuery.name } : {}),
      ...(resultQuery.maxDistanceMeters === undefined
        ? {}
        : { maxDistanceMeters: resultQuery.maxDistanceMeters }),
      ...(resultQuery.minLeadScore === undefined ? {} : { minLeadScore: resultQuery.minLeadScore }),
      ...(resultQuery.minDataQuality === undefined
        ? {}
        : { minDataQuality: resultQuery.minDataQuality }),
      ...(resultQuery.city ? { city: resultQuery.city } : {}),
      ...(resultQuery.district ? { district: resultQuery.district } : {}),
      ...(resultQuery.state ? { state: resultQuery.state } : {}),
      ...(resultQuery.pincode ? { pincode: resultQuery.pincode } : {}),
      ...(resultQuery.category ? { category: resultQuery.category } : {}),
      ...(resultQuery.type ? { type: resultQuery.type } : {}),
      ...(resultQuery.scale ? { scale: resultQuery.scale } : {}),
      contact: resultQuery.contact,
      website: resultQuery.website,
      addressQuality: resultQuery.addressQuality,
      crmStatus: resultQuery.crmStatus,
      sortBy: resultQuery.sortBy,
      sortOrder: resultQuery.sortOrder,
    };
  }

  async function selectAllResults(): Promise<void> {
    setIsSelectingAll(true);
    setActionMessage(undefined);
    try {
      const allResults = await getSearch(searchId, { ...resultQuery, page: 1, limit: 100 });
      setSelectedProviderIds(new Set(allResults.places.map((business) => business.providerId)));
      const msg =
        allResults.pagination.total > 100
          ? 'Selected the first 100 filtered results, which is the maximum per export.'
          : `Selected all ${allResults.places.length} filtered results.`;
      setActionMessage(msg);
      toast.info('Results Selected', msg);
    } catch (error) {
      const msg =
        error instanceof ApiClientError ? error.message : 'Results could not be selected.';
      setActionMessage(msg);
      toast.error('Selection Failed', msg);
    } finally {
      setIsSelectingAll(false);
    }
  }

  async function exportResults(mode: 'SELECTED' | 'FILTERED'): Promise<void> {
    setIsExporting(true);
    setActionMessage(undefined);
    try {
      if (mode === 'SELECTED') {
        await exportSearchXlsx(searchId, [...selectedProviderIds]);
      } else {
        await exportSearchXlsx(searchId, undefined, currentExportFilters());
      }
      const msg = 'Your XLSX export was generated and added to export history.';
      setActionMessage(msg);
      toast.success('Export Ready', 'Your XLSX export has been generated and downloaded.');
    } catch (error) {
      const msg =
        error instanceof ApiClientError ? error.message : 'The XLSX export could not be generated.';
      setActionMessage(msg);
      toast.error('Export Failed', msg);
    } finally {
      setIsExporting(false);
    }
  }

  if (query.isPending)
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 text-slate-300">
        Loading search…
      </main>
    );
  if (query.isError || !search)
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 p-6 text-center text-rose-300">
        <div>
          <p>
            {query.error instanceof ApiClientError
              ? query.error.message
              : 'The search could not be loaded.'}
          </p>
          <Button className="mt-4" onClick={() => void query.refetch()} variant="outline">
            Try again
          </Button>
        </div>
      </main>
    );

  return (
    <main className="min-h-screen bg-transparent text-white">
      <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-sky-300">
              {search.category}
            </p>
            <h1 className="mt-2 text-3xl font-bold">
              {search.businessType.replaceAll('_', ' ')} · {search.scale}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              {search.locationName} · Within {search.radiusMeters / 1000} KM
            </p>
            <p className="mt-2 text-sm text-slate-400">{search.progressMessage}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {selectedProviderIds.size > 0 ? (
              <>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  disabled={isSavingSelected}
                  onClick={() => void saveSelectedLeads()}
                >
                  <Save className="h-4 w-4" />
                  {isSavingSelected ? 'Saving…' : `Save ${selectedProviderIds.size} selected`}
                </Button>
                <Button
                  disabled={[...selectedProviderIds].some((id) => enrichingIds.has(id))}
                  onClick={() => void enrich([...selectedProviderIds])}
                  variant="outline"
                >
                  <RefreshCw className="h-4 w-4" />
                  Enrich {selectedProviderIds.size} selected
                </Button>
              </>
            ) : null}
            {search.status === 'COMPLETED' || search.status === 'PARTIAL' ? (
              <>
                <Button
                  disabled={isSelectingAll || search.pagination.total === 0}
                  onClick={() => void selectAllResults()}
                  variant="outline"
                >
                  {isSelectingAll ? 'Selecting…' : 'Select all results'}
                </Button>
                {selectedProviderIds.size ? (
                  <Button
                    onClick={() => {
                      setSelectedProviderIds(new Set());
                      toast.info('Selection Cleared', 'All business selections have been cleared.');
                    }}
                    variant="ghost"
                  >
                    Clear selection
                  </Button>
                ) : null}
                <Button
                  disabled={isExporting}
                  onClick={() => void exportResults('FILTERED')}
                  variant="outline"
                >
                  <Download className="h-4 w-4" />
                  {isExporting ? 'Generating…' : 'Export all filtered'}
                </Button>
                <Button
                  disabled={isExporting || selectedProviderIds.size === 0}
                  onClick={() => void exportResults('SELECTED')}
                  variant="outline"
                >
                  <Download className="h-4 w-4" />
                  Export selected ({selectedProviderIds.size})
                </Button>
              </>
            ) : null}
            {activeStatuses.has(search.status) ? (
              <Button
                onClick={() =>
                  void cancelSearch(search.id).then(() => {
                    toast.info('Search Cancelled', 'The search operation was cancelled.');
                    void queryClient.invalidateQueries({ queryKey: ['search', searchId] });
                  })
                }
                variant="outline"
              >
                <XCircle className="h-4 w-4" />
                Cancel search
              </Button>
            ) : null}
          </div>
        </div>
        {actionMessage ? <p className="mt-3 text-sm text-emerald-300">{actionMessage}</p> : null}
        {activeStatuses.has(search.status) ? (
          <Card className="mt-5 p-5">
            <div className="mb-2 flex justify-between text-sm">
              <span>{search.status}</span>
              <span>{search.progressPercent}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-sky-400 transition-all"
                style={{ width: `${search.progressPercent}%` }}
              />
            </div>
          </Card>
        ) : null}
        {search.status === 'FAILED' ? (
          <Card className="mt-5 border-rose-400/20 bg-rose-400/5 p-5 text-rose-200">
            {search.progressMessage}
          </Card>
        ) : null}
        {search.status === 'PARTIAL' || search.status === 'CANCELLED' ? (
          <Card className="mt-5 border-amber-300/20 bg-amber-300/5 p-5 text-amber-200">
            {search.progressMessage}
          </Card>
        ) : null}
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
          {[
            ['Businesses Found', search.summary.withinRadius],
            ['With Phone', search.summary.withPhone],
            ['With Website', search.summary.withWebsite],
            ['Without Website', search.summary.withoutWebsite],
            ['With Email', search.summary.withEmail],
            ['With Full Address', search.summary.withFullAddress],
            ['Saved Leads', Math.max(search.summary.savedLeads, savedProviderIds.size)],
          ].map(([label, value]) => (
            <Card className="p-4" key={label}>
              <p className="text-xs text-slate-400">{label}</p>
              <p className="mt-1 text-2xl font-bold">{value}</p>
            </Card>
          ))}
        </div>
        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(500px,.9fr)]">
          <section>
            <div className="mb-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <select
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm"
                onChange={(event) => {
                  setContactFilter(event.target.value as typeof contactFilter);
                  setPage(1);
                }}
                value={contactFilter}
              >
                <option value="all">All businesses</option>
                <option value="phone">Has phone</option>
                <option value="noPhone">No phone</option>
                <option value="email">Has email</option>
              </select>
              <select
                aria-label="Website filter"
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm"
                onChange={(event) => {
                  setWebsiteFilter(event.target.value as typeof websiteFilter);
                  setPage(1);
                }}
                value={websiteFilter}
              >
                <option value="all">Any website status</option>
                <option value="present">Has website</option>
                <option value="missing">No website</option>
              </select>
              <select
                aria-label="Maximum distance"
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm"
                onChange={(event) => {
                  setMaxDistanceMeters(event.target.value ? Number(event.target.value) : undefined);
                  setPage(1);
                }}
                value={maxDistanceMeters ?? ''}
              >
                <option value="">Any distance</option>
                <option value="1000">Within 1 KM</option>
                <option value="2000">Within 2 KM</option>
                <option value="3000">Within 3 KM</option>
                <option value="5000">Within 5 KM</option>
                <option value="10000">Within 10 KM</option>
                <option value="20000">Within 20 KM</option>
                <option value="30000">Within 30 KM</option>
                <option value="40000">Within 40 KM</option>
              </select>
              <select
                aria-label="Minimum lead score"
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm"
                onChange={(event) => {
                  setMinLeadScore(event.target.value ? Number(event.target.value) : undefined);
                  setPage(1);
                }}
                value={minLeadScore ?? ''}
              >
                <option value="">Any lead score</option>
                <option value="80">80+ Hot</option>
                <option value="60">60+ Warm</option>
                <option value="40">40+ Medium</option>
              </select>
            </div>
            <div className="mb-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <select
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm"
                aria-label="Category filter"
                value={categoryFilter}
                onChange={(event) => {
                  setCategoryFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Any category</option>
                <option value={search.category}>{search.category}</option>
              </select>
              <select
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm"
                aria-label="Type filter"
                value={typeFilter}
                onChange={(event) => {
                  setTypeFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Any type</option>
                <option value={businesses[0]?.type ?? ''}>
                  {businesses[0]?.type ?? search.businessType.replaceAll('_', ' ')}
                </option>
              </select>
              <select
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm"
                aria-label="Scale filter"
                value={scaleFilter ?? ''}
                onChange={(event) => {
                  setScaleFilter(
                    event.target.value
                      ? (event.target.value as SearchResultQuery['scale'])
                      : undefined,
                  );
                  setPage(1);
                }}
              >
                <option value="">Any scale</option>
                <option value={search.scale}>{search.scale}</option>
              </select>
              <select
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm"
                aria-label="Address quality"
                value={addressQuality}
                onChange={(event) => {
                  setAddressQuality(event.target.value as typeof addressQuality);
                  setPage(1);
                }}
              >
                <option value="all">Any address</option>
                <option value="full">Has full address</option>
                <option value="partial">Partial address</option>
              </select>
              <Input
                placeholder="City"
                value={city}
                onChange={(event) => {
                  setCity(event.target.value);
                  setPage(1);
                }}
              />
              <Input
                placeholder="District"
                value={district}
                onChange={(event) => {
                  setDistrict(event.target.value);
                  setPage(1);
                }}
              />
              <Input
                placeholder="State"
                value={stateFilter}
                onChange={(event) => {
                  setStateFilter(event.target.value);
                  setPage(1);
                }}
              />
              <Input
                placeholder="Pincode"
                value={pincode}
                onChange={(event) => {
                  setPincode(event.target.value);
                  setPage(1);
                }}
              />
              <select
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm"
                aria-label="Minimum data quality"
                value={minDataQuality ?? ''}
                onChange={(event) => {
                  setMinDataQuality(event.target.value ? Number(event.target.value) : undefined);
                  setPage(1);
                }}
              >
                <option value="">Any data quality</option>
                <option value="80">80%+</option>
                <option value="60">60%+</option>
                <option value="40">40%+</option>
              </select>
              <select
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm"
                aria-label="CRM status"
                value={crmStatus}
                onChange={(event) => {
                  setCrmStatus(event.target.value as typeof crmStatus);
                  setPage(1);
                }}
              >
                <option value="all">Any CRM status</option>
                {['NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'PROPOSAL', 'WON', 'LOST'].map(
                  (status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ),
                )}
              </select>
            </div>
            <div className="hidden overflow-x-auto rounded-2xl border border-white/10 lg:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/5 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="p-3">Select</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Scale</th>
                    <th className="p-3">Business Name</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Website</th>
                    <th className="p-3">Full Address</th>
                    <th className="p-3">Distance</th>
                    <th className="p-3">Lead Score</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {businesses.map((business) => (
                    <BusinessRow
                      business={business}
                      checked={selectedProviderIds.has(business.providerId)}
                      enriching={enrichingIds.has(business.providerId)}
                      isSaved={
                        Boolean(business.isSaved) ||
                        business.crmStatus !== 'NEW' ||
                        savedProviderIds.has(business.providerId) ||
                        savedProviderIds.has(business.id)
                      }
                      key={business.id}
                      onCheck={(checked) =>
                        setSelectedProviderIds((current) => {
                          const next = new Set(current);
                          if (checked) next.add(business.providerId);
                          else next.delete(business.providerId);
                          return next;
                        })
                      }
                      onEnrich={() => void enrich([business.providerId])}
                      onSave={() => void saveSingleLead(business)}
                      onSelect={setSelectedId}
                      selected={business.id === selectedId}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 lg:hidden">
              {businesses.map((business) => (
                <BusinessCard
                  business={business}
                  checked={selectedProviderIds.has(business.providerId)}
                  enriching={enrichingIds.has(business.providerId)}
                  isSaved={
                    Boolean(business.isSaved) ||
                    business.crmStatus !== 'NEW' ||
                    savedProviderIds.has(business.providerId) ||
                    savedProviderIds.has(business.id)
                  }
                  key={business.id}
                  onCheck={(checked) =>
                    setSelectedProviderIds((current) => {
                      const next = new Set(current);
                      if (checked) next.add(business.providerId);
                      else next.delete(business.providerId);
                      return next;
                    })
                  }
                  onEnrich={() => void enrich([business.providerId])}
                  onSave={() => void saveSingleLead(business)}
                  onSelect={setSelectedId}
                  selected={business.id === selectedId}
                />
              ))}
            </div>
            {businesses.length === 0 && !activeStatuses.has(search.status) ? (
              <Card className="p-8 text-center text-slate-400">
                No matching businesses were found.
              </Card>
            ) : null}
            {search.pagination.pages > 1 ? (
              <div className="mt-4 flex items-center justify-between gap-3">
                <Button
                  disabled={page <= 1 || query.isFetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  variant="outline"
                >
                  Previous
                </Button>
                <p className="text-sm text-slate-400">
                  Page {search.pagination.page} of {search.pagination.pages} ·{' '}
                  {search.pagination.total} results
                </p>
                <Button
                  disabled={page >= search.pagination.pages || query.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                  variant="outline"
                >
                  Next
                </Button>
              </div>
            ) : null}
          </section>
          <aside className="xl:sticky xl:top-4 xl:self-start">
            <LeadMap
              businesses={businesses}
              location={location}
              onSelectBusiness={setSelectedId}
              radiusMeters={search.radiusMeters}
              selectedBusinessId={selectedId}
            />
          </aside>
        </div>
      </div>
      {selectedBusiness ? (
        <BusinessDetailsDrawer
          business={selectedBusiness}
          enriching={enrichingIds.has(selectedBusiness.providerId)}
          isSaved={
            Boolean(selectedBusiness.isSaved) ||
            selectedBusiness.crmStatus !== 'NEW' ||
            savedProviderIds.has(selectedBusiness.providerId) ||
            savedProviderIds.has(selectedBusiness.id)
          }
          onClose={() => setSelectedId(undefined)}
          onEnrich={() => void enrich([selectedBusiness.providerId])}
          onSave={() => void saveSingleLead(selectedBusiness)}
          onAddNote={async (note) => {
            try {
              const saved = await saveLead(search.id, selectedBusiness);
              setSavedProviderIds(
                (prev) => new Set([...prev, selectedBusiness.providerId, selectedBusiness.id]),
              );
              await addLeadNote(saved.id, note);
              setActionMessage(`Note added to ${selectedBusiness.name}.`);
              toast.success('Note Added', `Note saved for ${selectedBusiness.name}.`);
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['search', searchId] }),
                queryClient.invalidateQueries({ queryKey: ['saved-leads'] }),
                queryClient.invalidateQueries({ queryKey: ['lead-overview'] }),
                queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
                queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] }),
              ]);
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Could not add note.';
              toast.error('Note Failed', msg);
            }
          }}
          onChangeStatus={async (status) => {
            try {
              const saved = await saveLead(search.id, selectedBusiness);
              setSavedProviderIds(
                (prev) => new Set([...prev, selectedBusiness.providerId, selectedBusiness.id]),
              );
              await updateSavedLead(saved.id, { status });
              setActionMessage(`${selectedBusiness.name} changed to ${status}.`);
              toast.success('Status Updated', `${selectedBusiness.name} moved to ${status}.`);
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['search', searchId] }),
                queryClient.invalidateQueries({ queryKey: ['saved-leads'] }),
                queryClient.invalidateQueries({ queryKey: ['lead-overview'] }),
                queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
                queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] }),
              ]);
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Could not update status.';
              toast.error('Update Failed', msg);
            }
          }}
        />
      ) : null}
    </main>
  );
}

function BusinessRow({
  business,
  selected,
  checked,
  isSaved,
  onSelect,
  onCheck,
  onSave,
  onEnrich,
  enriching,
}: {
  business: BusinessResult;
  selected: boolean;
  checked: boolean;
  isSaved?: boolean;
  onSelect: (id: string) => void;
  onCheck: (value: boolean) => void;
  onSave: () => void;
  onEnrich: () => void;
  enriching: boolean;
}) {
  return (
    <tr
      className={`cursor-pointer border-t border-white/10 ${selected ? 'bg-sky-400/10' : 'hover:bg-white/[.03]'}`}
      onClick={() => onSelect(business.id)}
    >
      <td className="p-3">
        <input
          aria-label={`Select ${business.name}`}
          checked={checked}
          onChange={(event) => onCheck(event.target.checked)}
          onClick={(event) => event.stopPropagation()}
          type="checkbox"
        />
      </td>
      <td className="p-3">{business.category}</td>
      <td className="p-3">{business.type}</td>
      <td className="p-3">{business.scale}</td>
      <td className="min-w-48 p-3 font-semibold">{business.name}</td>
      <td className="min-w-36 p-3">{business.phone ?? 'Not listed'}</td>
      <td className="min-w-36 p-3">
        {business.website ? (
          <a
            className="text-sky-300"
            href={contactLink(business.website)}
            onClick={(event) => event.stopPropagation()}
            rel="noreferrer"
            target="_blank"
          >
            {websiteLabel(business.website)}
          </a>
        ) : (
          <span className="text-amber-300">No website</span>
        )}
      </td>
      <td className="min-w-64 max-w-80 p-3 text-slate-300">{addressLabel(business)}</td>
      <td className="p-3">{formatDistance(business.distanceMeters)}</td>
      <td className="p-3 font-semibold text-sky-300">
        {business.leadScore}/100{' '}
        <span className="block text-[10px]">{scoreLabel(business.leadScore)}</span>
      </td>
      <td className="p-3">
        <div className="flex min-w-40 flex-col items-start gap-1 text-xs">
          <button
            className="text-sky-300"
            onClick={(event) => {
              event.stopPropagation();
              onSelect(business.id);
            }}
            type="button"
          >
            View Details
          </button>
          {isSaved ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
              <CheckCircle2 className="h-3 w-3" /> Saved
            </span>
          ) : (
            <button
              className="text-emerald-300 hover:underline"
              onClick={(event) => {
                event.stopPropagation();
                onSave();
              }}
              type="button"
            >
              Save Lead
            </button>
          )}
          <button
            className="text-slate-300 disabled:text-slate-600"
            disabled={!business.phone}
            onClick={(event) => {
              event.stopPropagation();
              void copyToClipboard(business.phone, 'Phone Number');
            }}
            type="button"
          >
            Copy Phone
          </button>
          <button
            className="text-slate-300 disabled:text-slate-600"
            disabled={!business.address.fullAddress}
            onClick={(event) => {
              event.stopPropagation();
              void copyToClipboard(business.address.fullAddress, 'Address');
            }}
            type="button"
          >
            Copy Address
          </button>
          {business.website ? (
            <a
              className="text-sky-300"
              href={contactLink(business.website)}
              onClick={(event) => {
                event.stopPropagation();
                toast.info('Opening Website', `Opening ${business.website}`);
              }}
              rel="noreferrer"
              target="_blank"
            >
              Visit Website
            </a>
          ) : (
            <span className="cursor-not-allowed text-slate-600" aria-disabled="true">
              Visit Website
            </span>
          )}
          <button
            className="text-slate-300 disabled:text-slate-600"
            disabled={enriching}
            onClick={(event) => {
              event.stopPropagation();
              onEnrich();
            }}
            type="button"
          >
            {enriching ? 'Loading…' : 'Refresh Details'}
          </button>
        </div>
      </td>
    </tr>
  );
}

function BusinessCard({
  business,
  selected,
  checked,
  isSaved,
  onSelect,
  onCheck,
  onSave,
  onEnrich,
  enriching,
}: {
  business: BusinessResult;
  selected: boolean;
  checked: boolean;
  isSaved?: boolean;
  onSelect: (id: string) => void;
  onCheck: (value: boolean) => void;
  onSave: () => void;
  onEnrich: () => void;
  enriching: boolean;
}) {
  return (
    <Card
      className={`p-4 ${selected ? 'border-sky-400/60' : ''}`}
      onClick={() => onSelect(business.id)}
    >
      <div className="flex justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          <input
            aria-label={`Select ${business.name}`}
            checked={checked}
            className="mt-1 h-4 w-4 shrink-0"
            onChange={(event) => onCheck(event.target.checked)}
            onClick={(event) => event.stopPropagation()}
            type="checkbox"
          />
          <div className="min-w-0">
            <h2 className="font-semibold">{business.name}</h2>
            <p className="text-xs text-slate-400">{business.category}</p>
            <p className="text-xs text-slate-400">
              {business.type} · {business.scale}
            </p>
          </div>
        </div>
        <span className="text-sm font-bold text-sky-300">{business.leadScore}/100</span>
      </div>
      <div className="mt-3 grid gap-2 text-sm">
        <p>
          <span className="text-slate-500">Phone</span>
          <br />
          {business.phone ?? 'Not listed'}
        </p>
        <p>
          <span className="text-slate-500">Website</span>
          <br />
          {business.website ? websiteLabel(business.website) : 'No website'}
        </p>
        <p>
          <span className="text-slate-500">Address</span>
          <br />
          {addressLabel(business)}
        </p>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm">
          <Phone className="h-4 w-4" />
          {business.phone ?? 'Not listed'}
        </p>
        <div className="flex gap-1 items-center">
          <Button
            onClick={(event) => {
              event.stopPropagation();
              onSelect(business.id);
            }}
            variant="outline"
          >
            View Details
          </Button>
          <Button
            aria-label={`Load details for ${business.name}`}
            disabled={enriching}
            onClick={(event) => {
              event.stopPropagation();
              onEnrich();
            }}
            size="icon"
            variant="ghost"
          >
            <RefreshCw className={`h-4 w-4 ${enriching ? 'animate-spin' : ''}`} />
          </Button>
          {isSaved ? (
            <span
              aria-label="Lead Saved"
              className="inline-flex h-9 items-center gap-1 rounded-md bg-emerald-500/10 px-2.5 text-xs font-semibold text-emerald-400"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Saved
            </span>
          ) : (
            <Button
              aria-label={`Save ${business.name}`}
              onClick={(event) => {
                event.stopPropagation();
                onSave();
              }}
              size="icon"
              variant="ghost"
            >
              <Save className="h-4 w-4 text-emerald-400" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
