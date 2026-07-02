"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { pickPreferredAddressId, selectedAddressStorageKey } from "@/lib/address-selection";
import { formatAddressLine as sharedFormatAddressLine } from "@/lib/address-format";
import { normalizeCep } from "@/lib/brazil";
import { readJsonResponse, readResponseErrorMessage } from "@/lib/http";
import type { UserAddressDto } from "@/shared/api.types";

type AddressDraft = {
  label: string;
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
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

const emptyDraft = (): AddressDraft => ({
  label: "",
  postalCode: "",
  street: "",
  number: "",
  complement: "",
  district: "",
  city: "",
  state: ""
});

function formatAddressLine(address: UserAddressDto): string {
  return sharedFormatAddressLine(address);
}

type Props = {
  returnTo?: string;
};

export function CustomerAddressManager({ returnTo = "/pedido" }: Props) {
  const router = useRouter();
  const [addresses, setAddresses] = useState<UserAddressDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [addressDraft, setAddressDraft] = useState<AddressDraft>(emptyDraft);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);
  const [resolvingCep, setResolvingCep] = useState(false);

  useEffect(() => {
    const loadAddresses = async () => {
      const response = await fetch("/api/addresses/me", { cache: "no-store" });
      if (response.status === 401 || response.status === 403) {
        router.replace("/entrar");
        return;
      }

      const payload = (await readJsonResponse<{ addresses: UserAddressDto[] }>(response)) ?? { addresses: [] };
      const persistedId = window.localStorage.getItem(selectedAddressStorageKey);

      setAddresses(payload.addresses);
      setSelectedAddressId(pickPreferredAddressId(payload.addresses, persistedId));
      setLoadingAddresses(false);
    };

    void loadAddresses();
  }, []);

  const lookupCep = async () => {
    const cep = normalizeCep(addressDraft.postalCode);
    if (cep.length !== 8) {
      setStatusMessage("Informe um CEP com 8 digitos.");
      return;
    }

    setResolvingCep(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = (await response.json()) as ViaCepResponse;

      if (data.erro) {
        setStatusMessage("CEP nao encontrado.");
        return;
      }

      setAddressDraft((current) => ({
        ...current,
        postalCode: normalizeCep(data.cep),
        street: data.logradouro || current.street,
        complement: data.complemento || current.complement,
        district: data.bairro || current.district,
        city: data.localidade || current.city,
        state: data.uf || current.state
      }));
    } catch {
      setStatusMessage("Nao foi possivel consultar o CEP.");
    } finally {
      setResolvingCep(false);
    }
  };

  const saveAddress = async () => {
    if (!addressDraft.street.trim() || !addressDraft.city.trim() || !addressDraft.state.trim()) {
      setStatusMessage("Complete rua, cidade e estado.");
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
          postalCode: addressDraft.postalCode || null
        })
      });

      if (!response.ok) {
        throw new Error(await readResponseErrorMessage(response, "Nao foi possivel salvar o endereco"));
      }

      const payload = (await readJsonResponse<{ address: UserAddressDto }>(response)) ?? null;
      if (!payload?.address) {
        throw new Error("Nao foi possivel salvar o endereco");
      }

      window.localStorage.setItem(selectedAddressStorageKey, payload.address.id);
      router.replace(returnTo);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Nao foi possivel salvar o endereco");
    } finally {
      setSavingAddress(false);
    }
  };

  const deleteAddress = async (addressId: string) => {
    const response = await fetch(`/api/addresses/me/${addressId}`, { method: "DELETE" });
    if (!response.ok) {
      setStatusMessage(await readResponseErrorMessage(response, "Nao foi possivel excluir o endereco"));
      return;
    }

    setAddresses((current) => current.filter((address) => address.id !== addressId));
    if (selectedAddressId === addressId) {
      window.localStorage.removeItem(selectedAddressStorageKey);
      setSelectedAddressId(null);
    }
  };

  const useAddress = (addressId: string) => {
    window.localStorage.setItem(selectedAddressStorageKey, addressId);
    router.replace(returnTo);
  };

  return (
    <section className="address-manager">
      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Enderecos salvos</p>
            <h2>Escolha o endereco do pedido</h2>
          </div>
          <span className="panel-chip">{loadingAddresses ? "Carregando" : `${addresses.length} salvos`}</span>
        </div>

        <div className="address-list address-list--manager">
          {addresses.map((address) => (
            <div
              key={address.id}
              className={`address-card address-card--manager${address.id === selectedAddressId ? " is-selected" : ""}`}
            >
              <strong>{address.city} / {address.state}</strong>
              <span>{address.label || "Endereco sem nome"}</span>
              <small>{formatAddressLine(address)}</small>
              <div className="address-card__actions">
                <button type="button" className="topbar-button" onClick={() => useAddress(address.id)}>
                  Usar este endereco
                </button>
                <button type="button" className="topbar-button" onClick={() => deleteAddress(address.id)}>
                  Excluir
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Novo endereco</p>
            <h2>Adicionar outro endereco</h2>
          </div>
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

          <input
            value={addressDraft.label}
            onChange={(event) => setAddressDraft((current) => ({ ...current, label: event.target.value }))}
            placeholder="Nome do endereco"
            autoComplete="off"
          />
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
              placeholder="Numero"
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
          <button type="button" className="primary-action" onClick={saveAddress} disabled={savingAddress}>
            {savingAddress ? "Salvando..." : "Salvar endereco"}
          </button>
        </div>

        {statusMessage ? <p className="status-message">{statusMessage}</p> : null}
      </section>
    </section>
  );
}
