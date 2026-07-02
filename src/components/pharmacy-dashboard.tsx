"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { useMediaQuery } from "@/hooks/use-media-query";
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

import {
  filterDrawerProducts,
  formatMoneyInputFromDigits,
  sanitizeStockQuantityInput
} from "./pharmacy-dashboard.logic";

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

type PharmacyDashboardSection = "overview" | "catalog" | "new-product" | "orders" | "promotions";

type Props = {
  section?: PharmacyDashboardSection;
};

const catalogCategories: Array<{ value: CatalogFormState["category"]; label: string }> = [
  { value: "OTC_MEDICINE", label: "Medicamento isento de prescricao" },
  { value: "PERSONAL_CARE", label: "Cuidado pessoal" },
  { value: "BEAUTY", label: "Beleza" },
  { value: "SUPPLEMENT", label: "Suplemento" },
  { value: "BABY", label: "Bebe" },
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

export function PharmacyDashboard({ section = "overview" }: Props) {
  const searchParams = useSearchParams();
  const isMobile = useMediaQuery("(max-width: 760px)");

  const [authUser, setAuthUser] = useState<AuthUserDto | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [pharmacy, setPharmacy] = useState<PharmacyProfileDto | null>(null);
  const [products, setProducts] = useState<PublicProductDto[]>([]);
  const [offers, setOffers] = useState<PharmacyOfferDto[]>([]);
  const [orders, setOrders] = useState<PharmacyOrderDto[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PharmacyOrderDto[]>([]);
  const [catalogForm, setCatalogForm] = useState<CatalogFormState>(emptyCatalogForm());
  const [catalogProductSearchOpen, setCatalogProductSearchOpen] = useState(false);
  const [selectedCatalogProductId, setSelectedCatalogProductId] = useState<string | null>(null);
  const [productSearchOpen, setProductSearchOpen] = useState(false);
  const [drawerQuery, setDrawerQuery] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [promotionDiscount, setPromotionDiscount] = useState("");
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [savingPromotion, setSavingPromotion] = useState(false);
  const [confirmingOrderId, setConfirmingOrderId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const mobileOrdersTab = searchParams.get("tab") === "history" ? "history" : "pending";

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
      const profileResponse = await fetch("/api/pharmacies/me", { cache: "no-store" });

      if (!profileResponse.ok) {
        throw new Error(await readResponseErrorMessage(profileResponse, "Nao foi possivel carregar a farmacia."));
      }

      const profilePayload = (await readJsonResponse<{ pharmacy: PharmacyProfileDto | null }>(profileResponse)) ?? {
        pharmacy: null
      };

      setPharmacy(profilePayload.pharmacy);
      if (!profilePayload.pharmacy || profilePayload.pharmacy.status !== "APPROVED") {
        const productsResponse = await fetch("/api/products?status=ACTIVE", { cache: "no-store" });
        const productsPayload = (await readJsonResponse<{ products: PublicProductDto[] }>(productsResponse)) ?? {
          products: []
        };

        setProducts(productsPayload.products);
        setOffers([]);
        setOrders([]);
        setPendingOrders([]);

        if (!selectedProductId && productsPayload.products[0]) {
          setSelectedProductId(productsPayload.products[0].id);
        }

        return;
      }

      const [productsResponse, offersResponse, ordersResponse, pendingResponse] = await Promise.all([
        fetch("/api/products?status=ACTIVE", { cache: "no-store" }),
        fetch("/api/pharmacies/me/offers", { cache: "no-store" }),
        fetch("/api/pharmacies/me/orders", { cache: "no-store" }),
        fetch("/api/pharmacies/me/orders?status=AWAITING_PHARMACY", { cache: "no-store" })
      ]);

      const productsPayload = (await readJsonResponse<{ products: PublicProductDto[] }>(productsResponse)) ?? {
        products: []
      };
      const offersPayload = (await readJsonResponse<{ offers: PharmacyOfferDto[] }>(offersResponse)) ?? {
        offers: []
      };
      const ordersPayload = (await readJsonResponse<{ orders: PharmacyOrderDto[] }>(ordersResponse)) ?? {
        orders: []
      };
      const pendingPayload = (await readJsonResponse<{ orders: PharmacyOrderDto[] }>(pendingResponse)) ?? {
        orders: []
      };

      setProducts(productsPayload.products);
      setOffers(offersPayload.offers);
      setOrders(ordersPayload.orders);
      setPendingOrders(pendingPayload.orders);

      if (!selectedProductId && productsPayload.products[0]) {
        setSelectedProductId(productsPayload.products[0].id);
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Nao foi possivel carregar o painel.");
    }
  };

  useEffect(() => {
    if (authLoaded && authUser?.role === "PHARMACY") {
      void loadDashboard();
    }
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

  const selectedCatalogProduct = useMemo(
    () => products.find((product) => product.id === selectedCatalogProductId) ?? null,
    [products, selectedCatalogProductId]
  );

  const selectedOffer = useMemo(
    () => offers.find((offer) => offer.productId === selectedProductId) ?? null,
    [offers, selectedProductId]
  );

  const filteredDrawerProducts = useMemo(() => filterDrawerProducts(products, drawerQuery, 5), [drawerQuery, products]);
  const filteredCatalogProducts = useMemo(() => filterDrawerProducts(products, catalogForm.name, 6), [catalogForm.name, products]);
  const catalogProductIds = new Set(offers.map((offer) => offer.productId));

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
      setStatus("Informe um preco base valido.");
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
          productId: selectedCatalogProductId,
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
        throw new Error(payload.error || "Nao foi possivel criar o item.");
      }

      setCatalogForm(emptyCatalogForm());
      setSelectedCatalogProductId(null);
      setCatalogProductSearchOpen(false);
      setSelectedProductId(payload.result.offer.productId);
      setPromotionDiscount("");
      setStatus("Produto criado no catalogo.");
      await refreshAfterMutation();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Nao foi possivel criar o item.");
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
        throw new Error(payload.error || "Nao foi possivel aplicar a promocao.");
      }

      setPromotionDiscount("");
      setStatus("Promocao aplicada.");
      await refreshAfterMutation();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Nao foi possivel aplicar a promocao.");
    } finally {
      setSavingPromotion(false);
    }
  };

  const confirmOrder = async (orderId: string) => {
    setConfirmingOrderId(orderId);
    setStatus(null);

    try {
      const response = await fetch(`/api/pharmacies/me/orders/${orderId}/confirm`, { method: "POST" });
      const payload = (await readJsonResponse<{ order?: PharmacyOrderDto; error?: string }>(response)) ?? {};

      if (!response.ok || !payload.order) {
        throw new Error(payload.error || "Nao foi possivel confirmar o pedido.");
      }

      setPendingOrders((current) => current.filter((order) => order.id !== orderId));
      setStatus("Pedido confirmado.");
      await refreshAfterMutation();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Nao foi possivel confirmar o pedido.");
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
        <p className="eyebrow">Painel da farmacia</p>
        <h1>Acesso restrito</h1>
        <p>Entre com uma conta de farmacia para gerenciar catalogo, promocoes e pedidos.</p>
        <Link className="primary-action dashboard-inline-action" href="/entrar">
          Entrar
        </Link>
      </section>
    );
  }

  const renderCatalogCards = (limit?: number) => {
    const visibleOffers = typeof limit === "number" ? offers.slice(0, limit) : offers;

    return (
      <div className="catalog-grid">
        {visibleOffers.map((offer) => (
          <article key={offer.id} className="catalog-card">
            <strong>{offer.productName}</strong>
            <span>{formatMoney(offer.priceCents)}</span>
            <small>
              estoque {offer.availableQuantity} • {offer.isAvailable ? "Disponivel" : "Indisponivel"}
            </small>
          </article>
        ))}
      </div>
    );
  };

  const renderCatalogForm = () => (
    <section className="panel dashboard-panel--wide">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Novo item</p>
          <h2>Criar produto e preco inicial</h2>
        </div>
      </div>

      <form className="dashboard-form dashboard-form--catalog" onSubmit={createCatalogItem}>
        <div className="form-row">
          <label className="catalog-product-picker">
            Nome do produto
            <div className="promotion-combobox">
              <input
                value={catalogForm.name}
                onFocus={() => setCatalogProductSearchOpen(true)}
                onBlur={() => {
                  window.setTimeout(() => setCatalogProductSearchOpen(false), 120);
                }}
                onChange={(event) => {
                  const nextName = event.target.value;
                  setSelectedCatalogProductId(null);
                  setCatalogForm((current) => ({ ...current, name: nextName }));
                  setCatalogProductSearchOpen(true);
                }}
                placeholder="Nome do item"
                autoComplete="off"
                aria-expanded={catalogProductSearchOpen}
                aria-autocomplete="list"
                aria-controls="catalog-product-list"
              />

              {catalogProductSearchOpen && filteredCatalogProducts.length ? (
                <div id="catalog-product-list" className="promotion-results" role="listbox">
                  {filteredCatalogProducts.map((product) => {
                    const alreadyInCatalog = catalogProductIds.has(product.id);
                    const isSelected = product.id === selectedCatalogProductId;

                    return (
                      <button
                        key={product.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`promotion-result-item${isSelected ? " is-selected" : ""}`}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          setSelectedCatalogProductId(product.id);
                          setCatalogForm((current) => ({
                            ...current,
                            name: product.name,
                            brand: product.brand || "",
                            description: product.description || "",
                            category: product.category as CatalogFormState["category"]
                          }));
                          setCatalogProductSearchOpen(false);
                        }}
                        disabled={alreadyInCatalog}
                      >
                        <strong>{product.name}</strong>
                        <span>{[product.brand, alreadyInCatalog ? "ja no catalogo" : "produto existente"].filter(Boolean).join(" • ")}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </label>
          <label>
            Categoria
            <select
              value={catalogForm.category}
              disabled={Boolean(selectedCatalogProduct)}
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
              disabled={Boolean(selectedCatalogProduct)}
              onChange={(event) => setCatalogForm((current) => ({ ...current, brand: event.target.value }))}
              placeholder="Marca"
            />
          </label>
          <label>
            EAN
            <input
              value={catalogForm.ean}
              disabled={Boolean(selectedCatalogProduct)}
              onChange={(event) => setCatalogForm((current) => ({ ...current, ean: event.target.value }))}
              placeholder="Codigo de barras"
              inputMode="numeric"
            />
          </label>
        </div>

        <label>
          Descricao
          <input
            value={catalogForm.description}
            disabled={Boolean(selectedCatalogProduct)}
            onChange={(event) => setCatalogForm((current) => ({ ...current, description: event.target.value }))}
            placeholder="Descricao curta"
          />
        </label>

        <div className="form-row">
          <label>
            Preco base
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
            Disponivel
            <select
              value={catalogForm.isAvailable ? "true" : "false"}
              onChange={(event) => setCatalogForm((current) => ({ ...current, isAvailable: event.target.value === "true" }))}
            >
              <option value="true">Sim</option>
              <option value="false">Nao</option>
            </select>
          </label>
          <div />
        </div>

        <button type="submit" className="primary-action" disabled={savingCatalog}>
          {savingCatalog ? "Criando..." : "Criar produto"}
        </button>
      </form>
    </section>
  );

  const renderPromotions = () => (
    <section className="panel dashboard-panel--wide">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Promocao</p>
          <h2>Escolha um produto para ajustar o preco</h2>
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
          <span>Preco atual</span>
          <strong>{selectedOffer ? formatMoney(selectedOffer.priceCents) : "-"}</strong>
        </div>
        <div>
          <span>Estoque</span>
          <strong>{selectedOffer ? selectedOffer.availableQuantity : "-"}</strong>
        </div>
      </div>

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
          {savingPromotion ? "Aplicando..." : "Aplicar promocao"}
        </button>
      </form>
    </section>
  );

  const renderOrders = () => {
    const showPending = !isMobile || mobileOrdersTab === "pending";
    const showHistory = !isMobile || mobileOrdersTab === "history";

    return (
      <div className="dashboard-section-stack">
        {isMobile ? (
          <nav className="dashboard-subnav" aria-label="Filtros de pedidos">
            <Link className={mobileOrdersTab === "pending" ? "is-active" : ""} href="/farmacia/pedidos?tab=pending">
              Pendentes
            </Link>
            <Link className={mobileOrdersTab === "history" ? "is-active" : ""} href="/farmacia/pedidos?tab=history">
              Historico
            </Link>
          </nav>
        ) : null}

        {showPending ? (
          <section className="panel dashboard-panel--wide">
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
                      <p>{order.customerAddress || "Endereco nao informado"} • {formatDateTime(order.createdAt)}</p>
                    </div>
                    <span>{formatMoney(order.totalCents)}</span>
                  </div>

                  <div className="order-summary">
                    <div>
                      <span>ETA</span>
                      <strong>{order.estimatedMinutes ? `${order.estimatedMinutes} min` : "-"}</strong>
                    </div>
                    <div>
                      <span>Distancia</span>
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
        ) : null}

        {showHistory ? (
          <section className="panel dashboard-panel--wide">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Historico</p>
                <h2>Pedidos recentes</h2>
              </div>
              <span className="panel-chip">{orders.length} pedidos</span>
            </div>

            <div className="order-list">
              {orders.map((order) => (
                <article key={order.id} className="order-card">
                  <div className="order-card__head">
                    <div>
                      <strong>{order.customerName || "Cliente"}</strong>
                      <p>{order.customerAddress || "Endereco nao informado"} • {formatDateTime(order.createdAt)}</p>
                    </div>
                    <span>{formatMoney(order.totalCents)}</span>
                  </div>

                  <div className="order-summary">
                    <div>
                      <span>Status</span>
                      <strong>{order.status}</strong>
                    </div>
                    <div>
                      <span>Distancia</span>
                      <strong>{formatDistance(order.distanceMeters)}</strong>
                    </div>
                    <div>
                      <span>ETA</span>
                      <strong>{order.estimatedMinutes ? `${order.estimatedMinutes} min` : "-"}</strong>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    );
  };

  return (
    <section className="pharmacy-home">
      <div className="dashboard-hero dashboard-hero--single">
        <div className="dashboard-hero-copy">
          <p className="eyebrow">Home da farmacia</p>
          <h1>Painel de operacao da {brand.name}</h1>
          <p>
            {pharmacy
              ? `${pharmacy.publicName} • ${summary.catalogSize} itens no catalogo • ${summary.pendingApprovals} pedidos aguardando aprovacao.`
              : "Resumo operacional da sua farmacia."}
          </p>
        </div>
      </div>
      {status ? (
        <div className="form-alert is-visible" aria-live="polite" role="alert">
          <strong>Estado</strong>
          <span>{status}</span>
        </div>
      ) : null}

      {section === "overview" ? (
        <>
          <div className="dashboard-stats dashboard-stats--pharmacy">
            <article className="stat-card">
              <span>Catalogo</span>
              <strong>{summary.catalogSize}</strong>
              <p>Itens com preco e estoque publicados.</p>
            </article>
            <article className="stat-card">
              <span>Pedidos</span>
              <strong>{summary.totalOrders}</strong>
              <p>Total de pedidos recebidos.</p>
            </article>
            <article className="stat-card">
              <span>Pendentes</span>
              <strong>{summary.pendingApprovals}</strong>
              <p>Pedidos aguardando aprovacao.</p>
            </article>
          </div>

          <div className="dashboard-section-stack">
            <section className="panel dashboard-panel--wide">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Catalogo</p>
                  <h2>{isMobile ? "Itens publicados" : "Itens do catalogo"}</h2>
                </div>
                <span className="panel-chip">{offers.length} itens</span>
              </div>

              {renderCatalogCards()}
            </section>
          </div>
        </>
      ) : null}

      {section === "catalog" ? (
        <section className="panel dashboard-panel--wide">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Catalogo</p>
              <h2>Todos os produtos publicados</h2>
            </div>
            <span className="panel-chip">{offers.length} itens</span>
          </div>

          {renderCatalogCards()}
        </section>
      ) : null}

      {section === "new-product" ? renderCatalogForm() : null}

      {section === "orders" ? renderOrders() : null}

      {section === "promotions" ? renderPromotions() : null}
    </section>
  );
}
