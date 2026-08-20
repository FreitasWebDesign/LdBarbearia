"use client";

import styles from "./booking-ui.module.css";

const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

type BookingCalendarProps = {
  visibleMonth: string;
  selectedDate: string | null;
  availableDates: readonly string[];
  minDate?: string;
  maxDate?: string;
  isLoading?: boolean;
  disabled?: boolean;
  onMonthChange: (month: string) => void;
  onDateChange: (date: string) => void;
};

function asLocalDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, "0")}-01`;
}

function moveMonth(visibleMonth: string, amount: number) {
  const date = asLocalDate(visibleMonth);
  date.setMonth(date.getMonth() + amount, 1);
  return monthKey(date);
}

export function BookingCalendar({
  visibleMonth,
  selectedDate,
  availableDates,
  minDate,
  maxDate,
  isLoading = false,
  disabled = false,
  onMonthChange,
  onDateChange,
}: BookingCalendarProps) {
  const visible = asLocalDate(visibleMonth);
  const year = visible.getFullYear();
  const month = visible.getMonth();
  const monthLabel = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(visible);
  const firstWeekday = new Date(year, month, 1).getDay();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const available = new Set(availableDates);
  const previousMonth = moveMonth(visibleMonth, -1);
  const nextMonth = moveMonth(visibleMonth, 1);
  const minMonth = minDate ? monthKey(asLocalDate(minDate)) : undefined;
  const maxMonth = maxDate ? monthKey(asLocalDate(maxDate)) : undefined;
  const canGoPrevious = !minMonth || previousMonth >= minMonth;
  const canGoNext = !maxMonth || nextMonth <= maxMonth;

  const blankDays = Array.from({ length: firstWeekday }, (_, index) => (
    <span aria-hidden="true" className={styles.calendarBlank} key={`blank-${index}`} />
  ));
  const calendarDays = Array.from({ length: lastDay }, (_, index) => {
    const day = index + 1;
    const date = new Date(year, month, day);
    const key = dateKey(date);
    const isWithinRange = (!minDate || key >= minDate) && (!maxDate || key <= maxDate);
    const isAvailable = isWithinRange && available.has(key);
    const isSelected = key === selectedDate;
    const dateLabel = new Intl.DateTimeFormat("pt-BR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);

    return (
      <button
        aria-label={`${dateLabel}${isAvailable ? ", disponível" : ", indisponível"}${
          isSelected ? ", selecionada" : ""
        }`}
        aria-pressed={isSelected}
        className={`${styles.calendarDay}${isSelected ? ` ${styles.calendarDaySelected}` : ""}`}
        disabled={!isAvailable || isLoading || disabled}
        key={key}
        onClick={() => onDateChange(key)}
        type="button"
      >
        <time dateTime={key}>{day}</time>
      </button>
    );
  });

  return (
    <section className={styles.calendar} aria-busy={isLoading} aria-label="Escolha uma data disponível">
      <div className={styles.calendarControls}>
        <button
          aria-label="Mês anterior"
          disabled={!canGoPrevious || isLoading || disabled}
          onClick={() => onMonthChange(previousMonth)}
          type="button"
        >
          ←
        </button>
        <h2>{monthLabel}</h2>
        <button
          aria-label="Próximo mês"
          disabled={!canGoNext || isLoading || disabled}
          onClick={() => onMonthChange(nextMonth)}
          type="button"
        >
          →
        </button>
      </div>
      <div className={styles.weekDays} aria-hidden="true">
        {weekDays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className={styles.calendarDays}>{blankDays}{calendarDays}</div>
      <p className={styles.calendarHint}>
        {isLoading ? "Consultando horários livres…" : "Selecione uma data com disponibilidade."}
      </p>
    </section>
  );
}
