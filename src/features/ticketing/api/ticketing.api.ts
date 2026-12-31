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

export const OTPRequestResponseSchema = z.object({
  sent: z.boolean(),
  normalizedPhone: z.string(),
  cooldownSeconds: z.number(),
  message: z.string(),
});

export type LookupResponse = z.infer<typeof LookupResponseSchema>;
export type WaveSubmitResponse = z.infer<typeof WaveSubmitResponseSchema>;
export type OTPRequestResponse = z.infer<typeof OTPRequestResponseSchema>;

export function checkPhoneRegistered(phone: string): Promise<{ registered: boolean }> {
  return apiRequest(
    `/api/v1/public/check-phone?phone=${encodeURIComponent(phone)}`,
    CheckPhoneResponseSchema,
  );
}

export function requestWhatsAppOTP(phone: string): Promise<OTPRequestResponse> {
  return apiRequest('/api/v1/public/otp/request', OTPRequestResponseSchema, {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
}

export function verifyWhatsAppOTP(phone: string, code: string): Promise<LookupResponse> {
  return apiRequest('/api/v1/public/otp/verify', LookupResponseSchema, {
    method: 'POST',
    body: JSON.stringify({ phone, code }),
  });
}

export function fetchMyStudentTicket(): Promise<LookupResponse> {
  return apiRequest('/api/v1/public/ticket/me', LookupResponseSchema);
}

export function logoutStudentTicket(): Promise<{ loggedOut: boolean }> {
  return apiRequest(
    '/api/v1/public/ticket/logout',
    z.object({ loggedOut: z.boolean() }),
    { method: 'POST' },
  );
}

export function submitWaveProof(formData: FormData): Promise<WaveSubmitResponse> {
  return apiRequest('/api/v1/public/payments/wave', WaveSubmitResponseSchema, {
    method: 'POST',
    body: formData,
  });
}
