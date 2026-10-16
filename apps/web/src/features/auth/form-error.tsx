import { AlertCircle } from 'lucide-react';
import { ApiClientError } from '../../lib/api';

export function FormError({ error }: { error: unknown }) {
  if (!error) return null;

  let message = 'Something went wrong. Please try again.';
  const fieldErrors: string[] = [];

  if (error instanceof ApiClientError) {
    message = error.message;
    if (
      typeof error.details === 'object' &&
      error.details !== null &&
      'fields' in error.details &&
      typeof (error.details as Record<string, unknown>).fields === 'object'
    ) {
      const fieldsObj = (error.details as { fields: Record<string, unknown> }).fields;
      for (const [field, errs] of Object.entries(fieldsObj)) {
        if (Array.isArray(errs)) {
          for (const err of errs) {
            fieldErrors.push(`${field}: ${String(err)}`);
          }
        }
      }
    }
  } else if (error instanceof Error) {
    message = error.message;
  }

  return (
    <div
      className="flex flex-col gap-2 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200"
      role="alert"
    >
      <div className="flex items-center gap-2.5 font-medium">
        <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
        <span>{message}</span>
      </div>
      {fieldErrors.length > 0 && (
        <ul className="list-disc pl-6 text-xs text-red-300 space-y-0.5">
          {fieldErrors.map((err, idx) => (
            <li key={idx}>{err}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
