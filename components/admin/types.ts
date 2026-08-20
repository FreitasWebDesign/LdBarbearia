export type AdminIdentity = {
  fullName?: string | null;
  role: string;
  email?: string | null;
};

export type AppointmentStatus =
  | "confirmed"
  | "checked_in"
  | "completed"
  | "cancelled"
  | "no_show";

export type AdminAppointmentItem = {
  id?: string;
  serviceName: string;
  priceCents: number;
  durationMinutes: number;
  displayOrder: number;
};

export type AdminCustomer = {
  id?: string;
  name: string;
  phone: string;
  email?: string | null;
};

export type AdminAppointment = {
  id: string;
  publicCode: string;
  startsAt: string | Date;
  endsAt: string | Date;
  status: AppointmentStatus;
  totalCents: number;
  notes?: string | null;
  customer: AdminCustomer;
  items: AdminAppointmentItem[];
};

export type AdminBlock = {
  id: string;
  startsAt: string | Date;
  endsAt: string | Date;
  reason?: string | null;
};

export type AdminService = {
  id: string;
  name: string;
  description?: string | null;
  priceCents: number;
  durationMinutes: number;
  bufferMinutes: number;
  active: boolean;
  displayOrder: number;
};

export type AdminBusinessHour = {
  id: string;
  weekday: number;
  openTime: string;
  closeTime: string;
  displayOrder: number;
};

export type AdminDashboard = {
  dateLabel: string;
  confirmedCount: number;
  checkedInCount: number;
  completedCount: number;
  cancelledCount: number;
  nextAppointment?: AdminAppointment | null;
  todayAppointments: AdminAppointment[];
};
