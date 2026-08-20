import type { AppointmentStatus } from "./types";
import styles from "./admin.module.css";

const labels: Record<AppointmentStatus, string> = {
  confirmed: "Confirmado",
  checked_in: "Em atendimento",
  completed: "Concluído",
  cancelled: "Cancelado",
  no_show: "Não compareceu",
};

export function statusLabel(status: AppointmentStatus) {
  return labels[status] ?? status;
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const statusClass = {
    cancelled: styles.adminStatusCancelled,
    checked_in: styles.adminStatusCheckedIn,
    completed: styles.adminStatusCompleted,
    confirmed: styles.adminStatusConfirmed,
    no_show: styles.adminStatusNoShow,
  }[status];

  return <span className={`${styles.adminStatus} ${statusClass}`}>{statusLabel(status)}</span>;
}
