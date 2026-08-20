import { NextResponse } from "next/server";

import { agendaUnavailableResponse, validationError } from "@/lib/api-response";
import { calendarDayDistance } from "@/lib/scheduling";
import { createClient } from "@/lib/supabase/server";
import { availabilityMonthSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = availabilityMonthSchema.safeParse({
    from: searchParams.get("from"),
    to: searchParams.get("to"),
    serviceIds: (searchParams.get("serviceIds") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  });

  if (!parsed.success) {
    return validationError(parsed.error.issues[0]?.message ?? "Parâmetros inválidos.");
  }

  const distance = calendarDayDistance(parsed.data.from, parsed.data.to);
  if (distance < 0 || distance > 41) {
    return validationError("Consulte no máximo 42 dias por vez.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_available_dates", {
    p_from: parsed.data.from,
    p_service_ids: parsed.data.serviceIds,
    p_to: parsed.data.to,
  });

  if (error) {
    console.error("Unable to load available dates", { code: error.code });
    return agendaUnavailableResponse();
  }

  return NextResponse.json({ dates: (data ?? []).map((row) => row.available_date) });
}
