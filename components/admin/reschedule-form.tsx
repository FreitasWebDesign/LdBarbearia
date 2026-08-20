"use client";

import { useActionState } from "react";

import { rescheduleAppointment } from "../../app/admin/actions";
import styles from "./admin.module.css";
import { localDateTimeValue } from "./format";

export type RescheduleActionState = {
  error?: string;
  success?: string;
};

const initialState: RescheduleActionState = {};

type RescheduleFormProps = {
  appointmentId: string;
  customerName: string;
  startsAt: string | Date;
};

export function RescheduleForm({ appointmentId, customerName, startsAt }: RescheduleFormProps) {
  // The server action is bound to the appointment ID; only the proposed local
  // date/time leaves this form. The action revalidates availability on the server.
  const [state, formAction, isPending] = useActionState(
    rescheduleAppointment.bind(null, appointmentId),
    initialState,
  );

  return (
    <details className={styles.details}>
      <summary>Reagendar cliente</summary>
      <form action={formAction} className={styles.rescheduleForm}>
        <div className={styles.field}>
          <label htmlFor={`reschedule-${appointmentId}`}>Novo horário de {customerName}</label>
          <input
            defaultValue={localDateTimeValue(startsAt)}
            id={`reschedule-${appointmentId}`}
            name="startsAt"
            required
            type="datetime-local"
          />
          <p className={styles.helperText}>
            A disponibilidade é conferida novamente antes de salvar. O novo horário precisa respeitar a duração do serviço.
          </p>
        </div>
        {state.error ? (
          <p
            aria-live="polite"
            className={styles.formError}
            role="alert"
          >
            {state.error}
          </p>
        ) : null}
        {state.success ? (
          <p aria-live="polite" className={styles.formSuccess} role="status">
            {state.success}
          </p>
        ) : null}
        <div className={styles.formActions}>
          <button className={styles.button} disabled={isPending} type="submit">
            {isPending ? "Verificando horário…" : "Confirmar reagendamento"}
          </button>
        </div>
      </form>
    </details>
  );
}
