import { describe, expect, it } from "vitest";

import {
  calculateReservationEnd,
  calendarDayDistance,
  intervalsOverlap,
  isCalendarDate,
  reservationDurationMinutes,
} from "../../lib/scheduling";
import { isBrazilianPhone, normalizeBrazilianPhone, toLocalDateString } from "../../lib/format";
import { availabilityMonthSchema, availabilitySchema, bookingSchema } from "../../lib/validation";

const serviceId = "550e8400-e29b-41d4-a716-446655440000";

describe("calendar date validation", () => {
  it("accepts real calendar dates and rejects impossible ones", () => {
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2027-02-29")).toBe(false);
    expect(availabilitySchema.safeParse({ date: "2026-02-30", serviceIds: [serviceId] }).success).toBe(false);
  });

  it("limits date-range calculations to calendar days", () => {
    expect(calendarDayDistance("2026-08-01", "2026-08-31")).toBe(30);
    expect(calendarDayDistance("2026-08-31", "2026-08-01")).toBe(-30);
    expect(Number.isNaN(calendarDayDistance("2026-02-30", "2026-03-01"))).toBe(true);
    expect(
      availabilityMonthSchema.safeParse({
        from: "2026-08-01",
        serviceIds: [serviceId],
        to: "2026-08-31",
      }).success,
    ).toBe(true);
  });
});

describe("appointment duration and intervals", () => {
  it("includes service buffer in the reserved interval", () => {
    expect(reservationDurationMinutes(30, 10)).toBe(40);
    expect(calculateReservationEnd("2026-09-01T12:00:00.000Z", 30, 10)).toBe(
      "2026-09-01T12:40:00.000Z",
    );
  });

  it("uses half-open intervals so adjacent appointments are allowed", () => {
    expect(
      intervalsOverlap(
        { startsAt: "2026-09-01T12:00:00.000Z", endsAt: "2026-09-01T12:40:00.000Z" },
        { startsAt: "2026-09-01T12:40:00.000Z", endsAt: "2026-09-01T13:10:00.000Z" },
      ),
    ).toBe(false);
    expect(
      intervalsOverlap(
        { startsAt: "2026-09-01T12:00:00.000Z", endsAt: "2026-09-01T12:40:00.000Z" },
        { startsAt: "2026-09-01T12:39:00.000Z", endsAt: "2026-09-01T13:10:00.000Z" },
      ),
    ).toBe(true);
  });
});

describe("public booking payload", () => {
  it("normalizes Brazilian phone input without accepting a short phone", () => {
    expect(normalizeBrazilianPhone("(17) 99999-9999")).toBe("5517999999999");
    expect(normalizeBrazilianPhone("+55 17 99999-9999")).toBe("5517999999999");
    expect(normalizeBrazilianPhone("9999-9999")).toBe("99999999");
    expect(isBrazilianPhone("(17) 99999-9999")).toBe(true);
    expect(isBrazilianPhone("+55 00 99999-9999")).toBe(false);
  });

  it("accepts a complete payload and rejects duplicate services", () => {
    const payload = {
      customerName: "Cliente de teste",
      email: "cliente@example.com",
      idempotencyKey: "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
      notes: "",
      phone: "(17) 99999-9999",
      serviceIds: [serviceId],
      startsAt: "2026-09-01T12:00:00.000Z",
    };

    expect(bookingSchema.safeParse(payload).success).toBe(true);
    expect(bookingSchema.safeParse({ ...payload, phone: "9999-9999" }).success).toBe(false);
    expect(
      bookingSchema.safeParse({ ...payload, serviceIds: [serviceId, serviceId] }).success,
    ).toBe(false);
  });

  it("formats a fixed instant in the barber's timezone", () => {
    expect(toLocalDateString(new Date("2026-08-18T02:30:00.000Z"))).toBe("2026-08-17");
  });
});
