import { useEffect, useMemo, useState } from "react";
import {
  cancelBooking,
  confirmBooking,
  fetchSeats,
  getToken,
  holdSeats,
  type ConfirmResponse,
  type HoldResponse,
  type Seat,
  type ShowEvent,
} from "../lib/api";

interface Props {
  event: ShowEvent;
  onBack: () => void;
  onRequireAuth: () => void;
}

export default function SeatMap({ event, onBack, onRequireAuth }: Props) {
  const [seats, setSeats] = useState<Seat[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hold, setHold] = useState<HoldResponse | null>(null);
  const [holding, setHolding] = useState(false);
  const [holdError, setHoldError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [ticket, setTicket] = useState<ConfirmResponse | null>(null);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    fetchSeats(event.id)
      .then((data) => setSeats(data.seats))
      .catch(() => setError("Could not load seats. Is the backend running?"))
      .finally(() => setLoading(false));
  }, [event.id]);

  const rows = useMemo(() => {
    const grouped = new Map<string, Seat[]>();
    for (const seat of seats) {
      const row = grouped.get(seat.row) ?? [];
      row.push(seat);
      grouped.set(seat.row, row);
    }
    return [...grouped.entries()];
  }, [seats]);

  function toggleSeat(seat: Seat) {
    if (seat.status !== "AVAILABLE") return;
    setSelected((prev) =>
      prev.includes(seat.id)
        ? prev.filter((id) => id !== seat.id)
        : prev.length >= 10
          ? prev
          : [...prev, seat.id]
    );
  }

  async function handleHold() {
  setHoldError("");
  if (!getToken()) {
    onRequireAuth();
    return;
  }
  setHolding(true);
  try {
    const result = await holdSeats(event.id, selected);
    setHold(result);
  } catch (err) {
    setHoldError(
      err instanceof Error ? err.message : "Could not hold seats."
    );
  } finally {
    setHolding(false);
  }
}

async function refreshSeats() {
  const data = await fetchSeats(event.id);
  setSeats(data.seats);
}

async function handleConfirm() {
  if (!hold) return;
  setHoldError("");
  setActing(true);
  try {
    const result = await confirmBooking(hold.bookingId);
    setTicket(result);
    setHold(null);
    await refreshSeats();
  } catch (err) {
    setHoldError(err instanceof Error ? err.message : "Could not confirm.");
  } finally {
    setActing(false);
  }
}

async function handleCancel() {
  if (!hold) return;
  setHoldError("");
  setActing(true);
  try {
    await cancelBooking(hold.bookingId);
    setHold(null);
    setSelected([]);
    await refreshSeats();
  } catch (err) {
    setHoldError(err instanceof Error ? err.message : "Could not cancel.");
  } finally {
    setActing(false);
  }
}

  useEffect(() => {
    if (!hold) return;
    function tick() {
      const left = Math.max(
        0,
        Math.floor((new Date(hold!.heldUntil).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(left);
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [hold]);

  const countdown = `${Math.floor(secondsLeft / 60)}:${String(
    secondsLeft % 60
  ).padStart(2, "0")}`;

  const selectedSeats = seats.filter((s) => selected.includes(s.id));
  const totalRupees = (selected.length * event.price) / 100;

  return (
    <div className="animate-fade-up">
      <button
        onClick={onBack}
        className="text-sm font-medium text-sand transition hover:text-gold"
      >
        ← All shows
      </button>

      <h1 className="mt-4 font-display text-4xl font-bold">{event.title}</h1>
      <p className="mt-1 text-sand">
        {event.venue.name} · {event.venue.city} · ₹{event.price / 100} per seat
      </p>

      {loading && <p className="mt-12 text-sand">Opening the hall doors…</p>}
      {error && (
        <p className="mt-12 rounded-lg border border-red-900 bg-red-950 px-4 py-3 text-red-200">
          {error}
        </p>
      )}

      {!loading && !error && seats.length === 0 && (
        <p className="mt-12 text-sand">
          No seats exist for this event yet. Try Comedy Night Live.
        </p>
      )}

      {seats.length > 0 && (
        <>
          <div className="mx-auto mt-12 max-w-xl">
            <div className="h-2 rounded-full bg-gradient-to-r from-transparent via-gold to-transparent opacity-80" />
            <p className="mt-2 text-center text-[10px] uppercase tracking-[0.4em] text-sand">
              Stage
            </p>
          </div>

          <div className="mt-10 space-y-2 overflow-x-auto pb-2">
            {rows.map(([rowLabel, rowSeats]) => (
              <div key={rowLabel} className="flex items-center justify-center gap-2">
                <span className="w-6 text-right font-display text-sm font-bold text-sand">
                  {rowLabel}
                </span>
                {rowSeats.map((seat) => {
                  const isSelected = selected.includes(seat.id);
                  const base =
                    "h-9 w-9 shrink-0 rounded-t-lg rounded-b-md border text-[11px] font-semibold transition duration-150";
                  const style = isSelected
                    ? "border-gold bg-gold text-ink scale-110"
                    : seat.status === "AVAILABLE"
                      ? "border-sand bg-transparent text-cream hover:border-gold hover:text-gold hover:-translate-y-0.5 cursor-pointer"
                      : seat.status === "HELD"
                        ? "border-line bg-coal text-sand opacity-60 cursor-not-allowed"
                        : "border-line bg-ink text-line cursor-not-allowed";
                  return (
                    <button
                      key={seat.id}
                      disabled={seat.status !== "AVAILABLE"}
                      onClick={() => toggleSeat(seat)}
                      title={`${seat.row}${seat.number} — ${seat.status.toLowerCase()}`}
                      className={`${base} ${style}`}
                    >
                      {seat.status === "BOOKED" ? "✕" : seat.number}
                    </button>
                  );
                })}
                <span className="w-6 font-display text-sm font-bold text-sand">
                  {rowLabel}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm text-sand">
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 rounded border border-sand" /> Available
            </span>
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 rounded border border-gold bg-gold" /> Selected
            </span>
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 rounded border border-line bg-coal" /> Held
            </span>
            <span className="flex items-center gap-2">
              <span className="flex h-4 w-4 items-center justify-center rounded border border-line bg-ink text-[10px] text-line">
                ✕
              </span>
              Booked
            </span>
          </div>

          <div className="mx-auto mt-10 flex max-w-xl flex-col items-center justify-between gap-4 rounded-2xl border border-line bg-card px-6 py-5 sm:flex-row">
            <div className="text-center sm:text-left">
              <p className="text-sm text-sand">
                {selected.length === 0
                  ? "Select up to 10 seats"
                  : selectedSeats.map((s) => `${s.row}${s.number}`).join(", ")}
              </p>
              <p className="font-display text-2xl font-bold text-gold">
                ₹{totalRupees}
              </p>
            </div>
            {ticket ? (
  <div className="text-center sm:text-right">
    <p className="font-semibold text-gold">
      Booked — ₹{ticket.totalAmountRupees}
    </p>
    <p className="break-all text-xs text-sand">
      Ticket code: {ticket.ticketQrCode}
    </p>
    <button
      onClick={onBack}
      className="mt-2 rounded-full bg-gold px-5 py-2 text-sm font-semibold text-ink transition hover:bg-goldsoft"
    >
      Done
    </button>
  </div>
    ) : hold ? (
      <div className="text-center sm:text-right">
        <p className="font-semibold text-gold">
          Seats held — ₹{hold.totalAmountRupees}
        </p>
        <p className="text-sm text-sand">
          {secondsLeft > 0
            ? `Confirm within ${countdown}`
            : "Hold expired — go back and select again"}
        </p>
        <div className="mt-3 flex justify-center gap-3 sm:justify-end">
          <button
            onClick={handleCancel}
            disabled={acting}
            className="rounded-full border border-line px-5 py-2 text-sm font-semibold text-cream transition hover:border-red-400 hover:text-red-300 disabled:opacity-40"
          >
            Cancel hold
          </button>
          <button
            onClick={handleConfirm}
            disabled={acting || secondsLeft === 0}
            className="rounded-full bg-gold px-5 py-2 text-sm font-semibold text-ink transition hover:bg-goldsoft disabled:cursor-not-allowed disabled:opacity-40"
          >
            {acting ? "Working…" : "Confirm booking"}
          </button>
        </div>
      </div>
    ) : (
      <button
        onClick={handleHold}
        disabled={selected.length === 0 || holding}
        className="rounded-full bg-gold px-6 py-3 font-semibold text-ink transition enabled:hover:bg-goldsoft disabled:cursor-not-allowed disabled:opacity-40"
      >
        {holding ? "Holding…" : "Hold seats for 10 minutes"}
      </button>
    )}
          </div>
          {holdError && (
            <p className="mx-auto mt-4 max-w-xl rounded-lg border border-red-900 bg-red-950 px-4 py-3 text-center text-red-200">
              {holdError}
            </p>
          )}
        </>
      )}
    </div>
  );
}