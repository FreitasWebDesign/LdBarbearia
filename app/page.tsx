import { LandingPage } from "@/components/public/landing-page";
import type { PublicService as LandingService } from "@/components/public/types";
import { getActiveServices } from "@/lib/data/public";

export const dynamic = "force-dynamic";

function toLandingService(service: {
  description: string | null;
  duration_minutes: number;
  id: string;
  name: string;
  price_cents: number;
}): LandingService {
  return {
    description: service.description,
    durationMinutes: service.duration_minutes,
    id: service.id,
    name: service.name,
    priceCents: service.price_cents,
  };
}

export default async function Home() {
  const { services } = await getActiveServices();

  return <LandingPage services={services.map(toLandingService)} />;
}
