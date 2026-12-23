export type ReservationStatus =
  | "PENDING"
  | "PROPOSED"
  | "CONFIRMED"
  | "REJECTED"
  | "CANCELLED"
  | "EXPIRED";

export type Store = {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  capacityPerSlot: number;
  autoBlockOnConfirm: boolean;
  defaultSlots: string[];
};

export type SlotAvailability = {
  timeSlot: string;
  available: boolean;
  blocked: boolean;
  confirmedCount: number;
  capacity: number;
};

export type AvailabilityResponse = {
  storeId: string;
  slotDate: string;
  slots: SlotAvailability[];
};

export type Reservation = {
  id: string;
  storeId: string;
  customerId: string;
  slotDate: string;
  timeSlot: string;
  proposedTimeSlot: string | null;
  guests: number;
  memo: string | null;
  status: ReservationStatus;
  createdAtKst: string;
  updatedAtKst: string;
};

export type SlotState = {
  slotDate: string;
  timeSlot: string;
  blocked: boolean;
};

export type Member = {
  _id: number;
  email: string;
  name: string;
  type: "customer" | "provider" | "admin" | string;
  phone?: string | null;
  address?: string | null;
  image?: string | null;
  loginType?: string;
  token?: {
    accessToken: string;
    refreshToken: string;
  };
};
