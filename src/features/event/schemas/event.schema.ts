import { z } from 'zod';

export const ClassOptionSchema = z.object({
  code: z.string(),
  label: z.string(),
  level: z.string(),
});

export const EventSettingsSchema = z.object({
  eventName: z.string(),
  subtitle: z.string(),
  eventDate: z.string(),
  eventLocation: z.string(),
  l1TicketPrice: z.number(),
  ticketPrice: z.number(),
  targetParticipants: z.number(),
  ticketingEnabled: z.boolean(),
  wavePaymentLink: z.string(),
  waveMerchantName: z.string(),
  wavePhone: z.string(),
  classes: z.array(ClassOptionSchema),
  updatedAt: z.string(),
});

export const PublicEventPayloadSchema = z.object({
  event: EventSettingsSchema,
  interestedCount: z.number(),
  confirmedCount: z.number(),
});

export const ParticipantSchema = z.object({
  id: z.string(),
  registrationCode: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string(),
  classCode: z.string(),
  classLabel: z.string(),
  level: z.string(),
  photoUrl: z.string().optional(),
  posterGenerated: z.boolean(),
  posterCount: z.number(),
  wantsTicket: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const PaymentSchema = z.object({
  id: z.string(),
  participantId: z.string(),
  method: z.enum(['WAVE', 'CASH']),
  amount: z.number(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  waveTransactionId: z.string().optional(),
  wavePayerPhone: z.string().optional(),
  note: z.string().optional(),
  rejectionReason: z.string().optional(),
  reviewedAt: z.string().nullable().optional(),
  createdAt: z.string(),
});

export const TicketSchema = z.object({
  id: z.string(),
  ticketCode: z.string(),
  qrPayload: z.string(),
  participantId: z.string(),
  paymentId: z.string(),
  paymentMethod: z.enum(['WAVE', 'CASH']),
  amount: z.number(),
  status: z.enum(['VALID', 'USED', 'REVOKED']),
  participantName: z.string(),
  participantPhone: z.string(),
  participantClass: z.string(),
  participantLevel: z.string(),
  participantPhotoUrl: z.string().optional(),
  issuedByName: z.string().optional(),
  issuedAt: z.string(),
  checkedInAt: z.string().nullable().optional(),
});

export type ClassOption = z.infer<typeof ClassOptionSchema>;
export type EventSettings = z.infer<typeof EventSettingsSchema>;
export type PublicEventPayload = z.infer<typeof PublicEventPayloadSchema>;
export type Participant = z.infer<typeof ParticipantSchema>;
export type Payment = z.infer<typeof PaymentSchema>;
export type Ticket = z.infer<typeof TicketSchema>;

export function getPriceForLevel(event: EventSettings, level?: string): number {
  if (level?.trim().toUpperCase() === 'L1' && event.l1TicketPrice > 0) {
    return event.l1TicketPrice;
  }
  return event.ticketPrice;
}
