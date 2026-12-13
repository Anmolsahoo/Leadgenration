import { zodResolver } from '@hookform/resolvers/zod';
import type { SelectedLocation } from '@leadsphere/contracts';
import { searchDraftSchema } from '@leadsphere/contracts';
import { CheckCircle2, Search } from 'lucide-react';
import type { ChangeEvent } from 'react';
import { lazy, Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { ApiClientError, createSearch } from '../../lib/api';
import { CATEGORY_TYPES, formatBusinessType } from './business-categories';
import { LocationSearch } from './location-search';

const LeadMap = lazy(() => import('./lead-map').then((module) => ({ default: module.LeadMap })));

const RADIUS_OPTIONS = [1000, 2000, 3000, 5000, 10_000, 20_000, 30_000, 40_000] as const;

function useOptionalQueryClient(): QueryClient | null {
  try {
    return useQueryClient();
  } catch {
    return null;
  }
}

const searchFormSchema = z.object({
  category: z.string().trim().min(1),
  businessType: z.string().trim().min(1, 'Choose a supported business category.').max(120),
  scale: z.enum(['Micro', 'Small', 'Medium', 'Large', 'Enterprise', 'Any Scale']),
  keyword: z.string().trim().max(120),
  radiusMeters: z.number().int().min(100).max(40_000),
});

interface FormValues {
  category: string;
  businessType: string;
  scale: 'Micro' | 'Small' | 'Medium' | 'Large' | 'Enterprise' | 'Any Scale';
  keyword: string;
  radiusMeters: number;
}

export function SearchPage() {
  const queryClient = useOptionalQueryClient();
  const [location, setLocation] = useState<SelectedLocation>();
  const [submitError, setSubmitError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [customRadius, setCustomRadius] = useState(false);
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(searchFormSchema),
    defaultValues: {
      category: 'Food & Hospitality',
      businessType: 'restaurant',
      scale: 'Any Scale',
      keyword: '',
      radiusMeters: 5000,
    },
  });
  const radiusMeters = watch('radiusMeters');
  const selectedCategory = watch('category');

  function handleLocationChange(value: SelectedLocation | undefined) {
    setLocation(value);
    setSubmitError(undefined);
    if (value) clearErrors('root.location');
  }

  async function prepareSearch(values: FormValues) {
    if (!location) {
      setError('root.location', { message: 'Search for a location and select a suggestion.' });
      return;
    }
    const parsed = searchDraftSchema.safeParse({ ...values, location });
    if (!parsed.success) return;
    setSubmitting(true);
    setSubmitError(undefined);
    try {
      const search = await createSearch(parsed.data);
      if (queryClient) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
          queryClient.invalidateQueries({ queryKey: ['search-history'] }),
          queryClient.invalidateQueries({ queryKey: ['searches'] }),
        ]);
      }
      await navigate(`/search/${search.id}`);
    } catch (error) {
      setSubmitError(
        error instanceof ApiClientError ? error.message : 'The search could not be started.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-transparent text-white">
      <div className="mx-auto grid max-w-[1500px] gap-6 px-3 py-4 sm:px-6 sm:py-6 lg:grid-cols-[430px_minmax(0,1fr)]">
        <section>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">
            Find leads
          </p>
          <h1 className="mt-1.5 text-2xl font-bold sm:text-3xl">Choose your search area</h1>
          <p className="mt-2 text-xs sm:text-sm leading-5 sm:leading-6 text-slate-400">
            Select a location, choose an industry and business type, and set the radius. Results are
            powered by Google Maps and filtered to match your exact selection.
          </p>

          <Card className="mt-5 sm:mt-6 p-4 sm:p-6">
            <form
              className="space-y-4 sm:space-y-5"
              onSubmit={(event) => void handleSubmit(prepareSearch)(event)}
            >
              <div>
                <label className="mb-2 block text-sm font-semibold" htmlFor="lead-location">
                  Location
                </label>
                <LocationSearch onChange={handleLocationChange} />
                {errors.root?.location ? (
                  <p className="mt-2 text-sm text-rose-300" role="alert">
                    {errors.root.location.message}
                  </p>
                ) : null}
                {location ? (
                  <p className="mt-2 flex gap-2 text-xs text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {location.formattedAddress}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold" htmlFor="category">
                  Category
                </label>
                <select
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm"
                  id="category"
                  {...register('category', {
                    onChange: (event: ChangeEvent<HTMLSelectElement>) => {
                      const selected = event.target.value;
                      if (selected === 'Other') {
                        setValue('businessType', '');
                      } else {
                        const types = CATEGORY_TYPES[selected as keyof typeof CATEGORY_TYPES];
                        setValue('businessType', types?.[0] ?? 'restaurant');
                      }
                    },
                  })}
                >
                  {[...Object.keys(CATEGORY_TYPES), 'Other'].map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold" htmlFor="businessType">
                  Business type
                </label>
                {selectedCategory === 'Other' ? (
                  <Input
                    id="businessType"
                    placeholder="Type custom business (e.g. solar panel dealer, cold storage, boutique)"
                    {...register('businessType')}
                  />
                ) : (
                  <select
                    className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm"
                    id="businessType"
                    {...register('businessType')}
                  >
                    {(
                      CATEGORY_TYPES[selectedCategory as keyof typeof CATEGORY_TYPES] ??
                      CATEGORY_TYPES['Food & Hospitality']
                    ).map((type: string) => (
                      <option key={type} value={type}>
                        {formatBusinessType(type)}
                      </option>
                    ))}
                  </select>
                )}
                {errors.businessType ? (
                  <p className="mt-2 text-sm text-rose-300">{errors.businessType.message}</p>
                ) : null}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold" htmlFor="scale">
                  Scale
                </label>
                <select
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm"
                  id="scale"
                  {...register('scale')}
                >
                  {['Any Scale', 'Micro', 'Small', 'Medium', 'Large' /*, 'Enterprise' */].map(
                    (scale) => (
                      <option key={scale} value={scale}>
                        {scale}
                      </option>
                    ),
                  )}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold" htmlFor="keyword">
                  Keyword <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <Input
                  id="keyword"
                  placeholder="e.g. rooftop solar, solar EPC, commercial"
                  {...register('keyword')}
                />
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-semibold">Radius</legend>
                <div className="grid grid-cols-3 gap-2">
                  {RADIUS_OPTIONS.map((radius) => (
                    <button
                      className={`rounded-xl border px-3 py-2 text-sm transition ${!customRadius && radiusMeters === radius ? 'border-sky-400 bg-sky-400/15 text-sky-200' : 'border-white/10 bg-slate-950/50 text-slate-300 hover:border-white/25'}`}
                      key={radius}
                      onClick={() => {
                        setCustomRadius(false);
                        setValue('radiusMeters', radius, { shouldValidate: true });
                      }}
                      type="button"
                    >
                      {radius / 1000} KM
                    </button>
                  ))}
                  <button
                    className={`rounded-xl border px-3 py-2 text-sm transition ${customRadius ? 'border-sky-400 bg-sky-400/15 text-sky-200' : 'border-white/10 bg-slate-950/50 text-slate-300'}`}
                    onClick={() => setCustomRadius(true)}
                    type="button"
                  >
                    Custom
                  </button>
                </div>
                {customRadius ? (
                  <div className="mt-3">
                    <label className="sr-only" htmlFor="customRadius">
                      Custom radius in kilometres
                    </label>
                    <Input
                      id="customRadius"
                      max={40}
                      min={0.1}
                      onChange={(event) =>
                        setValue('radiusMeters', Math.round(Number(event.target.value) * 1000), {
                          shouldValidate: true,
                        })
                      }
                      placeholder="0.1–40 KM"
                      step={0.1}
                      type="number"
                    />
                  </div>
                ) : null}
                {errors.radiusMeters ? (
                  <p className="mt-2 text-sm text-rose-300">
                    Radius must be between 0.1 and 40 KM.
                  </p>
                ) : null}
              </fieldset>

              <Button className="w-full" disabled={submitting} size="large" type="submit">
                <Search className="h-5 w-5" />
                {submitting ? 'Starting search…' : 'Find leads'}
              </Button>
              <p className="text-xs leading-5 text-slate-500">
                Results are fetched from Google Maps and filtered by your selected category and
                business type. Coverage depends on Google's data for the area.
              </p>
              {submitError ? (
                <p className="text-sm text-rose-300" role="alert">
                  {submitError}
                </p>
              ) : null}
            </form>
          </Card>
        </section>

        <section aria-label="Map preview" className="min-h-[280px] sm:min-h-[420px]">
          <Suspense
            fallback={
              <div className="grid min-h-[280px] sm:min-h-[420px] place-items-center rounded-2xl bg-slate-900 text-slate-400">
                Loading map…
              </div>
            }
          >
            <LeadMap location={location} radiusMeters={radiusMeters} />
          </Suspense>
        </section>
      </div>
    </main>
  );
}
