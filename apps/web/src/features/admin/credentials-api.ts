import type {
  CredentialDecision,
  CredentialQueueItem,
  CredentialQueueMeta,
  CredentialReviewDetail,
  CredentialStatus,
} from '@mogzit/contracts';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useReviewerId } from './verification-api';

export interface CredentialFilters {
  status: CredentialStatus;
  type: string;
  q: string;
}

export function useCredentialQueue(filters: CredentialFilters) {
  return useInfiniteQuery({
    queryKey: ['credential-queue', useReviewerId(), filters],
    initialPageParam: '',
    queryFn: async ({ pageParam }) => {
      const query = new URLSearchParams({ status: filters.status });
      if (filters.type) query.set('type', filters.type);
      if (filters.q) query.set('q', filters.q);
      if (pageParam) query.set('cursor', pageParam);
      const { data, meta } = await api<CredentialQueueItem[]>(`/admin/credentials?${query}`);
      return { data, meta: meta as unknown as CredentialQueueMeta };
    },
    getNextPageParam: (last) => last.meta.nextCursor,
  });
}

/** Fetched once per opening (each read is audited) and dropped on close. */
export function useCredentialReview(id: string) {
  return useQuery({
    queryKey: ['credential-review', useReviewerId(), id],
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async () =>
      (await api<CredentialReviewDetail>(`/admin/credentials/${encodeURIComponent(id)}`)).data,
  });
}

export function useCredentialDecision(id: string, onDone: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CredentialDecision) =>
      api(`/admin/credentials/${encodeURIComponent(id)}/decision`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['credential-queue'] });
      onDone();
    },
  });
}
