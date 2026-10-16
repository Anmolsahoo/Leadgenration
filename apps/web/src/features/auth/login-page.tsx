import { zodResolver } from '@hookform/resolvers/zod';
import {
  fieldExecutiveLoginRequestSchema,
  loginRequestSchema,
  type FieldExecutiveLoginRequest,
  type LoginRequest,
} from '@leadsphere/contracts';
import { ArrowRight, Eye, EyeOff, KeyRound, ShieldCheck, User } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { AuthShell } from './auth-shell';
import { FormError } from './form-error';
import { useFieldExecutiveLogin, useLogin } from './auth-hooks';
import { GoogleOAuthButton } from './google-oauth-button';

export function LoginPage() {
  const [isExecutiveLogin, setIsExecutiveLogin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const login = useLogin();
  const execLogin = useFieldExecutiveLogin();
  const navigate = useNavigate();
  const location = useLocation();

  const standardForm = useForm<LoginRequest>({ resolver: zodResolver(loginRequestSchema) });
  const execForm = useForm<FieldExecutiveLoginRequest>({
    resolver: zodResolver(fieldExecutiveLoginRequestSchema),
  });

  const fillAdmin = () => {
    if (isExecutiveLogin) {
      execForm.setValue('login', 'admin@leadsphere.com', { shouldValidate: true, shouldDirty: true });
      execForm.setValue('password', 'Password12345!', { shouldValidate: true, shouldDirty: true });
      execForm.setValue('accessCode', 'LS-ADMIN1', { shouldValidate: true, shouldDirty: true });
    } else {
      standardForm.setValue('email', 'admin@leadsphere.com', { shouldValidate: true, shouldDirty: true });
      standardForm.setValue('password', 'Password12345!', { shouldValidate: true, shouldDirty: true });
    }
  };

  const oauthError = new URLSearchParams(location.search).get('oauthError');
  const routeState = location.state as {
    from?: string;
    registrationSuccess?: boolean;
    sessionExpired?: boolean;
  } | null;

  const submitStandard = standardForm.handleSubmit(async (input) => {
    try {
      const sanitized = {
        ...input,
        email: input.email.trim(),
        password: input.password.trim(),
      };
      await login.mutateAsync(sanitized);
      await navigate(routeState?.from ?? '/dashboard', { replace: true });
    } catch {
      // Caught and handled via login.error in <FormError />
    }
  });

  const submitExec = execForm.handleSubmit(async (input) => {
    try {
      const sanitized = {
        ...input,
        login: input.login.trim(),
        password: input.password.trim(),
        accessCode: input.accessCode.trim(),
      };
      await execLogin.mutateAsync(sanitized);
      await navigate(routeState?.from ?? '/field-ops', { replace: true });
    } catch {
      // Caught and handled via execLogin.error in <FormError />
    }
  });

  return (
    <AuthShell
      title={isExecutiveLogin ? 'Executive Portal' : 'Welcome back'}
      subtitle={
        isExecutiveLogin
          ? 'Log in with your credentials and unique access code.'
          : 'Log in to continue building your lead pipeline.'
      }
      footer={
        <p>
          New to LeadSphere?{' '}
          <Link className="font-semibold text-sky-300 hover:text-sky-200" to="/register">
            Create an account
          </Link>
        </p>
      }
    >
      <div className="mb-4 flex rounded-xl border border-white/10 bg-white/[.04] p-1">
        <button
          type="button"
          onClick={() => setIsExecutiveLogin(false)}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium transition ${
            !isExecutiveLogin
              ? 'bg-sky-500 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <User className="h-3.5 w-3.5" />
          Standard Login
        </button>
        <button
          type="button"
          onClick={() => setIsExecutiveLogin(true)}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium transition ${
            isExecutiveLogin ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" />
          Field Executive & Manager
        </button>
      </div>

      <div className="mb-4 flex items-center justify-between rounded-xl border border-sky-500/20 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-sky-400 shrink-0" />
          <span>Need admin access? Use default credentials.</span>
        </div>
        <button
          type="button"
          onClick={fillAdmin}
          className="rounded-md bg-sky-500/20 px-2 py-1 font-semibold text-sky-300 hover:bg-sky-500/30 transition"
        >
          Autofill Admin
        </button>
      </div>

      {!isExecutiveLogin ? (
        <form className="space-y-5" onSubmit={(event) => void submitStandard(event)} noValidate>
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
            <Input
              className="mt-2"
              autoComplete="email"
              type="email"
              {...standardForm.register('email')}
            />
            {standardForm.formState.errors.email && (
              <span className="mt-1.5 block text-xs text-red-300">
                {standardForm.formState.errors.email.message}
              </span>
            )}
          </label>
          <label className="block text-sm font-medium">
            Password
            <div className="relative mt-2">
              <Input
                className="pr-10"
                autoComplete="current-password"
                type={showPassword ? 'text' : 'password'}
                {...standardForm.register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {standardForm.formState.errors.password && (
              <span className="mt-1.5 block text-xs text-red-300">
                {standardForm.formState.errors.password.message}
              </span>
            )}
          </label>
          <Button className="w-full" disabled={login.isPending} size="large" type="submit">
            {login.isPending ? 'Logging in…' : 'Log in'}
            {!login.isPending && <ArrowRight className="h-4 w-4" />}
          </Button>
          <GoogleOAuthButton />
        </form>
      ) : (
        <form className="space-y-5" onSubmit={(event) => void submitExec(event)} noValidate>
          <FormError error={execLogin.error} />
          <label className="block text-sm font-medium">
            Email or Employee ID
            <Input
              className="mt-2"
              autoComplete="username"
              placeholder="e.g. MGR-101, FE-101, or email"
              {...execForm.register('login')}
            />
            {execForm.formState.errors.login && (
              <span className="mt-1.5 block text-xs text-red-300">
                {execForm.formState.errors.login.message}
              </span>
            )}
          </label>
          <label className="block text-sm font-medium">
            Password
            <div className="relative mt-2">
              <Input
                className="pr-10"
                autoComplete="current-password"
                type={showPassword ? 'text' : 'password'}
                {...execForm.register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {execForm.formState.errors.password && (
              <span className="mt-1.5 block text-xs text-red-300">
                {execForm.formState.errors.password.message}
              </span>
            )}
          </label>
          <label className="block text-sm font-medium">
            Fixed Access Code / Token
            <Input
              className="mt-2 font-mono"
              placeholder="e.g. MGR-101, EXEC-101, or fixed code"
              autoComplete="one-time-code"
              {...execForm.register('accessCode')}
            />
            {execForm.formState.errors.accessCode && (
              <span className="mt-1.5 block text-xs text-red-300">
                {execForm.formState.errors.accessCode.message}
              </span>
            )}
            <span className="mt-1 block text-[11px] text-slate-400">
              Enter your assigned permanent access token or security code.
            </span>
          </label>
          <Button className="w-full" disabled={execLogin.isPending} size="large" type="submit">
            {execLogin.isPending ? 'Verifying & logging in…' : 'Access Portal'}
            {!execLogin.isPending && <ArrowRight className="h-4 w-4" />}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
