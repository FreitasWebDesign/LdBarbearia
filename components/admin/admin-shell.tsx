import Link from "next/link";
import type { ReactNode } from "react";

import { logout } from "../../app/admin/actions";
import { SubmitButton } from "./submit-button";
import type { AdminIdentity } from "./types";
import styles from "./admin.module.css";

type AdminShellProps = {
  admin: AdminIdentity;
  title: string;
  description?: string;
  currentPath?: "dashboard" | "agenda" | "blocks" | "services" | "hours";
  children: ReactNode;
};

const navigation: Array<{
  href: string;
  key: NonNullable<AdminShellProps["currentPath"]>;
  label: string;
  icon: string;
}> = [
  { href: "/admin", key: "dashboard", label: "Visão geral", icon: "⌂" },
  { href: "/admin/agenda", key: "agenda", label: "Agenda", icon: "◷" },
  { href: "/admin/bloqueios", key: "blocks", label: "Bloqueios", icon: "⊘" },
  { href: "/admin/servicos", key: "services", label: "Serviços", icon: "✦" },
  { href: "/admin/horarios", key: "hours", label: "Horários", icon: "◫" },
];

export function AdminShell({
  admin,
  title,
  description,
  currentPath,
  children,
}: AdminShellProps) {
  const name = admin.fullName?.trim() || admin.email || "Administrador";

  return (
    <main className={styles.adminApp}>
      <aside className={styles.sidebar} aria-label="Navegação administrativa">
        <Link href="/admin" className={styles.brand} aria-label="LD Barbearia — painel administrativo">
          <span className={styles.brandMark} aria-hidden="true">
            LD
          </span>
          <span>
            <strong>LD Barbearia</strong>
            <small>Painel administrativo</small>
          </span>
        </Link>

        <nav className={styles.desktopNav} aria-label="Seções do painel">
          {navigation.map((item) => (
            <Link
              aria-current={currentPath === item.key ? "page" : undefined}
              className={currentPath === item.key ? styles.navItemActive : styles.navItem}
              href={item.href}
              key={item.key}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.identity}>
            <span className={styles.avatar} aria-hidden="true">
              {name.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>{name}</strong>
              <small>{admin.role === "owner" ? "Proprietário" : "Administrador"}</small>
            </span>
          </div>
          <form action={logout}>
            <SubmitButton className={styles.signOutButton} pendingLabel="Encerrando sessão…">
              Sair com segurança
            </SubmitButton>
          </form>
        </div>
      </aside>

      <section className={styles.mainArea}>
        <header className={styles.mobileHeader}>
          <Link href="/admin" className={styles.mobileBrand} aria-label="LD Barbearia — início do painel">
            <span aria-hidden="true">LD</span>
            <strong>LD Barbearia</strong>
          </Link>
          <details className={styles.menuDisclosure}>
            <summary aria-label="Abrir navegação administrativa">Menu</summary>
            <nav aria-label="Seções do painel">
              {navigation.map((item) => (
                <Link
                  aria-current={currentPath === item.key ? "page" : undefined}
                  href={item.href}
                  key={item.key}
                >
                  {item.label}
                </Link>
              ))}
              <form action={logout}>
                <SubmitButton pendingLabel="Encerrando sessão…">Sair</SubmitButton>
              </form>
            </nav>
          </details>
        </header>

        <header className={styles.pageHeader}>
          <div>
            <p className={styles.eyebrow}>Gestão da barbearia</p>
            <h1>{title}</h1>
            {description ? <p className={styles.pageDescription}>{description}</p> : null}
          </div>
          <p className={styles.timezone}>Horários em São Paulo (BRT)</p>
        </header>

        <div className={styles.pageContent}>{children}</div>
      </section>
    </main>
  );
}
