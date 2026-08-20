import styles from "./booking-ui.module.css";
import type { BookingSummaryData } from "./types";

function formatPrice(priceCents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(priceCents / 100);
}

function formatDuration(durationMinutes: number) {
  return durationMinutes >= 60
    ? `${Math.floor(durationMinutes / 60)} h${durationMinutes % 60 ? ` ${durationMinutes % 60} min` : ""}`
    : `${durationMinutes} min`;
}

type BookingSummaryProps = {
  summary: BookingSummaryData;
  title?: string;
};

/** Painel de conferência puramente visual para ser alimentado pelo fluxo cliente. */
export function BookingSummary({ summary, title = "Resumo do agendamento" }: BookingSummaryProps) {
  const { customer, dateLabel, service, services, timeLabel } = summary;
  const selectedServices = services?.length ? services : service ? [service] : [];
  const totalCents = summary.totalCents ?? selectedServices.reduce((total, item) => total + item.priceCents, 0);
  const totalDuration = summary.totalDurationMinutes ?? selectedServices.reduce(
    (total, item) => total + item.durationMinutes,
    0,
  );

  return (
    <aside className={styles.summary} aria-label={title}>
      <div className={styles.summaryHeading}>
        <p>Resumo em tempo real</p>
        <h2>{title}</h2>
      </div>
      <dl>
        <div>
          <dt>Serviço</dt>
          <dd>{selectedServices.map((item) => item.name).join(" + ") || "A escolher"}</dd>
        </div>
        <div>
          <dt>Duração</dt>
          <dd>{selectedServices.length ? formatDuration(totalDuration) : "—"}</dd>
        </div>
        <div>
          <dt>Data</dt>
          <dd>{dateLabel ?? "A escolher"}</dd>
        </div>
        <div>
          <dt>Horário</dt>
          <dd>{timeLabel ?? "A escolher"}</dd>
        </div>
        {customer ? (
          <div>
            <dt>Cliente</dt>
            <dd>{customer.name || "A informar"}</dd>
          </div>
        ) : null}
      </dl>
      <div className={styles.summaryTotal}>
        <span>Total</span>
        <strong>{selectedServices.length ? formatPrice(totalCents) : "—"}</strong>
      </div>
    </aside>
  );
}
