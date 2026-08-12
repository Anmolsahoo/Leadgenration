import { zodResolver } from '@hookform/resolvers/zod';
import { loginRequestSchema, type LoginRequest } from '@leadsphere/contracts';
import { ArrowRight } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { AuthShell } from './auth-shell';
import { FormError } from './form-error';
import { useLogin } from './auth-hooks';
import { GoogleOAuthButton } from './google-oauth-button';

export function LoginPage() {
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();
  const form = useForm<LoginRequest>({ resolver: zodResolver(loginRequestSchema) });
  const oauthError = new URLSearchParams(location.search).get('oauthError');
  const routeState = location.state as {
    from?: string;
    registrationSuccess?: boolean;
    sessionExpired?: boolean;
  } | null;

  const submit = form.handleSubmit(async (input) => {
    await login.mutateAsync(input);
    await navigate(routeState?.from ?? '/dashboard', { replace: true });
  });

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to continue building your lead pipeline."
      footer={
        <p>
          New to LeadSphere?{' '}
          <Link className="font-semibold text-sky-300 hover:text-sky-200" to="/register">
            Create an account
          </Link>
        </p>
      }
    >
      <form className="space-y-5" onSubmit={(event) => void submit(event)} noValidate>
        {routeState?.registrationSuccess ? (
          <p
            className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-200"
            role="status"
          >
            Registration successful. Log in to open your dashboard.
          </p>
        ) : null}
        {routeState?.sessionExpired ? (
          <p
            className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-200"
            role="alert"
          >
            Your session ended after 25 minutes of inactivity. Please log in again.
          </p>
        ) : null}
        {oauthError ? (
          <p
            className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200"
            role="alert"
          >
            Google sign-in could not be completed. Please try again.
          </p>
        ) : null}
        <FormError error={login.error} />
        <label className="block text-sm font-medium">
          Email address
          <Input className="mt-2" autoComplete="email" type="email" {...form.register('email')} />
          {form.formState.errors.email && (
            <span className="mt-1.5 block text-xs text-red-300">
              {form.formState.errors.email.message}
            </span>
          )}
        </label>
        <label className="block text-sm font-medium">
          Password
          <Input
            className="mt-2"
            autoComplete="current-password"
            type="password"
            {...form.register('password')}
          />
          {form.formState.errors.password && (
            <span className="mt-1.5 block text-xs text-red-300">
              {form.formState.errors.password.message}
            </span>
          )}
        </label>
        <Button className="w-full" disabled={login.isPending} size="large" type="submit">
          {login.isPending ? 'Logging in…' : 'Log in'}
          {!login.isPending && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>
      <GoogleOAuthButton />
    </AuthShell>
  );
}
