import type { NannyProfileResponse } from '@mogzit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useSession } from '../auth';

// Keyed by user, so a second account in the same tab never sees cached data.
function useUserKey() {
  const session = useSession();
  return session.status === 'authenticated' ? session.user.id : '';
}

export function useProfile() {
  const user = useUserKey();
  return useQuery({
    queryKey: ['nanny-profile', user],
    queryFn: async () => (await api<NannyProfileResponse>('/me/nanny-profile')).data,
  });
}

export function usePhoto(hasPhoto: boolean) {
  const user = useUserKey();
  return useQuery({
    queryKey: ['nanny-photo', user],
    queryFn: async () => (await api<{ dataUrl: string }>('/me/avatar')).data.dataUrl,
    enabled: hasPhoto,
  });
}

export interface Change {
  path: '/me/nanny-profile' | '/me/availability' | '/me/avatar';
  method: 'PATCH' | 'PUT' | 'POST' | 'DELETE';
  body?: object | FormData;
}

/** Every write answers with the whole profile, which replaces the cached one. */
export function useSaveProfile() {
  const client = useQueryClient();
  const user = useUserKey();
  return useMutation({
    mutationFn: async ({ path, method, body }: Change) => {
      const payload = body === undefined || body instanceof FormData ? body : JSON.stringify(body);
      return (await api<NannyProfileResponse>(path, { method, body: payload })).data;
    },
    onSuccess: async (profile, { path }) => {
      client.setQueryData(['nanny-profile', user], profile);
      if (path === '/me/avatar') {
        await client.resetQueries({ queryKey: ['nanny-photo', user] });
      }
    },
  });
}
