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
      <div className="min-h-screen bg-[#F7F5F0] px-4 py-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="h-8 w-48 animate-pulse bg-[#E5E0D5]" />
          <div className="h-28 animate-pulse bg-[#EBE6DC]" />
          <div className="h-96 animate-pulse bg-[#EBE6DC]" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F5F0] px-6 text-center">
        <p className="text-xs font-bold tracking-[0.14em] text-[#575A63] uppercase">
          ISI Keur Massar · Portail Étudiant
        </p>
        <h1 className="mt-2 text-2xl font-extrabold text-[#111318]">
          Connexion serveur interrompue
        </h1>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-5 min-h-11 bg-[#13294B] px-6 text-sm font-bold text-white"
        >
          Réessayer
        </button>
      </div>
    );
  }

  const { event, interestedCount, confirmedCount } = data;

  const navTabs: Array<{ id: ActiveTab; label: string; icon: typeof Sparkles }> = [
    { id: 'jyserai', label: "J'y serai", icon: Sparkles },
    { id: 'wave', label: 'Ticket Wave', icon: Ticket },
    { id: 'ticket', label: 'Mon Billet', icon: QrCode },
  ];

  return (
    <div className="min-h-screen bg-[#F7F5F0] pb-24 text-[#111318] md:pb-10">
      <Toaster position="top-center" richColors />

      {/* Compact Mobile-First Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#DCD7CC] bg-[#F7F5F0]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('jyserai')}
            className="flex items-center gap-2 text-left"
          >
            <span className="bg-[#13294B] px-2 py-1 text-[11px] font-extrabold tracking-wider text-white uppercase">
              ISI
            </span>
            <span className="text-xs font-bold tracking-tight text-[#111318] sm:text-sm">
              Intégration 2026
            </span>
          </button>

          {/* Mobile quick price badge */}
          {event.ticketingEnabled && (
            <span className="border border-[#13294B]/20 bg-white px-2.5 py-1 text-[11px] font-bold text-[#13294B] tabular-nums md:hidden">
              {formatFCFA(event.ticketPrice)}
            </span>
          )}

          {/* Desktop Navigation */}
          <nav aria-label="Navigation principale" className="hidden items-center gap-1.5 md:flex">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-10 items-center gap-2 px-4 text-xs font-bold transition-[background-color,color] duration-150 ${
                    active
                      ? 'bg-[#13294B] text-white'
                      : 'text-[#3A3D45] hover:bg-[#EBE6DC]'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Compact Mobile-First Event Strip */}
      <section className="border-b border-[#DCD7CC] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:px-6 md:flex-row md:items-center md:justify-between md:py-6">
          <div>
            <p className="text-[10px] font-bold tracking-[0.14em] text-[#13294B] uppercase sm:text-xs">
              {event.subtitle}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#111318] sm:text-3xl">
              {event.eventName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#3A3D45]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Calendar className="h-3.5 w-3.5 text-[#13294B]" />
              {event.eventDate}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MapPin className="h-3.5 w-3.5 text-[#13294B]" />
              {event.eventLocation}
            </span>
            <span className="hidden font-bold text-[#13294B] tabular-nums md:inline">
              · {interestedCount} affiches · {confirmedCount} billets
            </span>
          </div>
        </div>
      </section>

      {/* Main Content */}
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
            onSubmitted={(phone) => setRememberedPhone(phone)}
            onGoToLookup={(phone) => {
              setRememberedPhone(phone);
              setActiveTab('ticket');
              window.scrollTo({ top: 0, behavior: 'smooth' });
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

      {/* Mobile-First Fixed Bottom Tab Navigation (Thumb Zone — Jakob's Law) */}
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DCD7CC] bg-white/98 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-3">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 transition-[color] duration-150 ${
                  active ? 'text-[#13294B]' : 'text-[#6B7280]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 inset-x-6 h-0.5 bg-[#13294B]" />
                )}
                <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.75} />
                <span className={`text-[11px] ${active ? 'font-bold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
