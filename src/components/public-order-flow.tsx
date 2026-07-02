"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { useMediaQuery } from "@/hooks/use-media-query";
import { formatAddressLine } from "@/lib/address-format";
import { pickPreferredAddressId, selectedAddressStorageKey } from "@/lib/address-selection";
import { clearMobileOrderDraft, readMobileOrderDraft, type MobileOrderProductItem, type MobileResolvedOrderItem, writeMobileOrderDraft } from "@/lib/mobile-order-draft";
import { readJsonResponse, readResponseErrorMessage } from "@/lib/http";
import type {
  AuthUserDto,
  OrderResultDto,
  OrderQuoteDto,
  PublicOfferDto,
  PublicProductDto,
  UserAddressDto
} from "@/shared/api.types";

import { buildMobilePharmacyOptions, buildOrderAddressOptions, filterOffersByPharmacy } from "./public-order-flow.logic";

type Props = {
  step?: "browse" | "pharmacies" | "confirm";
};

function formatMoney(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(value / 100);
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

function shortAddressLabel(address: UserAddressDto | null): string {
  if (!address) {
    return "Escolha seu endereco";
  }

  const line = formatAddressLine(address);
  return address.label ? `${address.label} • ${line}` : line;
}

export function PublicOrderFlow({ step = "browse" }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialProductId = searchParams.get("product");
  const isMobile = useMediaQuery("(max-width: 760px)");

  const [authUser, setAuthUser] = useState<AuthUserDto | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<PublicProductDto[]>([]);
  const [offers, setOffers] = useState<PublicOfferDto[]>([]);
  const [addresses, setAddresses] = useState<UserAddressDto[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(initialProductId);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [cartItems, setCartItems] = useState<MobileResolvedOrderItem[]>([]);
  const [mobileItems, setMobileItems] = useState<MobileOrderProductItem[]>([]);
  const [mobileResolvedItems, setMobileResolvedItems] = useState<MobileResolvedOrderItem[]>([]);
  const [mobileOffersByProduct, setMobileOffersByProduct] = useState<Record<string, PublicOfferDto[]>>({});
  const [selectedMobilePharmacyId, setSelectedMobilePharmacyId] = useState<string | null>(null);
  const [isAddressDrawerOpen, setIsAddressDrawerOpen] = useState(false);
  const [orderResult, setOrderResult] = useState<OrderResultDto | null>(null);
  const [deliveryQuote, setDeliveryQuote] = useState<OrderQuoteDto | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [loadingMobilePharmacies, setLoadingMobilePharmacies] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const mobileCartPanelRef = useRef<HTMLDivElement | null>(null);

  const isCustomer = authLoaded && authUser?.role === "CUSTOMER";

  useEffect(() => {
    const loadAuth = async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const data = (await readJsonResponse<{ user: AuthUserDto | null }>(response)) ?? { user: null };
        setAuthUser(data.user);
      } finally {
        setAuthLoaded(true);
      }
    };

    void loadAuth();
  }, []);

  useEffect(() => {
    if (!isMobile) {
      return;
    }

    const draft = readMobileOrderDraft();
    setMobileItems(draft.items);
    setMobileResolvedItems(draft.resolvedItems);
    setSelectedMobilePharmacyId(draft.selectedPharmacyId ?? draft.resolvedItems[0]?.pharmacyId ?? null);
  }, [isMobile]);

  useEffect(() => {
    const loadProducts = async () => {
      setLoadingProducts(true);
      try {
        const params = new URLSearchParams();
        params.set("status", "ACTIVE");
        if (query.trim()) {
          params.set("query", query.trim());
        } else {
          params.set("featured", "true");
        }

        const response = await fetch(`/api/products?${params.toString()}`);
        const data = (await readJsonResponse<{ products: PublicProductDto[] }>(response)) ?? { products: [] };
        setProducts(data.products);
        if (!selectedProductId && data.products[0]?.id) {
          setSelectedProductId(data.products[0].id);
        }
      } finally {
        setLoadingProducts(false);
      }
    };

    void loadProducts();
  }, [query, selectedProductId]);

  useEffect(() => {
    if (!isCustomer) {
      setAddresses([]);
      setSelectedAddressId(null);
      return;
    }

    const loadAddresses = async () => {
      setLoadingAddresses(true);
      try {
        const response = await fetch("/api/addresses/me", { cache: "no-store" });
        const data = (await readJsonResponse<{ addresses: UserAddressDto[] }>(response)) ?? { addresses: [] };
        const persistedId = window.localStorage.getItem(selectedAddressStorageKey);
        const draft = isMobile ? readMobileOrderDraft() : null;
        const chosenId = pickPreferredAddressId(data.addresses, draft?.selectedAddressId ?? persistedId);

        setAddresses(data.addresses);
        setSelectedAddressId(chosenId);
      } finally {
        setLoadingAddresses(false);
      }
    };

    void loadAddresses();
  }, [isCustomer, isMobile]);

  const selectedAddress = useMemo(
    () => addresses.find((address) => address.id === selectedAddressId) ?? null,
    [addresses, selectedAddressId]
  );
  const addressOptions = useMemo(
    () => buildOrderAddressOptions(addresses, selectedAddressId, 4),
    [addresses, selectedAddressId]
  );
  const alternateAddressOptions = useMemo(
    () => addressOptions.filter((address) => address.id !== selectedAddressId),
    [addressOptions, selectedAddressId]
  );

  const selectAddress = (addressId: string) => {
    setSelectedAddressId(addressId);
    window.localStorage.setItem(selectedAddressStorageKey, addressId);
    setIsAddressDrawerOpen(false);
  };

  useEffect(() => {
    if (!isMobile) {
      return;
    }

    writeMobileOrderDraft({
      selectedAddressId,
      selectedPharmacyId: selectedMobilePharmacyId ?? mobileResolvedItems[0]?.pharmacyId ?? null,
      items: mobileItems,
      resolvedItems: mobileResolvedItems
    });
  }, [isMobile, mobileItems, mobileResolvedItems, selectedAddressId, selectedMobilePharmacyId]);

  useEffect(() => {
    if (isMobile || !selectedProductId) {
      if (isMobile) {
        setOffers([]);
      }
      return;
    }

    const loadOffers = async () => {
      setLoadingOffers(true);
      try {
        const params = new URLSearchParams();
        if (selectedAddress && selectedAddress.latitude !== null && selectedAddress.longitude !== null) {
          params.set("customerLatitude", String(selectedAddress.latitude));
          params.set("customerLongitude", String(selectedAddress.longitude));
        }

        const response = await fetch(`/api/products/${selectedProductId}/offers${params.toString() ? `?${params.toString()}` : ""}`);
        const data = (await readJsonResponse<{ offers: PublicOfferDto[] }>(response)) ?? { offers: [] };
        setOffers(data.offers);
        setSelectedOfferId(data.offers[0]?.id ?? null);
      } finally {
        setLoadingOffers(false);
      }
    };

    void loadOffers();
  }, [isMobile, selectedAddress, selectedProductId]);

  useEffect(() => {
    if (!isMobile || step !== "pharmacies" || !mobileItems.length) {
      return;
    }

    if (!selectedAddress || selectedAddress.latitude === null || selectedAddress.longitude === null) {
      setMobileOffersByProduct({});
      return;
    }

    let cancelled = false;

    const loadMobilePharmacies = async () => {
      setLoadingMobilePharmacies(true);
      try {
        const entries = await Promise.all(
          mobileItems.map(async (item) => {
            const params = new URLSearchParams({
              customerLatitude: String(selectedAddress.latitude),
              customerLongitude: String(selectedAddress.longitude)
            });
            const response = await fetch(`/api/products/${item.productId}/offers?${params.toString()}`);
            const payload = (await readJsonResponse<{ offers: PublicOfferDto[] }>(response)) ?? { offers: [] };
            return [item.productId, payload.offers] as const;
          })
        );

        if (!cancelled) {
          setMobileOffersByProduct(Object.fromEntries(entries));
        }
      } finally {
        if (!cancelled) {
          setLoadingMobilePharmacies(false);
        }
      }
    };

    void loadMobilePharmacies();

    return () => {
      cancelled = true;
    };
  }, [isMobile, mobileItems, selectedAddress, step]);

  const cartPharmacyId = cartItems[0]?.pharmacyId ?? null;
  const visibleOffers = useMemo(() => filterOffersByPharmacy(offers, cartPharmacyId), [cartPharmacyId, offers]);
  const selectedOffer = useMemo(
    () => visibleOffers.find((offer) => offer.id === selectedOfferId) ?? null,
    [selectedOfferId, visibleOffers]
  );
  const desktopSubtotalCents = cartItems.reduce((total, item) => total + item.priceCents * item.quantity, 0);
  const selectedAddressHasCoordinates = Boolean(
    selectedAddress && selectedAddress.latitude !== null && selectedAddress.longitude !== null
  );
  const canCreateDesktopOrder = isCustomer && cartItems.length > 0 && selectedAddressHasCoordinates;
  const mobileLockedPharmacyId = selectedMobilePharmacyId ?? mobileResolvedItems[0]?.pharmacyId ?? null;

  const mobilePharmacyOptions = useMemo(
    () => buildMobilePharmacyOptions(mobileItems, mobileOffersByProduct, mobileLockedPharmacyId),
    [mobileItems, mobileLockedPharmacyId, mobileOffersByProduct]
  );

  const selectedMobilePharmacyOption = useMemo(
    () => mobilePharmacyOptions.find((option) => option.pharmacyId === selectedMobilePharmacyId) ?? null,
    [mobilePharmacyOptions, selectedMobilePharmacyId]
  );

  const activeOrderItems = isMobile && step === "confirm" ? mobileResolvedItems : cartItems;
  const activeSubtotalCents = activeOrderItems.reduce((total, item) => total + item.priceCents * item.quantity, 0);
  const canCreateMobileOrder = isCustomer && mobileResolvedItems.length > 0 && selectedAddressHasCoordinates;

  useEffect(() => {
    if (isMobile) {
      return;
    }

    if (!visibleOffers.length) {
      setSelectedOfferId(null);
      return;
    }

    if (!selectedOfferId || !visibleOffers.some((offer) => offer.id === selectedOfferId)) {
      setSelectedOfferId(visibleOffers[0].id);
    }
  }, [isMobile, selectedOfferId, visibleOffers]);

  useEffect(() => {
    setOrderResult(null);
  }, [cartItems, mobileResolvedItems, selectedAddressId]);

  useEffect(() => {
    if (isMobile && step !== "confirm") {
      setDeliveryQuote(null);
      return;
    }

    if (!isMobile && !canCreateDesktopOrder) {
      setDeliveryQuote(null);
      return;
    }

    if (isMobile && !canCreateMobileOrder) {
      setDeliveryQuote(null);
      return;
    }

    if (!selectedAddress) {
      setDeliveryQuote(null);
      return;
    }

    let cancelled = false;

    const loadQuote = async () => {
      setLoadingQuote(true);
      try {
        const response = await fetch("/api/orders/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: activeOrderItems.map((item) => ({
              offerId: item.offerId,
              quantity: item.quantity
            })),
            deliveryAddressId: selectedAddress.id
          })
        });

        if (!response.ok) {
          throw new Error(await readResponseErrorMessage(response, "Nao foi possivel calcular a entrega"));
        }

        const payload = (await readJsonResponse<{ quote: OrderQuoteDto }>(response)) ?? null;
        if (!cancelled) {
          setDeliveryQuote(payload?.quote ?? null);
        }
      } catch (error) {
        if (!cancelled) {
          setDeliveryQuote(null);
          setStatusMessage(error instanceof Error ? error.message : "Nao foi possivel calcular a entrega");
        }
      } finally {
        if (!cancelled) {
          setLoadingQuote(false);
        }
      }
    };

    void loadQuote();

    return () => {
      cancelled = true;
    };
  }, [activeOrderItems, canCreateDesktopOrder, canCreateMobileOrder, isMobile, selectedAddress, step]);

  const addSelectedOffer = () => {
    if (!selectedOffer) {
      setStatusMessage("Selecione uma oferta.");
      return;
    }

    if (cartPharmacyId && cartPharmacyId !== selectedOffer.pharmacyId) {
      setStatusMessage("O pedido aceita varios produtos, mas todos precisam ser da mesma farmacia.");
      return;
    }

    setCartItems((current) => {
      const existing = current.find((item) => item.offerId === selectedOffer.id);
      if (existing) {
        return current.map((item) =>
          item.offerId === selectedOffer.id ? { ...item, quantity: item.quantity + selectedQuantity } : item
        );
      }

      return [
        ...current,
        {
          offerId: selectedOffer.id,
          productId: selectedOffer.productId,
          productName: selectedOffer.product.name,
          pharmacyId: selectedOffer.pharmacyId,
          pharmacyName: selectedOffer.pharmacy.publicName,
          priceCents: selectedOffer.priceCents,
          quantity: selectedQuantity
        }
      ];
    });

    setStatusMessage(null);
  };

  const addSelectedProductToMobileCart = () => {
    const selectedProduct = products.find((product) => product.id === selectedProductId) ?? null;
    if (!selectedProduct) {
      setStatusMessage("Selecione um produto.");
      return;
    }

    setMobileResolvedItems([]);
    setMobileItems((current) => {
      const existing = current.find((item) => item.productId === selectedProduct.id);
      if (existing) {
        return current.map((item) =>
          item.productId === selectedProduct.id ? { ...item, quantity: item.quantity + selectedQuantity } : item
        );
      }

      return [
        ...current,
        {
          productId: selectedProduct.id,
          productName: selectedProduct.name,
          productSubtitle: selectedProduct.brand || selectedProduct.category,
          quantity: selectedQuantity
        }
      ];
    });

    setStatusMessage(null);

    window.requestAnimationFrame(() => {
      mobileCartPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const updateDesktopCartItemQuantity = (offerId: string, nextQuantity: number) => {
    if (nextQuantity <= 0) {
      setCartItems((current) => current.filter((item) => item.offerId !== offerId));
      return;
    }

    setCartItems((current) => current.map((item) => (item.offerId === offerId ? { ...item, quantity: nextQuantity } : item)));
  };

  const updateMobileItemQuantity = (productId: string, nextQuantity: number) => {
    setMobileResolvedItems([]);

    if (nextQuantity <= 0) {
      setMobileItems((current) => {
        const nextItems = current.filter((item) => item.productId !== productId);
        if (!nextItems.length) {
          setSelectedMobilePharmacyId(null);
        }

        return nextItems;
      });
      return;
    }

    setMobileItems((current) =>
      current.map((item) => (item.productId === productId ? { ...item, quantity: nextQuantity } : item))
    );
  };

  const submitOrder = async (items: MobileResolvedOrderItem[]) => {
    if (!selectedAddressHasCoordinates || !selectedAddress) {
      setStatusMessage("Selecione um endereco com coordenadas para concluir o pedido.");
      return;
    }

    setSubmittingOrder(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({
            offerId: item.offerId,
            quantity: item.quantity
          })),
          deliveryAddressId: selectedAddress.id,
          clientRequestId: crypto.randomUUID()
        })
      });

      const payload = (await readJsonResponse<{ order?: OrderResultDto; error?: string }>(response)) ?? {};
      if (!response.ok || !payload.order) {
        throw new Error(payload.error || "Nao foi possivel criar o pedido");
      }

      setOrderResult(payload.order);
      setStatusMessage("Pedido criado. Abra o WhatsApp para confirmar com a farmacia.");
      if (isMobile) {
        clearMobileOrderDraft();
        setMobileResolvedItems([]);
        setMobileItems([]);
        setSelectedMobilePharmacyId(null);
      }
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Nao foi possivel criar o pedido");
    } finally {
      setSubmittingOrder(false);
    }
  };

  const offersEstimateLabel = (offer: PublicOfferDto) => {
    if (!selectedAddress) {
      return "selecione um endereco";
    }

    if (!selectedAddressHasCoordinates) {
      return "endereco sem coordenadas";
    }

    if (offer.distanceMeters === null || offer.estimatedMinutes === null) {
      return "farmacia sem coordenadas";
    }

    return `${offer.estimatedMinutes} min`;
  };

  const goToMobilePharmacies = () => {
    if (!isCustomer) {
      router.push("/entrar");
      return;
    }

    if (!selectedAddress) {
      setStatusMessage("Selecione um endereco antes de continuar.");
      return;
    }

    if (!mobileItems.length) {
      setStatusMessage("Adicione pelo menos um produto ao carrinho.");
      return;
    }

    writeMobileOrderDraft({
      selectedAddressId: selectedAddress.id,
      selectedPharmacyId: selectedMobilePharmacyId,
      items: mobileItems,
      resolvedItems: []
    });
    router.push("/pedido/farmacias");
  };

  const chooseMobilePharmacy = () => {
    if (!selectedMobilePharmacyOption || !selectedAddress) {
      setStatusMessage("Selecione uma farmacia.");
      return;
    }

    setMobileResolvedItems(selectedMobilePharmacyOption.items);
    setSelectedMobilePharmacyId(selectedMobilePharmacyOption.pharmacyId);
    writeMobileOrderDraft({
      selectedAddressId: selectedAddress.id,
      selectedPharmacyId: selectedMobilePharmacyOption.pharmacyId,
      items: mobileItems,
      resolvedItems: selectedMobilePharmacyOption.items
    });
    router.push("/pedido/confirmar");
  };

  if (isMobile) {
    const mobileAddressText = loadingAddresses ? "Carregando endereco..." : shortAddressLabel(selectedAddress);
    const mobileStepIndex = step === "browse" ? 0 : step === "pharmacies" ? 1 : 2;
    const mobileSteps = ["Produtos", "Farmacia", "Confirmar"];

    return (
      <section className="flow-shell flow-shell--mobile" aria-label="Buscar produtos e criar pedido">
        <div className="selected-address-card selected-address-card--mobile">
          <div>
            <p className="eyebrow">Endereco do pedido</p>
            <strong>{mobileAddressText}</strong>
            <span>{selectedAddress ? `${selectedAddress.city} / ${selectedAddress.state}` : "Nenhum endereco selecionado."}</span>
          </div>
          <button type="button" className="topbar-button" onClick={() => setIsAddressDrawerOpen(true)} disabled={!addressOptions.length}>
            Trocar endereco
          </button>
        </div>

        <div className="mobile-order-progress" aria-label="Etapas do pedido">
          {mobileSteps.map((label, index) => (
            <span key={label} className={index === mobileStepIndex ? "is-active" : ""}>
              {label}
            </span>
          ))}
        </div>

        {isAddressDrawerOpen ? (
          <div className="drawer-backdrop address-drawer-backdrop" onClick={() => setIsAddressDrawerOpen(false)}>
            <aside
              className="drawer-panel address-drawer-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="address-drawer-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="drawer-header">
                <div>
                  <p className="eyebrow">Enderecos</p>
                  <h2 id="address-drawer-title">Trocar endereco</h2>
                </div>
                <button type="button" className="drawer-close" onClick={() => setIsAddressDrawerOpen(false)}>
                  Fechar
                </button>
              </div>

              <div className="drawer-list">
                {alternateAddressOptions.length ? (
                  alternateAddressOptions.map((address) => (
                    <button key={address.id} type="button" className="drawer-item" onClick={() => selectAddress(address.id)}>
                      <strong>{address.label || address.city}</strong>
                      <span>{formatAddressLine(address)}</span>
                      <small>{address.hasCoordinates ? `${address.city} / ${address.state}` : "Sem coordenadas"}</small>
                    </button>
                  ))
                ) : (
                  <p className="status-message">Nenhum outro endereco entre os 4 principais.</p>
                )}
              </div>

              <Link className="topbar-button address-drawer-manage" href="/enderecos?returnTo=/pedido">
                Gerenciar enderecos
              </Link>
            </aside>
          </div>
        ) : null}

        {statusMessage ? (
          <div className="form-alert is-visible" aria-live="polite" role="alert">
            <strong>Estado</strong>
            <span>{statusMessage}</span>
          </div>
        ) : null}

        {!isCustomer ? (
          <div className="notice notice--auth">
            <p>Entre para escolher endereco, farmacias e concluir o pedido.</p>
            <Link href="/entrar">Entrar</Link>
          </div>
        ) : null}

        {step === "browse" ? (
          <div className="mobile-flow-layout">
            <div ref={mobileCartPanelRef} className="panel mobile-flow-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Produtos</p>
                  <h2>Escolha os itens do pedido</h2>
                </div>
                <span className="panel-chip">{loadingProducts ? "Carregando" : `${products.length} itens`}</span>
              </div>

              <form
                className="search-stack search-stack--flow"
                onSubmit={(event) => {
                  event.preventDefault();
                  setQuery(search);
                }}
              >
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="shared-text-input"
                  type="search"
                  placeholder="Digite o nome do produto"
                />
                <button type="submit">Buscar</button>
              </form>

              <div className="product-grid mobile-scroll-zone">
                {products.map((product) => (
                  <article
                    key={product.id}
                    className={`product-card product-card--mobile${product.id === selectedProductId ? " is-selected" : ""}`}
                  >
                    <button type="button" className="product-card__select" onClick={() => setSelectedProductId(product.id)}>
                      <strong>{product.name}</strong>
                      <span>{product.brand || product.category}</span>
                    </button>

                    {product.id === selectedProductId ? (
                      <div className="product-card__actions">
                        <div className="quantity-row quantity-row--inline">
                          <button type="button" onClick={() => setSelectedQuantity((current) => Math.max(1, current - 1))}>
                            -
                          </button>
                          <input
                            value={selectedQuantity}
                            onChange={(event) => setSelectedQuantity(Math.max(1, Number(event.target.value) || 1))}
                            inputMode="numeric"
                          />
                          <button type="button" onClick={() => setSelectedQuantity((current) => current + 1)}>
                            +
                          </button>
                        </div>
                        <button type="button" className="primary-action" onClick={addSelectedProductToMobileCart}>
                          Adicionar
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            </div>

            <div className="panel mobile-flow-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Carrinho</p>
                  <h2>Itens selecionados</h2>
                </div>
                <span className="panel-chip">{mobileItems.length} itens</span>
              </div>

              <div className="cart-list mobile-scroll-zone">
                {mobileItems.length === 0 ? (
                  <p className="status-message">Adicione os produtos e depois escolha a farmacia.</p>
                ) : (
                  mobileItems.map((item) => (
                    <div key={item.productId} className="cart-item">
                      <div>
                        <strong>{item.productName}</strong>
                        <span>{item.productSubtitle}</span>
                      </div>
                      <div className="cart-item__controls">
                        <button type="button" onClick={() => updateMobileItemQuantity(item.productId, item.quantity - 1)}>
                          -
                        </button>
                        <span>{item.quantity}</span>
                        <button type="button" onClick={() => updateMobileItemQuantity(item.productId, item.quantity + 1)}>
                          +
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button type="button" className="primary-action mobile-flow-action" onClick={goToMobilePharmacies}>
                Escolher farmacia
              </button>
            </div>
          </div>
        ) : null}

        {step === "pharmacies" ? (
          <div className="mobile-flow-layout">
            <div className="panel mobile-flow-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Carrinho</p>
                  <h2>Produtos do pedido</h2>
                </div>
                <span className="panel-chip">{mobileItems.length} itens</span>
              </div>

              <div className="cart-list mobile-scroll-zone">
                {mobileItems.map((item) => (
                  <div key={item.productId} className="cart-item">
                    <div>
                      <strong>{item.productName}</strong>
                      <span>{item.productSubtitle}</span>
                    </div>
                    <small>x{item.quantity}</small>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel mobile-flow-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Farmacias</p>
                  <h2>Escolha quem entrega tudo</h2>
                </div>
                <span className="panel-chip">
                  {loadingMobilePharmacies ? "Carregando" : `${mobilePharmacyOptions.length} opcoes`}
                </span>
              </div>

              <div className="offer-list mobile-scroll-zone">
                {mobilePharmacyOptions.map((option) => (
                  <button
                    key={option.pharmacyId}
                    type="button"
                    className={`offer-card${option.pharmacyId === selectedMobilePharmacyId ? " is-selected" : ""}`}
                    onClick={() => setSelectedMobilePharmacyId(option.pharmacyId)}
                  >
                    <div>
                      <strong>{option.pharmacyName}</strong>
                      <span>{formatMoney(option.totalCents)} • {option.items.length} produtos</span>
                    </div>
                    <small>
                      {formatDistance(option.distanceMeters)} •{" "}
                      {option.estimatedMinutes ? `${option.estimatedMinutes} min` : "sem estimativa"}
                    </small>
                  </button>
                ))}
              </div>

              <div className="mobile-flow-actions">
                <Link className="topbar-button" href="/pedido">
                  Voltar
                </Link>
                <button type="button" className="primary-action" onClick={chooseMobilePharmacy}>
                  Continuar
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {step === "confirm" ? (
          <div className="mobile-flow-layout">
            <div className="panel mobile-flow-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Resumo</p>
                  <h2>Confirmar pedido</h2>
                </div>
                <span className="panel-chip">{mobileResolvedItems.length} itens</span>
              </div>

              <div className="cart-list mobile-scroll-zone">
                {mobileResolvedItems.map((item) => (
                  <div key={item.offerId} className="cart-item">
                    <div>
                      <strong>{item.productName}</strong>
                      <span>{item.pharmacyName}</span>
                    </div>
                    <small>
                      {item.quantity} • {formatMoney(item.priceCents * item.quantity)}
                    </small>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel mobile-flow-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Entrega</p>
                  <h2>Distancia e tempo</h2>
                </div>
              </div>

              <div className="order-summary">
                <div>
                  <span>Farmacia</span>
                  <strong>{mobileResolvedItems[0]?.pharmacyName || "-"}</strong>
                </div>
                <div>
                  <span>Endereco</span>
                  <strong>{shortAddressLabel(selectedAddress)}</strong>
                </div>
                <div>
                  <span>Subtotal</span>
                  <strong>{formatMoney(activeSubtotalCents)}</strong>
                </div>
                <div>
                  <span>ETA</span>
                  <strong>{loadingQuote ? "Calculando..." : deliveryQuote?.estimatedMinutes ? `${deliveryQuote.estimatedMinutes} min` : "-"}</strong>
                </div>
                <div>
                  <span>Distancia</span>
                  <strong>{loadingQuote ? "Calculando..." : formatDistance(deliveryQuote?.distanceMeters ?? null)}</strong>
                </div>
              </div>

              <div className="mobile-flow-actions">
                <Link className="topbar-button" href="/pedido/farmacias">
                  Voltar
                </Link>
                <button
                  type="button"
                  className="primary-action"
                  onClick={() => void submitOrder(mobileResolvedItems)}
                  disabled={!canCreateMobileOrder || submittingOrder}
                >
                  {submittingOrder ? "Criando pedido..." : "Criar pedido"}
                </button>
              </div>

              {orderResult ? (
                <div className="order-result">
                  <strong>Pedido criado</strong>
                  <p>{formatMoney(orderResult.totalCents)}</p>
                  {orderResult.whatsappUrl ? (
                    <a href={orderResult.whatsappUrl} target="_blank" rel="noreferrer">
                      Abrir WhatsApp da farmacia
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>
    );
  }

  const deliveryPreview = orderResult ?? deliveryQuote;

  return (
    <section className="flow-shell" aria-label="Buscar produtos e criar pedido">
      {isCustomer ? (
        <div className="order-address-panel" aria-label="Escolher endereco do pedido">
          <div className="selected-address-card">
            <div>
            <p className="eyebrow">Endereco do pedido</p>
            <strong>{selectedAddress ? selectedAddress.label || selectedAddress.city : "Escolha seu endereco"}</strong>
            <span>
              {loadingAddresses
                ? "Carregando enderecos..."
                : selectedAddress
                  ? `${selectedAddress.city} / ${selectedAddress.state} • ${formatAddressLine(selectedAddress)}`
                  : "Nenhum endereco selecionado."}
            </span>
            </div>
            <Link className="topbar-button" href="/enderecos?returnTo=/pedido">
              Gerenciar enderecos
            </Link>
          </div>
          <div className="address-list address-list--order">
            {addressOptions.map((address) => (
              <button
                key={address.id}
                type="button"
                className={`address-card address-card--order${address.id === selectedAddressId ? " is-selected" : ""}`}
                onClick={() => selectAddress(address.id)}
              >
                <strong>{address.label || address.city}</strong>
                <span>{formatAddressLine(address)}</span>
                <small>{address.hasCoordinates ? `${address.city} / ${address.state}` : "Sem coordenadas"}</small>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flow-grid flow-grid--order">
        <div className="flow-column">
          <div className="panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Buscar produto</p>
                <h2>Encontre o que precisa</h2>
              </div>
              <span className="panel-chip">{loadingProducts ? "Carregando" : `${products.length} itens`}</span>
            </div>

            <form
              className="search-stack search-stack--flow"
              onSubmit={(event) => {
                event.preventDefault();
                setQuery(search);
              }}
            >
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="shared-text-input"
                type="search"
                placeholder="Digite o nome do produto"
              />
              <button type="submit">Buscar</button>
            </form>

            <div className="product-grid">
              {products.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  className={`product-card${product.id === selectedProductId ? " is-selected" : ""}`}
                  onClick={() => setSelectedProductId(product.id)}
                >
                  <strong>{product.name}</strong>
                  <span>{product.brand || product.category}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Ofertas</p>
                <h2>{selectedOffer ? selectedOffer.product.name : "Escolha um produto"}</h2>
              </div>
              <span className="panel-chip">{loadingOffers ? "Carregando" : `${visibleOffers.length} ofertas`}</span>
            </div>

            <div className="offer-list">
              {visibleOffers.map((offer) => (
                <button
                  key={offer.id}
                  type="button"
                  className={`offer-card${offer.id === selectedOfferId ? " is-selected" : ""}`}
                  onClick={() => setSelectedOfferId(offer.id)}
                >
                  <div>
                    <strong>{offer.pharmacy.publicName}</strong>
                    <span>{formatMoney(offer.priceCents)} • estoque {offer.availableQuantity}</span>
                  </div>
                  <small>
                    {formatDistance(offer.distanceMeters)} • {offersEstimateLabel(offer)}
                  </small>
                </button>
              ))}
            </div>

            {selectedOffer ? (
              <div className="add-offer-row">
                <div className="quantity-row quantity-row--inline">
                  <button type="button" onClick={() => setSelectedQuantity((current) => Math.max(1, current - 1))}>
                    -
                  </button>
                  <input
                    value={selectedQuantity}
                    onChange={(event) => setSelectedQuantity(Math.max(1, Number(event.target.value) || 1))}
                    inputMode="numeric"
                  />
                  <button type="button" onClick={() => setSelectedQuantity((current) => current + 1)}>
                    +
                  </button>
                </div>
                <button type="button" className="primary-action" onClick={addSelectedOffer}>
                  Adicionar ao pedido
                </button>
              </div>
            ) : null}
          </div>

          {authLoaded && !isCustomer ? (
            <div className="notice notice--auth">
              <p>Entre para salvar endereco, escolher a entrega e concluir o pedido.</p>
              <Link href="/entrar">Entrar</Link>
            </div>
          ) : null}
        </div>

        <aside className="flow-sidebar">
          <div className="panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Pedido</p>
                <h2>Resumo e confirmacao</h2>
              </div>
              <span className="panel-chip">{cartItems.length} itens</span>
            </div>

            <div className="cart-list">
              {cartItems.length === 0 ? (
                <p className="status-message">Adicione produtos da mesma farmacia para montar o pedido.</p>
              ) : (
                cartItems.map((item) => (
                  <div key={item.offerId} className="cart-item">
                    <div>
                      <strong>{item.productName}</strong>
                      <span>{item.pharmacyName}</span>
                    </div>
                    <div className="cart-item__controls">
                      <button type="button" onClick={() => updateDesktopCartItemQuantity(item.offerId, item.quantity - 1)}>
                        -
                      </button>
                      <span>{item.quantity}</span>
                      <button type="button" onClick={() => updateDesktopCartItemQuantity(item.offerId, item.quantity + 1)}>
                        +
                      </button>
                    </div>
                    <small>{formatMoney(item.priceCents * item.quantity)}</small>
                  </div>
                ))
              )}
            </div>

            <div className="order-summary">
              <div>
                <span>Farmacia</span>
                <strong>{cartItems[0]?.pharmacyName || "-"}</strong>
              </div>
              <div>
                <span>Endereco</span>
                <strong>{selectedAddress ? selectedAddress.label || selectedAddress.city : "-"}</strong>
              </div>
              <div>
                <span>Subtotal</span>
                <strong>{formatMoney(desktopSubtotalCents)}</strong>
              </div>
              <div>
                <span>ETA</span>
                <strong>{loadingQuote ? "Calculando..." : deliveryPreview?.estimatedMinutes ? `${deliveryPreview.estimatedMinutes} min` : "-"}</strong>
              </div>
              <div>
                <span>Distancia</span>
                <strong>{loadingQuote ? "Calculando..." : formatDistance(deliveryPreview?.distanceMeters ?? null)}</strong>
              </div>
            </div>

            <button
              type="button"
              className="primary-action"
              onClick={() => void submitOrder(cartItems)}
              disabled={!canCreateDesktopOrder || submittingOrder}
            >
              {submittingOrder ? "Criando pedido..." : "Criar pedido"}
            </button>

            {orderResult ? (
              <div className="order-result">
                <strong>Pedido criado</strong>
                <p>{formatMoney(orderResult.totalCents)}</p>
                {orderResult.whatsappUrl ? (
                  <a href={orderResult.whatsappUrl} target="_blank" rel="noreferrer">
                    Abrir WhatsApp da farmacia
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </section>
  );
}
