import Link from "next/link";

import { formatDate, formatTime, isoDate } from "./format";
import styles from "./admin.module.css";
import { StatusBadge } from "./status-badge";
import type { AdminAppointment, AdminBlock } from "./types";

type AgendaCalendarProps = {
  appointments: AdminAppointment[];
  blocks: AdminBlock[];
  from: string;
  to: string;
  status?: string;
};

function addDays(date: string, amount: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

function getDates(from: string, to: string) {
  const days: string[] = [];
  let cursor = from;

  // Rendering a small, bounded range avoids an accidental enormous schedule grid.
  while (cursor <= to && days.length < 31) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }

  return days;
}

function linkForRange(from: string, to: string, status?: string) {
  const query = new URLSearchParams({ from, to });
  if (status) query.set("status", status);
  return `/admin/agenda?${query.toString()}`;
}

function blockOverlapsDate(block: AdminBlock, date: string) {
  const dayStart = Date.parse(`${date}T00:00:00-03:00`);
  const dayEnd = Date.parse(`${addDays(date, 1)}T00:00:00-03:00`);
  const blockStart = new Date(block.startsAt).getTime();
  const blockEnd = new Date(block.endsAt).getTime();

  return Number.isFinite(blockStart) && Number.isFinite(blockEnd) && blockStart < dayEnd && blockEnd > dayStart;
}

export function AgendaCalendar({ appointments, blocks, from, to, status }: AgendaCalendarProps) {
  const dates = getDates(from, to);
  const previousRange = { from: addDays(from, -dates.length), to: addDays(from, -1) };
  const nextRange = { from: addDays(to, 1), to: addDays(to, dates.length) };

  return (
    <section className={styles.calendarSection} aria-labelledby="calendar-title">
      <div className={styles.sectionHeading}>
        <div>
          <h2 id="calendar-title">Calendário da agenda</h2>
          <p>Visão de {dates.length} dia(s), atualizada com as reservas e bloqueios reais.</p>
        </div>
        <div className={styles.calendarNavigation}>
          <Link className={styles.secondaryButton} href={linkForRange(previousRange.from, previousRange.to, status)}>
            Anterior
          </Link>
          <Link className={styles.secondaryButton} href={linkForRange(nextRange.from, nextRange.to, status)}>
            Próximo
          </Link>
        </div>
      </div>

      <div className={styles.calendarScroller}>
        <div className={styles.calendarGrid} style={{ gridTemplateColumns: `repeat(${dates.length}, minmax(10.5rem, 1fr))` }}>
          {dates.map((date) => {
            const dayAppointments = appointments.filter((appointment) => isoDate(appointment.startsAt) === date);
            const dayBlocks = blocks.filter((block) => blockOverlapsDate(block, date));
            const dateAtNoon = new Date(`${date}T12:00:00Z`);

            return (
              <section className={styles.calendarDay} key={date}>
                <header className={styles.calendarDayHeader}>
                  <strong>
                    {new Intl.DateTimeFormat("pt-BR", {
                      weekday: "short",
                      timeZone: "America/Sao_Paulo",
                    }).format(dateAtNoon)}
                  </strong>
                  <span>{formatDate(dateAtNoon)}</span>
                </header>
                <div className={styles.calendarEntries}>
                  {dayBlocks.map((block) => (
                    <article className={styles.calendarBlock} key={block.id}>
                      <strong>
                        Bloqueado · {formatTime(block.startsAt)}–{formatTime(block.endsAt)}
                      </strong>
                      <span>{block.reason || "Indisponível"}</span>
                    </article>
                  ))}
                  {dayAppointments.map((appointment) => (
                    <article className={styles.calendarAppointment} key={appointment.id}>
                      <div>
                        <strong>
                          {formatTime(appointment.startsAt)} · {appointment.customer.name}
                        </strong>
                        <span>
                          {[...appointment.items]
                            .sort((first, second) => first.displayOrder - second.displayOrder)
                            .map((item) => item.serviceName)
                            .join(", ")}
                        </span>
                      </div>
                      <StatusBadge status={appointment.status} />
                    </article>
                  ))}
                  {!dayAppointments.length && !dayBlocks.length ? (
                    <p className={styles.calendarEmpty}>Sem reservas ou bloqueios.</p>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
