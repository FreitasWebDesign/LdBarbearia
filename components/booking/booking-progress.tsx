import styles from "./booking-ui.module.css";
import type { BookingStep, BookingStepId } from "./types";

type BookingProgressProps = {
  steps: readonly BookingStep[];
  currentStep: BookingStepId;
};

export function BookingProgress({ steps, currentStep }: BookingProgressProps) {
  const currentStepIndex = Math.max(
    0,
    steps.findIndex((step) => step.id === currentStep),
  );

  return (
    <ol className={styles.progress} aria-label="Etapas do agendamento">
      {steps.map((step, index) => {
        const isCurrent = step.id === currentStep;
        const isComplete = index < currentStepIndex;

        return (
          <li
            aria-current={isCurrent ? "step" : undefined}
            className={`${styles.progressItem}${isCurrent ? ` ${styles.progressCurrent}` : ""}${
              isComplete ? ` ${styles.progressComplete}` : ""
            }`}
            key={step.id}
          >
            <span className={styles.progressNumber} aria-hidden="true">
              {isComplete ? "✓" : index + 1}
            </span>
            <span>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
