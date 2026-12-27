import { useQuery } from '@tanstack/react-query';
import { fetchPublicEvent } from '../api/event.api';

export const eventKeys = {
  all: ['public-event'] as const,
};

export function usePublicEvent() {
  return useQuery({
    queryKey: eventKeys.all,
    queryFn: ({ signal }) => fetchPublicEvent(signal),
    staleTime: 60_000,
    gcTime: 10 * 60_000,
  });
}
