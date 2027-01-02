import type {
  FamilyDashboardResponse,
  FamilyProfileResponse,
  FamilyProfileUpdate,
} from '@mogzit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { refreshSession, useSession } from '../auth';

/** Keys include the account, so a later sign-in never sees the previous family's data. */
function useKey(name: string) {
  const session = useSession();
  return [name, session.status === 'authenticated' ? session.user.id : null];
}

export function useFamilyProfile() {
  return useQuery({
    queryKey: useKey('family-profile'),
    queryFn: async () => (await api<FamilyProfileResponse>('/me/profile')).data,
  });
}

/** Under 'notifications', so marking one as read anywhere refreshes the dashboard too. */
export function useDashboard() {
  const [, id] = useKey('');
  return useQuery({
    queryKey: ['notifications', 'family-dashboard', id],
    queryFn: async () => (await api<FamilyDashboardResponse>('/me/dashboard')).data,
  });
}

export function useSaveProfile() {
  const client = useQueryClient();
  const key = useKey('family-profile');
  return useMutation({
    mutationFn: async (input: FamilyProfileUpdate) =>
      (
        await api<FamilyProfileResponse>('/me/profile', {
          method: 'PATCH',
          body: JSON.stringify(input),
        })
      ).data,
    onSuccess: (data, input) => {
      client.setQueryData(key, data);
      // The header shows the account name.
      if (input.name) void refreshSession();
    },
  });
}

export function usePhoto(enabled: boolean) {
  const client = useQueryClient();
  const key = useKey('family-photo');
  const profileKey = useKey('family-profile');
  const photo = useQuery({
    queryKey: key,
    enabled,
    queryFn: async () => (await api<{ dataUrl: string }>('/me/avatar')).data.dataUrl,
  });
  const change = useMutation({
    /** No file removes the photo. */
    mutationFn: async (file: File | null) => {
      const body = new FormData();
      if (file) body.set('photo', file);
      const init = file ? { method: 'POST', body } : { method: 'DELETE' };
      return (await api<FamilyProfileResponse>('/me/avatar', init)).data;
    },
    onSuccess: async (data) => {
      client.removeQueries({ queryKey: key });
      client.setQueryData(profileKey, data);
    },
  });
  return { src: enabled ? photo.data : undefined, change };
}
