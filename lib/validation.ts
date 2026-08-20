import { z } from "zod";

import { isCalendarDate } from "./scheduling";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const calendarDateSchema = z
  .string()
  .regex(datePattern, "Data inválida.")
  .refine(isCalendarDate, "Data inválida.");

export const uuidSchema = z.string().uuid();

export const serviceIdsSchema = z
  .array(uuidSchema)
  .min(1, "Escolha pelo menos um serviço.")
  .max(12, "Escolha no máximo doze serviços por vez.")
  .refine((ids) => new Set(ids).size === ids.length, "Não repita um serviço.");

export const availabilitySchema = z.object({
  date: calendarDateSchema,
  serviceIds: serviceIdsSchema,
});

export const availabilityMonthSchema = z.object({
  from: calendarDateSchema,
  serviceIds: serviceIdsSchema,
  to: calendarDateSchema,
});

export const bookingSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Informe seu nome completo.")
    .max(120, "O nome está muito longo."),
  email: z
    .string()
    .trim()
    .email("Informe um e-mail válido.")
    .max(254)
    .or(z.literal(""))
    .optional(),
  idempotencyKey: uuidSchema,
  notes: z.string().trim().max(500, "As observações podem ter até 500 caracteres.").optional(),
  phone: z
    .string()
    .trim()
    .min(10, "Informe seu telefone com DDD.")
    .max(32, "Telefone inválido.")
    .regex(/^[+()\s\d-]+$/, "Telefone inválido."),
  serviceIds: serviceIdsSchema,
  startsAt: z.string().datetime({ offset: true }),
});

export const appointmentStatusSchema = z.enum([
  "confirmed",
  "checked_in",
  "completed",
  "cancelled",
  "no_show",
]);

export type BookingInput = z.infer<typeof bookingSchema>;
