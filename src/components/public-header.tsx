"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { brand } from "@/lib/brand";
import { readJsonResponse } from "@/lib/http";
import type { AuthUserDto } from "@/shared/api.types";

type PublicHeaderProps = {
  active?: "home" | "order" | "login" | "register" | "dashboard" | "admin";
};

export function PublicHeader({ active = "home" }: PublicHeaderProps) {
  const pathname = usePathname();
  const [authUser, setAuthUser] = useState<AuthUserDto | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [isPharmacyMenuOpen, setIsPharmacyMenuOpen] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const payload = (await readJsonResponse<{ user: AuthUserDto | null }>(response)) ?? { user: null };
        setAuthUser(payload.user);
      } finally {
        setLoaded(true);
      }
    };

    void load();
  }, []);

  useEffect(() => {
    setIsPharmacyMenuOpen(false);
  }, [pathname]);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthUser(null);
    setLoaded(true);
    window.location.replace("/");
  };

  const showPharmacyNav = authUser?.role === "PHARMACY" && pathname.startsWith("/farmacia");
  const pharmacyNavItems = [
    { href: "/farmacia", label: "Painel", isActive: pathname === "/farmacia" },
    {
      href: "/farmacia/novo-produto",
      label: "Novo produto",
      isActive: pathname.startsWith("/farmacia/novo-produto")
    },
    { href: "/farmacia/pedidos", label: "Pedidos", isActive: pathname.startsWith("/farmacia/pedidos") },
    {
      href: "/farmacia/promocoes",
      label: "Promocoes",
      isActive: pathname.startsWith("/farmacia/promocoes")
    }
  ];

  const closePharmacyMenu = () => {
    setIsPharmacyMenuOpen(false);
  };

  const stopMenuPropagation = (event: MouseEvent<HTMLElement>) => {
    event.stopPropagation();
  };

  return (
    <>
      <header className={`topbar${showPharmacyNav ? " topbar--dashboard" : ""}`} aria-label={brand.name}>
        <Link className="brand-mark" href="/">
          <img src="/icons/icon.svg" alt="" width="42" height="42" />
          <span>{brand.name}</span>
        </Link>

        <nav
          className={`topbar-actions${showPharmacyNav ? " topbar-actions--dashboard" : ""}`}
          aria-label={showPharmacyNav ? "Navegacao da farmacia" : "Acesso"}
        >
          {authUser ? (
            <>
              {showPharmacyNav ? (
                <>
                  <div className="topbar-pharmacy-links">
                    {pharmacyNavItems.map((item) => (
                      <Link key={item.href} className={item.isActive ? "topbar-link primary-link" : "topbar-link"} href={item.href}>
                        {item.label}
                      </Link>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="topbar-button topbar-menu-toggle"
                    aria-expanded={isPharmacyMenuOpen}
                    aria-controls="pharmacy-mobile-menu"
                    onClick={() => setIsPharmacyMenuOpen((current) => !current)}
                  >
                    <span className="topbar-menu-toggle__icon" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                    <span>Menu</span>
                  </button>
                </>
              ) : null}
              {authUser.role === "CUSTOMER" ? (
                <Link className={active === "order" ? "primary-link" : ""} href="/pedido">
                  Fazer pedido
                </Link>
              ) : null}
              <button type="button" className="topbar-button" onClick={logout}>
                Deslogar
              </button>
            </>
          ) : loaded ? (
            <>
              {active === "home" ? null : <Link href="/">Inicio</Link>}
              {active === "login" ? null : <Link href="/entrar">Entrar</Link>}
              {active === "register" ? null : (
                <Link className="primary-link" href="/cadastro">
                  Cadastro
                </Link>
              )}
            </>
          ) : null}
        </nav>
      </header>

      {showPharmacyNav && isPharmacyMenuOpen ? (
        <div className="drawer-backdrop topbar-menu-backdrop" onClick={closePharmacyMenu}>
          <aside
            id="pharmacy-mobile-menu"
            className="drawer-panel topbar-menu-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pharmacy-menu-title"
            onClick={stopMenuPropagation}
          >
            <div className="drawer-header topbar-menu-header">
              <div>
                <p className="eyebrow">Navegacao</p>
                <h2 id="pharmacy-menu-title">Menu da farmacia</h2>
              </div>
              <button type="button" className="drawer-close" onClick={closePharmacyMenu}>
                Fechar
              </button>
            </div>

            <nav className="topbar-menu-links" aria-label="Menu lateral da farmacia">
              {pharmacyNavItems.map((item) => (
                <Link
                  key={item.href}
                  className={item.isActive ? "topbar-menu-link is-active" : "topbar-menu-link"}
                  href={item.href}
                  onClick={closePharmacyMenu}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      ) : null}
    </>
  );
}
