import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/ui/button';
import { getAuthProviders, startGoogleOAuth } from '../../lib/api';

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
      <path
        d="M21.6 12.23c0-.71-.06-1.4-.18-2.06H12v3.9h5.38a4.6 4.6 0 0 1-2 3.02v2.53h3.24c1.9-1.75 2.98-4.33 2.98-7.39Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.7 0 4.98-.9 6.63-2.38l-3.24-2.53c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.61A10 10 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.39 13.92A6 6 0 0 1 6.07 12c0-.67.12-1.32.32-1.92V7.47H3.04A10 10 0 0 0 2 12c0 1.61.38 3.14 1.04 4.53l3.35-2.61Z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.95c1.47 0 2.79.5 3.83 1.5l2.87-2.88A9.63 9.63 0 0 0 12 2a10 10 0 0 0-8.96 5.47l3.35 2.61C7.18 7.71 9.39 5.95 12 5.95Z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function GoogleOAuthButton() {
  const providers = useQuery({
    queryKey: ['auth', 'providers'],
    queryFn: ({ signal }) => getAuthProviders(signal),
    retry: false,
    staleTime: 5 * 60_000,
  });

  if (!providers.isPending && !providers.data?.google) return null;

  return (
    <>
      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-[.18em] text-slate-600">
        <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
      </div>
      <Button
        className="w-full bg-white text-slate-900 hover:bg-slate-100"
        disabled={providers.isPending}
        onClick={startGoogleOAuth}
        size="large"
        type="button"
        variant="outline"
      >
        <GoogleMark />
        {providers.isPending ? 'Checking Google sign-in…' : 'Continue with Google'}
      </Button>
    </>
  );
}
