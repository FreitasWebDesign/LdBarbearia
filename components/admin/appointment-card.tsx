import { updateAppointmentStatus } from "../../app/admin/actions";
import { formatCurrency, formatDate, formatPhone, formatTime } from "./format";
import styles from "./admin.module.css";
import { RescheduleForm } from "./reschedule-form";
import { StatusBadge } from "./status-badge";
import { SubmitButton } from "./submit-button";
import type { AdminAppointment, AppointmentStatus } from "./types";

const statusOptions: Array<{ value: AppointmentStatus; label: string }> = [
  { value: "confirmed", label: "Confirmado" },
  { value: "checked_in", label: "Em atendimento" },
  { value: "completed", label: "Concluído" },
  { value: "cancelled", label: "Cancelado" },
  { value: "no_show", label: "Não compareceu" },
];

type AppointmentCardProps = {
  appointment: AdminAppointment;
  showDate?: boolean;
  allowStatusUpdate?: boolean;
};

export function AppointmentCard({
  appointment,
  showDate = true,
  allowStatusUpdate = true,
}: AppointmentCardProps) {
  const orderedItems = [...appointment.items].sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <article className={styles.appointmentCard}>
      <div className={styles.appointmentTop}>
        <div>
          <span className={styles.appointmentTime}>
            {showDate ? `${formatDate(appointment.startsAt)} · ` : ""}
            {formatTime(appointment.startsAt)}–{formatTime(appointment.endsAt)}
          </span>
          <p className={styles.appointmentMeta}>Código {appointment.publicCode}</p>
        </div>
        <StatusBadge status={appointment.status} />
      </div>

      <div className={styles.appointmentCustomer}>
        <strong>{appointment.customer.name}</strong>
        <a href={`tel:${appointment.customer.phone}`}>{formatPhone(appointment.customer.phone)}</a>
        {appointment.customer.email ? <p className={styles.appointmentMeta}>{appointment.customer.email}</p> : null}
      </div>

      <ul className={styles.itemList} aria-label="Serviços agendados">
        {orderedItems.map((item) => (
          <li key={item.id ?? `${item.serviceName}-${item.displayOrder}`}>
            {item.serviceName} · {item.durationMinutes} min
          </li>
        ))}
      </ul>

      {appointment.notes ? <p className={styles.appointmentMeta}>Observação: {appointment.notes}</p> : null}

      <div className={styles.appointmentFooter}>
        <strong>{formatCurrency(appointment.totalCents)}</strong>
        {allowStatusUpdate ? (
          <form action={updateAppointmentStatus} className={styles.statusForm}>
            <input name="appointmentId" type="hidden" value={appointment.id} />
            <label className={styles.srOnly} htmlFor={`status-${appointment.id}`}>
              Status do agendamento de {appointment.customer.name}
            </label>
            <select defaultValue={appointment.status} id={`status-${appointment.id}`} name="status">
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <SubmitButton className={styles.smallButton} pendingLabel="Atualizando…">
              Atualizar
            </SubmitButton>
          </form>
        ) : null}
      </div>
      {appointment.status === "confirmed" ? (
        <RescheduleForm
          appointmentId={appointment.id}
          customerName={appointment.customer.name}
          startsAt={appointment.startsAt}
        />
      ) : null}
    </article>
  );
}
