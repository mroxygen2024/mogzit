import { KYC_NOTICE_VERSION, type KycSide, type VerificationResponse } from '@mogzit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useSession } from '../auth';

/** Keys include the account, so a later sign-in never sees the previous one's data. */
function useKey(...parts: string[]) {
  const session = useSession();
  return [...parts, session.status === 'authenticated' ? session.user.id : null];
}

export function useVerification() {
  return useQuery({
    queryKey: useKey('verification'),
    queryFn: async () => (await api<VerificationResponse>('/me/verification')).data,
  });
}

/** Identity images are not kept once the preview leaves the screen. */
export function usePreview(sessionId: string, side: KycSide, enabled: boolean) {
  return useQuery({
    queryKey: useKey('verification-preview', sessionId, side),
    enabled,
    gcTime: 0,
    queryFn: async () =>
      (await api<{ dataUrl: string }>(`/kyc/sessions/${sessionId}/documents/${side}`)).data.dataUrl,
  });
}

export function useVerificationActions() {
  const client = useQueryClient();
  const key = useKey('verification');
  const call = async (path: string, init: RequestInit) =>
    (await api<VerificationResponse>(path, init)).data;
  const onSuccess = (data: VerificationResponse) => client.setQueryData(key, data);
  const base = (id: string) => `/kyc/sessions/${id}`;

  return {
    start: useMutation({
      mutationFn: () =>
        call('/kyc/sessions', {
          method: 'POST',
          body: JSON.stringify({ consent: true, noticeVersion: KYC_NOTICE_VERSION }),
        }),
      onSuccess,
    }),
    upload: useMutation({
      mutationFn: ({ id, side, image }: { id: string; side: KycSide; image: Blob }) =>
        call(`${base(id)}/documents/${side}`, { method: 'PUT', body: image }),
      onSuccess,
    }),
    startLiveness: useMutation({
      mutationFn: async (id: string) =>
        (await api<{ expiresAt: string }>(`${base(id)}/liveness`, { method: 'POST' })).data,
    }),
    capture: useMutation({
      mutationFn: ({ id, image }: { id: string; image: Blob }) =>
        call(`${base(id)}/liveness/capture`, { method: 'PUT', body: image }),
      onSuccess,
    }),
    submit: useMutation({
      mutationFn: (id: string) => call(`${base(id)}/submit`, { method: 'POST' }),
      onSuccess,
    }),
    withdraw: useMutation({
      mutationFn: (id: string) => call(base(id), { method: 'DELETE' }),
      onSuccess,
    }),
  };
}
