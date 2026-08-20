"use client";

import styles from "./booking-ui.module.css";
import type { AvailableSlot } from "./types";

type TimeSlotGridProps = {
  slots: readonly AvailableSlot[];
  selectedStartsAt: string | null;
  isLoading?: boolean;
  disabled?: boolean;
  onSelect: (slot: AvailableSlot) => void;
};

export function TimeSlotGrid({
  slots,
  selectedStartsAt,
  isLoading = false,
  disabled = false,
  onSelect,
}: TimeSlotGridProps) {
  if (isLoading) {
    return <p className={styles.inlineStatus} role="status">Carregando horários livres…</p>;
  }

  if (slots.length === 0) {
    return (
      <p className={styles.inlineStatus} role="status">
        Não há horários livres nesta data. Escolha outro dia.
      </p>
    );
  }

  return (
    <div className={styles.timeGrid} aria-label="Horários disponíveis">
      {slots.map((slot) => {
        const isSelected = selectedStartsAt === slot.startsAt;

        return (
          <button
            aria-label={`${slot.label}${isSelected ? ", selecionado" : ", disponível"}`}
            aria-pressed={isSelected}
            className={`${styles.timeSlot}${isSelected ? ` ${styles.timeSlotSelected}` : ""}`}
            disabled={disabled}
            key={slot.startsAt}
            onClick={() => onSelect(slot)}
            type="button"
          >
            {slot.label}
          </button>
        );
      })}
    </div>
  );
}
