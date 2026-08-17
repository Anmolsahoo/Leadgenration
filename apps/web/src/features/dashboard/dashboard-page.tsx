import { FileSpreadsheet, History, Search, ShieldCheck, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { useCurrentUser } from '../auth/auth-hooks';
import { getDashboardSummary } from '../../lib/api';

export function DashboardPage() {
  const currentUser = useCurrentUser();
  const user = currentUser.data?.user;
  const summary = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: ({ signal }) => getDashboardSummary(signal),
  });

  return (
    <main className="min-h-screen bg-transparent px-6 py-8 text-white">
      <section className="mx-auto max-w-6xl py-12 lg:py-20">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-400">
          Secure Workspace
        </p>
        <h1 className="mt-3 text-4xl font-bold">Welcome, {user?.displayName}</h1>
        <p className="mt-3 max-w-2xl text-slate-400">
          Your authenticated LeadSphere workspace is ready. Choose an area and prepare a local
          business search.
        </p>
        <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ['Searches this month', summary.data?.searchesThisMonth ?? 0],
            ['Businesses discovered', summary.data?.businessesDiscovered ?? 0],
            ['Saved leads', summary.data?.savedLeads ?? 0],
            ['Hot leads', summary.data?.hotLeads ?? 0],
          ].map(([label, value]) => (
            <Card className="p-5" key={label}>
              <p className="text-xs text-slate-400">{label}</p>
              <p className="mt-2 text-3xl font-bold text-sky-300">{value}</p>
            </Card>
          ))}
        </div>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="large">
            <Link to="/search">
              <Search className="h-5 w-5" />
              Find leads
            </Link>
          </Button>
          <Button asChild size="large" variant="outline">
            <Link to="/leads">
              <Users className="h-5 w-5" />
              Saved leads
            </Link>
          </Button>
          <Button asChild size="large" variant="outline">
            <Link to="/history">
              <History className="h-5 w-5" />
              History
            </Link>
          </Button>
          <Button asChild size="large" variant="outline">
            <Link to="/exports">
              <FileSpreadsheet className="h-5 w-5" />
              Exports
            </Link>
          </Button>
        </div>
        <Card className="mt-10 max-w-xl p-6">
          <div className="flex items-start gap-4">
            <span className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div>
              <h2 className="font-semibold">Session protected</h2>
              <p className="mt-1 text-sm text-slate-400">
                Signed short-lived access token, rotating refresh session, and CSRF protection are
                active.
              </p>
              <p className="mt-4 text-sm text-slate-300">{user?.email}</p>
            </div>
          </div>
        </Card>
      </section>
    </main>
  );
}
