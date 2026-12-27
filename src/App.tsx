import { useState } from 'react';
import { Calendar, MapPin, QrCode, Sparkles, Ticket } from 'lucide-react';
import { Toaster } from 'sonner';
import { usePublicEvent } from '@/features/event/hooks/useEvent';
import { PosterStudio } from '@/features/poster/components/PosterStudio';
import {
  TicketLookupSection,
  WavePaymentSection,
} from '@/features/ticketing/components/TicketingView';
import { formatFCFA } from '@/shared/lib/format';

type ActiveTab = 'jyserai' | 'wave' | 'ticket';

export function App() {
  const { data, isLoading, isError, refetch } = usePublicEvent();
  const [activeTab, setActiveTab] = useState<ActiveTab>('jyserai');
  const [rememberedPhone, setRememberedPhone] = useState('');

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F5F0]">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <div className="h-5 w-48 animate-pulse bg-[#E5E0D5]" />
          <div className="mt-6 h-16 w-3/4 animate-pulse bg-[#E5E0D5]" />
          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="h-[520px] animate-pulse bg-[#EBE6DC]" />
            <div className="h-[520px] animate-pulse bg-[#EBE6DC]" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F5F0] px-6 text-center">
        <p className="font-mono text-xs tracking-[0.14em] text-[#575A63] uppercase">
          ISI Keur Massar · Portail Étudiant
        </p>
        <h1 className="mt-2 font-serif text-4xl text-[#111318]">
          Serveur temporairement indisponible
        </h1>
        <p className="mt-2 max-w-md text-sm text-[#575A63]">
          Vérifiez que l&apos;API backend est démarrée puis réessayez.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-6 bg-[#13294B] px-5 py-2.5 text-sm font-medium text-[#F7F5F0]"
        >
          Réessayer
        </button>
      </div>
    );
  }

  const { event, interestedCount, confirmedCount } = data;

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#111318]">
      <Toaster position="bottom-right" richColors />

      {/* Minimalist Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#DCD7CC] bg-[#F7F5F0]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3.5">
          <button
            type="button"
            onClick={() => setActiveTab('jyserai')}
            className="flex items-baseline gap-2.5 text-left"
          >
            <span className="font-mono text-xs font-semibold tracking-[0.16em] text-[#13294B] uppercase">
              ISI Keur Massar
            </span>
            <span className="hidden font-mono text-[11px] text-[#575A63] sm:inline">
              · Intégration 2026
            </span>
          </button>

          <nav aria-label="Navigation principale" className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('jyserai')}
              className={`inline-flex min-h-9 items-center gap-1.5 px-3 py-1.5 font-mono text-xs transition-[background-color,color] duration-150 ${
                activeTab === 'jyserai'
                  ? 'bg-[#13294B] text-[#F7F5F0]'
                  : 'text-[#3A3D45] hover:bg-[#EBE6DC]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>J&apos;y serai</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wave')}
              className={`inline-flex min-h-9 items-center gap-1.5 px-3 py-1.5 font-mono text-xs transition-[background-color,color] duration-150 ${
                activeTab === 'wave'
                  ? 'bg-[#13294B] text-[#F7F5F0]'
                  : 'text-[#3A3D45] hover:bg-[#EBE6DC]'
              }`}
            >
              <Ticket className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Ticket Wave</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ticket')}
              className={`inline-flex min-h-9 items-center gap-1.5 px-3 py-1.5 font-mono text-xs transition-[background-color,color] duration-150 ${
                activeTab === 'ticket'
                  ? 'bg-[#13294B] text-[#F7F5F0]'
                  : 'text-[#3A3D45] hover:bg-[#EBE6DC]'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Mon E-Billet</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Editorial Hero Header — Compact & Direct so "J'y serai !" sits immediately in view */}
      <section className="mx-auto max-w-6xl px-6 pt-10 pb-8 sm:pt-14 sm:pb-10">
        <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="font-mono text-[11px] font-medium tracking-[0.16em] text-[#13294B] uppercase">
              {event.subtitle}
            </p>
            <h1 className="mt-2 font-serif text-5xl leading-[0.98] tracking-[-0.02em] text-[#111318] sm:text-6xl">
              {event.eventName}
            </h1>
          </div>

          <div className="flex flex-col gap-2 border-l border-[#DCD7CC] pl-5 font-mono text-xs text-[#3A3D45] lg:col-span-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#13294B]" strokeWidth={1.5} />
              <span>{event.eventDate}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#13294B]" strokeWidth={1.5} />
              <span>{event.eventLocation}</span>
            </div>
            <div className="mt-1 flex items-center gap-4 pt-2 border-t border-[#DCD7CC] tabular-nums">
              <span>
                <strong className="text-[#111318]">{interestedCount}</strong> affiches
              </span>
              <span>
                <strong className="text-[#13294B]">{confirmedCount}</strong> tickets validés
              </span>
              {event.ticketingEnabled && (
                <span className="ml-auto font-semibold text-[#1D4ED8]">
                  {formatFCFA(event.ticketPrice)}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Active View */}
      <main>
        {activeTab === 'jyserai' && (
          <PosterStudio
            event={event}
            interestedCount={interestedCount}
            onRegistered={(p) => setRememberedPhone(p.phone)}
            onGoToTicket={(phone) => {
              setRememberedPhone(phone);
              setActiveTab('wave');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'wave' && (
          <WavePaymentSection
            event={event}
            initialPhone={rememberedPhone}
            onSubmitted={(phone) => {
              setRememberedPhone(phone);
            }}
          />
        )}

        {activeTab === 'ticket' && (
          <TicketLookupSection
            event={event}
            initialPhone={rememberedPhone}
            onGoToWave={(phone) => {
              setRememberedPhone(phone);
              setActiveTab('wave');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </main>

      {/* Minimalist Footer */}
      <footer className="border-t border-[#DCD7CC] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-6 font-mono text-[11px] text-[#575A63] sm:flex-row sm:items-center">
          <span>COMITÉ D&apos;ORGANISATION · LICENCE 3 ISI KEUR MASSAR</span>
          <span>BILLETTERIE SÉCURISÉE PAR QR CODE SIGNÉ ANTI-DOUBLON</span>
        </div>
      </footer>
    </div>
  );
}
