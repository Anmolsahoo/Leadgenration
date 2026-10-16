import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  FieldExecutiveLoginRequest,
  LoginRequest,
  RegisterRequest,
} from '@leadsphere/contracts';
import * as api from '../../lib/api';

export const currentUserQueryKey = ['auth', 'current-user'] as const;

export function useCurrentUser() {
  return useQuery({
    queryKey: currentUserQueryKey,
    queryFn: api.getCurrentUser,
    retry: false,
    staleTime: 60_000,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginRequest) => api.login(input),
    onSuccess: (data) => {
      localStorage.setItem('leadsphere:last-activity-at', String(Date.now()));
      queryClient.setQueryData(currentUserQueryKey, data);
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: async (input: RegisterRequest) => {
      const result = await api.register(input);
      try {
        await api.logout();
      } catch {
        // Silently catch logout errors so registration success is never masked by cleanup failure
      }
      return result;
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.logout,
    onSettled: async () => {
      localStorage.removeItem('leadsphere:last-activity-at');
      queryClient.removeQueries({ queryKey: currentUserQueryKey });
      await queryClient.cancelQueries();
      queryClient.clear();
    },
  });
}

export function useFieldExecutiveLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: FieldExecutiveLoginRequest) => api.loginFieldExecutive(input),
    onSuccess: (data) => {
      localStorage.setItem('leadsphere:last-activity-at', String(Date.now()));
      queryClient.setQueryData(currentUserQueryKey, data);
    },
  });
}
