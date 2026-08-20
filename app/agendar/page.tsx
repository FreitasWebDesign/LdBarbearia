import { BookingFlow } from "@/components/booking/booking-flow";
import type { PublicService as BookingService } from "@/components/public/types";
import { getActiveServices, getPublicBookingContext } from "@/lib/data/public";

export const dynamic = "force-dynamic";

type BookingPageProps = {
  searchParams: Promise<{ servico?: string | string[] }>;
};

function toBookingService(service: {
  description: string | null;
  duration_minutes: number;
  id: string;
  name: string;
  price_cents: number;
}): BookingService {
  return {
    description: service.description,
    durationMinutes: service.duration_minutes,
    id: service.id,
    name: service.name,
    priceCents: service.price_cents,
  };
}

export default async function BookingPage({ searchParams }: BookingPageProps) {
  const [{ servico }, { services }, bookingContext] = await Promise.all([
    searchParams,
    getActiveServices(),
    getPublicBookingContext(),
  ]);
  const initialServiceId = Array.isArray(servico) ? servico[0] : servico;

  return (
    <BookingFlow
      bookingContext={bookingContext}
      initialServiceId={initialServiceId}
      services={services.map(toBookingService)}
    />
  );
}
