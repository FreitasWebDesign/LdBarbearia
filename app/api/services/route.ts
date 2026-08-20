import { NextResponse } from "next/server";

import { agendaUnavailableResponse } from "@/lib/api-response";
import { getActiveServices } from "@/lib/data/public";

export const dynamic = "force-dynamic";

export async function GET() {
  const { services, error } = await getActiveServices();

  if (error) {
    return agendaUnavailableResponse();
  }

  return NextResponse.json({ services });
}
