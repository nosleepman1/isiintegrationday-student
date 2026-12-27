import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';
import {
  ParticipantSchema,
  PaymentSchema,
  TicketSchema,
} from '@/features/event/schemas/event.schema';

export const LookupResponseSchema = z.object({
  participant: ParticipantSchema,
  latestPayment: PaymentSchema.nullable().optional(),
  ticket: TicketSchema.nullable().optional(),
});

export const WaveSubmitResponseSchema = z.object({
  payment: PaymentSchema,
  participant: ParticipantSchema,
});

export type LookupResponse = z.infer<typeof LookupResponseSchema>;
export type WaveSubmitResponse = z.infer<typeof WaveSubmitResponseSchema>;

export function lookupByPhone(phone: string): Promise<LookupResponse> {
  return apiRequest(
    `/api/v1/public/lookup?phone=${encodeURIComponent(phone)}`,
    LookupResponseSchema,
  );
}

export function submitWaveProof(formData: FormData): Promise<WaveSubmitResponse> {
  return apiRequest('/api/v1/public/payments/wave', WaveSubmitResponseSchema, {
    method: 'POST',
    body: formData,
  });
}
