const localDatePattern = /^\d{4}-\d{2}-\d{2}$/;

export type TimeInterval = {
  endsAt: string;
  startsAt: string;
};

export function isCalendarDate(value: string) {
  if (!localDatePattern.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const candidate = new Date(Date.UTC(year, month - 1, day));

  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

export function calendarDayDistance(from: string, to: string) {
  if (!isCalendarDate(from) || !isCalendarDate(to)) {
    return Number.NaN;
  }

  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000,
  );
}

export function reservationDurationMinutes(durationMinutes: number, bufferMinutes = 0) {
  if (
    !Number.isInteger(durationMinutes) ||
    !Number.isInteger(bufferMinutes) ||
    durationMinutes <= 0 ||
    bufferMinutes < 0
  ) {
    throw new Error("A duração e o intervalo devem ser valores inteiros válidos.");
  }

  return durationMinutes + bufferMinutes;
}

export function intervalsOverlap(first: TimeInterval, second: TimeInterval) {
  const firstStart = Date.parse(first.startsAt);
  const firstEnd = Date.parse(first.endsAt);
  const secondStart = Date.parse(second.startsAt);
  const secondEnd = Date.parse(second.endsAt);

  if (
    !Number.isFinite(firstStart) ||
    !Number.isFinite(firstEnd) ||
    !Number.isFinite(secondStart) ||
    !Number.isFinite(secondEnd) ||
    firstEnd <= firstStart ||
    secondEnd <= secondStart
  ) {
    throw new Error("Os intervalos devem ter início e fim válidos.");
  }

  // Uses the same half-open convention as PostgreSQL tstzrange(..., '[)').
  return firstStart < secondEnd && secondStart < firstEnd;
}

export function calculateReservationEnd(
  startsAt: string,
  durationMinutes: number,
  bufferMinutes = 0,
) {
  const start = Date.parse(startsAt);
  if (!Number.isFinite(start)) {
    throw new Error("O início do agendamento é inválido.");
  }

  return new Date(start + reservationDurationMinutes(durationMinutes, bufferMinutes) * 60_000).toISOString();
}
