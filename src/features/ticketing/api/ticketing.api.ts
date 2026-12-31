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

export const CheckPhoneResponseSchema = z.object({
  registered: z.boolean(),
});

export type LookupResponse = z.infer<typeof LookupResponseSchema>;
export type WaveSubmitResponse = z.infer<typeof WaveSubmitResponseSchema>;

export function checkPhoneRegistered(phone: string): Promise<{ registered: boolean }> {
  return apiRequest(
    `/api/v1/public/check-phone?phone=${encodeURIComponent(phone)}`,
    CheckPhoneResponseSchema,
  );
}

export function lookupByPhone(params: {
  phone: string;
  lastName?: string;
  code?: string;
}): Promise<LookupResponse> {
  const qs = new URLSearchParams({ phone: params.phone });
  if (params.lastName?.trim()) qs.set('lastName', params.lastName.trim());
  if (params.code?.trim()) qs.set('code', params.code.trim());
  return apiRequest(`/api/v1/public/lookup?${qs.toString()}`, LookupResponseSchema);
}

export function submitWaveProof(formData: FormData): Promise<WaveSubmitResponse> {
  return apiRequest('/api/v1/public/payments/wave', WaveSubmitResponseSchema, {
    method: 'POST',
    body: formData,
  });
}
