import { deleteBusinessHours, saveBusinessHours } from "../actions";
import { AdminShell } from "../../../components/admin/admin-shell";
import styles from "../../../components/admin/admin.module.css";
import { weekdayNames } from "../../../components/admin/format";
import { SubmitButton } from "../../../components/admin/submit-button";
import type { AdminBusinessHour } from "../../../components/admin/types";
import { requireAdmin } from "../../../lib/auth/admin";
import { getBusinessHours } from "../../../lib/data/admin";

export const dynamic = "force-dynamic";

type HoursPageProps = {
  searchParams: Promise<{ message?: string; error?: string }>;
};

function HoursForm({ businessHour }: { businessHour?: AdminBusinessHour }) {
  const idSuffix = businessHour?.id ?? "new";

  return (
    <form action={saveBusinessHours}>
      {businessHour ? <input name="businessHourId" type="hidden" value={businessHour.id} /> : null}
      <div className={styles.compactFieldGrid}>
        <div className={styles.field}>
          <label htmlFor={`weekday-${idSuffix}`}>Dia da semana</label>
          <select defaultValue={businessHour?.weekday ?? 1} id={`weekday-${idSuffix}`} name="weekday">
            {weekdayNames.map((name, weekday) => (
              <option key={name} value={weekday}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor={`open-time-${idSuffix}`}>Abre às</label>
          <input defaultValue={businessHour?.openTime} id={`open-time-${idSuffix}`} name="openTime" required type="time" />
        </div>
        <div className={styles.field}>
          <label htmlFor={`close-time-${idSuffix}`}>Fecha às</label>
          <input defaultValue={businessHour?.closeTime} id={`close-time-${idSuffix}`} name="closeTime" required type="time" />
        </div>
        <div className={styles.field}>
          <label htmlFor={`order-${idSuffix}`}>Ordem</label>
          <input
            defaultValue={businessHour?.displayOrder ?? 0}
            id={`order-${idSuffix}`}
            min="0"
            name="displayOrder"
            required
            type="number"
          />
        </div>
      </div>
      <div className={styles.formActions}>
        <SubmitButton className={styles.button} pendingLabel={businessHour ? "Salvando…" : "Adicionando…"}>
          {businessHour ? "Salvar período" : "Adicionar período"}
        </SubmitButton>
      </div>
    </form>
  );
}

export default async function AdminHoursPage({ searchParams }: HoursPageProps) {
  const params = await searchParams;
  const admin = await requireAdmin();
  const businessHours = await getBusinessHours();
  const hours = businessHours as AdminBusinessHour[];
  const groupedHours = hours.reduce<Record<number, AdminBusinessHour[]>>((groups, item) => {
    groups[item.weekday] ??= [];
    groups[item.weekday].push(item);
    return groups;
  }, {});

  return (
    <AdminShell
      admin={admin}
      currentPath="hours"
      description="Configure um ou mais períodos por dia. Fora desses intervalos, nenhum horário é oferecido ao cliente."
      title="Horários de funcionamento"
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

      <section className={styles.formCard} aria-labelledby="new-hours-title">
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="new-hours-title">Adicionar período</h2>
            <p>Use períodos separados, por exemplo, para uma pausa de almoço.</p>
          </div>
        </div>
        <HoursForm />
      </section>

      <section aria-labelledby="hours-list-title">
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="hours-list-title">Períodos cadastrados</h2>
            <p>{hours.length} período(s) distribuído(s) pela semana</p>
          </div>
        </div>

        {hours.length ? (
          <div className={styles.hoursList}>
            {weekdayNames.map((weekdayName, weekday) => {
              const periods = [...(groupedHours[weekday] ?? [])].sort(
                (first, second) => first.displayOrder - second.displayOrder,
              );

              return (
                <article className={styles.hoursCard} key={weekdayName}>
                  <div className={styles.hoursTop}>
                    <strong>{weekdayName}</strong>
                    <span className={styles.serviceState}>{periods.length ? `${periods.length} período(s)` : "Fechado"}</span>
                  </div>
                  {periods.length ? (
                    <div className={styles.hoursList}>
                      {periods.map((period) => (
                        <div className={styles.card} key={period.id}>
                          <div className={styles.inlineMeta}>
                            <strong>
                              {period.openTime.slice(0, 5)} – {period.closeTime.slice(0, 5)}
                            </strong>
                            <form action={deleteBusinessHours}>
                              <input name="businessHourId" type="hidden" value={period.id} />
                              <SubmitButton className={styles.dangerButton} pendingLabel="Removendo…">
                                Remover
                              </SubmitButton>
                            </form>
                          </div>
                          <details className={styles.details}>
                            <summary>Editar período</summary>
                            <HoursForm businessHour={period} />
                          </details>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>Sem funcionamento programado neste dia.</p>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <h2>Sem horários configurados</h2>
            <p>Adicione períodos de atendimento para começar a exibir disponibilidade no site.</p>
          </div>
        )}
      </section>
    </AdminShell>
  );
}
