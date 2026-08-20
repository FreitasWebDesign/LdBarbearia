import "server-only";

import type { ServiceRow } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

export type PublicService = Pick<
  ServiceRow,
  "id" | "name" | "description" | "price_cents" | "duration_minutes" | "buffer_minutes" | "display_order"
>;

export type PublicConfirmation = {
  customer_name: string;
  ends_at: string;
  public_code: string;
  service_names: string[];
  starts_at: string;
  status: string;
  total_cents: number;
};

export type PublicBookingContext = {
  maxAdvanceDays: number;
  timeZone: string;
};

const fallbackBookingContext: PublicBookingContext = {
  maxAdvanceDays: 60,
  timeZone: "America/Sao_Paulo",
};

function isSupportedTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export async function getPublicBookingContext(): Promise<PublicBookingContext> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_booking_context");
  const context = data?.[0];

  if (
    error ||
    !context ||
    !Number.isInteger(context.max_advance_days) ||
    context.max_advance_days < 1 ||
    context.max_advance_days > 366 ||
    !isSupportedTimeZone(context.timezone)
  ) {
    return fallbackBookingContext;
  }

  return {
    maxAdvanceDays: context.max_advance_days,
    timeZone: context.timezone,
  };
}

export async function getActiveServices(): Promise<{
  error: boolean;
  services: PublicService[];
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select(
      "id, name, description, price_cents, duration_minutes, buffer_minutes, display_order",
    )
    .eq("active", true)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    // Do not surface database policy details to a public visitor.
    console.error("Unable to load public services", { code: error.code });
    return { services: [], error: true };
  }

  return { services: data, error: false };
}

export async function getPublicConfirmation(token: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_confirmation", {
    p_confirmation_token: token,
  });

  if (error || !data?.[0]) {
    return null;
  }

  return data[0] as PublicConfirmation;
}
