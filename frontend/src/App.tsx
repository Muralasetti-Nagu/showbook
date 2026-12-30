import { useEffect, useState } from "react";
import {
  clearAuth,
  fetchEvents,
  getSavedUser,
  type AuthUser,
  type ShowEvent,
} from "./lib/api";
import SeatMap from "./components/SeatMap";
import AuthForm from "./components/AuthForm";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function App() {
  const [events, setEvents] = useState<ShowEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<ShowEvent | null>(null);
  const [user, setUser] = useState<AuthUser | null>(() => getSavedUser());
  const [showAuth, setShowAuth] = useState(false);

  useEffect(() => {
    fetchEvents()
      .then(setEvents)
      .catch(() => setError("Could not load events. Is the backend running?"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-ink text-cream">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <div>
            <p className="font-display text-3xl font-black tracking-tight">
              Show<span className="text-gold">Book</span>
            </p>
            <p className="text-xs uppercase tracking-[0.3em] text-sand">
              The Grand Arena presents
            </p>
          </div>
        {user ? (
          <div className="flex items-center gap-4">
            <span className="text-sm text-sand">
              Hi, <span className="text-cream">{user.name}</span>
            </span>
            <button
              onClick={() => {
                clearAuth();
                setUser(null);
              }}
              className="rounded-full border border-line px-4 py-2 text-sm text-cream transition hover:border-gold hover:text-gold"
            >
              Log out
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowAuth(true)}
            className="rounded-full bg-gold px-5 py-2 text-sm font-semibold text-ink transition hover:bg-goldsoft"
          >
            Sign in
          </button>
        )}
        </div>
        </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        {selectedEvent ? (
        <SeatMap
          event={selectedEvent}
          onBack={() => setSelectedEvent(null)}
          onRequireAuth={() => setShowAuth(true)}
        />
      ) : (
        <>
        <h1 className="font-display text-5xl font-bold leading-tight">
          Tonight at the <span className="text-gold">Arena</span>
        </h1>
        <p className="mt-3 max-w-xl text-sand">
          Pick a show, choose your seats, and hold them for ten minutes while
          you decide. Your seat is yours the moment you hold it.
        </p>

        {loading && <p className="mt-12 text-sand">Raising the curtain…</p>}

        {error && (
          <p className="mt-12 rounded-lg border border-red-900 bg-red-950 px-4 py-3 text-red-200">
            {error}
          </p>
        )}

        {!loading && !error && events.length === 0 && (
          <p className="mt-12 text-sand">No shows scheduled yet.</p>
        )}

        <div className="mt-12 grid gap-6 sm:grid-cols-2">
          {events.map((event, i) => (
            <article
              key={event.id}
              onClick={() => setSelectedEvent(event)}
              style={{ animationDelay: `${i * 120}ms` }}
              className="animate-fade-up group flex cursor-pointer overflow-hidden rounded-2xl border border-line bg-card transition duration-300 hover:-translate-y-1 hover:border-gold"
            >
              <div className="flex-1 p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">
                  {event.venue.name} · {event.venue.city}
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold leading-snug">
                  {event.title}
                </h2>
                <p className="mt-2 text-sm text-sand">
                  {formatDate(event.date)} · {formatTime(event.date)}
                </p>
                <p className="mt-4 text-sm font-medium text-goldsoft opacity-0 transition group-hover:opacity-100">
                  Choose your seats →
                </p>
              </div>

              <div className="relative flex w-28 shrink-0 flex-col items-center justify-center border-l border-dashed border-line bg-coal px-3 py-6 text-center">
                <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-ink" />
                <span className="absolute -bottom-3 -left-3 h-6 w-6 rounded-full bg-ink" />
                <p className="text-[10px] uppercase tracking-[0.2em] text-sand">
                  Admit one
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-gold">
                  ₹{event.price / 100}
                </p>
                <p className="mt-1 text-xs text-sand">
                  {event.totalSeats} seats
                </p>
              </div>
            </article>
          ))}
        </div>
      </>
    )}
    </main>

    {showAuth && (
      <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-4 py-10">
        <div className="w-full max-w-md">
          <p className="mb-4 text-center font-display text-2xl font-bold text-cream">
            Sign in to hold your seats
          </p>
          <AuthForm
            onSuccess={(u) => {
              setUser(u);
              setShowAuth(false);
            }}
            onClose={() => setShowAuth(false)}
          />
        </div>
      </div>
    )}

      <footer className="border-t border-line py-6 text-center text-xs text-sand">
        ShowBook — built with React, Node.js, PostgreSQL and Redis
      </footer>
    </div>
  );
}