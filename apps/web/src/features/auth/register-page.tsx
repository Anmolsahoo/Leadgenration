import { zodResolver } from '@hookform/resolvers/zod';
import { registerRequestSchema, type RegisterRequest } from '@leadsphere/contracts';
import { ArrowRight } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { AuthShell } from './auth-shell';
import { FormError } from './form-error';
import { useRegister } from './auth-hooks';
import { GoogleOAuthButton } from './google-oauth-button';

export function RegisterPage() {
  const registerUser = useRegister();
  const navigate = useNavigate();
  const form = useForm<RegisterRequest>({ resolver: zodResolver(registerRequestSchema) });

  const submit = form.handleSubmit(async (input) => {
    await registerUser.mutateAsync(input);
    await navigate('/login', {
      replace: true,
      state: { registrationSuccess: true },
    });
  });

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start organizing focused local business prospects."
      footer={
        <p>
          Already have an account?{' '}
          <Link className="font-semibold text-sky-300 hover:text-sky-200" to="/login">
            Log in
          </Link>
        </p>
      }
    >
      <form className="space-y-5" onSubmit={(event) => void submit(event)} noValidate>
        <FormError error={registerUser.error} />
        <label className="block text-sm font-medium">
          Your name
          <Input className="mt-2" autoComplete="name" {...form.register('displayName')} />
          {form.formState.errors.displayName && (
            <span className="mt-1.5 block text-xs text-red-300">
              {form.formState.errors.displayName.message}
            </span>
          )}
        </label>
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
            autoComplete="new-password"
            type="password"
            {...form.register('password')}
          />
          <span className="mt-1.5 block text-xs text-slate-500">
            At least 12 characters with uppercase, lowercase, and a number.
          </span>
          {form.formState.errors.password && (
            <span className="mt-1.5 block text-xs text-red-300">
              {form.formState.errors.password.message}
            </span>
          )}
        </label>
        <Button className="w-full" disabled={registerUser.isPending} size="large" type="submit">
          {registerUser.isPending ? 'Creating account…' : 'Create account'}
          {!registerUser.isPending && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>
      <GoogleOAuthButton />
    </AuthShell>
  );
}
