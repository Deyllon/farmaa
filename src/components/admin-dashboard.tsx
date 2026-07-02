"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";

import { brand } from "@/lib/brand";
import { readJsonResponse, readResponseErrorMessage } from "@/lib/http";
import type {
  AdminDashboardDto,
  AdminPendingPharmacyDto,
  AuthUserDto
} from "@/shared/api.types";

import { getAdminPreviewItems } from "./admin-dashboard.logic";

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(value / 100);
}

export function AdminDashboard() {
  const [authUser, setAuthUser] = useState<AuthUserDto | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [pendingPharmacies, setPendingPharmacies] = useState<AdminPendingPharmacyDto[]>([]);
  const [dashboard, setDashboard] = useState<AdminDashboardDto | null>(null);
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [showAllPendingPharmacies, setShowAllPendingPharmacies] = useState(false);

  useEffect(() => {
    const loadAuth = async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const payload = (await readJsonResponse<{ user: AuthUserDto | null }>(response)) ?? { user: null };
        setAuthUser(payload.user);
      } finally {
        setAuthLoaded(true);
      }
    };

    void loadAuth();
  }, []);

  const loadAdminData = async () => {
    setLoadingAdminData(true);
    try {
      const [pendingResponse, dashboardResponse] = await Promise.all([
        fetch("/api/admin/pharmacies", { cache: "no-store" }),
        fetch("/api/admin/dashboard", { cache: "no-store" })
      ]);

      if (!pendingResponse.ok) {
        throw new Error(await readResponseErrorMessage(pendingResponse, "Nao foi possivel carregar as farmacias pendentes."));
      }

      if (!dashboardResponse.ok) {
        throw new Error(await readResponseErrorMessage(dashboardResponse, "Nao foi possivel carregar o dashboard admin."));
      }

      const pendingPayload = (await readJsonResponse<{ pharmacies: AdminPendingPharmacyDto[] }>(pendingResponse)) ?? {
        pharmacies: []
      };
      const dashboardPayload = (await readJsonResponse<{ dashboard: AdminDashboardDto | null }>(dashboardResponse)) ?? {
        dashboard: null
      };

      setPendingPharmacies(pendingPayload.pharmacies);
      setDashboard(dashboardPayload.dashboard);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Nao foi possivel carregar a area admin.");
    } finally {
      setLoadingAdminData(false);
    }
  };

  useEffect(() => {
    if (!authLoaded || authUser?.role !== "ADMIN") {
      return;
    }

    void loadAdminData();
  }, [authLoaded, authUser?.role]);

  const summary = useMemo(
    () => ({
      pendingCount: pendingPharmacies.length,
      totalOrders: dashboard?.summary.totalOrders ?? 0,
      approvedPharmacies: dashboard?.summary.approvedPharmacies ?? 0,
      activeProducts: dashboard?.summary.activeProducts ?? 0
    }),
    [dashboard?.summary.activeProducts, dashboard?.summary.approvedPharmacies, dashboard?.summary.totalOrders, pendingPharmacies.length]
  );

  const topPharmacies = dashboard?.topPharmacies ?? [];
  const topProducts = dashboard?.topProducts ?? [];
  const topPharmaciesPreview = getAdminPreviewItems(topPharmacies, false, 1);
  const topProductsPreview = getAdminPreviewItems(topProducts, false, 1);
  const pendingPharmaciesPreview = getAdminPreviewItems(pendingPharmacies, showAllPendingPharmacies);

  const approvePharmacy = async (pharmacyId: string) => {
    setApprovingId(pharmacyId);
    setStatus(null);

    try {
      const response = await fetch(`/api/admin/pharmacies/${pharmacyId}/approve`, {
        method: "POST"
      });

      if (!response.ok) {
        throw new Error(await readResponseErrorMessage(response, "Nao foi possivel aprovar a farmacia."));
      }

      setPendingPharmacies((current) => current.filter((pharmacy) => pharmacy.id !== pharmacyId));
      setDashboard((current) =>
        current
          ? {
              ...current,
              summary: {
                ...current.summary,
                pendingPharmacies: Math.max(current.summary.pendingPharmacies - 1, 0),
                approvedPharmacies: current.summary.approvedPharmacies + 1
              }
            }
          : current
      );
      setStatus("Farmacia aprovada.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Nao foi possivel aprovar a farmacia.");
    } finally {
      setApprovingId(null);
    }
  };

  const handleRefresh = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (authUser?.role !== "ADMIN") {
      return;
    }

    setStatus(null);
    await loadAdminData();
    setStatus("Dados atualizados.");
  };

  if (!authLoaded) {
    return null;
  }

  if (authUser?.role !== "ADMIN") {
    return (
      <section className="pharmacy-home">
        <div className="dashboard-hero dashboard-hero--single">
          <div className="dashboard-hero-copy">
            <p className="eyebrow">Acesso restrito</p>
            <h1>Administracao da {brand.name}</h1>
            <p>Essa area exige uma conta com perfil de administrador.</p>
          </div>
        </div>

        <div className="panel">
          <div className="notice notice--auth">
            <p>Entre com uma conta de admin para ver o dashboard e aprovar cadastros.</p>
            <Link href="/entrar">Entrar</Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="admin-shell">
      <header className="dashboard-hero dashboard-hero--single">
        <div className="dashboard-hero-copy">
          <p className="eyebrow">Admin</p>
          <h1>Painel administrativo da {brand.name}</h1>
          <p>Voce acompanha pedidos, farmacias e os produtos com mais demanda antes de aprovar novos cadastros.</p>
        </div>

        <form className="panel admin-toolbar" onSubmit={handleRefresh}>
          <div>
            <strong>Operacao geral</strong>
            <p>{summary.pendingCount} farmacias pendentes no momento.</p>
          </div>
          <button type="submit" className="topbar-button" disabled={loadingAdminData}>
            {loadingAdminData ? "Atualizando..." : "Atualizar dados"}
          </button>
        </form>
      </header>

      <div className="dashboard-stats dashboard-stats--admin">
        <article className="stat-card">
          <span>Pedidos feitos</span>
          <strong>{summary.totalOrders}</strong>
          <p>Total de pedidos registrados na plataforma.</p>
        </article>
        <article className="stat-card">
          <span>Farmacias ativas</span>
          <strong>{summary.approvedPharmacies}</strong>
          <p>Farmacias aprovadas e aptas a operar.</p>
        </article>
        <article className="stat-card">
          <span>Produtos ativos</span>
          <strong>{summary.activeProducts}</strong>
          <p>Produtos ativos no catalogo geral.</p>
        </article>
        <article className="stat-card">
          <span>Fila pendente</span>
          <strong>{summary.pendingCount}</strong>
          <p>Cadastros aguardando aprovacao manual.</p>
        </article>
      </div>

      {status ? (
        <div className="admin-status" role="status" aria-live="polite">
          {status}
        </div>
      ) : null}

      <div className="admin-mobile-panels">
        <section className="panel dashboard-panel--wide admin-panel admin-panel--half">
          <div className="panel-head panel-head--compact">
            <div>
              <p className="eyebrow">Pedidos</p>
              <h2>Farmacias com mais pedidos</h2>
            </div>
            <span className="panel-chip">{topPharmacies.length} itens</span>
          </div>

          {topPharmacies.length ? (
            <div className="admin-list admin-list--metrics">
              {topPharmaciesPreview.map((pharmacy) => (
                <article className="product-card admin-card" key={pharmacy.pharmacyId}>
                  <strong>{pharmacy.publicName}</strong>
                  <span>{pharmacy.orderCount} pedidos</span>
                  <small>Receita movimentada {formatMoney(pharmacy.revenueCents)}</small>
                </article>
              ))}
            </div>
          ) : (
            <div className="notice">
              <p>Nenhum pedido registrado ainda.</p>
            </div>
          )}

        </section>

        <section className="panel dashboard-panel--wide admin-panel admin-panel--half">
          <div className="panel-head panel-head--compact">
            <div>
              <p className="eyebrow">Produtos</p>
              <h2>Produtos mais desejados</h2>
            </div>
            <span className="panel-chip">{topProducts.length} itens</span>
          </div>

          {topProducts.length ? (
            <div className="admin-list admin-list--metrics">
              {topProductsPreview.map((product) => (
                <article className="product-card admin-card" key={product.productId}>
                  <strong>{product.name}</strong>
                  <span>{product.quantity} unidades pedidas</span>
                  <small>{product.orderCount} pedidos contendo esse produto</small>
                </article>
              ))}
            </div>
          ) : (
            <div className="notice">
              <p>Nenhum produto apareceu em pedidos ainda.</p>
            </div>
          )}

        </section>
      </div>

      <section className="panel dashboard-panel--wide admin-panel">
        <div className="panel-head panel-head--compact">
          <div>
            <p className="eyebrow">Aprovacoes</p>
            <h2>Farmacias pendentes</h2>
          </div>
          <span className="panel-chip">{pendingPharmacies.length} itens</span>
        </div>

        {pendingPharmacies.length === 0 ? (
          <div className="notice">
            <p>Nenhuma farmacia pendente no momento.</p>
          </div>
        ) : (
          <div className="admin-list">
            {pendingPharmaciesPreview.map((pharmacy) => (
              <article className="product-card admin-card" key={pharmacy.id}>
                <strong>{pharmacy.publicName}</strong>
                <span>{pharmacy.slug}</span>
                <small>
                  Enviado em {formatDateTime(pharmacy.createdAt)} • raio de entrega {pharmacy.deliveryRadiusMeters} m • preparo medio{" "}
                  {pharmacy.averagePreparationMinutes} min
                </small>
                <div className="admin-action-row">
                  <button
                    type="button"
                    className="topbar-button"
                    onClick={() => void approvePharmacy(pharmacy.id)}
                    disabled={approvingId === pharmacy.id}
                  >
                    {approvingId === pharmacy.id ? "Aprovando..." : "Aprovar"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {pendingPharmacies.length > 0 ? (
          <button type="button" className="topbar-button admin-more-button" onClick={() => setShowAllPendingPharmacies((current) => !current)}>
            {showAllPendingPharmacies ? "Ver menos" : "Ver mais"}
          </button>
        ) : null}
      </section>
    </section>
  );
}
