import { useEffect, useState } from 'react';
import {
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { QrCode, Sparkles, Ticket } from 'lucide-react';
import { Toaster } from 'sonner';
import { usePublicEvent } from '@/features/event/hooks/useEvent';
import { PosterStudio } from '@/features/poster/components/PosterStudio';
import {
  TicketLookupSection,
  WavePaymentSection,
} from '@/features/ticketing/components/TicketingView';

const NAV_LINKS = [
  { to: '/jy-serai', label: "J'y serai", icon: Sparkles },
  { to: '/billetterie', label: 'Ticket Wave', icon: Ticket },
  { to: '/mon-billet', label: 'Mon Billet', icon: QrCode },
] as const;

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export function App() {
  const shouldReduceMotion = useReducedMotion();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data, isLoading, isError, refetch } = usePublicEvent();
  const [rememberedPhone, setRememberedPhone] = useState('');
  const [rememberedLastName, setRememberedLastName] = useState('');

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#F4F4F1] px-4 py-8">
        <div className="mx-auto max-w-5xl space-y-5">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-[#E6E6E1]" />
          <div className="h-[460px] animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#F4F4F1] px-6 text-center">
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

  return (
    <div className="min-h-[100dvh] bg-[#F4F4F1] pb-[calc(6rem+env(safe-area-inset-bottom))] text-[#0F172A] md:pb-12">
      <ScrollToTop />
      <Toaster position="top-center" richColors />

      {/* Solid Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5E0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <NavLink to="/jy-serai" className="flex min-w-0 items-center gap-3">
            <img
              src="/isi-logo.png"
              alt="Groupe ISI"
              className="h-9 w-9 shrink-0 rounded-lg object-contain sm:h-10 sm:w-10"
            />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold tracking-tight text-[#041F4E] sm:text-xl">
                {event.eventName}
              </h1>
              <p className="truncate text-[11px] font-semibold text-[#64748B]">
                {event.eventDate}
              </p>
            </div>
          </NavLink>

          {/* Desktop Router Navigation */}
          <nav
            aria-label="Navigation principale"
            className="hidden shrink-0 items-center gap-1 rounded-xl bg-[#F4F4F1] p-1 md:flex"
          >
            {NAV_LINKS.map((tab) => {
              const Icon = tab.icon;
              const active = pathname === tab.to;
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  className={`relative flex min-h-10 items-center gap-2 rounded-lg px-4 text-xs font-bold transition-[color] duration-150 ${
                    active ? 'text-white' : 'text-[#475569] hover:text-[#041F4E]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-route-pill"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 32 }
                      }
                      className="absolute inset-0 rounded-lg bg-[#041F4E]"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{tab.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Routed Views */}
      <main className="mx-auto max-w-5xl px-3 pt-4 sm:px-6 sm:pt-7">
        <Routes>
          <Route path="/" element={<Navigate to="/jy-serai" replace />} />
          <Route
            path="/jy-serai"
            element={
              <PosterStudio
                event={event}
                onRegistered={(p) => {
                  setRememberedPhone(p.phone);
                  setRememberedLastName(p.lastName);
                }}
                onGoToTicket={(phone) => {
                  setRememberedPhone(phone);
                  navigate('/billetterie');
                }}
              />
            }
          />
          <Route
            path="/billetterie"
            element={
              <WavePaymentSection
                event={event}
                initialPhone={rememberedPhone}
                onSubmitted={(p) => {
                  setRememberedPhone(p.phone);
                  setRememberedLastName(p.lastName);
                }}
                onGoToLookup={(phone, lastName) => {
                  setRememberedPhone(phone);
                  if (lastName) setRememberedLastName(lastName);
                  navigate('/mon-billet');
                }}
              />
            }
          />
          <Route
            path="/mon-billet"
            element={
              <TicketLookupSection
                event={event}
                initialPhone={rememberedPhone}
                initialLastName={rememberedLastName}
                onGoToWave={(phone) => {
                  setRememberedPhone(phone);
                  navigate('/billetterie');
                }}
              />
            }
          />
          <Route path="*" element={<Navigate to="/jy-serai" replace />} />
        </Routes>
      </main>

      {/* Mobile Bottom Dock with Safe Area */}
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-2xl border border-[#E4E4DF] bg-white/95 p-1.5 shadow-[0_10px_30px_-10px_rgba(4,31,78,0.22)] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-3 gap-1">
          {NAV_LINKS.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.to;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={`relative flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-xl transition-[color] duration-150 ${
                  active ? 'text-white' : 'text-[#64748B]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-route-pill"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 440, damping: 34 }
                    }
                    className="absolute inset-0 rounded-xl bg-[#041F4E]"
                  />
                )}
                <Icon className="relative z-10 h-4.5 w-4.5" strokeWidth={active ? 2.2 : 1.8} />
                <span className="relative z-10 text-[11px] font-bold">{tab.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
