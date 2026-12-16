import { useSyncExternalStore } from "react";

export type User = {
  id: number;
  name: string;
  email: string;
  role: "Customer" | "Host";
};

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly path: string) {
    super(message);
    this.name = "ApiError";
  }
}

export class ApiNetworkError extends Error {
  constructor() {
    super("EV Share is temporarily unavailable. Check your connection and try again.");
    this.name = "ApiNetworkError";
  }
}

export function isTransientApiFailure(error: unknown): boolean {
  return error instanceof ApiNetworkError
    || (error instanceof ApiError && (error.status === 502 || error.status === 504));
}

function formatApiErrorDetail(detail: unknown): string | undefined {
  if (typeof detail === "string") return detail;
  if (!Array.isArray(detail)) return undefined;

  const issues: unknown[] = detail;
  const messages = issues.flatMap((issue: unknown) => {
    if (typeof issue !== "object" || issue === null || !("msg" in issue)) return [];
    const message = issue.msg;
    if (typeof message !== "string") return [];

    const location = "loc" in issue && Array.isArray(issue.loc)
      ? issue.loc.filter((part: unknown): part is string | number => typeof part === "string" || typeof part === "number")
        .filter((part: string | number) => part !== "body")
        .map((part: string | number) => String(part))
        .join(".")
      : "";
    return [location ? `${location}: ${message}` : message];
  });

  return messages.length ? messages.join("; ") : undefined;
}

export type Charger = {
  id: number;
  listingType?: "public" | "home";
  title: string;
  city: string;
  area: string;
  zone: string;
  connector_type: string;
  power_kw: number;
  price_per_kwh: number;
  availability: string;
  rating: number;
  reviews: number;
  latitude: number;
  longitude: number;
  is_available: boolean;
  photos: string[];
  exact_address?: string;
  arrival_instructions?: string;
};

export type Booking = {
  id: number;
  customer_name: string;
  charger_id: number;
  charger_title: string;
  city: string;
  area: string;
  booking_date: string;
  time_slot: string;
  vehicle: string;
  estimated_kwh: number;
  estimated_cost: number;
  status: "Pending" | "Accepted" | "Rejected" | "Completed" | "Cancelled";
  exact_address?: string | null;
  arrival_instructions?: string | null;
  charger_photos: string[];
  created_at: string;
};

export type ChargerPayload = {
  title: string;
  city: string;
  area: string;
  zone: string;
  connector_type: string;
  power_kw: number;
  price_per_kwh: number;
  availability: string;
  latitude: number;
  longitude: number;
  exact_address: string;
  arrival_instructions: string;
  photos: string[];
};

export type ChargerUpdatePayload = Omit<ChargerPayload, "photos" | "exact_address" | "arrival_instructions"> &
  Partial<Pick<ChargerPayload, "exact_address" | "arrival_instructions">>;

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
const API_RETRY_DELAY_MS = 1_200;

function getApiBaseUrl(): string {
  if (typeof window === "undefined") return API_URL;
  const hostname = window.location.hostname.toLowerCase();
  return hostname === "localhost" || hostname === "127.0.0.1" ? API_URL : "";
}

function isRetryableFetchError(reason: unknown): boolean {
  if (reason instanceof TypeError) return true;
  if (typeof reason !== "object" || reason === null) return false;

  if ("name" in reason && (reason.name === "AbortError" || reason.name === "TimeoutError")) return true;
  return "message" in reason && typeof reason.message === "string" && /timeout/i.test(reason.message);
}

function waitForRetry(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, API_RETRY_DELAY_MS));
}

async function fetchWithRetry(path: string, init: RequestInit): Promise<Response> {
  const url = `${getApiBaseUrl()}${path}`;
  let retried = false;

  while (true) {
    let response: Response;
    try {
      response = await fetch(url, init);
    } catch (reason) {
      if (!retried && isRetryableFetchError(reason)) {
        retried = true;
        await waitForRetry();
        continue;
      }
      throw new ApiNetworkError();
    }

    if (!retried && (response.status === 502 || response.status === 504)) {
      retried = true;
      await waitForRetry();
      continue;
    }
    return response;
  }
}

export function getToken(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem("evshare_token");
}

let cachedUserJson: string | null | undefined;
let cachedUser: User | null = null;
const sessionSubscribers = new Set<() => void>();

export function getSessionSnapshot(): User | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("evshare_user");
  if (raw === cachedUserJson) return cachedUser;
  cachedUserJson = raw;
  try {
    cachedUser = raw ? JSON.parse(raw) as User : null;
  } catch {
    localStorage.removeItem("evshare_user");
    cachedUserJson = null;
    cachedUser = null;
  }
  return cachedUser;
}

export function getServerSessionSnapshot(): null {
  return null;
}

export function subscribeToSession(callback: () => void) {
  sessionSubscribers.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === "evshare_user" || event.key === "evshare_token") callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    sessionSubscribers.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSavedUser() {
  return useSyncExternalStore(subscribeToSession, getSessionSnapshot, getServerSessionSnapshot);
}

function notifySessionChange() {
  sessionSubscribers.forEach((callback) => callback());
}

export function getSavedUser(): User | null {
  return getSessionSnapshot();
}

export function saveSession(token: string, user: User) {
  localStorage.setItem("evshare_token", token);
  cachedUserJson = JSON.stringify(user);
  localStorage.setItem("evshare_user", cachedUserJson);
  cachedUser = user;
  notifySessionChange();
}

export function clearSession() {
  localStorage.removeItem("evshare_token");
  localStorage.removeItem("evshare_user");
  cachedUserJson = null;
  cachedUser = null;
  notifySessionChange();
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  authenticated = false,
  optionalAuthentication = false
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (authenticated || optionalAuthentication) {
    const token = getToken();
    if (!token && authenticated) throw new Error("Please sign in to continue.");
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  let response: Response;
  try {
    response = await fetchWithRetry(path, { ...init, headers });
  } catch {
    throw new ApiNetworkError();
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data?.detail;
    throw new ApiError(
      formatApiErrorDetail(detail) ?? `Request failed (${response.status}).`,
      response.status,
      path
    );
  }
  return data as T;
}

export const api = {
  me: () => request<User>("/api/auth/me", {}, false, true),
  register: (body: { name: string; email: string; password: string; role: User["role"] }) =>
    request<{ access_token: string; user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  login: (body: { email: string; password: string; role: User["role"] }) =>
    request<{ access_token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  chargers: (filters: Record<string, string | number | boolean | undefined> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== "") params.set(key, String(value));
    });
    return request<Charger[]>(`/api/chargers${params.size ? `?${params}` : ""}`);
  },
  myChargers: () => request<Charger[]>("/api/chargers/mine/details", {}, true),
  createCharger: (body: ChargerPayload) =>
    request<Charger>("/api/chargers", { method: "POST", body: JSON.stringify(body) }, true),
  updateCharger: (id: number, body: ChargerUpdatePayload & { is_available: boolean }) =>
    request<Charger>(`/api/chargers/${id}`, { method: "PUT", body: JSON.stringify(body) }, true),
  bookings: () => request<Booking[]>("/api/bookings", {}, true),
  createBooking: (body: {
    charger_id: number;
    booking_date: string;
    time_slot: string;
    vehicle: string;
    estimated_kwh: number;
  }) => request<Booking>("/api/bookings", { method: "POST", body: JSON.stringify(body) }, true),
  updateBooking: (id: number, status: Booking["status"]) =>
    request<Booking>(`/api/bookings/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    }, true),
  chat: (message: string) =>
    request<{ reply: string }>("/api/ai/chat", { method: "POST", body: JSON.stringify({ message }) })
};

