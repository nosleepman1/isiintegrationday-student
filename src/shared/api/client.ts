import { z } from 'zod';

export const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function resolveMediaUrl(path?: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return `${API_BASE_URL}${path}`;
}

export async function apiRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  const response = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers ?? {}),
    },
  });

  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new ApiError('Réponse serveur invalide', response.status);
    }
  }

  const envelopeSchema = z.object({
    success: z.boolean(),
    data: z.unknown().optional(),
    error: z.string().optional(),
  });

  const envelope = envelopeSchema.safeParse(parsed);
  if (!response.ok || !envelope.success || !envelope.data.success) {
    const message = envelope.success && envelope.data.error
      ? envelope.data.error
      : `Erreur serveur (${response.status})`;
    throw new ApiError(message, response.status);
  }

  const validated = schema.safeParse(envelope.data.data);
  if (!validated.success) {
    throw new ApiError('Format de données inattendu reçu du serveur', response.status);
  }
  return validated.data;
}
