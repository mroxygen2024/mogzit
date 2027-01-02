import type {
  KycDecision,
  KycQueueItem,
  KycQueueMeta,
  KycReviewDetail,
  KycReviewStatus,
} from '@mogzit/contracts';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useSession } from '../auth';

/** Keys include the reviewer, so a later sign-in never sees the previous one's data. */
export function useReviewerId() {
  const session = useSession();
  return session.status === 'authenticated' ? session.user.id : null;
}

export interface QueueFilters {
  status: KycReviewStatus;
  role: string;
  q: string;
}

export function useQueue(filters: QueueFilters) {
  return useInfiniteQuery({
    queryKey: ['kyc-queue', useReviewerId(), filters],
    initialPageParam: '',
    queryFn: async ({ pageParam }) => {
      const query = new URLSearchParams({ status: filters.status });
      if (filters.role) query.set('role', filters.role);
      if (filters.q) query.set('q', filters.q);
      if (pageParam) query.set('cursor', pageParam);
      const { data, meta } = await api<KycQueueItem[]>(`/admin/kyc?${query}`);
      return { data, meta: meta as unknown as KycQueueMeta };
    },
    getNextPageParam: (last) => last.meta.nextCursor,
  });
}

/** Evidence is fetched once per opening (each read is audited) and dropped on close. */
export function useReview(id: string) {
  return useQuery({
    queryKey: ['kyc-review', useReviewerId(), id],
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async () => (await api<KycReviewDetail>(`/admin/kyc/${encodeURIComponent(id)}`)).data,
  });
}

export function useDecision(id: string, onDone: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: KycDecision) =>
      api(`/admin/kyc/${encodeURIComponent(id)}/decision`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['kyc-queue'] });
      onDone();
    },
  });
}
