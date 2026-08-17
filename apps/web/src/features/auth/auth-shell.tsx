import { CheckCircle2 } from 'lucide-react';
import type { PropsWithChildren, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../../components/brand-logo';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: PropsWithChildren<{ title: string; subtitle: string; footer: ReactNode }>) {
  return (
    <main className="grid min-h-screen bg-transparent text-white lg:grid-cols-[.9fr_1.1fr]">
      <section className="relative hidden overflow-hidden border-r border-white/10 bg-slate-900/60 backdrop-blur-xl px-12 py-10 lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(56,189,248,.18),transparent_42%)]" />
        <Link aria-label="LeadSphere home" className="relative w-fit" to="/">
          <BrandLogo className="w-60" full />
        </Link>
        <div className="relative my-auto max-w-lg">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-300">
            Focused prospecting
          </p>
          <h2 className="mt-4 text-4xl font-bold leading-tight">
            Build a local pipeline you can actually work.
          </h2>
          <div className="mt-8 space-y-4 text-slate-300">
            {[
              'Search precise geographic areas',
              'Qualify businesses without unnecessary API calls',
              'Keep your CRM work separate and secure',
            ].map((item) => (
              <p className="flex items-center gap-3" key={item}>
                <CheckCircle2 className="h-5 w-5 text-emerald-400" /> {item}
              </p>
            ))}
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link aria-label="LeadSphere home" className="mb-10 inline-flex lg:hidden" to="/">
            <BrandLogo />
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-slate-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-7 text-center text-sm text-slate-400">{footer}</div>
        </div>
      </section>
    </main>
  );
}
