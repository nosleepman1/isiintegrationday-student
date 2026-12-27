import { apiRequest } from '@/shared/api/client';
import { PublicEventPayloadSchema, type PublicEventPayload } from '../schemas/event.schema';

export function fetchPublicEvent(signal?: AbortSignal): Promise<PublicEventPayload> {
  return apiRequest('/api/v1/public/event', PublicEventPayloadSchema, { signal });
}
