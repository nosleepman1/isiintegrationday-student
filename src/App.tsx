import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Calendar,
  MapPin,
  QrCode,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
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
  const shouldReduceMotion = useReducedMotion();
  const { data, isLoading, isError, refetch } = usePublicEvent();
  const [activeTab, setActiveTab] = useState<ActiveTab>('jyserai');
  const [rememberedPhone, setRememberedPhone] = useState('');

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F2F5FA]">
        <div className="h-44 animate-pulse rounded-b-[2rem] bg-[#13294B]" />
        <div className="mx-auto -mt-8 max-w-5xl px-4">
          <div className="h-[440px] animate-pulse rounded-3xl bg-white shadow-sm" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F2F5FA] px-6 text-center">
        <div className="rounded-3xl bg-white p-8 shadow-[0_12px_40px_-12px_rgba(19,41,75,0.16)]">
          <h1 className="text-xl font-extrabold text-[#0F172A]">Serveur momentanément indisponible</h1>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-5 min-h-12 rounded-xl bg-[#13294B] px-6 text-sm font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#1B3A6B] active:scale-[0.97]"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  const { event, interestedCount } = data;

  const navTabs: Array<{ id: ActiveTab; label: string; icon: typeof Sparkles }> = [
    { id: 'jyserai', label: "J'y serai", icon: Sparkles },
    { id: 'wave', label: 'Ticket Wave', icon: Ticket },
    { id: 'ticket', label: 'Mon Billet', icon: QrCode },
  ];

  return (
    <div className="min-h-screen bg-[#F2F5FA] pb-24 text-[#0F172A] md:pb-12">
      <Toaster position="top-center" richColors />

      {/* Modern Animated Event Hero Header */}
      <header className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-[#0B1B34] via-[#13294B] to-[#1E3F7A] text-white shadow-[0_18px_45px_-18px_rgba(11,27,52,0.55)]">
        {/* Decorative floating architectural rings */}
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full border border-[#D6A84F]/20 bg-[#D6A84F]/10 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full border border-white/10 bg-[#3B82F6]/15 blur-2xl"
        />

        <div className="relative mx-auto max-w-5xl px-4 pt-5 pb-11 sm:px-6 sm:pt-7 sm:pb-14">
          <div className="flex items-center justify-between gap-3">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-2.5"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#D6A84F] to-[#B68429] text-xs font-extrabold tracking-wider text-[#0B1B34] shadow-sm">
                ISI
              </span>
              <div className="leading-tight">
                <span className="block text-[10px] font-bold tracking-[0.16em] text-[#D6A84F] uppercase">
                  Campus Keur Massar
                </span>
                <span className="block text-xs font-semibold text-white/85">
                  Édition 2026
                </span>
              </div>
            </motion.div>

            {/* Live counter + price badge */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-2"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-md tabular-nums">
                <Users className="h-3.5 w-3.5 text-[#D6A84F]" />
                {interestedCount}
              </span>
              {event.ticketingEnabled && (
                <span className="rounded-full bg-[#D6A84F] px-3 py-1 text-[11px] font-extrabold text-[#0B1B34] tabular-nums shadow-sm">
                  {formatFCFA(event.ticketPrice)}
                </span>
              )}
            </motion.div>
          </div>

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 sm:mt-6"
          >
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {event.eventName}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-white/85 sm:text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 backdrop-blur-sm">
                <Calendar className="h-3.5 w-3.5 text-[#D6A84F]" />
                {event.eventDate}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 backdrop-blur-sm">
                <MapPin className="h-3.5 w-3.5 text-[#D6A84F]" />
                {event.eventLocation}
              </span>
            </div>
          </motion.div>

          {/* Desktop Animated Segmented Pill Switcher */}
          <div className="mt-6 hidden md:inline-flex rounded-2xl border border-white/15 bg-white/10 p-1 backdrop-blur-md">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex min-h-10 items-center gap-2 rounded-xl px-5 text-xs font-bold transition-[color] duration-150 ${
                    active ? 'text-[#0B1B34]' : 'text-white/85 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-white shadow-sm"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content overlapping Hero slightly for modern mobile-app depth */}
      <main className="relative z-10 mx-auto -mt-6 max-w-5xl px-3 sm:px-6 md:-mt-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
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

      {/* Floating Modern Mobile Bottom Dock */}
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-2xl border border-[#13294B]/10 bg-white/95 p-1.5 shadow-[0_14px_38px_-10px_rgba(11,27,52,0.28)] backdrop-blur-lg md:hidden"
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
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#0F2342] to-[#1D4ED8] shadow-sm"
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
