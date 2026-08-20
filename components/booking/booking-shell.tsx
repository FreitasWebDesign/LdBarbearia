import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./booking-ui.module.css";

type BookingShellProps = {
  children: ReactNode;
  title: string;
  description: string;
  backHref?: string;
};

/** Estrutura visual compartilhada da área pública de reserva. */
export function BookingShell({
  children,
  title,
  description,
  backHref = "/",
}: BookingShellProps) {
  return (
    <main className={styles.bookingPage}>
      <div className={styles.bookingBackground} aria-hidden="true" />
      <header className={styles.bookingHeader}>
        <Link className={styles.bookingBrand} href="/" aria-label="LD Barbearia — início">
          <span className={styles.bookingBrandMark} aria-hidden="true">LD</span>
          <span>Barbearia</span>
        </Link>
        <Link className={styles.backLink} href={backHref}>
          <span aria-hidden="true">←</span>
          <span>Voltar</span>
        </Link>
      </header>

      <section className={styles.bookingContent} aria-labelledby="booking-title">
        <div className={styles.bookingIntro}>
          <p>Agendamento online</p>
          <h1 id="booking-title">{title}</h1>
          <span>{description}</span>
        </div>
        {children}
      </section>
    </main>
  );
}
