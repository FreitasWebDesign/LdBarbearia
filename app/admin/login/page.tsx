import Link from "next/link";

import { SubmitButton } from "../../../components/admin/submit-button";
import { login } from "../actions";
import styles from "../../../components/admin/admin.module.css";

export const dynamic = "force-dynamic";

type LoginPageProps = {
  searchParams: Promise<{ error?: string; message?: string }>;
};

const messages: Record<string, string> = {
  "invalid-credentials": "E-mail ou senha inválidos.",
  "logout-failed": "Não foi possível encerrar a sessão. Tente novamente.",
  "not-authorized": "Esta conta não possui acesso administrativo ativo.",
  "session-expired": "Sua sessão expirou. Entre novamente para continuar.",
};

export default async function AdminLoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const error = params.error ? messages[params.error] ?? "Não foi possível entrar. Tente novamente." : null;

  return (
    <main className={styles.loginPage}>
      <section className={styles.loginCard} aria-labelledby="login-title">
        <Link className={styles.loginBrand} href="/" aria-label="Voltar ao site LD Barbearia">
          <span aria-hidden="true">LD</span>
          <strong>LD Barbearia</strong>
        </Link>

        <div>
          <p className={styles.eyebrow}>Acesso restrito</p>
          <h1 id="login-title">Entrar no painel</h1>
          <p className={styles.loginDescription}>
            Use as credenciais administrativas cadastradas para gerenciar a agenda.
          </p>
        </div>

        {error ? (
          <div aria-live="polite" className={`${styles.notice} ${styles.noticeError}`} role="alert">
            <p>{error}</p>
          </div>
        ) : null}
        {params.message ? (
          <div aria-live="polite" className={`${styles.notice} ${styles.noticeSuccess}`} role="status">
            <p>{params.message}</p>
          </div>
        ) : null}

        <form action={login} className={styles.loginForm}>
          <div className={styles.field}>
            <label htmlFor="email">E-mail</label>
            <input autoComplete="email" id="email" name="email" required type="email" />
          </div>
          <div className={styles.field}>
            <label htmlFor="password">Senha</label>
            <input
              autoComplete="current-password"
              id="password"
              minLength={8}
              name="password"
              required
              type="password"
            />
          </div>
          <SubmitButton className={styles.button} pendingLabel="Entrando…">
            Entrar com segurança
          </SubmitButton>
        </form>

        <p className={styles.loginFootnote}>
          O acesso é exclusivo para administradores ativos. Não há cadastro público nesta área.
        </p>
      </section>
    </main>
  );
}
