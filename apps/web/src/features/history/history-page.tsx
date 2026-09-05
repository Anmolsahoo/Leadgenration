import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/card';
import { getSearchHistory } from '../../lib/api';

export function HistoryPage() {
  const query = useQuery({
    queryKey: ['search-history'],
    queryFn: ({ signal }) => getSearchHistory(signal),
  });
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-white sm:px-6">
      <section className="mx-auto max-w-5xl py-10">
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-sky-300">Activity</p>
        <h1 className="mt-2 text-3xl font-bold">Search history</h1>
        <div className="mt-7 space-y-3">
          {query.data?.map((search) => (
            <Link className="block" key={search.id} to={`/search/${search.id}`}>
              <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 transition hover:border-sky-400/40">
                <div>
                  <p className="font-semibold capitalize">
                    {search.businessType.replaceAll('_', ' ')}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">{search.locationName}</p>
                </div>
                <div className="text-left sm:text-right border-t border-white/5 pt-2 sm:border-0 sm:pt-0">
                  <p className="text-sm font-medium text-sky-300">{search.status}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {new Date(search.createdAt).toLocaleString()}
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
        {!query.isPending && !query.data?.length ? (
          <Card className="mt-7 p-8 text-center text-slate-400">No searches yet.</Card>
        ) : null}
      </section>
    </main>
  );
}
