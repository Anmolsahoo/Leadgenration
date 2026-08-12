import { useEffect, useState, type PropsWithChildren } from 'react';
import { BrandLogo } from './brand-logo';

const splashSessionKey = 'leadsphere:splash-seen';

export function AppSplash({ children }: PropsWithChildren) {
  const [visible, setVisible] = useState(() => sessionStorage.getItem(splashSessionKey) !== 'true');

  useEffect(() => {
    if (!visible) return;
    const timeout = window.setTimeout(() => {
      sessionStorage.setItem(splashSessionKey, 'true');
      setVisible(false);
    }, 1100);
    return () => window.clearTimeout(timeout);
  }, [visible]);

  if (!visible) return children;

  return (
    <main
      aria-label="LeadSphere is starting"
      className="relative grid min-h-screen overflow-hidden bg-slate-950 px-6 text-white"
      role="status"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(56,189,248,.2),transparent_38%)]" />
      <div className="relative m-auto flex flex-col items-center text-center">
        <div className="splash-logo rounded-3xl border border-white/10 bg-white/[.04] p-5 shadow-2xl shadow-sky-950/50 backdrop-blur">
          <BrandLogo className="scale-110" />
        </div>
        <p className="mt-7 text-xs font-semibold uppercase tracking-[.32em] text-sky-300">
          Local business intelligence
        </p>
        <div className="mt-6 h-1 w-44 overflow-hidden rounded-full bg-white/10">
          <span className="splash-progress block h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-300" />
        </div>
      </div>
    </main>
  );
}
