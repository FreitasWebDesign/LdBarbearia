"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { RescheduleActionState } from "../../components/admin/reschedule-form";
import { getCurrentAdmin, requireAdmin } from "../../lib/auth/admin";
import { getAdminBarberId } from "../../lib/data/admin";
import { isCalendarDate } from "../../lib/scheduling";
import { createClient } from "../../lib/supabase/server";
import { appointmentStatusSchema, uuidSchema } from "../../lib/validation";

const saoPauloOffset = "-03:00";

function readFormString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function redirectWith(path: string, key: "error" | "message", message: string): never {
  const query = new URLSearchParams({ [key]: message });
  redirect(`${path}?${query.toString()}`);
}

function parseInteger(value: string, minimum: number, maximum: number) {
  if (!/^\d+$/.test(value)) {
    return null;
  }

  const number = Number(value);
  return Number.isInteger(number) && number >= minimum && number <= maximum ? number : null;
}

function parseCurrencyToCents(value: string) {
  const normalized = value.includes(",")
    ? value.replace(/\./g, "").replace(",", ".")
    : value;
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const cents = Math.round(Number(normalized) * 100);
  return Number.isSafeInteger(cents) && cents >= 0 && cents <= 10_000_000 ? cents : null;
}

function parseSaoPauloLocalDateTime(value: string) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match || !isCalendarDate(match[1])) {
    return null;
  }

  const hour = Number(match[2]);
  const minute = Number(match[3]);
  if (hour > 23 || minute > 59) return null;

  const parsed = new Date(`${value}:00${saoPauloOffset}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function timeIsValid(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(value);
}

function agendaRefresh() {
  revalidatePath("/");
  revalidatePath("/agendar");
  revalidatePath("/admin");
  revalidatePath("/admin/agenda");
  revalidatePath("/admin/bloqueios");
}

export async function login(formData: FormData) {
  const email = readFormString(formData, "email").toLowerCase();
  const password = readFormString(formData, "password");

  if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
    redirect("/admin/login?error=invalid-credentials");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect("/admin/login?error=invalid-credentials");
  }

  // A valid Supabase credential alone is not enough. The user must also have
  // an active admin_profiles record, confirmed through the request session.
  const admin = await getCurrentAdmin();
  if (!admin) {
    await supabase.auth.signOut();
    redirect("/admin/login?error=not-authorized");
  }

  redirect("/admin");
}

export async function logout() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    redirect("/admin/login?error=logout-failed");
  }

  redirect("/admin/login?message=Sessão encerrada com segurança.");
}

export async function updateAppointmentStatus(formData: FormData) {
  await requireAdmin();
  const appointmentId = readFormString(formData, "appointmentId");
  const status = appointmentStatusSchema.safeParse(readFormString(formData, "status"));

  if (!uuidSchema.safeParse(appointmentId).success || !status.success) {
    redirectWith("/admin/agenda", "error", "Dados de status inválidos.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .update({ status: status.data, updated_at: new Date().toISOString() })
    .eq("id", appointmentId)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    redirectWith("/admin/agenda", "error", "Não foi possível atualizar o status deste agendamento.");
  }

  agendaRefresh();
  redirectWith("/admin/agenda", "message", "Status do agendamento atualizado.");
}

export async function createBlock(formData: FormData) {
  await requireAdmin();
  const startsAt = parseSaoPauloLocalDateTime(readFormString(formData, "startsAt"));
  const endsAt = parseSaoPauloLocalDateTime(readFormString(formData, "endsAt"));
  const reason = readFormString(formData, "reason");

  if (!startsAt || !endsAt || endsAt <= startsAt || reason.length > 180) {
    redirectWith("/admin/bloqueios", "error", "Informe um intervalo válido para o bloqueio.");
  }

  const [barberId, supabase] = await Promise.all([getAdminBarberId(), createClient()]);
  const { error } = await supabase.from("schedule_blocks").insert({
    barber_id: barberId,
    created_at: new Date().toISOString(),
    ends_at: endsAt.toISOString(),
    id: randomUUID(),
    reason: reason || null,
    starts_at: startsAt.toISOString(),
  });

  if (error) {
    const message = error.code === "23P01"
      ? "Esse bloqueio coincide com uma reserva ativa ou outro bloqueio."
      : "Não foi possível criar o bloqueio.";
    redirectWith("/admin/bloqueios", "error", message);
  }

  agendaRefresh();
  redirectWith("/admin/bloqueios", "message", "Bloqueio criado com sucesso.");
}

export async function deleteBlock(formData: FormData) {
  await requireAdmin();
  const blockId = readFormString(formData, "blockId");
  if (!uuidSchema.safeParse(blockId).success) {
    redirectWith("/admin/bloqueios", "error", "Bloqueio inválido.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("schedule_blocks")
    .delete()
    .eq("id", blockId)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    redirectWith("/admin/bloqueios", "error", "Não foi possível remover o bloqueio.");
  }

  agendaRefresh();
  redirectWith("/admin/bloqueios", "message", "Bloqueio removido.");
}

export async function saveService(formData: FormData) {
  await requireAdmin();
  const serviceId = readFormString(formData, "serviceId");
  const name = readFormString(formData, "name");
  const description = readFormString(formData, "description");
  const priceCents = parseCurrencyToCents(readFormString(formData, "price"));
  const durationMinutes = parseInteger(readFormString(formData, "durationMinutes"), 5, 480);
  const bufferMinutes = parseInteger(readFormString(formData, "bufferMinutes"), 0, 240);
  const displayOrder = parseInteger(readFormString(formData, "displayOrder"), 0, 10_000);

  if (
    (serviceId && !uuidSchema.safeParse(serviceId).success) ||
    name.length < 2 ||
    name.length > 100 ||
    description.length > 400 ||
    priceCents === null ||
    durationMinutes === null ||
    bufferMinutes === null ||
    displayOrder === null
  ) {
    redirectWith("/admin/servicos", "error", "Revise os dados do serviço.");
  }

  const timestamp = new Date().toISOString();
  const payload = {
    buffer_minutes: bufferMinutes,
    description: description || null,
    display_order: displayOrder,
    duration_minutes: durationMinutes,
    name,
    price_cents: priceCents,
    updated_at: timestamp,
  };
  const supabase = await createClient();
  const result = serviceId
    ? await supabase.from("services").update(payload).eq("id", serviceId).select("id").maybeSingle()
    : await supabase
        .from("services")
        .insert({ ...payload, active: true, created_at: timestamp, id: randomUUID() })
        .select("id")
        .maybeSingle();

  if (result.error || !result.data) {
    redirectWith("/admin/servicos", "error", "Não foi possível salvar o serviço.");
  }

  revalidatePath("/");
  revalidatePath("/agendar");
  revalidatePath("/admin/servicos");
  redirectWith("/admin/servicos", "message", serviceId ? "Serviço atualizado." : "Serviço criado.");
}

export async function toggleService(formData: FormData) {
  await requireAdmin();
  const serviceId = readFormString(formData, "serviceId");
  const active = readFormString(formData, "active");
  if (!uuidSchema.safeParse(serviceId).success || !["true", "false"].includes(active)) {
    redirectWith("/admin/servicos", "error", "Serviço inválido.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .update({ active: active === "true", updated_at: new Date().toISOString() })
    .eq("id", serviceId)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    redirectWith("/admin/servicos", "error", "Não foi possível alterar a disponibilidade do serviço.");
  }

  revalidatePath("/");
  revalidatePath("/agendar");
  revalidatePath("/admin/servicos");
  redirectWith("/admin/servicos", "message", "Disponibilidade do serviço atualizada.");
}

export async function saveBusinessHours(formData: FormData) {
  await requireAdmin();
  const businessHourId = readFormString(formData, "businessHourId");
  const weekday = parseInteger(readFormString(formData, "weekday"), 0, 6);
  const openTime = readFormString(formData, "openTime");
  const closeTime = readFormString(formData, "closeTime");
  const displayOrder = parseInteger(readFormString(formData, "displayOrder"), 0, 10_000);

  if (
    (businessHourId && !uuidSchema.safeParse(businessHourId).success) ||
    weekday === null ||
    displayOrder === null ||
    !timeIsValid(openTime) ||
    !timeIsValid(closeTime) ||
    closeTime <= openTime
  ) {
    redirectWith("/admin/horarios", "error", "Informe um período de funcionamento válido.");
  }

  const [barberId, supabase] = await Promise.all([getAdminBarberId(), createClient()]);
  const payload = {
    close_time: closeTime,
    display_order: displayOrder,
    open_time: openTime,
    weekday,
  };
  const result = businessHourId
    ? await supabase
        .from("business_hours")
        .update(payload)
        .eq("id", businessHourId)
        .eq("barber_id", barberId)
        .select("id")
        .maybeSingle()
    : await supabase
        .from("business_hours")
        .insert({ ...payload, barber_id: barberId, id: randomUUID() })
        .select("id")
        .maybeSingle();

  if (result.error || !result.data) {
    redirectWith("/admin/horarios", "error", "Não foi possível salvar o período de funcionamento.");
  }

  agendaRefresh();
  revalidatePath("/admin/horarios");
  redirectWith("/admin/horarios", "message", businessHourId ? "Período atualizado." : "Período criado.");
}

export async function deleteBusinessHours(formData: FormData) {
  await requireAdmin();
  const businessHourId = readFormString(formData, "businessHourId");
  if (!uuidSchema.safeParse(businessHourId).success) {
    redirectWith("/admin/horarios", "error", "Período inválido.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_hours")
    .delete()
    .eq("id", businessHourId)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    redirectWith("/admin/horarios", "error", "Não foi possível remover o período.");
  }

  agendaRefresh();
  revalidatePath("/admin/horarios");
  redirectWith("/admin/horarios", "message", "Período removido.");
}

export async function rescheduleAppointment(
  appointmentId: string,
  _previousState: RescheduleActionState,
  formData: FormData,
): Promise<RescheduleActionState> {
  await requireAdmin();
  if (!uuidSchema.safeParse(appointmentId).success) {
    return { error: "Agendamento inválido." };
  }

  const proposedLocalDateTime = readFormString(formData, "startsAt");
  const proposedStartsAt = parseSaoPauloLocalDateTime(proposedLocalDateTime);
  if (!proposedStartsAt) {
    return { error: "Informe um novo horário válido." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reschedule_admin_appointment", {
    p_appointment_id: appointmentId,
    p_starts_at: proposedStartsAt.toISOString(),
  });

  if (error || !data?.[0]) {
    return {
      error:
        error?.code === "23P01" || error?.code === "22023"
          ? "O novo horário não está livre ou não cabe no expediente. Escolha outra opção."
          : "Não foi possível reagendar. Atualize a agenda e tente novamente.",
    };
  }

  agendaRefresh();
  return { success: "Agendamento reagendado com sucesso." };
}
