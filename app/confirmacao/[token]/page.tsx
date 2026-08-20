import { notFound } from "next/navigation";

import { BookingConfirmation } from "@/components/booking/booking-confirmation";
import { BookingShell } from "@/components/booking/booking-shell";
import { getPublicBookingContext, getPublicConfirmation } from "@/lib/data/public";
import { formatAppointmentTime, formatCurrency, formatDateLabel } from "@/lib/format";
import { publicBusinessInfo } from "@/lib/public-business-info";
import { uuidSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type ConfirmationPageProps = {
  params: Promise<{ token: string }>;
};

function localDateFromTimestamp(value: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

export default async function ConfirmationPage({ params }: ConfirmationPageProps) {
  const { token } = await params;
  if (!uuidSchema.safeParse(token).success) {
    notFound();
  }

  const [confirmation, bookingContext] = await Promise.all([
    getPublicConfirmation(token),
    getPublicBookingContext(),
  ]);
  if (!confirmation) {
    notFound();
  }

  const date = localDateFromTimestamp(confirmation.starts_at, bookingContext.timeZone);

  return (
    <BookingShell
      description="Seu horário já está reservado na agenda da LD Barbearia."
      title="Agendamento confirmado"
    >
      <BookingConfirmation
        customerName={confirmation.customer_name}
        dateLabel={formatDateLabel(date)}
        publicCode={confirmation.public_code}
        serviceName={confirmation.service_names.join(" + ")}
        status={confirmation.status}
        timeLabel={formatAppointmentTime(confirmation.starts_at, bookingContext.timeZone)}
        totalLabel={formatCurrency(confirmation.total_cents)}
        directionsHref={publicBusinessInfo.location.googleMapsDirectionsUrl ?? undefined}
        locationHref={publicBusinessInfo.location.googleMapsPlaceUrl ?? undefined}
      />
    </BookingShell>
  );
}
