const API_URL = "http://localhost:3000";

export interface Venue {
  id: string;
  name: string;
  city: string;
}

export interface ShowEvent {
  id: string;
  title: string;
  description: string | null;
  date: string;
  price: number; // paise in the database, API returns paise here
  totalSeats: number;
  venue: Venue;
}

export async function fetchEvents(): Promise<ShowEvent[]> {
  const res = await fetch(`${API_URL}/events`);
  if (!res.ok) {
    throw new Error("Could not load events");
  }
  return res.json();
}

export interface Seat {
  id: string;
  row: string;
  number: number;
  status: "AVAILABLE" | "HELD" | "BOOKED";
  heldUntil: string | null;
}

export interface SeatMapResponse {
  eventId: string;
  total: number;
  seats: Seat[];
}

export async function fetchSeats(eventId: string): Promise<SeatMapResponse> {
  const res = await fetch(`${API_URL}/events/${eventId}/seats`);
  if (!res.ok) {
    throw new Error("Could not load seats");
  }
  return res.json();
}