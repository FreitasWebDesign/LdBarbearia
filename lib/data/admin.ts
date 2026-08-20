import "server-only";

import type {
  AdminAppointment,
  AdminBlock,
  AdminBusinessHour,
  AdminDashboard,
  AdminService,
  AppointmentStatus,
} from "@/components/admin/types";
import type { AppointmentRow, Database } from "@/lib/database.types";
import { requireAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";

const timeZone = "America/Sao_Paulo";
const activeAppointmentStatuses = new Set<AppointmentStatus>([
  "confirmed",
  "checked_in",
  "completed",
  "cancelled",
  "no_show",
]);

type AppointmentFilter = {
  from?: string;
  status?: AppointmentStatus;
  to?: string;
};

type BlockFilter = {
  from?: string;
  to?: string;
};

function isoDate(value = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

function addDays(date: string, amount: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

function dayStartUtc(date: string) {
  // The public booking configuration uses America/Sao_Paulo. Brazil currently
  // has no DST; this explicit offset prevents server-host timezone drift.
  return new Date(`${date}T00:00:00-03:00`).toISOString();
}

function dayEndUtc(date: string) {
  return dayStartUtc(addDays(date, 1));
}

function asStatus(value: string): AppointmentStatus {
  return activeAppointmentStatuses.has(value as AppointmentStatus)
    ? (value as AppointmentStatus)
    : "confirmed";
}

async function fetchAppointments(filters: AppointmentFilter = {}): Promise<AdminAppointment[]> {
  const supabase = await createClient();
  let query = supabase
    .from("appointments")
    .select("id, public_code, customer_id, starts_at, ends_at, status, total_cents, notes")
    .order("starts_at", { ascending: true });

  if (filters.from) {
    query = query.gte("starts_at", dayStartUtc(filters.from));
  }
  if (filters.to) {
    query = query.lt("starts_at", dayEndUtc(filters.to));
  }
  if (filters.status) {
    query = query.eq("status", filters.status);
  }

  const { data: rows, error } = await query;
  if (error) {
    throw new Error("Não foi possível carregar os agendamentos administrativos.");
  }

  const appointments = rows ?? [];
  const appointmentIds = appointments.map((appointment) => appointment.id);
  const customerIds = [...new Set(appointments.map((appointment) => appointment.customer_id))];

  const [customersResult, itemsResult] = await Promise.all([
    customerIds.length
      ? supabase.from("customers").select("id, name, phone, email").in("id", customerIds)
      : Promise.resolve({ data: [], error: null }),
    appointmentIds.length
      ? supabase
          .from("appointment_items")
          .select("id, appointment_id, service_name, price_cents, duration_minutes, display_order")
          .in("appointment_id", appointmentIds)
          .order("display_order", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (customersResult.error || itemsResult.error) {
    throw new Error("Não foi possível carregar os detalhes dos agendamentos.");
  }

  const customersById = new Map(
    (customersResult.data ?? []).map((customer) => [customer.id, customer]),
  );
  const itemsByAppointment = new Map<string, AdminAppointment["items"]>();
  for (const item of itemsResult.data ?? []) {
    const items = itemsByAppointment.get(item.appointment_id) ?? [];
    items.push({
      id: item.id,
      displayOrder: item.display_order,
      durationMinutes: item.duration_minutes,
      priceCents: item.price_cents,
      serviceName: item.service_name,
    });
    itemsByAppointment.set(item.appointment_id, items);
  }

  return appointments.map((appointment) => {
    const customer = customersById.get(appointment.customer_id);
    return {
      customer: customer
        ? { email: customer.email, id: customer.id, name: customer.name, phone: customer.phone }
        : { name: "Cliente indisponível", phone: "" },
      endsAt: appointment.ends_at,
      id: appointment.id,
      items: itemsByAppointment.get(appointment.id) ?? [],
      notes: appointment.notes,
      publicCode: appointment.public_code,
      startsAt: appointment.starts_at,
      status: asStatus(appointment.status),
      totalCents: appointment.total_cents,
    };
  });
}

export async function getAdminAppointments(filters: AppointmentFilter = {}) {
  await requireAdmin();
  return fetchAppointments(filters);
}

export async function getAdminDashboard(): Promise<AdminDashboard> {
  await requireAdmin();
  const today = isoDate();
  const [todayAppointments, upcomingAppointments] = await Promise.all([
    fetchAppointments({ from: today, to: today }),
    fetchAppointments({ from: today, to: addDays(today, 60) }),
  ]);
  const now = Date.now();
  const nextAppointment = upcomingAppointments.find(
    (appointment) =>
      (appointment.status === "confirmed" || appointment.status === "checked_in") &&
      new Date(appointment.endsAt).getTime() >= now,
  );

  return {
    cancelledCount: todayAppointments.filter((appointment) => appointment.status === "cancelled").length,
    checkedInCount: todayAppointments.filter((appointment) => appointment.status === "checked_in").length,
    completedCount: todayAppointments.filter((appointment) => appointment.status === "completed").length,
    confirmedCount: todayAppointments.filter((appointment) => appointment.status === "confirmed").length,
    dateLabel: new Intl.DateTimeFormat("pt-BR", {
      day: "numeric",
      month: "long",
      weekday: "long",
      timeZone,
    }).format(new Date(`${today}T12:00:00-03:00`)),
    nextAppointment: nextAppointment ?? null,
    todayAppointments,
  };
}

export async function getAdminBlocks(filters: BlockFilter = {}): Promise<AdminBlock[]> {
  await requireAdmin();
  const supabase = await createClient();
  let query = supabase
    .from("schedule_blocks")
    .select("id, starts_at, ends_at, reason")
    .order("starts_at", { ascending: true });

  if (filters.from) {
    query = query.gte("ends_at", dayStartUtc(filters.from));
  }
  if (filters.to) {
    query = query.lt("starts_at", dayEndUtc(filters.to));
  }

  const { data, error } = await query;
  if (error) {
    throw new Error("Não foi possível carregar os bloqueios.");
  }

  return (data ?? []).map((block) => ({
    endsAt: block.ends_at,
    id: block.id,
    reason: block.reason,
    startsAt: block.starts_at,
  }));
}

export async function getAdminServices(): Promise<AdminService[]> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select("id, name, description, price_cents, duration_minutes, buffer_minutes, active, display_order")
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw new Error("Não foi possível carregar os serviços.");
  }

  return (data ?? []).map((service) => ({
    active: service.active,
    bufferMinutes: service.buffer_minutes,
    description: service.description,
    displayOrder: service.display_order,
    durationMinutes: service.duration_minutes,
    id: service.id,
    name: service.name,
    priceCents: service.price_cents,
  }));
}

export async function getAdminBarberId() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("barbers")
    .select("id")
    .eq("active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    throw new Error("Não há barbeiro ativo configurado para a agenda.");
  }

  return data.id;
}

export async function getBusinessHours(): Promise<AdminBusinessHour[]> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_hours")
    .select("id, weekday, open_time, close_time, display_order")
    .order("weekday", { ascending: true })
    .order("display_order", { ascending: true });

  if (error) {
    throw new Error("Não foi possível carregar os horários de funcionamento.");
  }

  return (data ?? []).map((hour) => ({
    closeTime: hour.close_time,
    displayOrder: hour.display_order,
    id: hour.id,
    openTime: hour.open_time,
    weekday: hour.weekday,
  }));
}

export async function getAppointmentForReschedule(appointmentId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data: appointment, error: appointmentError } = await supabase
    .from("appointments")
    .select("id, barber_id, starts_at, ends_at, status")
    .eq("id", appointmentId)
    .maybeSingle();

  if (appointmentError || !appointment) {
    return null;
  }

  const { data: items, error: itemsError } = await supabase
    .from("appointment_items")
    .select("service_id")
    .eq("appointment_id", appointmentId);

  if (itemsError) {
    throw new Error("Não foi possível carregar os serviços do agendamento.");
  }

  return {
    ...appointment,
    serviceIds: (items ?? []).map((item) => item.service_id).filter((id): id is string => Boolean(id)),
  };
}

export type AdminAppointmentRow = AppointmentRow;
export type AdminDatabase = Database;
