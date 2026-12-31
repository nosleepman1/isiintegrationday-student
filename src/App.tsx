import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
  const shouldReduceMotion = useReducedMotion();
  const { data, isLoading, isError, refetch } = usePublicEvent();
  const [activeTab, setActiveTab] = useState<ActiveTab>('jyserai');
  const [rememberedPhone, setRememberedPhone] = useState('');

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F4F4F1] px-4 py-8">
        <div className="mx-auto max-w-5xl space-y-5">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-[#E6E6E1]" />
          <div className="h-[460px] animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F4F1] px-6 text-center">
        <div className="rounded-2xl border border-[#E4E4DF] bg-white p-8 shadow-sm">
          <h1 className="text-lg font-extrabold text-[#041F4E]">Serveur momentanément indisponible</h1>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-5 min-h-12 rounded-xl bg-[#041F4E] px-6 text-sm font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#1863DC] active:scale-[0.97]"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  const { event } = data;

  const navTabs: Array<{ id: ActiveTab; label: string; icon: typeof Sparkles }> = [
    { id: 'jyserai', label: "J'y serai", icon: Sparkles },
    { id: 'wave', label: 'Ticket Wave', icon: Ticket },
    { id: 'ticket', label: 'Mon Billet', icon: QrCode },
  ];

  return (
    <div className="min-h-screen bg-[#F4F4F1] pb-24 text-[#0F172A] md:pb-12">
      <Toaster position="top-center" richColors />

      {/* Clean Solid Header — No AI gradients, no cluttered badges/location/price boxes */}
      <header className="border-b border-[#E5E5E0] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-3"
          >
            <img
              src="/isi-logo.png"
              alt="Groupe ISI"
              className="h-10 w-10 shrink-0 rounded-lg object-contain"
            />
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-[#041F4E] sm:text-xl">
                {event.eventName}
              </h1>
              <p className="text-[11px] font-semibold text-[#64748B]">
                {event.eventDate}
              </p>
            </div>
          </motion.div>

          {/* Desktop Tab Switcher */}
          <nav
            aria-label="Navigation principale"
            className="hidden items-center gap-1 rounded-xl bg-[#F4F4F1] p-1 md:flex"
          >
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex min-h-10 items-center gap-2 rounded-lg px-4 text-xs font-bold transition-[color] duration-150 ${
                    active ? 'text-white' : 'text-[#475569] hover:text-[#041F4E]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#041F4E]"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-3 pt-4 sm:px-6 sm:pt-7">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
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
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Dock — Solid ISI Blue Active Pill */}
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-2xl border border-[#E4E4DF] bg-white/95 p-1.5 shadow-[0_10px_30px_-10px_rgba(4,31,78,0.22)] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-3 gap-1">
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
                className={`relative flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-xl transition-[color] duration-150 ${
                  active ? 'text-white' : 'text-[#64748B]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-tab-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-[#041F4E]"
                  />
                )}
                <Icon className="relative z-10 h-4.5 w-4.5" strokeWidth={active ? 2.2 : 1.8} />
                <span className="relative z-10 text-[11px] font-bold">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
