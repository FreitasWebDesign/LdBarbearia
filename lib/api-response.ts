import { NextResponse } from "next/server";

export function validationError(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function agendaUnavailableResponse() {
  return NextResponse.json(
    {
      error:
        "A agenda está temporariamente indisponível. Tente novamente em alguns minutos.",
    },
    { status: 503 },
  );
}

export function isAvailabilityConflict(error: { code?: string | null; message?: string | null }) {
  return (
    error.code === "23P01" ||
    error.code === "23505" ||
    error.message?.includes("LD_BOOKING_SLOT_UNAVAILABLE") === true
  );
}
