"use client";

import { useEffect, useMemo, useState } from "react";

import { PublicOrderFlow } from "@/components/public-order-flow";
import { brand } from "@/lib/brand";
import { readJsonResponse, readResponseErrorMessage } from "@/lib/http";
import type { AuthUserDto, PharmacyOfferDto, PharmacyOrderDto, PharmacyProfileDto } from "@/shared/api.types";

import { shouldRenderPharmacyHome } from "./home-experience.logic";

function formatMoney(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(value / 100);
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

export function HomeExperience() {
  const [authUser, setAuthUser] = useState<AuthUserDto | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [pharmacy, setPharmacy] = useState<PharmacyProfileDto | null>(null);
  const [offers, setOffers] = useState<PharmacyOfferDto[]>([]);
  const [orders, setOrders] = useState<PharmacyOrderDto[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PharmacyOrderDto[]>([]);
  const [error, setError] = useState<string | null>(null);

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
    if (!shouldRenderPharmacyHome(loaded, authUser?.role)) {
      return;
    }

    const loadPharmacyHome = async () => {
      try {
        const [pharmacyResponse, offersResponse, ordersResponse, pendingResponse] = await Promise.all([
          fetch("/api/pharmacies/me", { cache: "no-store" }),
          fetch("/api/pharmacies/me/offers", { cache: "no-store" }),
          fetch("/api/pharmacies/me/orders", { cache: "no-store" }),
          fetch("/api/pharmacies/me/orders?status=AWAITING_PHARMACY", { cache: "no-store" })
        ]);

        if (!pharmacyResponse.ok) {
          throw new Error(await readResponseErrorMessage(pharmacyResponse, "Não foi possível carregar sua farmácia."));
        }

        const pharmacyPayload = (await readJsonResponse<{ pharmacy: PharmacyProfileDto | null }>(pharmacyResponse)) ?? {
          pharmacy: null
        };
        const offersPayload = (await readJsonResponse<{ offers: PharmacyOfferDto[] }>(offersResponse)) ?? { offers: [] };
        const ordersPayload = (await readJsonResponse<{ orders: PharmacyOrderDto[] }>(ordersResponse)) ?? { orders: [] };
        const pendingPayload = (await readJsonResponse<{ orders: PharmacyOrderDto[] }>(pendingResponse)) ?? { orders: [] };

        setPharmacy(pharmacyPayload.pharmacy);
        setOffers(offersPayload.offers);
        setOrders(ordersPayload.orders);
        setPendingOrders(pendingPayload.orders);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar o painel da farmácia.");
      }
    };

    void loadPharmacyHome();
  }, [authUser?.role, loaded]);

  const summary = useMemo(
    () => ({
      catalogSize: offers.length,
      totalOrders: orders.length,
      pendingApprovals: pendingOrders.length
    }),
    [offers.length, orders.length, pendingOrders.length]
  );

  const confirmOrder = async (orderId: string) => {
    try {
      const response = await fetch(`/api/pharmacies/me/orders/${orderId}/confirm`, {
        method: "POST"
      });

      if (!response.ok) {
        throw new Error(await readResponseErrorMessage(response, "Não foi possível confirmar o pedido."));
      }

      setPendingOrders((current) => current.filter((order) => order.id !== orderId));
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : "Não foi possível confirmar o pedido.");
    }
  };

  if (!loaded) {
    return null;
  }

  if (!shouldRenderPharmacyHome(loaded, authUser?.role)) {
    return <PublicOrderFlow />;
  }

  return (
    <section className="pharmacy-home">
      <div className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <p className="eyebrow">Home da farmácia</p>
          <h1>Painel de operação da {brand.name}</h1>
          <p>
            {pharmacy
              ? `${pharmacy.publicName} • ${summary.catalogSize} itens no catálogo • ${summary.pendingApprovals} pedidos aguardando aprovação.`
              : "Resumo operacional da sua farmácia."}
          </p>
        </div>

        <div className="hero-visual dashboard-visual" aria-hidden="true">
          <img src="/brand-reference.jpeg" alt="" />
        </div>
      </div>

      {error ? (
        <div className="form-alert is-visible" aria-live="polite" role="alert">
          <strong>Erro</strong>
          <span>{error}</span>
        </div>
      ) : null}

      <div className="dashboard-stats">
        <article className="stat-card">
          <span>Catálogo</span>
          <strong>{summary.catalogSize}</strong>
          <p>Itens com preço e estoque publicados.</p>
        </article>
        <article className="stat-card">
          <span>Pedidos</span>
          <strong>{summary.totalOrders}</strong>
          <p>Total de pedidos recebidos.</p>
        </article>
        <article className="stat-card">
          <span>Pendentes</span>
          <strong>{summary.pendingApprovals}</strong>
          <p>Pedidos aguardando aprovação.</p>
        </article>
      </div>

      <div className="dashboard-grid">
        <section className="panel dashboard-panel dashboard-panel--wide">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Catálogo</p>
              <h2>Itens em destaque</h2>
            </div>
            <span className="panel-chip">{summary.catalogSize} itens</span>
          </div>

          <div className="catalog-grid">
            {offers.slice(0, 5).map((offer) => (
              <article key={offer.id} className="catalog-card">
                <strong>{offer.productName}</strong>
                <span>{formatMoney(offer.priceCents)}</span>
                <small>
                  estoque {offer.availableQuantity} • {offer.isAvailable ? "Disponível" : "Indisponível"}
                </small>
              </article>
            ))}
          </div>
        </section>

        <section className="panel dashboard-panel dashboard-panel--wide">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Pedidos pendentes</p>
              <h2>Confirme os pedidos que chegaram pelo WhatsApp ou pelo site</h2>
            </div>
            <span className="panel-chip">{pendingOrders.length} pendentes</span>
          </div>

          <div className="order-list">
            {pendingOrders.map((order) => (
              <article key={order.id} className="order-card">
                <div className="order-card__head">
                  <div>
                    <strong>{order.customerName || "Cliente"}</strong>
                    <p>
                      {order.customerAddress || "Endereço não informado"} • {formatDateTime(order.createdAt)}
                    </p>
                  </div>
                  <span>{formatMoney(order.totalCents)}</span>
                </div>

                <div className="order-actions">
                  {order.whatsappUrl ? (
                    <a href={order.whatsappUrl} target="_blank" rel="noreferrer">
                      Abrir WhatsApp
                    </a>
                  ) : null}
                  <button type="button" className="primary-action" onClick={() => confirmOrder(order.id)}>
                    Aprovar no site
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}
