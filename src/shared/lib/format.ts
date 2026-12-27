export function formatFCFA(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} FCFA`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function buildWhatsAppShareUrl(eventName: string, fullName: string, classLabel: string): string {
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const text = `J'y serai ! ${fullName} (${classLabel}) participe à la ${eventName} — ISI Keur Massar. Crée ton affiche personnalisée ici : ${shareUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
