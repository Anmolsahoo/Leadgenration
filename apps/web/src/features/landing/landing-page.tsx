import { ArrowRight, CheckCircle2, MapPin, Search, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../../components/brand-logo';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';

const workflow = [
  ['Choose location', 'Select a precise area using OpenStreetMap location search.'],
  ['Choose industry', 'Pick a business category or describe the companies you need.'],
  ['Discover businesses', 'Run a controlled, radius-aware search in the background.'],
  ['Qualify prospects', 'Filter, enrich, score, and organize promising local leads.'],
  ['Export or manage', 'Build your pipeline and create policy-compliant workbooks.'],
] as const;

export function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-slate-950 text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(circle_at_50%_-10%,rgba(14,165,233,0.26),transparent_58%)]" />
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

      <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:pb-32 lg:pt-24">
        <div>
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-300/10 px-4 py-2 text-sm text-sky-200">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Location intelligence for focused sales teams
          </div>
          <h1 className="max-w-3xl text-5xl font-bold leading-[1.05] tracking-[-0.04em] sm:text-6xl lg:text-7xl">
            Find local businesses. <span className="text-sky-300">Build better leads.</span>
          </h1>
          <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300 sm:text-xl">
            Search businesses around any location, qualify prospects, and organize your sales
            pipeline—all from one focused workspace.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="large">
              <Link to="/register">
                Start finding leads <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="large" variant="outline">
              <a href="#how-it-works">See how it works</a>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-400">
            {['OpenStreetMap data', 'Radius-aware results', 'User-owned CRM data'].map((item) => (
              <span className="flex items-center gap-2" key={item}>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" /> {item}
              </span>
            ))}
          </div>
        </div>

        <Card className="relative overflow-hidden p-4 shadow-2xl shadow-sky-950/40 sm:p-6">
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.025)_1px,transparent_1px)] bg-[size:32px_32px]" />
          <div className="relative rounded-xl border border-white/10 bg-slate-900/90 p-5">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-400">Lead discovery</p>
                <p className="mt-1 font-semibold">Bhubaneswar restaurants</p>
              </div>
              <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">
                Radius 5 km
              </span>
            </div>
            <div className="relative h-72 overflow-hidden rounded-lg bg-slate-800">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,.17),transparent_38%)]" />
              <div className="absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full border border-sky-400/50 bg-sky-400/5" />
              {[
                ['31%', '34%'],
                ['60%', '30%'],
                ['48%', '51%'],
                ['69%', '63%'],
                ['35%', '70%'],
              ].map(([left, top]) => (
                <MapPin
                  aria-hidden="true"
                  className="absolute h-6 w-6 -translate-x-1/2 -translate-y-full text-sky-300"
                  key={`${left}-${top}`}
                  style={{ left, top }}
                />
              ))}
              <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-slate-900 bg-sky-400 text-slate-950">
                <Search className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
          </div>
        </Card>
      </section>

      <section className="relative border-t border-white/10 bg-slate-900/50" id="how-it-works">
        <div className="mx-auto max-w-7xl px-6 py-24 lg:px-8">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-sky-300">
            How it works
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
            From an area on the map to an organized pipeline.
          </h2>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {workflow.map(([title, description], index) => (
              <Card className="p-5" key={title}>
                <span className="text-sm font-bold text-sky-300">0{index + 1}</span>
                <h3 className="mt-5 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
