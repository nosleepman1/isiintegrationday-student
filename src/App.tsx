import { useState } from 'react';
import { QrCode, Sparkles, Ticket } from 'lucide-react';
import { Toaster } from 'sonner';
import { usePublicEvent } from '@/features/event/hooks/useEvent';
import { PosterStudio } from '@/features/poster/components/PosterStudio';
import {
  TicketLookupSection,
  WavePaymentSection,
} from '@/features/ticketing/components/TicketingView';

type ActiveTab = 'jyserai' | 'wave' | 'ticket';

export function App() {
  const { data, isLoading, isError, refetch } = usePublicEvent();
  const [activeTab, setActiveTab] = useState<ActiveTab>('jyserai');
  const [rememberedPhone, setRememberedPhone] = useState('');

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] px-4 py-6">
        <div className="mx-auto max-w-xl space-y-3">
          <div className="h-6 w-40 animate-pulse bg-[#E5E0D5]" />
          <div className="h-80 animate-pulse bg-[#EBE6DC]" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F5F0] px-6 text-center">
        <h1 className="text-lg font-bold text-[#111318]">Serveur indisponible</h1>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-4 min-h-11 bg-[#13294B] px-6 text-sm font-bold text-white"
        >
          Réessayer
        </button>
      </div>
    );
  }

  const { event } = data;

  const navTabs: Array<{ id: ActiveTab; label: string; icon: typeof Sparkles }> = [
    { id: 'jyserai', label: "J'y serai", icon: Sparkles },
    { id: 'wave', label: 'Ticket', icon: Ticket },
    { id: 'ticket', label: 'Mon Billet', icon: QrCode },
  ];

  return (
    <div className="min-h-screen bg-[#F7F5F0] pb-20 text-[#111318]">
      <Toaster position="top-center" richColors />

      <main className="mx-auto max-w-5xl px-3 pt-3 sm:px-6 sm:pt-6">
        {activeTab === 'jyserai' && (
          <PosterStudio
            event={event}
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

      {/* Minimal Bottom Switcher Only (Zero Top Navbar) */}
      <nav
        aria-label="Modules"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DCD7CC] bg-white/98 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-md grid-cols-3">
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
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 transition-[color] duration-150 ${
                  active ? 'text-[#13294B]' : 'text-[#6B7280]'
                }`}
              >
                {active && <span className="absolute top-0 inset-x-6 h-0.5 bg-[#13294B]" />}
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
