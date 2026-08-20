"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { formatAppointmentTime, formatDateLabel, toLocalDateString } from "@/lib/format";

import { BookingCalendar } from "./booking-calendar";
import { BookingProgress } from "./booking-progress";
import { BookingShell } from "./booking-shell";
import { BookingSummary } from "./booking-summary";
import { TimeSlotGrid } from "./time-slot-grid";
import type { AvailableSlot, BookingStep, CustomerDetails } from "./types";
import type { PublicService } from "../public/types";
import styles from "./booking-ui.module.css";

type SlotResponse = {
  slots?: { ends_at: string; starts_at: string }[];
  error?: string;
};

type DatesResponse = {
  dates?: string[];
  error?: string;
};

type BookingResponse = {
  appointment?: { confirmationToken: string };
  conflict?: boolean;
  error?: string;
};

const bookingSteps: BookingStep[] = [
  { id: "service", label: "Serviço" },
  { id: "date", label: "Data" },
  { id: "time", label: "Horário" },
  { id: "details", label: "Seus dados" },
  { id: "review", label: "Confirmar" },
];

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1, 12);
}

function startOfMonth(value: string) {
  const date = parseDateKey(value);
  return new Date(date.getFullYear(), date.getMonth(), 1, 12);
}

function endOfMonth(value: string) {
  const date = startOfMonth(value);
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 12);
}

function addDays(value: string, days: number) {
  const date = parseDateKey(value);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

function errorMessage(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "error" in payload) {
    const value = payload.error;
    if (typeof value === "string" && value) {
      return value;
    }
  }

  return fallback;
}

/**
 * `crypto.randomUUID()` is restricted to secure contexts. Local-network HTTP
 * addresses are intentionally not secure contexts, even though localhost is.
 * `getRandomValues()` remains available there and lets us keep the UUID format
 * required by the idempotency constraint without weakening retries.
 */
function createIdempotencyKey() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  throw new Error("Não foi possível preparar uma confirmação segura. Atualize a página e tente novamente.");
}

type BookingFlowProps = {
  bookingContext: {
    maxAdvanceDays: number;
    timeZone: string;
  };
  initialServiceId?: string;
  services: readonly PublicService[];
};

export function BookingFlow({ bookingContext, initialServiceId, services }: BookingFlowProps) {
  const router = useRouter();
  const allServiceIds = useMemo(() => new Set(services.map((service) => service.id)), [services]);
  // Slots are calculated in the barber's timezone. Keep the calendar in that
  // same timezone instead of relying on the visitor's local midnight.
  const today = useMemo(
    () => toLocalDateString(new Date(), bookingContext.timeZone),
    [bookingContext.timeZone],
  );
  // A booking at LD Barbearia represents one service. Keeping a single id here
  // avoids the old toggle behaviour, where tapping an already selected card
  // cleared the choice and sent the visitor back to step 1.
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(() =>
    initialServiceId && allServiceIds.has(initialServiceId) ? initialServiceId : null,
  );
  const [visibleMonth, setVisibleMonth] = useState(() => `${today.slice(0, 7)}-01`);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [isLoadingDates, setIsLoadingDates] = useState(false);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [customer, setCustomer] = useState<CustomerDetails>({ name: "", phone: "", email: "" });
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const idempotencyKeyRef = useRef<string | null>(null);
  const isSubmittingRef = useRef(false);
  const bookingAbortControllerRef = useRef<AbortController | null>(null);
  const slotAbortControllerRef = useRef<AbortController | null>(null);
  const slotRequestIdRef = useRef(0);

  const maxDate = useMemo(
    () => addDays(today, bookingContext.maxAdvanceDays),
    [bookingContext.maxAdvanceDays, today],
  );
  const selectedServices = useMemo(() => {
    const selectedService = services.find((service) => service.id === selectedServiceId);
    return selectedService ? [selectedService] : [];
  }, [selectedServiceId, services]);
  const selectedServiceKey = selectedServiceId ?? "";
  const totalCents = selectedServices.reduce((total, service) => total + service.priceCents, 0);
  const totalDurationMinutes = selectedServices.reduce(
    (total, service) => total + service.durationMinutes,
    0,
  );

  const currentStep = !selectedServices.length
    ? "service"
    : !selectedDate
      ? "date"
      : !selectedSlot
        ? "time"
        : !customer.name.trim() || !customer.phone.trim()
          ? "details"
          : "review";

  useEffect(() => {
    if (!selectedServiceKey) {
      return;
    }

    const monthStart = startOfMonth(visibleMonth);
    const requestedFrom = toDateKey(monthStart) < today ? today : toDateKey(monthStart);
    const requestedTo =
      toDateKey(endOfMonth(visibleMonth)) > maxDate ? maxDate : toDateKey(endOfMonth(visibleMonth));

    if (requestedFrom > requestedTo) {
      return;
    }

    const controller = new AbortController();
    const query = new URLSearchParams({
      from: requestedFrom,
      serviceIds: selectedServiceKey,
      to: requestedTo,
    });

    async function loadAvailableDates() {
      setIsLoadingDates(true);
      setAvailabilityError(null);

      try {
        const response = await fetch(`/api/availability/month?${query.toString()}`, {
          signal: controller.signal,
        });
        const payload = (await response.json().catch(() => null)) as DatesResponse | null;
        if (!response.ok) {
          throw new Error(errorMessage(payload, "Não foi possível consultar as datas livres."));
        }
        const dates = payload?.dates ?? [];
        setAvailableDates(dates);
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setAvailableDates([]);
        setAvailabilityError(
          error instanceof Error ? error.message : "Não foi possível consultar as datas livres.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingDates(false);
        }
      }
    }

    void loadAvailableDates();

    return () => controller.abort();
  }, [maxDate, selectedServiceKey, today, visibleMonth]);

  useEffect(() => {
    return () => {
      slotAbortControllerRef.current?.abort();
      bookingAbortControllerRef.current?.abort();
    };
  }, []);

  function selectService(serviceId: string) {
    if (isSubmittingRef.current || serviceId === selectedServiceId) {
      return;
    }

    setSelectedServiceId(serviceId);
    slotAbortControllerRef.current?.abort();
    slotRequestIdRef.current += 1;
    setSelectedDate(null);
    setSelectedSlot(null);
    setSlots([]);
    setIsLoadingSlots(false);
    setAvailabilityError(null);
    idempotencyKeyRef.current = null;
  }

  async function chooseDate(date: string, options?: { force?: boolean }) {
    if ((!options?.force && isSubmittingRef.current) || !selectedServiceKey || !date) {
      return;
    }

    slotAbortControllerRef.current?.abort();
    const controller = new AbortController();
    const requestId = slotRequestIdRef.current + 1;
    slotAbortControllerRef.current = controller;
    slotRequestIdRef.current = requestId;

    setSelectedDate(date);
    setSelectedSlot(null);
    setSlots([]);
    setIsLoadingSlots(true);
    setAvailabilityError(null);
    idempotencyKeyRef.current = null;

    const query = new URLSearchParams({ date, serviceIds: selectedServiceKey });
    try {
      const response = await fetch(`/api/availability?${query.toString()}`, {
        signal: controller.signal,
      });
      const payload = (await response.json().catch(() => null)) as SlotResponse | null;
      if (!response.ok) {
        throw new Error(errorMessage(payload, "Não foi possível consultar os horários livres."));
      }

      if (controller.signal.aborted || requestId !== slotRequestIdRef.current) {
        return;
      }

      setSlots(
        (payload?.slots ?? []).map((slot) => ({
          endsAt: slot.ends_at,
          label: formatAppointmentTime(slot.starts_at, bookingContext.timeZone),
          startsAt: slot.starts_at,
        })),
      );
    } catch (error) {
      if (
        (error instanceof DOMException && error.name === "AbortError") ||
        controller.signal.aborted ||
        requestId !== slotRequestIdRef.current
      ) {
        return;
      }

      setAvailabilityError(
        error instanceof Error ? error.message : "Não foi possível consultar os horários livres.",
      );
    } finally {
      if (requestId === slotRequestIdRef.current) {
        setIsLoadingSlots(false);
      }
    }
  }

  function selectSlot(slot: AvailableSlot) {
    if (isSubmittingRef.current) {
      return;
    }

    setSelectedSlot(slot);
    setFormError(null);
    idempotencyKeyRef.current = null;
  }

  async function submitBooking(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRef.current) {
      return;
    }

    if (!selectedSlot || !selectedServices.length) {
      setFormError("Escolha serviços, data e horário antes de confirmar.");
      return;
    }

    if (!customer.name.trim() || !customer.phone.trim()) {
      setFormError("Informe seu nome e telefone para confirmar.");
      return;
    }

    setFormError(null);
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30_000);
    bookingAbortControllerRef.current = controller;

    try {
      idempotencyKeyRef.current ??= createIdempotencyKey();

      const response = await fetch("/api/bookings", {
        body: JSON.stringify({
          customerName: customer.name,
          email: customer.email ?? "",
          idempotencyKey: idempotencyKeyRef.current,
          notes,
          phone: customer.phone,
          serviceIds: selectedServices.map((service) => service.id),
          startsAt: selectedSlot.startsAt,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
        signal: controller.signal,
      });
      const payload = (await response.json().catch(() => null)) as BookingResponse | null;
      if (!response.ok || !payload?.appointment?.confirmationToken) {
        if (payload?.conflict) {
          setSelectedSlot(null);
          void chooseDate(selectedDate ?? "", { force: true });
        }
        throw new Error(errorMessage(payload, "Não foi possível confirmar seu agendamento."));
      }

      router.push(`/confirmacao/${payload.appointment.confirmationToken}`);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setFormError(
          "A confirmação demorou mais que o esperado. Seus dados foram mantidos; tente novamente para verificar a reserva.",
        );
        return;
      }

      setFormError(
        error instanceof Error ? error.message : "Não foi possível confirmar seu agendamento.",
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (bookingAbortControllerRef.current === controller) {
        bookingAbortControllerRef.current = null;
      }
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  if (!services.length) {
    return (
      <BookingShell
        description="Os serviços ainda não estão disponíveis para reserva online."
        title="Agenda em preparação"
      >
        <p className={styles.inlineStatus} role="status">
          Tente novamente em alguns instantes.
        </p>
      </BookingShell>
    );
  }

  return (
    <BookingShell
      description="Escolha os serviços e veja somente os horários realmente livres."
      title="Reserve seu horário"
    >
      <BookingProgress currentStep={currentStep} steps={bookingSteps} />

      <div className={styles.bookingFlowGrid}>
        <div className={styles.bookingMainColumn}>
          <section aria-labelledby="service-selection-title" className={styles.flowSection}>
            <div className={styles.flowHeading}>
              <p>1. Serviços</p>
              <h2 id="service-selection-title">O que você vai fazer hoje?</h2>
            </div>
            <div className={styles.servicePicker}>
              {services.map((service) => {
                const selected = selectedServiceId === service.id;
                return (
                  <button
                    aria-label={`${selected ? "Serviço selecionado: " : "Selecionar "}${service.name}, ${service.durationMinutes} minutos`}
                    aria-pressed={selected}
                    className={`${styles.serviceOption}${selected ? ` ${styles.serviceOptionSelected}` : ""}`}
                    disabled={isSubmitting}
                    key={service.id}
                    onClick={() => selectService(service.id)}
                    type="button"
                  >
                    <span className={styles.serviceOptionContent}>
                      <strong>{service.name}</strong>
                      <small>
                        {service.durationMinutes} min
                        {service.description ? ` · ${service.description}` : ""}
                      </small>
                    </span>
                    <span className={styles.serviceOptionEnd}>
                      <b>
                        {(service.priceCents / 100).toLocaleString("pt-BR", {
                          currency: "BRL",
                          style: "currency",
                        })}
                      </b>
                      <span className={styles.serviceSelectionState} aria-hidden="true">
                        {selected ? "Selecionado" : "Escolher"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {selectedServices.length ? (
            <section aria-labelledby="date-selection-title" className={styles.flowSection}>
              <div className={styles.flowHeading}>
                <p>2. Data</p>
                <h2 id="date-selection-title">Escolha um dia disponível</h2>
              </div>
              <BookingCalendar
                availableDates={availableDates}
                disabled={isSubmitting}
                isLoading={isLoadingDates}
                maxDate={maxDate}
                minDate={today}
                onDateChange={chooseDate}
                onMonthChange={setVisibleMonth}
                selectedDate={selectedDate}
                visibleMonth={visibleMonth}
              />
              {availabilityError ? <p className={styles.formError} role="alert">{availabilityError}</p> : null}
            </section>
          ) : null}

          {selectedDate ? (
            <section aria-labelledby="time-selection-title" className={styles.flowSection}>
              <div className={styles.flowHeading}>
                <p>3. Horário</p>
                <h2 id="time-selection-title">{formatDateLabel(selectedDate)}</h2>
              </div>
              <TimeSlotGrid
                isLoading={isLoadingSlots}
                disabled={isSubmitting}
                onSelect={selectSlot}
                selectedStartsAt={selectedSlot?.startsAt ?? null}
                slots={slots}
              />
            </section>
          ) : null}

          {selectedSlot ? (
            <form aria-busy={isSubmitting} className={styles.customerForm} onSubmit={submitBooking}>
              <div className={styles.flowHeading}>
                <p>4. Seus dados</p>
                <h2>Confirme sua reserva</h2>
              </div>
              <div className={styles.formGrid}>
                <label>
                  Nome completo
                  <input
                    autoComplete="name"
                    disabled={isSubmitting}
                    maxLength={120}
                    onChange={(event) => setCustomer((current) => ({ ...current, name: event.target.value }))}
                    required
                    value={customer.name}
                  />
                </label>
                <label>
                  Telefone com DDD
                  <input
                    autoComplete="tel"
                    disabled={isSubmitting}
                    inputMode="tel"
                    maxLength={32}
                    onChange={(event) => setCustomer((current) => ({ ...current, phone: event.target.value }))}
                    placeholder="(17) 99999-9999"
                    required
                    value={customer.phone}
                  />
                </label>
                <label>
                  E-mail <span>(opcional)</span>
                  <input
                    autoComplete="email"
                    disabled={isSubmitting}
                    inputMode="email"
                    maxLength={254}
                    onChange={(event) => setCustomer((current) => ({ ...current, email: event.target.value }))}
                    type="email"
                    value={customer.email ?? ""}
                  />
                </label>
                <label className={styles.formFullWidth}>
                  Observação <span>(opcional)</span>
                  <textarea
                    maxLength={500}
                    disabled={isSubmitting}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={3}
                    value={notes}
                  />
                </label>
              </div>
              {formError ? <p className={styles.formError} role="alert">{formError}</p> : null}
              <button className={styles.confirmButton} disabled={isSubmitting} type="submit">
                {isSubmitting ? "Confirmando horário…" : "Confirmar agendamento"}
              </button>
            </form>
          ) : null}
        </div>

        <BookingSummary
          summary={{
            customer,
            dateLabel: selectedDate ? formatDateLabel(selectedDate) : null,
            services: selectedServices,
            timeLabel: selectedSlot?.label ?? null,
            totalCents,
            totalDurationMinutes,
          }}
        />
      </div>
    </BookingShell>
  );
}
