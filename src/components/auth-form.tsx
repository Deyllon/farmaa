"use client";

import { useMemo, useState, type FormEvent } from "react";

import { normalizeCep, normalizeDigits, validatePasswordStrength } from "@/lib/brazil";
import type { AuthFormMode, RegisterAddressState, RegisterFormState } from "./auth-form.types";

type Props = {
  mode: AuthFormMode;
};

const registerDefaults: RegisterFormState = {
  name: "",
  email: "",
  password: "",
  accountType: "customer",
  pharmacyName: ""
};

const addressDefaults: RegisterAddressState = {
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
};

type RegisterAddressPayload = {
  label?: string | null;
  postalCode?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  district?: string | null;
  city?: string | null;
  state?: string | null;
  latitude?: number | null;
  longitude?: number | null;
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

function submitPath(mode: AuthFormMode): string {
  return mode === "login" ? "/api/auth/login" : "/api/auth/register";
}

function hasAddressValue(address: RegisterAddressState): boolean {
  return Object.values(address).some((value) => value.trim() !== "");
}

function toRegisterAddressPayload(address: RegisterAddressState): RegisterAddressPayload | null {
  if (!hasAddressValue(address)) {
    return null;
  }

  return {
    label: address.label.trim() || null,
    postalCode: normalizeCep(address.postalCode) || null,
    street: address.street.trim() || null,
    number: address.number.trim() || null,
    complement: address.complement.trim() || null,
    district: address.district.trim() || null,
    city: address.city.trim() || null,
    state: address.state.trim() || null,
    latitude: address.latitude.trim() ? Number(address.latitude) : null,
    longitude: address.longitude.trim() ? Number(address.longitude) : null
  };
}

export function AuthForm({ mode }: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [registerForm, setRegisterForm] = useState(registerDefaults);
  const [registerPhoneDdd, setRegisterPhoneDdd] = useState("");
  const [registerPhoneNumber, setRegisterPhoneNumber] = useState("");
  const [registerAddress, setRegisterAddress] = useState(addressDefaults);
  const [resolvingCep, setResolvingCep] = useState(false);

  const title = useMemo(() => (mode === "login" ? "Entrar na conta" : "Criar conta"), [mode]);

  const fillAddressFromCep = async () => {
    const cep = normalizeCep(registerAddress.postalCode);
    if (cep.length !== 8) {
      setError("Informe um CEP com 8 dígitos.");
      return;
    }

    setResolvingCep(true);
    setError(null);

    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = (await response.json()) as ViaCepResponse;

      if (data.erro) {
        setError("CEP não encontrado.");
        return;
      }

      setRegisterAddress((current) => ({
        ...current,
        postalCode: normalizeCep(data.cep),
        street: data.logradouro || current.street,
        complement: data.complemento || current.complement,
        district: data.bairro || current.district,
        city: data.localidade || current.city,
        state: data.uf || current.state
      }));
    } catch {
      setError("Não foi possível consultar o CEP.");
    } finally {
      setResolvingCep(false);
    }
  };

  const fillAddressFromGps = async () => {
    if (!navigator.geolocation) {
      setError("GPS indisponível neste dispositivo.");
      return;
    }

    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        setRegisterAddress((current) => ({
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
            setRegisterAddress((current) => ({
              ...current,
              city: address.city || address.town || address.village || address.municipality || current.city,
              state: address.state || current.state,
              district: address.suburb || address.neighbourhood || address.quarter || current.district,
              street: address.road || current.street,
              postalCode: address.postcode ? normalizeCep(address.postcode) : current.postalCode
            }));
          }
        } catch {
          setError("Localização capturada, mas não foi possível preencher o endereço automaticamente.");
        }
      },
      () => {
        setError("Não foi possível acessar sua localização.");
      }
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (mode === "register") {
      const ddd = normalizeDigits(registerPhoneDdd);
      const phoneNumber = normalizeDigits(registerPhoneNumber);
      const passwordIssue = validatePasswordStrength(registerForm.password);

      if (!registerForm.name.trim()) {
        setError("Informe seu nome.");
        return;
      }

      if (!registerForm.email.trim()) {
        setError("Informe um email válido.");
        return;
      }

      if (ddd.length !== 2) {
        setError("Informe um DDD com 2 dígitos.");
        return;
      }

      if (phoneNumber.length < 8 || phoneNumber.length > 9) {
        setError("Informe um número de telefone válido com 8 ou 9 dígitos.");
        return;
      }

      if (passwordIssue) {
        setError(passwordIssue);
        return;
      }

      if (registerForm.accountType === "pharmacy" && !registerForm.pharmacyName.trim()) {
        setError("Informe o nome da farmácia.");
        return;
      }

      const addressPayload = toRegisterAddressPayload(registerAddress);
      if (addressPayload) {
        if (!addressPayload.postalCode) {
          setError("Informe o CEP do endereço.");
          return;
        }

        if (!addressPayload.street || !addressPayload.city || !addressPayload.state) {
          setError("Complete rua, cidade e estado do endereço.");
          return;
        }
      }

      setRegisterPhoneDdd(ddd);
      setRegisterPhoneNumber(phoneNumber);
    }

    setPending(true);
    setError(null);

    const body =
      mode === "login"
        ? {
            identifier: loginIdentifier,
            password: loginPassword
          }
        : {
            name: registerForm.name,
            email: registerForm.email,
            phone: `55${normalizeDigits(registerPhoneDdd)}${normalizeDigits(registerPhoneNumber)}`,
            phoneDdd: normalizeDigits(registerPhoneDdd),
            phoneNumber: normalizeDigits(registerPhoneNumber),
            password: registerForm.password,
            accountType: registerForm.accountType,
            pharmacyName: registerForm.pharmacyName,
            address: toRegisterAddressPayload(registerAddress)
          };

    try {
      const response = await fetch(submitPath(mode), {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      });

      const rawBody = await response.text();
      let payload: { error?: string } = {};

      if (rawBody) {
        try {
          payload = JSON.parse(rawBody) as { error?: string };
        } catch {
          payload = { error: rawBody };
        }
      }

      if (!response.ok) {
        throw new Error(payload.error || `Não foi possível concluir (${response.status})`);
      }

      window.location.replace("/");
      return;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível concluir");
    } finally {
      setPending(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div className="panel-head panel-head--compact">
        <div>
          <p className="eyebrow">{mode === "login" ? "Acesso" : "Cadastro"}</p>
          <h2>{title}</h2>
        </div>
      </div>

      <div className={`form-alert${error ? " is-visible" : ""}`} aria-live="polite" role="alert">
        <strong>Erro</strong>
        <span>{error || " "}</span>
      </div>

      {mode === "login" ? (
        <>
          <label>
            Email ou telefone
            <input
              value={loginIdentifier}
              onChange={(event) => setLoginIdentifier(event.target.value)}
              type="text"
              autoComplete="username"
              required
            />
          </label>
          <label>
            Senha
            <input
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
        </>
      ) : (
        <>
          <label>
            Nome
            <input
              value={registerForm.name}
              onChange={(event) => setRegisterForm((current) => ({ ...current, name: event.target.value }))}
              type="text"
              autoComplete="name"
              placeholder="Seu nome completo"
            />
          </label>
          <label>
            Email
            <input
              value={registerForm.email}
              onChange={(event) => setRegisterForm((current) => ({ ...current, email: event.target.value }))}
              type="email"
              autoComplete="email"
              placeholder="voce@exemplo.com"
              required
            />
          </label>
          <div className="phone-field">
            <span>Telefone</span>
            <div className="phone-row">
              <div className="country-prefix" aria-hidden="true">
                +55
              </div>
              <input
                value={registerPhoneDdd}
                onChange={(event) =>
                  setRegisterPhoneDdd(event.target.value.replace(/\D+/g, "").slice(0, 2))
                }
                type="tel"
                inputMode="numeric"
                autoComplete="tel-area-code"
                placeholder="DDD"
                maxLength={2}
                required
              />
              <input
                value={registerPhoneNumber}
                onChange={(event) =>
                  setRegisterPhoneNumber(event.target.value.replace(/\D+/g, "").slice(0, 9))
                }
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="Número"
                maxLength={9}
                required
              />
            </div>
          </div>
          <label>
            Senha
            <input
              value={registerForm.password}
              onChange={(event) => setRegisterForm((current) => ({ ...current, password: event.target.value }))}
              type="password"
              autoComplete="new-password"
              placeholder="Crie uma senha forte"
              required
            />
          </label>
          <div className="segmented-field">
            <span>Tipo de conta</span>
            <div className="segmented-control" role="group" aria-label="Tipo de conta">
              <button
                type="button"
                className={registerForm.accountType === "customer" ? "is-active" : ""}
                aria-pressed={registerForm.accountType === "customer"}
                onClick={() =>
                  setRegisterForm((current) => ({
                    ...current,
                    accountType: "customer",
                    pharmacyName: ""
                  }))
                }
              >
                Cliente
              </button>
              <button
                type="button"
                className={registerForm.accountType === "pharmacy" ? "is-active" : ""}
                aria-pressed={registerForm.accountType === "pharmacy"}
                onClick={() =>
                  setRegisterForm((current) => ({
                    ...current,
                    accountType: "pharmacy"
                  }))
                }
              >
                Farmácia
              </button>
            </div>
          </div>
          {registerForm.accountType === "pharmacy" ? (
            <label>
              Nome da farmácia
              <input
                value={registerForm.pharmacyName}
                onChange={(event) =>
                  setRegisterForm((current) => ({ ...current, pharmacyName: event.target.value }))
                }
                type="text"
                autoComplete="organization"
                placeholder="Nome exibido para o cliente"
                required
              />
            </label>
          ) : null}

          <div className="auth-subsection">
            <div className="panel-head panel-head--compact">
              <div>
                <p className="eyebrow">Endereço</p>
                <h2>Opcional, mas já pode ser preenchido agora</h2>
              </div>
            </div>

            <div className="form-row form-row--tight">
              <input
                value={registerAddress.postalCode}
                onChange={(event) =>
                  setRegisterAddress((current) => ({
                    ...current,
                    postalCode: normalizeCep(event.target.value)
                  }))
                }
                placeholder="CEP"
                autoComplete="postal-code"
                inputMode="numeric"
              />
              <button type="button" onClick={fillAddressFromCep} disabled={resolvingCep}>
                {resolvingCep ? "Buscando..." : "Buscar CEP"}
              </button>
            </div>

            <div className="form-row form-row--tight">
              <input
                value={registerAddress.label}
                onChange={(event) =>
                  setRegisterAddress((current) => ({ ...current, label: event.target.value }))
                }
                placeholder="Nome do endereço"
                autoComplete="off"
              />
              <button type="button" onClick={fillAddressFromGps}>
                Usar GPS
              </button>
            </div>

            <input
              value={registerAddress.street}
              onChange={(event) =>
                setRegisterAddress((current) => ({ ...current, street: event.target.value }))
              }
              placeholder="Rua"
              autoComplete="street-address"
            />
            <div className="form-row">
              <input
                value={registerAddress.number}
                onChange={(event) =>
                  setRegisterAddress((current) => ({ ...current, number: event.target.value }))
                }
                placeholder="Número"
                autoComplete="off"
              />
              <input
                value={registerAddress.complement}
                onChange={(event) =>
                  setRegisterAddress((current) => ({ ...current, complement: event.target.value }))
                }
                placeholder="Complemento"
                autoComplete="off"
              />
            </div>
            <input
              value={registerAddress.district}
              onChange={(event) =>
                setRegisterAddress((current) => ({ ...current, district: event.target.value }))
              }
              placeholder="Bairro"
              autoComplete="address-level2"
            />
            <div className="form-row">
              <input
                value={registerAddress.city}
                onChange={(event) =>
                  setRegisterAddress((current) => ({ ...current, city: event.target.value }))
                }
                placeholder="Cidade"
                autoComplete="address-level2"
              />
              <input
                value={registerAddress.state}
                onChange={(event) =>
                  setRegisterAddress((current) => ({ ...current, state: event.target.value }))
                }
                placeholder="Estado"
                autoComplete="address-level1"
              />
            </div>
          </div>
        </>
      )}

      <button type="submit" disabled={pending}>
        {pending ? "Enviando..." : mode === "login" ? "Entrar" : "Criar conta"}
      </button>
    </form>
  );
}

