import { saveService, toggleService } from "../actions";
import { AdminShell } from "../../../components/admin/admin-shell";
import styles from "../../../components/admin/admin.module.css";
import { formatCurrency } from "../../../components/admin/format";
import { SubmitButton } from "../../../components/admin/submit-button";
import type { AdminService } from "../../../components/admin/types";
import { requireAdmin } from "../../../lib/auth/admin";
import { getAdminServices } from "../../../lib/data/admin";

export const dynamic = "force-dynamic";

type ServicesPageProps = {
  searchParams: Promise<{ message?: string; error?: string }>;
};

function ServiceForm({ service }: { service?: AdminService }) {
  const editing = Boolean(service);

  return (
    <form action={saveService}>
      {service ? <input name="serviceId" type="hidden" value={service.id} /> : null}
      <div className={styles.fieldGrid}>
        <div className={styles.field}>
          <label htmlFor={`service-name-${service?.id ?? "new"}`}>Nome</label>
          <input
            defaultValue={service?.name}
            id={`service-name-${service?.id ?? "new"}`}
            maxLength={100}
            name="name"
            required
            type="text"
          />
        </div>
        <div className={styles.field}>
          <label htmlFor={`service-price-${service?.id ?? "new"}`}>Preço (R$)</label>
          <input
            defaultValue={service ? (service.priceCents / 100).toFixed(2) : undefined}
            id={`service-price-${service?.id ?? "new"}`}
            inputMode="decimal"
            min="0"
            name="price"
            required
            step="0.01"
            type="number"
          />
        </div>
        <div className={styles.field}>
          <label htmlFor={`service-duration-${service?.id ?? "new"}`}>Duração (minutos)</label>
          <input
            defaultValue={service?.durationMinutes ?? 30}
            id={`service-duration-${service?.id ?? "new"}`}
            min="5"
            name="durationMinutes"
            required
            step="5"
            type="number"
          />
        </div>
        <div className={styles.field}>
          <label htmlFor={`service-buffer-${service?.id ?? "new"}`}>Intervalo extra (minutos)</label>
          <input
            defaultValue={service?.bufferMinutes ?? 0}
            id={`service-buffer-${service?.id ?? "new"}`}
            min="0"
            name="bufferMinutes"
            required
            step="5"
            type="number"
          />
        </div>
        <div className={styles.field}>
          <label htmlFor={`service-order-${service?.id ?? "new"}`}>Ordem de exibição</label>
          <input
            defaultValue={service?.displayOrder ?? 0}
            id={`service-order-${service?.id ?? "new"}`}
            min="0"
            name="displayOrder"
            required
            type="number"
          />
        </div>
        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label htmlFor={`service-description-${service?.id ?? "new"}`}>Descrição (opcional)</label>
          <textarea
            defaultValue={service?.description ?? ""}
            id={`service-description-${service?.id ?? "new"}`}
            maxLength={400}
            name="description"
            placeholder="Explique brevemente o que está incluso no serviço."
          />
        </div>
      </div>
      <div className={styles.formActions}>
        <SubmitButton className={styles.button} pendingLabel={editing ? "Salvando…" : "Criando…"}>
          {editing ? "Salvar alterações" : "Criar serviço"}
        </SubmitButton>
      </div>
    </form>
  );
}

export default async function AdminServicesPage({ searchParams }: ServicesPageProps) {
  const params = await searchParams;
  const admin = await requireAdmin();
  const services = await getAdminServices();
  const items = services as AdminService[];

  return (
    <AdminShell
      admin={admin}
      currentPath="services"
      description="Defina os serviços que aparecem para clientes, com preço, duração e intervalo de preparação."
      title="Serviços"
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

      <section className={styles.formCard} aria-labelledby="new-service-title">
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="new-service-title">Novo serviço</h2>
            <p>Os campos de duração e intervalo impactam diretamente os horários livres.</p>
          </div>
        </div>
        <ServiceForm />
      </section>

      <section aria-labelledby="services-list-title">
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="services-list-title">Serviços cadastrados</h2>
            <p>{items.length} serviço(s) no catálogo</p>
          </div>
        </div>
        {items.length ? (
          <div className={styles.servicesList}>
            {items.map((service) => (
              <article className={styles.serviceCard} key={service.id}>
                <div className={styles.serviceTop}>
                  <div>
                    <strong>{service.name}</strong>
                    <p>
                      {formatCurrency(service.priceCents)} · {service.durationMinutes} min
                      {service.bufferMinutes ? ` + ${service.bufferMinutes} min de intervalo` : ""}
                    </p>
                  </div>
                  <span
                    className={service.active ? `${styles.serviceState} ${styles.serviceStateActive}` : styles.serviceState}
                  >
                    {service.active ? "Disponível" : "Oculto"}
                  </span>
                </div>
                {service.description ? <p>{service.description}</p> : null}
                <div className={styles.inlineMeta}>
                  <span>Ordem: {service.displayOrder}</span>
                  <form action={toggleService}>
                    <input name="serviceId" type="hidden" value={service.id} />
                    <input name="active" type="hidden" value={String(!service.active)} />
                    <SubmitButton className={styles.secondaryButton} pendingLabel="Atualizando…">
                      {service.active ? "Ocultar do site" : "Disponibilizar no site"}
                    </SubmitButton>
                  </form>
                </div>
                <details className={styles.details}>
                  <summary>Editar serviço</summary>
                  <ServiceForm service={service} />
                </details>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <h2>Nenhum serviço cadastrado</h2>
            <p>Cadastre pelo menos um serviço ativo para liberar o agendamento público.</p>
          </div>
        )}
      </section>
    </AdminShell>
  );
}
