import { describe, expect, it } from "vitest";

import {
  BUSINESS_TIME_ZONE,
  getBusinessHoursForWeekday,
  getBusinessStatus,
  getBusinessWeekday,
  getCurrentBusinessDay,
  isCurrentBusinessDay,
  publicBusinessInfo,
} from "../../lib/public-business-info";

describe("public business information", () => {
  it("centralizes only the confirmed public information", () => {
    expect(publicBusinessInfo.name).toBe("LD Barbearia");
    expect(publicBusinessInfo.timezone).toBe(BUSINESS_TIME_ZONE);
    expect(publicBusinessInfo.location).toMatchObject({
      city: "Barretos",
      latitude: -20.5457217,
      longitude: -48.5657662,
      postalCode: "14781-087",
      state: "SP",
      streetAddress: "Tv. Evaristo Urias de Paula, 138",
    });
    expect(publicBusinessInfo.location.googleMapsEmbedUrl).toContain("-20.5457217%2C-48.5657662");
    expect(publicBusinessInfo.location.googleMapsDirectionsUrl).toContain("destination=-20.5457217%2C-48.5657662");
    expect(publicBusinessInfo.contact).toMatchObject({
      displayPhone: "(17) 99154-4075",
      instagramHandle: "@of_ldbarbearia",
      phoneUrl: "tel:+5517991544075",
      whatsappUrl: "https://wa.me/5517991544075",
    });
    expect(publicBusinessInfo.amenities.map((amenity) => amenity.id)).toEqual(["wifi", "children"]);
    expect(publicBusinessInfo.products.sellsClothing).toBe(true);
    expect(publicBusinessInfo.paymentMethods).toEqual([]);
  });

  it("keeps the lunch break in the published schedule", () => {
    expect(getBusinessHoursForWeekday(1).periods).toEqual(["09:00 – 12:00", "14:00 – 19:00"]);
    expect(getBusinessHoursForWeekday(0).periods).toEqual(["Fechado"]);
    expect(getBusinessHoursForWeekday(0).timeRanges).toEqual([]);
  });

  it("uses America/Sao_Paulo to identify the current business day", () => {
    const sundayInSaoPaulo = new Date("2026-08-17T02:30:00.000Z");

    expect(getBusinessWeekday(sundayInSaoPaulo)).toBe(0);
    expect(getCurrentBusinessDay(sundayInSaoPaulo).day).toBe("Domingo");
    expect(isCurrentBusinessDay(0, sundayInSaoPaulo)).toBe(true);
    expect(isCurrentBusinessDay(1, sundayInSaoPaulo)).toBe(false);
  });
});

describe("business opening status", () => {
  it("reports open before the lunch break and after it", () => {
    const beforeLunch = getBusinessStatus(new Date("2026-08-19T14:30:00.000Z"));
    const afterLunch = getBusinessStatus(new Date("2026-08-19T17:30:00.000Z"));

    expect(beforeLunch).toMatchObject({
      closesAt: "12:00",
      label: "Aberto",
      message: "Fecha às 12:00",
      status: "open",
    });
    expect(afterLunch).toMatchObject({
      closesAt: "19:00",
      label: "Aberto",
      message: "Fecha às 19:00",
      status: "open",
    });
  });

  it("reports the lunch interval exactly at noon", () => {
    const status = getBusinessStatus(new Date("2026-08-19T15:00:00.000Z"));

    expect(status).toMatchObject({
      label: "Intervalo",
      message: "Retorna às 14:00",
      opensAt: "14:00",
      status: "break",
    });
  });

  it("reports closing time and skips Sunday when calculating the next opening", () => {
    const afterClosing = getBusinessStatus(new Date("2026-08-19T22:00:00.000Z"));
    const sunday = getBusinessStatus(new Date("2026-08-23T15:00:00.000Z"));

    expect(afterClosing).toMatchObject({
      label: "Fechado",
      message: "Abre amanhã às 09:00",
      status: "closed",
    });
    expect(afterClosing.nextOpening).toMatchObject({
      day: "Quinta",
      daysFromToday: 1,
      opensAt: "09:00",
    });
    expect(sunday).toMatchObject({
      label: "Fechado",
      message: "Abre amanhã às 09:00",
      status: "closed",
    });
    expect(sunday.nextOpening).toMatchObject({
      day: "Segunda",
      daysFromToday: 1,
      opensAt: "09:00",
    });
  });
});
