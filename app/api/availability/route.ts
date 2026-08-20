import { NextResponse } from "next/server";

import { agendaUnavailableResponse, validationError } from "@/lib/api-response";
import { createClient } from "@/lib/supabase/server";
import { availabilitySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function readServiceIds(searchParams: URLSearchParams) {
  return (searchParams.get("serviceIds") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = availabilitySchema.safeParse({
    date: searchParams.get("date"),
    serviceIds: readServiceIds(searchParams),
  });

  if (!parsed.success) {
    return validationError(parsed.error.issues[0]?.message ?? "Parâmetros inválidos.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_available_slots", {
    p_date: parsed.data.date,
    p_service_ids: parsed.data.serviceIds,
  });

  if (error) {
    console.error("Unable to load availability", { code: error.code });
    return agendaUnavailableResponse();
  }

  return NextResponse.json({ slots: data });
}
