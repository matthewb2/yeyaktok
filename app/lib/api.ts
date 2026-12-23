import type { AvailabilityResponse, Reservation, SlotState, Store } from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export const DEMO_STORE_ID = "11111111-1111-1111-1111-111111111111";
export const DEMO_OWNER_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
export const DEMO_CUSTOMER_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `요청 실패 (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export function getStore(storeId: string) {
  return request<Store>(`/api/stores/${storeId}`);
}

export function getAvailability(storeId: string, date: string) {
  return request<AvailabilityResponse>(
    `/api/stores/${storeId}/availability?date=${encodeURIComponent(date)}`,
  );
}

export function getReservationsByDate(storeId: string, date: string) {
  return request<Reservation[]>(
    `/api/stores/${storeId}/reservations?date=${encodeURIComponent(date)}`,
  );
}

export function getMyReservations(storeId: string, customerId: string) {
  return request<Reservation[]>(
    `/api/stores/${storeId}/reservations?customerId=${encodeURIComponent(customerId)}`,
  );
}

export function getInbox(storeId: string) {
  return request<Reservation[]>(
    `/api/owner/inbox?storeId=${encodeURIComponent(storeId)}`,
  );
}

export function createReservation(input: {
  storeId: string;
  customerId: string;
  slotDate: string;
  timeSlot: string;
  guests: number;
  memo: string;
}) {
  return request<Reservation>("/api/reservations", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function decideReservation(
  reservationId: string,
  input: { ownerId: string; action: "CONFIRM" | "REJECT" | "PROPOSE"; proposedTimeSlot?: string | null },
) {
  return request<Reservation>(`/api/reservations/${reservationId}/decision`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function respondProposal(
  reservationId: string,
  input: { customerId: string; action: "ACCEPT" | "REJECT" },
) {
  return request<Reservation>(`/api/reservations/${reservationId}/proposal-response`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function toggleSlot(input: {
  storeId: string;
  ownerId: string;
  slotDate: string;
  timeSlot: string;
}) {
  return request<SlotState>("/api/owner/slots/toggle", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function streamUrl(storeId: string) {
  return `${API_BASE}/api/stream?storeId=${encodeURIComponent(storeId)}`;
}

export function formatKst(iso: string) {
  try {
    return new Intl.DateTimeFormat("ko-KR", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Seoul",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function todayKst() {
  // en-CA gives YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export type LoginResponse = {
  ok: number;
  item: {
    _id: number;
    email: string;
    name: string;
    type: string;
    phone?: string | null;
    address?: string | null;
    image?: string | null;
    loginType?: string;
    token?: { accessToken: string; refreshToken: string };
  };
};

export async function login(email: string, password: string) {
  return request<LoginResponse>("/users/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export type SignupResponse = {
  ok: number;
  item: {
    _id: number;
    email: string;
    name: string;
    type: string;
    phone?: string | null;
    address?: string | null;
    image?: string | null;
  };
};

export async function signup(input: {
  email: string;
  password: string;
  name: string;
  type: "customer" | "provider";
  phone?: string;
  address?: string;
}) {
  return request<SignupResponse>("/users/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function signupOAuth(input: {
  type: "customer" | "provider";
  loginType: string;
  email?: string;
  name?: string;
  image?: string;
  extra: Record<string, unknown>;
}) {
  return request<SignupResponse>("/users/signup/oauth", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function loginWith(providerAccountId: string) {
  return request<LoginResponse>("/users/login/with", {
    method: "POST",
    body: JSON.stringify({ providerAccountId }),
  });
}

const MEMBER_KEY = "yeyaktalk_member";

export function getStoredMember(): LoginResponse["item"] | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(MEMBER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as LoginResponse["item"];
  } catch {
    return null;
  }
}

export function storeMember(member: LoginResponse["item"]) {
  window.localStorage.setItem(MEMBER_KEY, JSON.stringify(member));
}

export function clearMember() {
  window.localStorage.removeItem(MEMBER_KEY);
}

