import { createBlock, deleteBlock } from "../actions";
import { AdminShell } from "../../../components/admin/admin-shell";
import styles from "../../../components/admin/admin.module.css";
import { formatDateTime, localDateTimeValue } from "../../../components/admin/format";
import { SubmitButton } from "../../../components/admin/submit-button";
import type { AdminBlock } from "../../../components/admin/types";
import { requireAdmin } from "../../../lib/auth/admin";
import { getAdminBlocks } from "../../../lib/data/admin";

export const dynamic = "force-dynamic";

type BlocksPageProps = {
  searchParams: Promise<{ message?: string; error?: string }>;
};

export default async function AdminBlocksPage({ searchParams }: BlocksPageProps) {
  const params = await searchParams;
  const admin = await requireAdmin();
  const blocks = await getAdminBlocks();
  const scheduleBlocks = blocks as AdminBlock[];

  return (
    <AdminShell
      admin={admin}
      currentPath="blocks"
      description="Reserve intervalos pessoais, folgas e indisponibilidades. Eles são removidos da disponibilidade pública."
      title="Bloqueios de agenda"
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

      <section className={styles.formCard} aria-labelledby="new-block-title">
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="new-block-title">Novo bloqueio</h2>
            <p>O intervalo não pode sobrepor uma reserva ativa.</p>
          </div>
        </div>
        <form action={createBlock}>
          <div className={styles.fieldGrid}>
            <div className={styles.field}>
              <label htmlFor="startsAt">Início</label>
              <input id="startsAt" name="startsAt" required type="datetime-local" />
            </div>
            <div className={styles.field}>
              <label htmlFor="endsAt">Fim</label>
              <input id="endsAt" name="endsAt" required type="datetime-local" />
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label htmlFor="reason">Motivo (opcional)</label>
              <input id="reason" maxLength={180} name="reason" placeholder="Ex.: compromisso pessoal" type="text" />
            </div>
          </div>
          <div className={styles.formActions}>
            <SubmitButton className={styles.button} pendingLabel="Bloqueando…">
              Bloquear horário
            </SubmitButton>
          </div>
        </form>
      </section>

      <section aria-labelledby="blocks-list-title">
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="blocks-list-title">Bloqueios cadastrados</h2>
            <p>{scheduleBlocks.length} intervalo(s) registrado(s)</p>
          </div>
        </div>
        {scheduleBlocks.length ? (
          <div className={styles.blocksList}>
            {scheduleBlocks.map((block) => (
              <article className={styles.blockCard} key={block.id}>
                <div className={styles.blockTop}>
                  <div>
                    <strong>{formatDateTime(block.startsAt)}</strong>
                    <p>até {formatDateTime(block.endsAt)}</p>
                  </div>
                  <form action={deleteBlock}>
                    <input name="blockId" type="hidden" value={block.id} />
                    <SubmitButton className={styles.dangerButton} pendingLabel="Removendo…">
                      Remover
                    </SubmitButton>
                  </form>
                </div>
                <p>{block.reason || "Sem motivo informado"}</p>
                <details className={styles.details}>
                  <summary>Ver dados do intervalo</summary>
                  <div className={styles.inlineMeta}>
                    <span>Início: {localDateTimeValue(block.startsAt)}</span>
                    <span>Fim: {localDateTimeValue(block.endsAt)}</span>
                  </div>
                </details>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <h2>Nenhum bloqueio cadastrado</h2>
            <p>Crie um bloqueio sempre que precisar retirar um período da agenda pública.</p>
          </div>
        )}
      </section>
    </AdminShell>
  );
}
