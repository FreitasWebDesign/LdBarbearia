import { NextResponse } from "next/server";

import {
  agendaUnavailableResponse,
  isAvailabilityConflict,
  validationError,
} from "@/lib/api-response";
import { isBrazilianPhone, normalizeBrazilianPhone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { bookingSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = bookingSchema.safeParse(body);

  if (!parsed.success) {
    return validationError(parsed.error.issues[0]?.message ?? "Dados do agendamento inválidos.");
  }

  const input = parsed.data;
  const phone = normalizeBrazilianPhone(input.phone);
  if (!isBrazilianPhone(phone)) {
    return validationError("Informe um telefone brasileiro válido com DDD.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_public_appointment", {
    p_customer_name: input.customerName,
    p_email: input.email?.trim() || null,
    p_idempotency_key: input.idempotencyKey,
    p_notes: input.notes?.trim() || null,
    p_phone: phone,
    p_service_ids: input.serviceIds,
    p_starts_at: input.startsAt,
  });

  if (error) {
    console.error("Unable to create appointment", { code: error.code });

    if (isAvailabilityConflict(error)) {
      return NextResponse.json(
        {
          error:
            "Esse horário acabou de ser ocupado. Escolha uma das opções disponíveis.",
          conflict: true,
        },
        { status: 409 },
      );
    }

    return agendaUnavailableResponse();
  }

  const appointment = data?.[0];
  if (!appointment?.confirmation_token) {
    return agendaUnavailableResponse();
  }

  return NextResponse.json(
    {
      appointment: {
        confirmationToken: appointment.confirmation_token,
        endsAt: appointment.ends_at,
        publicCode: appointment.public_code,
        startsAt: appointment.starts_at,
        status: appointment.status,
        totalCents: appointment.total_cents,
      },
    },
    { status: 201 },
  );
}
