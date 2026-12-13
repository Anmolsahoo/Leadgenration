import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  FileSpreadsheet,
  Layers,
  MapPin,
  PhoneCall,
  Sparkles,
  UserCheck,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../../components/brand-logo';
import { Button } from '../../components/ui/button';
import { LeadDiscoveryCard } from './lead-discovery-card';

const workflowSteps = [
  {
    step: '01',
    title: 'Pinpoint Location',
    subtitle: 'Search any city or postal area',
    icon: MapPin,
    badge: 'Google Maps Powered',
    badgeColor: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    description:
      'Select exact geographic coordinates with radius-controlled geocoding from 500m up to 40km.',
    previewTitle: 'Location Intelligence',
    previewBadge: 'Radius: 5.0 KM',
    previewContent: {
      type: 'location',
      location: 'Bhubaneswar, Odisha',
      coordinates: '20.2961° N, 85.8245° E',
      coverage: '78.5 sq km scanned area',
      speed: 'Cached & instant nominatim response',
    },
  },
  {
    step: '02',
    title: 'Target Specific Niche',
    subtitle: 'Choose industry & business scale',
    icon: Building2,
    badge: '12+ Industries',
    badgeColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    description:
      'Filter down to specific categories like Healthcare, Hospitality, Retail, Logistics, or IT Services.',
    previewTitle: 'Category & Scale Filter',
    previewBadge: 'Target: Restaurants',
    previewContent: {
      type: 'category',
      category: 'Food & Hospitality',
      scales: ['Micro', 'Small', 'Medium', 'Enterprise'],
      keywords: ['Organic Cafe', 'Fine Dining', 'Bistro', 'Cloud Kitchen'],
    },
  },
  {
    step: '03',
    title: 'Discover & Score',
    subtitle: 'Extract enriched lead profiles',
    icon: Zap,
    badge: 'AI Lead Scoring',
    badgeColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    description:
      'Instantly extract verified phone numbers, emails, websites, physical addresses, and quality scores.',
    previewTitle: 'Live Discovery Engine',
    previewBadge: 'Lead Score: 94/100',
    previewContent: {
      type: 'discovery',
      name: 'Grand Bay Culinary & Lounge',
      phone: '+91 98765 43210',
      email: 'contact@grandbaydining.com',
      address: 'Plot 42, Janpath Road, Saheed Nagar',
      status: 'HIGH INTENT LEAD',
    },
  },
  {
    step: '04',
    title: 'Assign & Track Activity',
    subtitle: 'Executive visits & follow-ups',
    icon: UserCheck,
    badge: 'Field CRM Tracking',
    badgeColor: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    description:
      'Assign leads to sales executives, schedule follow-ups, and record in-person field check-ins with notes.',
    previewTitle: 'Field Execution & Visits',
    previewBadge: 'Status: Assigned',
    previewContent: {
      type: 'crm',
      executive: 'Alex Executive (Senior Territory Lead)',
      visitPurpose: 'Product Demo & Commercial Scope',
      outcome: 'Proposal Requested',
      nextFollowUp: 'Tomorrow, 10:30 AM',
    },
  },
  {
    step: '05',
    title: 'Export & Close Deals',
    subtitle: 'Formatted Excel/XLSX workbooks',
    icon: FileSpreadsheet,
    badge: 'Instant Download',
    badgeColor: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    description:
      'Export audit-compliant Excel workbooks with custom data schemas or manage your full CRM pipeline directly.',
    previewTitle: 'Pipeline & Workbook Export',
    previewBadge: 'Ready for Export',
    previewContent: {
      type: 'export',
      format: 'Microsoft Excel (.xlsx)',
      fields: ['Business Name', 'Phone', 'Email', 'Address', 'Score', 'Owner'],
      policy: 'Fully GDPR/DPDP Compliant Data Export',
    },
  },
];

const highlights = [
  { label: 'Verified Global Data', value: '100% Verified B2B Data' },
  { label: 'Search Speed', value: '< 1.2s Average Query' },
  { label: 'Field CRM Support', value: 'Live Visits & Check-ins' },
  { label: 'Data Ownership', value: 'Zero Scraping Bans' },
];

export function LandingPage() {
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const currentStep = workflowSteps[activeStepIndex] ?? workflowSteps[0]!;

  return (
    <main className="min-h-screen overflow-hidden bg-transparent text-white">
      {/* Ambient top light beam */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(circle_at_50%_-10%,rgba(14,165,233,0.22),transparent_58%)]" />

      {/* Header */}
      <header className="relative mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-8">
        <Link aria-label="LeadSphere home" to="/">
          <BrandLogo />
        </Link>
        <nav className="flex items-center gap-2" aria-label="Primary navigation">
          <Button asChild variant="ghost">
            <Link to="/login">Log in</Link>
          </Button>
          <Button asChild>
            <Link to="/register">Get started</Link>
          </Button>
        </nav>
      </header>

      {/* Hero Section */}
      <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-20 pt-12 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:pb-28 lg:pt-20">
        <div>
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-300/10 px-4 py-2 text-sm text-sky-200 backdrop-blur-md">
            <Sparkles className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Location intelligence for focused sales teams
          </div>
          <h1 className="max-w-3xl text-5xl font-bold leading-[1.05] tracking-[-0.04em] sm:text-6xl lg:text-7xl">
            Find local businesses. <span className="text-sky-300">Build better leads.</span>
          </h1>
          <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300 sm:text-xl">
            Search businesses around any location, qualify prospects, track executive field visits,
            and organize your complete sales pipeline—all from one unified workspace.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button
              asChild
              size="large"
              className="shadow-lg shadow-sky-500/25 hover:shadow-sky-500/40"
            >
              <Link to="/register">
                Start finding leads <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              size="large"
              variant="outline"
              className="border-white/15 hover:bg-white/5"
            >
              <a href="#how-it-works">See how it works</a>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-400">
            {[
              'Google Maps data',
              'Radius-aware results',
              'Executive Field Tracking',
              'User-owned CRM',
            ].map((item) => (
              <span className="flex items-center gap-2 font-medium" key={item}>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" /> {item}
              </span>
            ))}
          </div>
        </div>

        {/* Hero Interactive Radar Card */}
        <LeadDiscoveryCard />
      </section>

      {/* Highlights Bar */}
      <section className="border-y border-white/10 bg-slate-950/40 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-6 py-8 lg:px-8">
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            {highlights.map((h) => (
              <div key={h.label} className="text-center sm:text-left">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {h.label}
                </p>
                <p className="mt-1 text-lg font-bold text-white sm:text-xl">{h.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="relative px-6 py-24 lg:px-8 lg:py-32" id="how-it-works">
        {/* Background glow behind how it works */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[800px] rounded-full bg-sky-500/5 blur-[160px]" />

        <div className="relative mx-auto max-w-7xl space-y-16">
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/20 bg-sky-400/10 px-3.5 py-1.5 text-xs font-semibold text-sky-300">
              <Layers className="h-3.5 w-3.5" />
              Simple 5-Step Process
            </div>
            <h2 className="text-3xl font-bold tracking-tight sm:text-5xl">
              From an area on the map to an{' '}
              <span className="text-sky-300">organized pipeline.</span>
            </h2>
            <p className="text-base text-slate-300 sm:text-lg">
              Designed specifically for fast sales teams: discover prospects, delegate to field
              executives, and close business with confidence.
            </p>
          </div>

          {/* Interactive Stepper Navigation Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {workflowSteps.map((s, index) => {
              const Icon = s.icon;
              const isActive = index === activeStepIndex;
              return (
                <button
                  key={s.step}
                  onClick={() => setActiveStepIndex(index)}
                  className={`group relative flex flex-col justify-between rounded-2xl border p-5 text-left transition-all duration-200 ${
                    isActive
                      ? 'border-sky-400/60 bg-sky-950/40 shadow-xl shadow-sky-950/60 ring-1 ring-sky-400/30'
                      : 'border-white/10 bg-slate-900/40 hover:border-white/20 hover:bg-slate-900/70'
                  }`}
                >
                  {/* Top Step Number & Icon */}
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-black tracking-widest ${
                          isActive ? 'text-sky-400' : 'text-slate-500 group-hover:text-slate-400'
                        }`}
                      >
                        {s.step}
                      </span>
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all ${
                          isActive
                            ? 'bg-sky-400 text-slate-950 shadow-md shadow-sky-400/30'
                            : 'bg-white/5 text-slate-400 group-hover:bg-white/10 group-hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>

                    {/* Step Title & Subtitle */}
                    <h3 className="mt-4 text-base font-bold text-white group-hover:text-sky-200 transition-colors">
                      {s.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400 leading-relaxed">{s.description}</p>
                  </div>

                  {/* Bottom Active Indicator Pill */}
                  <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${s.badgeColor}`}
                    >
                      {s.badge}
                    </span>
                    <ChevronRight
                      className={`h-4 w-4 transition-transform ${
                        isActive
                          ? 'text-sky-400 translate-x-1'
                          : 'text-slate-600 group-hover:text-slate-400'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Feature Demonstration Box */}
          <div className="overflow-hidden rounded-3xl border border-white/15 bg-slate-900/80 shadow-2xl backdrop-blur-2xl">
            <div className="border-b border-white/10 bg-slate-950/60 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-400/10 text-sky-400 font-bold text-xs">
                  {currentStep.step}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">{currentStep.previewTitle}</h4>
                  <p className="text-xs text-slate-400">{currentStep.subtitle}</p>
                </div>
              </div>
              <span className="rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-300">
                {currentStep.previewBadge}
              </span>
            </div>

            {/* Dynamic Step View Showcase */}
            <div className="p-6 lg:p-8">
              {currentStep.previewContent.type === 'location' && (
                <div className="grid gap-6 md:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-5 space-y-2">
                    <p className="text-xs font-semibold text-slate-400 uppercase">Selected Area</p>
                    <p className="text-lg font-bold text-white flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-sky-400" />
                      {currentStep.previewContent.location}
                    </p>
                    <p className="text-xs text-slate-400">
                      {currentStep.previewContent.coordinates}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-5 space-y-2">
                    <p className="text-xs font-semibold text-slate-400 uppercase">
                      Coverage Radius
                    </p>
                    <p className="text-lg font-bold text-emerald-400">5,000 Meters</p>
                    <p className="text-xs text-slate-400">{currentStep.previewContent.coverage}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-5 space-y-2">
                    <p className="text-xs font-semibold text-slate-400 uppercase">
                      Geocoding Engine
                    </p>
                    <p className="text-lg font-bold text-sky-300">Google Places & Geocoding</p>
                    <p className="text-xs text-slate-400">{currentStep.previewContent.speed}</p>
                  </div>
                </div>
              )}

              {currentStep.previewContent.type === 'category' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-400">Supported Business Scales:</span>
                    {currentStep.previewContent.scales?.map((scale) => (
                      <span
                        key={scale}
                        className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300"
                      >
                        {scale}
                      </span>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                    {currentStep.previewContent.keywords?.map((kw) => (
                      <div
                        key={kw}
                        className="rounded-xl border border-white/10 bg-slate-950/50 p-4 flex items-center gap-3"
                      >
                        <CheckCircle2 className="h-4 w-4 text-indigo-400 shrink-0" />
                        <span className="text-xs font-semibold text-slate-200">{kw}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {currentStep.previewContent.type === 'discovery' && (
                <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div>
                      <h4 className="text-base font-bold text-white">
                        {currentStep.previewContent.name}
                      </h4>
                      <p className="text-xs text-slate-400">{currentStep.previewContent.address}</p>
                    </div>
                    <span className="rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                      {currentStep.previewContent.status}
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <PhoneCall className="h-4 w-4 text-sky-400" />
                      <span>{currentStep.previewContent.phone}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <Zap className="h-4 w-4 text-amber-400" />
                      <span>{currentStep.previewContent.email}</span>
                    </div>
                  </div>
                </div>
              )}

              {currentStep.previewContent.type === 'crm' && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-5 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                      <UserCheck className="h-4 w-4 text-amber-400" />
                      Lead Assignment
                    </div>
                    <p className="text-sm font-bold text-white">
                      {currentStep.previewContent.executive}
                    </p>
                    <p className="text-xs text-slate-400">
                      Field Purpose:{' '}
                      <span className="text-slate-200">
                        {currentStep.previewContent.visitPurpose}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-5 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                      <CalendarCheck className="h-4 w-4 text-emerald-400" />
                      Executive Visit & Follow-Up
                    </div>
                    <p className="text-sm font-bold text-emerald-400">
                      {currentStep.previewContent.outcome}
                    </p>
                    <p className="text-xs text-amber-300">
                      Next Follow-Up: {currentStep.previewContent.nextFollowUp}
                    </p>
                  </div>
                </div>
              )}

              {currentStep.previewContent.type === 'export' && (
                <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                      <FileSpreadsheet className="h-4 w-4 text-cyan-400" />
                      {currentStep.previewContent.format}
                    </div>
                    <span className="text-xs text-emerald-400 font-medium">
                      {currentStep.previewContent.policy}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {currentStep.previewContent.fields?.map((f) => (
                      <span
                        key={f}
                        className="rounded-lg border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Conversion CTA */}
      <section className="relative px-6 pb-24 lg:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-r from-sky-950/60 via-slate-900/80 to-indigo-950/60 p-8 sm:p-14 text-center shadow-2xl backdrop-blur-xl">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(14,165,233,0.18),transparent_60%)]" />
          <div className="relative max-w-2xl mx-auto space-y-5">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Ready to supercharge your local sales prospecting?
            </h2>
            <p className="text-slate-300 text-sm sm:text-base">
              Create your LeadSphere workspace in seconds and start discovering verified business
              leads immediately.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
              <Button asChild size="large" className="shadow-xl shadow-sky-500/30">
                <Link to="/register">
                  Get Started Free <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="large"
                variant="outline"
                className="border-white/15 hover:bg-white/5"
              >
                <Link to="/login">Sign In</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
