"use client";

import { useEffect, useMemo, useState } from "react";

import { brand } from "@/lib/brand";
import { normalizeCep } from "@/lib/brazil";
import { readJsonResponse, readResponseErrorMessage } from "@/lib/http";
import type {
  AuthUserDto,
  OrderResultDto,
  PublicOfferDto,
  PublicProductDto,
  UserAddressDto
} from "@/shared/api.types";

type AddressDraft = {
  label: string;
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  latitude: string;
  longitude: string;
};

type ViaCepResponse = {
  cep: string;
  logradouro: string;
  complemento: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
};

type ReverseGeoResponse = {
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    state?: string;
    suburb?: string;
    neighbourhood?: string;
    quarter?: string;
    road?: string;
    postcode?: string;
  };
};

const emptyDraft = (): AddressDraft => ({
  label: "",
  postalCode: "",
  street: "",
  number: "",
  complement: "",
  district: "",
  city: "",
  state: "",
  latitude: "",
  longitude: ""
});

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

function buildAddressDraftFromCep(data: ViaCepResponse): Partial<AddressDraft> {
  return {
    postalCode: normalizeCep(data.cep),
    street: data.logradouro || "",
    complement: data.complemento || "",
    district: data.bairro || "",
    city: data.localidade || "",
    state: data.uf || ""
  };
}

export function PublicOrderFlow() {
  const [authUser, setAuthUser] = useState<AuthUserDto | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<PublicProductDto[]>([]);
  const [offers, setOffers] = useState<PublicOfferDto[]>([]);
  const [addresses, setAddresses] = useState<UserAddressDto[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [orderResult, setOrderResult] = useState<OrderResultDto | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [resolvingCep, setResolvingCep] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressDraft, setAddressDraft] = useState<AddressDraft>(emptyDraft);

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
    const loadProducts = async () => {
      setLoadingProducts(true);
      try {
        const params = new URLSearchParams();
        params.set("status", "ACTIVE");
        if (query.trim()) {
          params.set("query", query.trim());
        }

        const response = await fetch(`/api/products?${params.toString()}`);
        const data = (await readJsonResponse<{ products: PublicProductDto[] }>(response)) ?? { products: [] };
        setProducts(data.products);
      } finally {
        setLoadingProducts(false);
      }
    };

    void loadProducts();
  }, [query]);

  const isCustomer = authLoaded && authUser?.role === "CUSTOMER";

  useEffect(() => {
    if (!isCustomer) {
      setAddresses([]);
      setSelectedAddressId(null);
      return;
    }

    const loadAddresses = async () => {
      setLoadingAddresses(true);
      try {
        const response = await fetch("/api/addresses/me");
        const data = (await readJsonResponse<{ addresses: UserAddressDto[] }>(response)) ?? { addresses: [] };
        setAddresses(data.addresses);
        setSelectedAddressId((current) => current ?? data.addresses[0]?.id ?? null);
      } finally {
        setLoadingAddresses(false);
      }
    };

    void loadAddresses();
  }, [isCustomer]);

  useEffect(() => {
    if (!selectedProductId) {
      setOffers([]);
      return;
    }

    const loadOffers = async () => {
      setLoadingOffers(true);
      try {
        const response = await fetch(`/api/products/${selectedProductId}/offers`);
        const data = (await readJsonResponse<{ offers: PublicOfferDto[] }>(response)) ?? { offers: [] };
        setOffers(data.offers);
      } finally {
        setLoadingOffers(false);
      }
    };

    void loadOffers();
  }, [selectedProductId]);

  useEffect(() => {
    if (!isCustomer || !selectedOfferId || !selectedAddressId) {
      return;
    }

    setDraftId(crypto.randomUUID());
  }, [isCustomer, selectedOfferId, selectedAddressId, quantity]);

  const selectedOffer = useMemo(
    () => offers.find((offer) => offer.id === selectedOfferId) ?? null,
    [offers, selectedOfferId]
  );

  const selectedAddress = useMemo(
    () => addresses.find((address) => address.id === selectedAddressId) ?? null,
    [addresses, selectedAddressId]
  );

  const selectedAddressHasCoordinates = Boolean(
    selectedAddress && selectedAddress.latitude !== null && selectedAddress.longitude !== null
  );

  const canCreateOrder =
    isCustomer && Boolean(selectedOffer) && Boolean(selectedAddressHasCoordinates) && quantity > 0;

  const lookupCep = async () => {
    const cep = normalizeCep(addressDraft.postalCode);
    if (cep.length !== 8) {
      setStatusMessage("Informe um CEP com 8 dígitos.");
      return;
    }

    setResolvingCep(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = (await response.json()) as ViaCepResponse;

      if (data.erro) {
        setStatusMessage("CEP não encontrado.");
        return;
      }

      setAddressDraft((current) => ({
        ...current,
        ...buildAddressDraftFromCep(data),
        postalCode: cep
      }));
      setStatusMessage("CEP preenchido automaticamente.");
    } catch {
      setStatusMessage("Não foi possível consultar o CEP.");
    } finally {
      setResolvingCep(false);
    }
  };

  const captureGps = async () => {
    if (!navigator.geolocation) {
      setStatusMessage("GPS indisponível neste dispositivo.");
      return;
    }

    setStatusMessage(null);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        setAddressDraft((current) => ({
          ...current,
          latitude: String(position.coords.latitude),
          longitude: String(position.coords.longitude)
        }));

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${position.coords.latitude}&lon=${position.coords.longitude}&addressdetails=1`
          );
          const data = (await response.json()) as ReverseGeoResponse;
          const address = data.address;

          if (address) {
            setAddressDraft((current) => ({
              ...current,
              city: address.city || address.town || address.village || address.municipality || current.city,
              state: address.state || current.state,
              district: address.suburb || address.neighbourhood || address.quarter || current.district,
              street: address.road || current.street,
              postalCode: address.postcode ? normalizeCep(address.postcode) : current.postalCode
            }));
          }

          setStatusMessage("Localização capturada.");
        } catch {
          setStatusMessage("Localização capturada, mas não foi possível preencher o endereço automaticamente.");
        }
      },
      () => {
        setStatusMessage("Não foi possível acessar sua localização.");
      }
    );
  };

  const saveAddress = async () => {
    if (!addressDraft.postalCode.trim() || !addressDraft.city.trim() || !addressDraft.state.trim()) {
      setStatusMessage("Informe CEP, cidade e estado.");
      return;
    }

    setSavingAddress(true);
    try {
      const response = await fetch("/api/addresses/me", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          label: addressDraft.label || null,
          street: addressDraft.street,
          number: addressDraft.number || null,
          complement: addressDraft.complement || null,
          district: addressDraft.district || null,
          city: addressDraft.city,
          state: addressDraft.state,
          postalCode: addressDraft.postalCode || null,
          latitude: addressDraft.latitude ? Number(addressDraft.latitude) : null,
          longitude: addressDraft.longitude ? Number(addressDraft.longitude) : null
        })
      });

      if (!response.ok) {
        throw new Error(await readResponseErrorMessage(response, "Não foi possível salvar o endereço"));
      }

      const payload = (await readJsonResponse<{ address: UserAddressDto }>(response)) ?? null;
      if (!payload?.address) {
        throw new Error("Não foi possível salvar o endereço");
      }
      setAddresses((current) => [payload.address, ...current.filter((item) => item.id !== payload.address.id)]);
      setSelectedAddressId(payload.address.id);
      setAddressDraft(emptyDraft());
      setStatusMessage("Endereço salvo.");
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Não foi possível salvar o endereço");
    } finally {
      setSavingAddress(false);
    }
  };

  const submitOrder = async () => {
    if (!canCreateOrder || !selectedOffer || !selectedAddress) {
      setStatusMessage("Selecione produto, oferta e endereço com coordenadas.");
      return;
    }

    const latitude = selectedAddress.latitude;
    const longitude = selectedAddress.longitude;
    if (latitude === null || longitude === null) {
      setStatusMessage("Este endereço precisa ter coordenadas salvas.");
      return;
    }

    const requestId = draftId ?? crypto.randomUUID();
    setDraftId(requestId);
    setSubmittingOrder(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          offerId: selectedOffer.id,
          quantity,
          customerLatitude: latitude,
          customerLongitude: longitude,
          clientRequestId: requestId
        })
      });

      const payload = (await readJsonResponse<{ order?: OrderResultDto; error?: string }>(response)) ?? {};
      if (!response.ok || !payload.order) {
        throw new Error(payload.error || "Não foi possível criar o pedido");
      }

      setOrderResult(payload.order);
      setStatusMessage("Pedido criado. Abra o WhatsApp para confirmar com a farmácia.");
      setDraftId(null);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Não foi possível criar o pedido");
    } finally {
      setSubmittingOrder(false);
    }
  };

  return (
    <section className="flow-grid" aria-label="Buscar produtos e criar pedido">
      <div className="flow-column">
        <div className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Buscar produto</p>
              <h2>Encontre o que precisa e compare por farmácia</h2>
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
              autoComplete="username"
            />
            <button type="submit">Buscar</button>
          </form>

          <div className="product-grid">
            {products.map((product) => {
              const isSelected = product.id === selectedProductId;
              return (
                <button
                  key={product.id}
                  type="button"
                  className={`product-card${isSelected ? " is-selected" : ""}`}
                  onClick={() => {
                    setSelectedProductId(product.id);
                    setSelectedOfferId(null);
                    setOrderResult(null);
                  }}
                >
                  <strong>{product.name}</strong>
                  <span>{product.brand || product.category}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Ofertas</p>
              <h2>{selectedOffer ? selectedOffer.product.name : "Escolha um produto"}</h2>
            </div>
            <span className="panel-chip">{loadingOffers ? "Carregando" : `${offers.length} ofertas`}</span>
          </div>

          <div className="offer-list">
            {offers.map((offer) => {
              const isSelected = offer.id === selectedOfferId;
              return (
                <button
                  key={offer.id}
                  type="button"
                  className={`offer-card${isSelected ? " is-selected" : ""}`}
                  onClick={() => {
                    setSelectedOfferId(offer.id);
                    setOrderResult(null);
                  }}
                >
                  <div>
                    <strong>{offer.pharmacy.publicName}</strong>
                    <span>
                      {formatMoney(offer.priceCents)} • estoque {offer.availableQuantity}
                    </span>
                  </div>
                  <small>
                    {formatDistance(offer.pharmacy.deliveryRadiusMeters)} • {offer.pharmacy.averagePreparationMinutes} min
                  </small>
                </button>
              );
            })}
          </div>
        </div>

        {authLoaded && !isCustomer ? (
          <div className="notice notice--auth">
            <p>Entre para salvar endereço, escolher uma entrega e concluir o pedido.</p>
            <a href="/entrar">Entrar</a>
          </div>
        ) : null}
      </div>

      {isCustomer ? (
        <aside className="flow-sidebar">
          <div className="panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Endereços</p>
                <h2>Escolha um endereço para entrega</h2>
              </div>
              <span className="panel-chip">{loadingAddresses ? "Carregando" : `${addresses.length} salvos`}</span>
            </div>

            <div className="address-list">
              {addresses.map((address) => {
                const isSelected = address.id === selectedAddressId;
                return (
                  <button
                    key={address.id}
                    type="button"
                    className={`address-card${isSelected ? " is-selected" : ""}`}
                    onClick={() => setSelectedAddressId(address.id)}
                  >
                    <strong>{address.label || address.city}</strong>
                    <span>
                      {address.city} / {address.state}
                    </span>
                    <small>{address.hasCoordinates ? "GPS salvo" : "Sem coordenadas"}</small>
                  </button>
                );
              })}
            </div>

            <div className="address-form">
              <div className="form-row form-row--tight">
                <input
                  value={addressDraft.postalCode}
                  onChange={(event) =>
                    setAddressDraft((current) => ({
                      ...current,
                      postalCode: normalizeCep(event.target.value)
                    }))
                  }
                  placeholder="CEP"
                  autoComplete="postal-code"
                  inputMode="numeric"
                />
                <button type="button" onClick={lookupCep} disabled={resolvingCep}>
                  {resolvingCep ? "Buscando..." : "Buscar CEP"}
                </button>
              </div>
              <label>
                Nome do endereço
                <input
                  value={addressDraft.label}
                  onChange={(event) => setAddressDraft((current) => ({ ...current, label: event.target.value }))}
                  placeholder="Casa, trabalho, etc."
                  autoComplete="off"
                />
              </label>
              <input
                value={addressDraft.street}
                onChange={(event) => setAddressDraft((current) => ({ ...current, street: event.target.value }))}
                placeholder="Rua"
                autoComplete="street-address"
              />
              <div className="form-row">
                <input
                  value={addressDraft.number}
                  onChange={(event) => setAddressDraft((current) => ({ ...current, number: event.target.value }))}
                  placeholder="Número"
                  autoComplete="off"
                />
                <input
                  value={addressDraft.complement}
                  onChange={(event) => setAddressDraft((current) => ({ ...current, complement: event.target.value }))}
                  placeholder="Complemento"
                  autoComplete="off"
                />
              </div>
              <input
                value={addressDraft.district}
                onChange={(event) => setAddressDraft((current) => ({ ...current, district: event.target.value }))}
                placeholder="Bairro"
                autoComplete="address-level2"
              />
              <div className="form-row">
                <input
                  value={addressDraft.city}
                  onChange={(event) => setAddressDraft((current) => ({ ...current, city: event.target.value }))}
                  placeholder="Cidade"
                  autoComplete="address-level2"
                />
                <input
                  value={addressDraft.state}
                  onChange={(event) => setAddressDraft((current) => ({ ...current, state: event.target.value }))}
                  placeholder="Estado"
                  autoComplete="address-level1"
                />
              </div>
              <button type="button" onClick={captureGps}>
                Usar GPS para preencher
              </button>
              <button type="button" onClick={saveAddress} disabled={savingAddress}>
                {savingAddress ? "Salvando..." : "Salvar endereço"}
              </button>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Pedido</p>
                <h2>Resumo e confirmação</h2>
              </div>
              <span className="panel-chip">{quantity} unidade(s)</span>
            </div>

            <div className="order-summary">
              <div>
                <span>Produto</span>
                <strong>{selectedOffer ? selectedOffer.product.name : "-"}</strong>
              </div>
              <div>
                <span>Farmácia</span>
                <strong>{selectedOffer ? selectedOffer.pharmacy.publicName : "-"}</strong>
              </div>
              <div>
                <span>Endereço</span>
                <strong>{selectedAddress ? selectedAddress.label || selectedAddress.city : "-"}</strong>
              </div>
              <div>
                <span>ETA</span>
                <strong>{orderResult?.estimatedMinutes ? `${orderResult.estimatedMinutes} min` : "-"}</strong>
              </div>
              <div>
                <span>Distância</span>
                <strong>{formatDistance(orderResult?.distanceMeters ?? null)}</strong>
              </div>
            </div>

            <div className="quantity-row">
              <button type="button" onClick={() => setQuantity((current) => Math.max(1, current - 1))}>
                -
              </button>
              <input
                value={quantity}
                onChange={(event) => setQuantity(Math.max(1, Number(event.target.value) || 1))}
                inputMode="numeric"
              />
              <button type="button" onClick={() => setQuantity((current) => current + 1)}>
                +
              </button>
            </div>

            <button type="button" className="primary-action" onClick={submitOrder} disabled={!canCreateOrder || submittingOrder}>
              {submittingOrder ? "Criando pedido..." : "Criar pedido"}
            </button>

            {orderResult ? (
              <div className="order-result">
                <strong>Pedido criado</strong>
                <p>
                  {orderResult.status} • {formatMoney(orderResult.totalCents)}
                </p>
                <p>{orderResult.estimatedMinutes ? `${orderResult.estimatedMinutes} min estimados` : "Sem ETA"}</p>
                {orderResult.whatsappUrl ? (
                  <a href={orderResult.whatsappUrl} target="_blank" rel="noreferrer">
                    Abrir WhatsApp da farmácia
                  </a>
                ) : (
                  <span>WhatsApp da farmácia não configurado.</span>
                )}
              </div>
            ) : null}

            {statusMessage ? <p className="status-message">{statusMessage}</p> : null}
          </div>

          <div className="brand-ribbon">
            <img src="/brand-reference.jpeg" alt="Farmaa" />
            <div>
              <strong>{brand.name}</strong>
              <span>{brand.tagline}</span>
            </div>
          </div>
        </aside>
      ) : null}
    </section>
  );
}

