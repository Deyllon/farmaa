"use client";

import { useEffect, useState } from "react";

import { brand } from "@/lib/brand";
import { readJsonResponse } from "@/lib/http";
import type { AuthUserDto } from "@/shared/api.types";

type PublicHeaderProps = {
  active?: "home" | "login" | "register" | "dashboard";
};

export function PublicHeader({ active = "home" }: PublicHeaderProps) {
  const [authUser, setAuthUser] = useState<AuthUserDto | null>(null);
  const [loaded, setLoaded] = useState(false);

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

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthUser(null);
    window.location.replace("/");
  };

  return (
    <header className="topbar" aria-label={brand.name}>
      <a className="brand-mark" href="/">
        <img src="/icons/icon.svg" alt="" width="42" height="42" />
        <span>{brand.name}</span>
      </a>

      <nav className="topbar-actions" aria-label="Acesso">
        {authUser ? (
          <>
            {authUser.role === "PHARMACY" ? (
              <a className={active === "dashboard" ? "primary-link" : ""} href="/farmacia">
                Painel
              </a>
            ) : null}
            <button type="button" className="topbar-button" onClick={logout}>
              Deslogar
            </button>
          </>
        ) : loaded ? (
          <>
            {active === "home" ? null : <a href="/">Início</a>}
            {active === "login" ? null : <a href="/entrar">Entrar</a>}
            {active === "register" ? null : (
              <a className="primary-link" href="/cadastro">
                Cadastro
              </a>
            )}
          </>
        ) : null}
      </nav>
    </header>
  );
}
