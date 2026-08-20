import Link from "next/link";

import { AdminShell } from "../../../components/admin/admin-shell";
import styles from "../../../components/admin/admin.module.css";
import { AgendaCalendar } from "../../../components/admin/agenda-calendar";
import { AppointmentCard } from "../../../components/admin/appointment-card";
import { formatDate, isoDate } from "../../../components/admin/format";
import type { AdminAppointment, AdminBlock, AppointmentStatus } from "../../../components/admin/types";
import { requireAdmin } from "../../../lib/auth/admin";
import { getAdminAppointments, getAdminBlocks } from "../../../lib/data/admin";
import { calendarDayDistance, isCalendarDate } from "../../../lib/scheduling";

export const dynamic = "force-dynamic";

type AgendaPageProps = {
  searchParams: Promise<{ from?: string; to?: string; status?: string; message?: string; error?: string }>;
};

const validStatuses = new Set<AppointmentStatus>([
  "confirmed",
  "checked_in",
  "completed",
  "cancelled",
  "no_show",
]);

function groupByDate(appointments: AdminAppointment[]) {
  return appointments.reduce<Record<string, AdminAppointment[]>>((groups, appointment) => {
    const key = isoDate(appointment.startsAt);
    groups[key] ??= [];
    groups[key].push(appointment);
    return groups;
  }, {});
}

function addDays(date: string, amount: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

function isDateParameter(value: string | undefined) {
  return typeof value === "string" && isCalendarDate(value);
}

export default async function AdminAgendaPage({ searchParams }: AgendaPageProps) {
  const params = await searchParams;
  const status = validStatuses.has(params.status as AppointmentStatus)
    ? (params.status as AppointmentStatus)
    : undefined;
  const today = isoDate(new Date());
  const rangeFrom = isDateParameter(params.from) ? params.from! : today;
  const suppliedTo = isDateParameter(params.to) ? params.to! : addDays(rangeFrom, 6);
  const rangeDifference = calendarDayDistance(rangeFrom, suppliedTo);
  const rangeTo = rangeDifference >= 0 && rangeDifference <= 30 ? suppliedTo : addDays(rangeFrom, 6);
  const filters = { from: rangeFrom, to: rangeTo, status };
  // Do not start data reads until the server-side admin guard has passed.
  const admin = await requireAdmin();
  const [appointments, blocks] = await Promise.all([
    getAdminAppointments(filters),
    getAdminBlocks({ from: rangeFrom, to: rangeTo }),
  ]);
  const groupedAppointments = groupByDate(appointments as AdminAppointment[]);
  const scheduleBlocks = blocks as AdminBlock[];

  return (
    <AdminShell
      admin={admin}
      currentPath="agenda"
      description="Consulte reservas reais, acompanhe os atendimentos e atualize o status de cada cliente."
      title="Agenda"
    >
      {params.message ? (
        <div aria-live="polite" className={`${styles.notice} ${styles.noticeSuccess}`} role="status">
          <p>{params.message}</p>
        </div>
      ) : null}
      {params.error ? (
        <div aria-live="polite" className={`${styles.notice} ${styles.noticeError}`} role="alert">
          <p>{params.error}</p>
        </div>
      ) : null}

      <form action="/admin/agenda" className={styles.filterBar} method="get">
        <div className={styles.compactFieldGrid}>
          <div className={styles.field}>
            <label htmlFor="from">De</label>
            <input defaultValue={rangeFrom} id="from" name="from" type="date" />
          </div>
          <div className={styles.field}>
            <label htmlFor="to">Até</label>
            <input defaultValue={rangeTo} id="to" name="to" type="date" />
          </div>
          <div className={styles.field}>
            <label htmlFor="status">Status</label>
            <select defaultValue={status ?? ""} id="status" name="status">
              <option value="">Todos os status</option>
              <option value="confirmed">Confirmado</option>
              <option value="checked_in">Em atendimento</option>
              <option value="completed">Concluído</option>
              <option value="cancelled">Cancelado</option>
              <option value="no_show">Não compareceu</option>
            </select>
          </div>
        </div>
        <div className={styles.filterActions}>
          <button className={styles.button} type="submit">
            Aplicar filtros
          </button>
          <Link className={styles.secondaryButton} href="/admin/agenda">
            Limpar
          </Link>
          <Link className={styles.textLink} href="/admin/bloqueios">
            Gerenciar bloqueios
          </Link>
        </div>
      </form>

      <AgendaCalendar
        appointments={appointments as AdminAppointment[]}
        blocks={scheduleBlocks}
        from={rangeFrom}
        status={status}
        to={rangeTo}
      />

      <section aria-labelledby="agenda-list-title">
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="agenda-list-title">Reservas</h2>
            <p>{appointments.length} resultado(s) no período selecionado</p>
          </div>
        </div>

        {appointments.length ? (
          Object.entries(groupedAppointments).map(([date, dayAppointments]) => (
            <section className={styles.dateSection} key={date}>
              <h3 className={styles.dateSectionTitle}>{formatDate(dayAppointments[0].startsAt)}</h3>
              <div className={styles.agendaList}>
                {dayAppointments.map((appointment) => (
                  <AppointmentCard appointment={appointment} key={appointment.id} showDate={false} />
                ))}
              </div>
            </section>
          ))
        ) : (
          <div className={styles.emptyState}>
            <h2>Nenhum agendamento encontrado</h2>
            <p>Tente ajustar os filtros ou aguarde novas reservas.</p>
          </div>
        )}
      </section>

      {scheduleBlocks.length ? (
        <section className={styles.dateSection} aria-labelledby="blocks-in-range-title">
          <div className={styles.sectionHeading}>
            <div>
              <h2 id="blocks-in-range-title">Bloqueios no período</h2>
              <p>Estes intervalos não aparecem como disponíveis para os clientes.</p>
            </div>
          </div>
          <div className={styles.blocksList}>
            {scheduleBlocks.map((block) => (
              <article className={styles.blockCard} key={block.id}>
                <div className={styles.blockTop}>
                  <strong>{formatDate(block.startsAt)}</strong>
                  <span>
                    {new Intl.DateTimeFormat("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                      timeZone: "America/Sao_Paulo",
                    }).format(new Date(block.startsAt))}
                    {" – "}
                    {new Intl.DateTimeFormat("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                      timeZone: "America/Sao_Paulo",
                    }).format(new Date(block.endsAt))}
                  </span>
                </div>
                <p>{block.reason || "Horário indisponível"}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </AdminShell>
  );
}
