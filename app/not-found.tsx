import Link from "next/link";

import { BookingShell } from "@/components/booking/booking-shell";
import styles from "@/components/booking/booking-ui.module.css";

export default function NotFound() {
  return (
    <BookingShell
      description="O link pode estar incompleto ou o agendamento não está mais disponível."
      title="Página não encontrada"
    >
      <p className={styles.inlineStatus}>
        Volte para a página inicial e escolha um novo horário. <Link href="/">Ir para o início</Link>
      </p>
    </BookingShell>
  );
}
