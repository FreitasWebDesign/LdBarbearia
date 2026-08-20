import Link from "next/link";

import { AdminShell } from "../../components/admin/admin-shell";
import styles from "../../components/admin/admin.module.css";
import { AppointmentCard } from "../../components/admin/appointment-card";
import { formatDate, formatTime } from "../../components/admin/format";
import { StatusBadge } from "../../components/admin/status-badge";
import type { AdminDashboard } from "../../components/admin/types";
import { requireAdmin } from "../../lib/auth/admin";
import { getAdminDashboard } from "../../lib/data/admin";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  // Guard before any administrative data query; RLS remains a second layer.
  const admin = await requireAdmin();
  const dashboard = await getAdminDashboard();
  const data = dashboard as AdminDashboard;

  return (
    <AdminShell
      admin={admin}
      currentPath="dashboard"
      description={`Acompanhe os atendimentos de ${data.dateLabel}.`}
      title="Visão geral"
    >
      <section aria-label="Resumo do dia" className={styles.statsGrid}>
        <article className={`${styles.statCard} ${styles.statCardAccent}`}>
          <small>Confirmados</small>
          <strong>{data.confirmedCount}</strong>
        </article>
        <article className={styles.statCard}>
          <small>Em atendimento</small>
          <strong>{data.checkedInCount}</strong>
        </article>
        <article className={styles.statCard}>
          <small>Concluídos</small>
          <strong>{data.completedCount}</strong>
        </article>
        <article className={styles.statCard}>
          <small>Cancelados</small>
          <strong>{data.cancelledCount}</strong>
        </article>
      </section>

      <section className={styles.contentGrid}>
        <div className={styles.card}>
          <div className={styles.sectionHeading}>
            <div>
              <h2>Agenda de hoje</h2>
              <p>{data.todayAppointments.length} agendamento(s) encontrado(s)</p>
            </div>
            <Link className={styles.textLink} href="/admin/agenda">
              Abrir agenda
            </Link>
          </div>

          {data.todayAppointments.length ? (
            <div className={styles.agendaList}>
              {data.todayAppointments.map((appointment) => (
                <AppointmentCard appointment={appointment} key={appointment.id} showDate={false} />
              ))}
            </div>
          ) : (
            <div className={styles.emptyState}>
              <h2>Dia livre até agora</h2>
              <p>Quando um cliente reservar, o horário aparecerá aqui automaticamente.</p>
            </div>
          )}
        </div>

        <aside className={styles.card}>
          <div className={styles.sectionHeading}>
            <div>
              <h2>Próximo cliente</h2>
              <p>Próximo horário confirmado ou em atendimento</p>
            </div>
          </div>
          {data.nextAppointment ? (
            <article className={styles.nextAppointment}>
              <StatusBadge status={data.nextAppointment.status} />
              <span className={styles.nextAppointmentTime}>
                {formatTime(data.nextAppointment.startsAt)}
              </span>
              <strong>{data.nextAppointment.customer.name}</strong>
              <p>
                {formatDate(data.nextAppointment.startsAt)} · {[...data.nextAppointment.items]
                  .sort((a, b) => a.displayOrder - b.displayOrder)
                  .map((item) => item.serviceName)
                  .join(", ")}
              </p>
              <Link className={styles.textLink} href="/admin/agenda">
                Gerenciar agendamento
              </Link>
            </article>
          ) : (
            <div className={styles.emptyState}>
              <h2>Sem próximo atendimento</h2>
              <p>Não há clientes aguardando na agenda.</p>
            </div>
          )}
        </aside>
      </section>
    </AdminShell>
  );
}
