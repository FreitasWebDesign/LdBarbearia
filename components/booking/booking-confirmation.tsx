import Link from "next/link";

import styles from "./booking-ui.module.css";

type BookingConfirmationProps = {
  publicCode: string;
  customerName: string;
  serviceName: string;
  dateLabel: string;
  timeLabel: string;
  totalLabel: string;
  status: string;
  bookingHref?: string;
  directionsHref?: string;
  locationHref?: string;
};

/** Cartão de sucesso para a página de confirmação pública. */
export function BookingConfirmation({
  publicCode,
  customerName,
  serviceName,
  dateLabel,
  timeLabel,
  totalLabel,
  status,
  bookingHref = "/agendar",
  directionsHref,
  locationHref,
}: BookingConfirmationProps) {
  const cancelled = status === "cancelled";
  const completed = status === "completed";
  const noShow = status === "no_show";
  const heading = cancelled
    ? `Este agendamento foi cancelado, ${customerName}.`
    : completed
      ? `Atendimento concluído, ${customerName}.`
      : noShow
        ? `Este atendimento foi encerrado, ${customerName}.`
        : `Tudo certo, ${customerName}.`;
  const message = cancelled
    ? "Este horário não está mais reservado. Se desejar, escolha um novo horário disponível."
    : completed
      ? "Obrigado por escolher a LD Barbearia. Guarde este código para referência."
      : noShow
        ? "Este horário não está mais ativo. Você pode fazer um novo agendamento quando quiser."
        : "Seu agendamento foi confirmado. Guarde o código abaixo para referência.";

  return (
    <section className={styles.confirmation} aria-labelledby="confirmation-title">
      <span
        className={`${styles.successMark}${cancelled || noShow ? ` ${styles.successMarkAlert}` : ""}`}
        aria-hidden="true"
      >
        {cancelled || noShow ? "!" : "✓"}
      </span>
      <p className={styles.confirmationEyebrow}>
        {cancelled ? "Agendamento cancelado" : completed ? "Atendimento concluído" : noShow ? "Atendimento encerrado" : "Horário reservado"}
      </p>
      <h1 id="confirmation-title">{heading}</h1>
      <p>{message}</p>
      <strong className={styles.publicCode}>{publicCode}</strong>
      <dl className={styles.confirmationDetails}>
        <div>
          <dt>Serviço</dt>
          <dd>{serviceName}</dd>
        </div>
        <div>
          <dt>Quando</dt>
          <dd>{dateLabel} às {timeLabel}</dd>
        </div>
        <div>
          <dt>Valor</dt>
          <dd>{totalLabel}</dd>
        </div>
      </dl>
      <div className={styles.confirmationActions}>
        <Link className={styles.confirmationLink} href="/">
          Voltar para a página inicial
        </Link>
        <Link className={styles.confirmationSecondaryLink} href={bookingHref}>
          Fazer outro agendamento
        </Link>
        {directionsHref ? (
          <a className={styles.confirmationSecondaryLink} href={directionsHref}>
            Como chegar
          </a>
        ) : null}
        {locationHref && locationHref !== directionsHref ? (
          <a className={styles.confirmationSecondaryLink} href={locationHref}>
            Ver localização
          </a>
        ) : null}
      </div>
    </section>
  );
}
