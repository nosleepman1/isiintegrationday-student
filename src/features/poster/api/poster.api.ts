import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';
import { ParticipantSchema } from '@/features/event/schemas/event.schema';

export const JySeraiResponseSchema = z.object({
  participant: ParticipantSchema,
  isNew: z.boolean(),
  interestedCount: z.number(),
  confirmedCount: z.number(),
});

export type JySeraiResponse = z.infer<typeof JySeraiResponseSchema>;

export function submitJySerai(formData: FormData): Promise<JySeraiResponse> {
  return apiRequest('/api/v1/public/jyserai', JySeraiResponseSchema, {
    method: 'POST',
    body: formData,
  });
}
