import type { PublicService } from "../public/types";

export type BookingStepId = "service" | "date" | "time" | "details" | "review";

export type BookingStep = {
  id: BookingStepId;
  label: string;
};

export type AvailableSlot = {
  startsAt: string;
  endsAt: string;
  label: string;
};

export type CustomerDetails = {
  name: string;
  phone: string;
  email?: string | null;
};

export type BookingSummaryData = {
  services?: readonly Pick<PublicService, "name" | "priceCents" | "durationMinutes">[];
  totalCents?: number;
  totalDurationMinutes?: number;
  service?: Pick<PublicService, "name" | "priceCents" | "durationMinutes"> | null;
  dateLabel?: string | null;
  timeLabel?: string | null;
  customer?: CustomerDetails | null;
};
