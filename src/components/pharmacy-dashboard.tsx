"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import { brand } from "@/lib/brand";
import { normalizeDigits, parseBrazilianMoneyToCents } from "@/lib/brazil";
import { readJsonResponse, readResponseErrorMessage } from "@/lib/http";
import type {
  AuthUserDto,
  PharmacyOfferDto,
  PharmacyOrderDto,
  PharmacyProfileDto,
  PublicProductDto
} from "@/shared/api.types";

import { filterDrawerProducts, formatMoneyInputFromDigits, sanitizeStockQuantityInput } from "./pharmacy-dashboard.logic";

type CatalogFormState = {
  name: string;
  brand: string;
  description: string;
  category: "OTC_MEDICINE" | "PERSONAL_CARE" | "BEAUTY" | "SUPPLEMENT" | "BABY" | "OTHER";
  ean: string;
  basePrice: string;
  stockQuantity: string;
  isAvailable: boolean;
};

const catalogCategories: Array<{ value: CatalogFormState["category"]; label: string }> = [
  { value: "OTC_MEDICINE", label: "Medicamento isento de prescrição" },
  { value: "PERSONAL_CARE", label: "Cuidado pessoal" },
  { value: "BEAUTY", label: "Beleza" },
  { value: "SUPPLEMENT", label: "Suplemento" },
  { value: "BABY", label: "Bebê" },
  { value: "OTHER", label: "Outro" }
];

const emptyCatalogForm = (): CatalogFormState => ({
  name: "",
  brand: "",
  description: "",
  category: "OTHER",
  ean: "",
  basePrice: "",
  stockQuantity: "",
  isAvailable: true
});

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

function formatDistance(distanceMeters: number | null): string {
  if (distanceMeters === null) {
    return "-";
  }

  if (distanceMeters >= 1000) {
    return `${(distanceMeters / 1000).toFixed(1).replace(".", ",")} km`;
  }

  return `${distanceMeters} m`;
}

export function PharmacyDashboard() {
  const [authUser, setAuthUser] = useState<AuthUserDto | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [pharmacy, setPharmacy] = useState<PharmacyProfileDto | null>(null);
  const [products, setProducts] = useState<PublicProductDto[]>([]);
  const [offers, setOffers] = useState<PharmacyOfferDto[]>([]);
  const [orders, setOrders] = useState<PharmacyOrderDto[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PharmacyOrderDto[]>([]);
  const [catalogForm, setCatalogForm] = useState<CatalogFormState>(emptyCatalogForm());
  const [productSearchOpen, setProductSearchOpen] = useState(false);
  const [drawerQuery, setDrawerQuery] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [promotionDiscount, setPromotionDiscount] = useState("");
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [savingPromotion, setSavingPromotion] = useState(false);
  const [confirmingOrderId, setConfirmingOrderId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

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

  const loadDashboard = async () => {
    try {
      const [profileResponse, productsResponse, offersResponse, ordersResponse, pendingResponse] = await Promise.all([
        fetch("/api/pharmacies/me", { cache: "no-store" }),
        fetch("/api/products?status=ACTIVE", { cache: "no-store" }),
        fetch("/api/pharmacies/me/offers", { cache: "no-store" }),
        fetch("/api/pharmacies/me/orders", { cache: "no-store" }),
        fetch("/api/pharmacies/me/orders?status=AWAITING_PHARMACY", { cache: "no-store" })
      ]);

      if (!profileResponse.ok) {
        throw new Error(await readResponseErrorMessage(profileResponse, "Não foi possível carregar a farmácia."));
      }

      const profilePayload = (await readJsonResponse<{ pharmacy: PharmacyProfileDto | null }>(profileResponse)) ?? {
        pharmacy: null
      };
      const productsPayload = (await readJsonResponse<{ products: PublicProductDto[] }>(productsResponse)) ?? {
        products: []
      };
      const offersPayload = (await readJsonResponse<{ offers: PharmacyOfferDto[] }>(offersResponse)) ?? { offers: [] };
      const ordersPayload = (await readJsonResponse<{ orders: PharmacyOrderDto[] }>(ordersResponse)) ?? { orders: [] };
      const pendingPayload = (await readJsonResponse<{ orders: PharmacyOrderDto[] }>(pendingResponse)) ?? { orders: [] };

      setPharmacy(profilePayload.pharmacy);
      setProducts(productsPayload.products);
      setOffers(offersPayload.offers);
      setOrders(ordersPayload.orders);
      setPendingOrders(pendingPayload.orders);

      if (!selectedProductId && productsPayload.products[0]) {
        setSelectedProductId(productsPayload.products[0].id);
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Não foi possível carregar o painel.");
    }
  };

  useEffect(() => {
    if (authLoaded && authUser?.role === "PHARMACY") {
      void loadDashboard();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoaded, authUser?.role]);

  const summary = useMemo(
    () => ({
      catalogSize: offers.length,
      totalOrders: orders.length,
      pendingApprovals: pendingOrders.length
    }),
    [offers.length, orders.length, pendingOrders.length]
  );

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const selectedOffer = useMemo(
    () => offers.find((offer) => offer.productId === selectedProductId) ?? null,
    [offers, selectedProductId]
  );

  const filteredDrawerProducts = useMemo(
    () => filterDrawerProducts(products, drawerQuery, 5),
    [drawerQuery, products]
  );

  const refreshAfterMutation = async () => {
    await loadDashboard();
  };

  const createCatalogItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);

    const basePriceCents = parseBrazilianMoneyToCents(catalogForm.basePrice);
    const stockQuantity = Number.parseInt(catalogForm.stockQuantity, 10);

    if (!catalogForm.name.trim()) {
      setStatus("Informe o nome do produto.");
      return;
    }

    if (basePriceCents === null) {
      setStatus("Informe um preço base válido.");
      return;
    }

    if (!Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 999999) {
      setStatus("Informe um estoque entre 0 e 999999.");
      return;
    }

    setSavingCatalog(true);
    try {
      const response = await fetch("/api/pharmacies/me/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catalogForm.name,
          brand: catalogForm.brand || null,
          description: catalogForm.description || null,
          category: catalogForm.category,
          ean: catalogForm.ean || null,
          basePriceCents,
          stockQuantity,
          isAvailable: catalogForm.isAvailable
        })
      });

      const payload = (await readJsonResponse<{ result?: { offer?: PharmacyOfferDto }; error?: string }>(response)) ?? {};
      if (!response.ok || !payload.result?.offer) {
        throw new Error(payload.error || "Não foi possível criar o item.");
      }

      setCatalogForm(emptyCatalogForm());
      setSelectedProductId(payload.result.offer.productId);
      setPromotionDiscount("");
      setStatus("Produto criado no catálogo.");
      await refreshAfterMutation();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Não foi possível criar o item.");
    } finally {
      setSavingCatalog(false);
    }
  };

  const applyPromotion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);

    if (!selectedOffer) {
      setStatus("Selecione um produto com oferta ativa.");
      return;
    }

    const discountPercent = Number.parseInt(normalizeDigits(promotionDiscount), 10);
    if (!Number.isInteger(discountPercent) || discountPercent < 0 || discountPercent > 95) {
      setStatus("Informe um desconto entre 0 e 95.");
      return;
    }

    const priceCents = Math.max(Math.round(selectedOffer.priceCents * (1 - discountPercent / 100)), 0);

    setSavingPromotion(true);
    try {
      const response = await fetch(`/api/pharmacies/me/offers/${selectedOffer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priceCents,
          stockQuantity: selectedOffer.stockQuantity,
          reservedQuantity: selectedOffer.reservedQuantity,
          isAvailable: selectedOffer.isAvailable
        })
      });

      const payload = (await readJsonResponse<{ offer?: PharmacyOfferDto; error?: string }>(response)) ?? {};
      if (!response.ok || !payload.offer) {
        throw new Error(payload.error || "Não foi possível aplicar a promoção.");
      }

      setPromotionDiscount("");
      setStatus("Promoção aplicada.");
      await refreshAfterMutation();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Não foi possível aplicar a promoção.");
    } finally {
      setSavingPromotion(false);
    }
  };

  const confirmOrder = async (orderId: string) => {
    setConfirmingOrderId(orderId);
    setStatus(null);

    try {
      const response = await fetch(`/api/pharmacies/me/orders/${orderId}/confirm`, {
        method: "POST"
      });
      const payload = (await readJsonResponse<{ order?: PharmacyOrderDto; error?: string }>(response)) ?? {};

      if (!response.ok || !payload.order) {
        throw new Error(payload.error || "Não foi possível confirmar o pedido.");
      }

      setPendingOrders((current) => current.filter((order) => order.id !== orderId));
      setStatus("Pedido confirmado.");
      await refreshAfterMutation();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Não foi possível confirmar o pedido.");
    } finally {
      setConfirmingOrderId(null);
    }
  };

  if (!authLoaded) {
    return null;
  }

  if (!authUser || authUser.role !== "PHARMACY") {
    return (
      <section className="panel dashboard-shell">
        <p className="eyebrow">Painel da farmácia</p>
        <h1>Acesso restrito</h1>
        <p>Entre com uma conta de farmácia para gerenciar catálogo, promoções e pedidos.</p>
        <a className="primary-action dashboard-inline-action" href="/entrar">
          Entrar
        </a>
      </section>
    );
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

      {status ? (
        <div className="form-alert is-visible" aria-live="polite" role="alert">
          <strong>Estado</strong>
          <span>{status}</span>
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
              <p className="eyebrow">Novo item</p>
              <h2>Criar produto e preço inicial</h2>
            </div>
          </div>

          <form className="dashboard-form dashboard-form--catalog" onSubmit={createCatalogItem}>
            <div className="form-row">
              <label>
                Nome do produto
                <input
                  value={catalogForm.name}
                  onChange={(event) => setCatalogForm((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Nome do item"
                />
              </label>
              <label>
                Categoria
                <select
                  value={catalogForm.category}
                  onChange={(event) =>
                    setCatalogForm((current) => ({
                      ...current,
                      category: event.target.value as CatalogFormState["category"]
                    }))
                  }
                >
                  {catalogCategories.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="form-row">
              <label>
                Marca
                <input
                  value={catalogForm.brand}
                  onChange={(event) => setCatalogForm((current) => ({ ...current, brand: event.target.value }))}
                  placeholder="Marca"
                />
              </label>
              <label>
                EAN
                <input
                  value={catalogForm.ean}
                  onChange={(event) => setCatalogForm((current) => ({ ...current, ean: event.target.value }))}
                  placeholder="Código de barras"
                  inputMode="numeric"
                />
              </label>
            </div>

            <label>
              Descrição
              <input
                value={catalogForm.description}
                onChange={(event) => setCatalogForm((current) => ({ ...current, description: event.target.value }))}
                placeholder="Descrição curta"
              />
            </label>

            <div className="form-row">
              <label>
                Preço base
                <input
                  value={catalogForm.basePrice}
                  onChange={(event) =>
                    setCatalogForm((current) => ({
                      ...current,
                      basePrice: formatMoneyInputFromDigits(event.target.value)
                    }))
                  }
                  placeholder="0,00"
                  inputMode="numeric"
                />
              </label>
              <label>
                Estoque inicial
                <input
                  value={catalogForm.stockQuantity}
                  onChange={(event) =>
                    setCatalogForm((current) => ({
                      ...current,
                      stockQuantity: sanitizeStockQuantityInput(event.target.value)
                    }))
                  }
                  placeholder="0"
                  inputMode="numeric"
                  maxLength={6}
                />
              </label>
            </div>

            <div className="form-row">
              <label>
                Disponível
                <select
                  value={catalogForm.isAvailable ? "true" : "false"}
                  onChange={(event) =>
                    setCatalogForm((current) => ({ ...current, isAvailable: event.target.value === "true" }))
                  }
                >
                  <option value="true">Sim</option>
                  <option value="false">Não</option>
                </select>
              </label>
              <div />
            </div>

            <button type="submit" className="primary-action" disabled={savingCatalog}>
              {savingCatalog ? "Criando..." : "Criar produto"}
            </button>
          </form>
        </section>

        <section className="panel dashboard-panel dashboard-panel--wide">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Promoção</p>
              <h2>{selectedProduct ? selectedProduct.name : drawerQuery || "Selecione um produto"}</h2>
            </div>
          </div>

          <div className="promotion-combobox">
            <label className="promotion-picker">
              <span>Produto</span>
              <input
                value={drawerQuery}
                onFocus={() => setProductSearchOpen(true)}
                onBlur={() => {
                  window.setTimeout(() => setProductSearchOpen(false), 120);
                }}
                onChange={(event) => {
                  setDrawerQuery(event.target.value);
                  setSelectedProductId("");
                  setProductSearchOpen(true);
                }}
                placeholder="Buscar produto"
                autoComplete="off"
                aria-expanded={productSearchOpen}
                aria-autocomplete="list"
                aria-controls="promotion-product-list"
              />
              <small>{selectedProduct ? "Produto selecionado" : "Digite para filtrar e escolher na lista."}</small>
            </label>

            {productSearchOpen ? (
              <div id="promotion-product-list" className="promotion-results" role="listbox">
                {filteredDrawerProducts.length ? (
                  filteredDrawerProducts.map((product) => {
                    const offer = offers.find((item) => item.productId === product.id) ?? null;
                    const isSelected = product.id === selectedProductId;

                    return (
                      <button
                        key={product.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`promotion-result-item${isSelected ? " is-selected" : ""}`}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          setSelectedProductId(product.id);
                          setDrawerQuery(product.name);
                          setProductSearchOpen(false);
                        }}
                      >
                        <strong>{product.name}</strong>
                        <span>{offer ? formatMoney(offer.priceCents) : "Sem oferta"}</span>
                      </button>
                    );
                  })
                ) : (
                  <div className="promotion-empty">Nenhum produto encontrado.</div>
                )}
              </div>
            ) : null}
          </div>

          <div className="promotion-summary">
            <div>
              <span>Produto</span>
              <strong>{selectedProduct ? selectedProduct.name : drawerQuery || "-"}</strong>
            </div>
            <div>
              <span>Preço atual</span>
              <strong>{selectedOffer ? formatMoney(selectedOffer.priceCents) : "-"}</strong>
            </div>
            <div>
              <span>Estoque</span>
              <strong>{selectedOffer ? selectedOffer.availableQuantity : "-"}</strong>
            </div>
          </div>

          <p className="status-message">
            O drawer mostra até 5 resultados por vez e permite buscar antes de aplicar o desconto.
          </p>

          <form className="dashboard-form" onSubmit={applyPromotion}>
            <label>
              Desconto %
              <input
                value={promotionDiscount}
                onChange={(event) => setPromotionDiscount(normalizeDigits(event.target.value).slice(0, 2))}
                placeholder="0"
                inputMode="numeric"
              />
            </label>

            <button type="submit" className="primary-action" disabled={savingPromotion || !selectedOffer}>
              {savingPromotion ? "Aplicando..." : "Aplicar promoção"}
            </button>
          </form>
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

                <div className="order-summary">
                  <div>
                    <span>ETA</span>
                    <strong>{order.estimatedMinutes ? `${order.estimatedMinutes} min` : "-"}</strong>
                  </div>
                  <div>
                    <span>Distância</span>
                    <strong>{formatDistance(order.distanceMeters)}</strong>
                  </div>
                </div>

                <div className="order-actions">
                  {order.whatsappUrl ? (
                    <a href={order.whatsappUrl} target="_blank" rel="noreferrer">
                      Abrir WhatsApp
                    </a>
                  ) : null}
                  <button
                    type="button"
                    className="primary-action"
                    onClick={() => confirmOrder(order.id)}
                    disabled={confirmingOrderId === order.id}
                  >
                    {confirmingOrderId === order.id ? "Confirmando..." : "Aprovar no site"}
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
