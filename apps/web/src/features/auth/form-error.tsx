import { AlertCircle } from 'lucide-react';
import { ApiClientError } from '../../lib/api';

export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  const message =
    error instanceof ApiClientError ? error.message : 'Something went wrong. Please try again.';

  return (
    <div
      className="flex gap-3 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200"
      role="alert"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
