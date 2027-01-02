import type {
  CredentialOverview,
  DocumentType,
  ExperienceInput,
  ReferenceInput,
} from '@mogzit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, uploadFile } from '../../lib/api';
import { useSession } from '../auth';

/** Keys include the account, so a later sign-in never sees the previous one's data. */
function useKey(...parts: string[]) {
  const session = useSession();
  return [...parts, session.status === 'authenticated' ? session.user.id : null];
}

export function useCredentials() {
  return useQuery({
    queryKey: useKey('credentials'),
    queryFn: async () => (await api<CredentialOverview>('/me/credentials')).data,
  });
}

/** Not kept once the preview closes. */
export function useDocument(id: string) {
  return useQuery({
    queryKey: useKey('credential-document', id),
    gcTime: 0,
    queryFn: async () =>
      (await api<{ dataUrl: string }>(`/me/credentials/${id}/document`)).data.dataUrl,
  });
}

/** Every write answers with the whole overview. The profile shows badges, so it is refreshed. */
function useSaved() {
  const client = useQueryClient();
  const key = useKey('credentials');
  return (data: CredentialOverview) => {
    client.setQueryData(key, data);
    void client.invalidateQueries({ queryKey: ['nanny-profile'] });
  };
}

export function useUpload(type: DocumentType) {
  const [progress, setProgress] = useState(0);
  const mutation = useMutation({
    mutationFn: async (file: Blob) => {
      setProgress(0);
      return (await uploadFile<CredentialOverview>(`/me/credentials/${type}`, file, setProgress))
        .data;
    },
    onSuccess: useSaved(),
  });
  return { ...mutation, progress };
}

export function useSaveReference(id?: string) {
  return useMutation({
    mutationFn: async (input: ReferenceInput) =>
      (
        await api<CredentialOverview>(id ? `/me/references/${id}` : '/me/references', {
          method: id ? 'PUT' : 'POST',
          body: JSON.stringify(input),
        })
      ).data,
    onSuccess: useSaved(),
  });
}

export function useAddExperience() {
  return useMutation({
    mutationFn: async (input: ExperienceInput) =>
      (
        await api<CredentialOverview>('/me/experiences', {
          method: 'POST',
          body: JSON.stringify(input),
        })
      ).data,
    onSuccess: useSaved(),
  });
}

export function useRemove(kind: 'credentials' | 'experiences') {
  return useMutation({
    mutationFn: async (id: string) =>
      (await api<CredentialOverview>(`/me/${kind}/${id}`, { method: 'DELETE' })).data,
    onSuccess: useSaved(),
  });
}
