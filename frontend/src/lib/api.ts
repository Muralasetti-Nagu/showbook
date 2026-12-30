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

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

async function authRequest(path: string, body: unknown): Promise<AuthResponse> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error ?? "Something went wrong. Try again.");
  }
  return data as AuthResponse;
}

export function registerUser(name: string, email: string, password: string) {
  return authRequest("/auth/register", { name, email, password });
}

export function loginUser(email: string, password: string) {
  return authRequest("/auth/login", { email, password });
}

const TOKEN_KEY = "showbook_token";
const USER_KEY = "showbook_user";

export function saveAuth(auth: AuthResponse) {
  localStorage.setItem(TOKEN_KEY, auth.token);
  localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getSavedUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export interface HoldResponse {
  bookingId: string;
  status: string;
  totalAmountRupees: number;
  heldUntil: string;
  seatIds: string[];
}

export async function holdSeats(
  eventId: string,
  seatIds: string[]
): Promise<HoldResponse> {
  const token = getToken();
  const res = await fetch(`${API_URL}/bookings/hold`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ eventId, seatIds }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Could not hold seats. Please try again.");
  }
  return data;
}

export interface ConfirmResponse {
  bookingId: string;
  status: string;
  totalAmountRupees: number;
  ticketQrCode: string;
  seatIds: string[];
}

async function bookingAction<T>(path: string): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Something went wrong. Please try again.");
  }
  return data;
}

export function confirmBooking(bookingId: string) {
  return bookingAction<ConfirmResponse>(`/bookings/${bookingId}/confirm`);
}

export function cancelBooking(bookingId: string) {
  return bookingAction<{ bookingId: string; status: string; seatIds: string[] }>(
    `/bookings/${bookingId}/cancel`
  );
}