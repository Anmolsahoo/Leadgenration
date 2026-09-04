import { useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { toast } from '../../components/ui/toast';
import { ApiClientError, downloadExport, getExportHistory } from '../../lib/api';

export function ExportsPage() {
  const query = useQuery({
    queryKey: ['export-history'],
    queryFn: ({ signal }) => getExportHistory(signal),
  });
  const [downloadingId, setDownloadingId] = useState<string>();
  const [message, setMessage] = useState<string>();

  async function download(id: string): Promise<void> {
    setDownloadingId(id);
    setMessage(undefined);
    try {
      await downloadExport(id);
      toast.success('Download Started', 'Your export file is downloading.');
    } catch (error) {
      const msg =
        error instanceof ApiClientError ? error.message : 'The export could not be downloaded.';
      setMessage(msg);
      toast.error('Download Failed', msg);
    } finally {
      setDownloadingId(undefined);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-white sm:px-6">
      <section className="mx-auto max-w-5xl py-10">
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-sky-300">Files</p>
        <h1 className="mt-2 text-3xl font-bold">Export history</h1>
        <p className="mt-2 text-slate-400">
          XLSX files are retained temporarily and remain accessible only to their owner.
        </p>
        {message ? <p className="mt-3 text-sm text-rose-300">{message}</p> : null}
        {query.isPending ? <p className="mt-8 text-slate-400">Loading exports…</p> : null}
        {query.isError ? (
          <Card className="mt-7 p-6 text-rose-300">
            Export history could not be loaded.
            <Button className="ml-3" onClick={() => void query.refetch()} variant="outline">
              Try again
            </Button>
          </Card>
        ) : null}
        <div className="mt-7 space-y-3">
          {query.data?.map((item) => (
            <Card
              className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              key={item.id}
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300">
                  <FileSpreadsheet className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{item.fileName ?? 'XLSX export'}</p>
                  <p className="mt-1 text-sm text-slate-400">
                    {item.recordCount} leads · {item.selectionMode.toLowerCase()} ·{' '}
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.status}
                    {item.expiresAt
                      ? ` · Expires ${new Date(item.expiresAt).toLocaleString()}`
                      : ''}
                  </p>
                </div>
              </div>
              <Button
                disabled={!item.downloadable || downloadingId === item.id}
                onClick={() => void download(item.id)}
                variant="outline"
              >
                <Download className="h-4 w-4" />
                {downloadingId === item.id ? 'Downloading…' : 'Download'}
              </Button>
            </Card>
          ))}
        </div>
        {!query.isPending && !query.isError && !query.data?.length ? (
          <Card className="mt-7 p-8 text-center text-slate-400">
            No exports yet. Generate one from a completed search.
          </Card>
        ) : null}
      </section>
    </main>
  );
}
