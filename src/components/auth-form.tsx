"use client";

import { useEffect, useMemo, useState, type FormEvent, type MouseEvent } from "react";
import { useRouter } from "next/navigation";

import {
  formatCnpjInput,
  isValidCnpj,
  normalizeCep,
  normalizeDigits,
  validatePasswordStrength
} from "@/lib/brazil";
import type { AuthFormMode, RegisterAddressState, RegisterFormState } from "./auth-form.types";

type Props = {
  mode: AuthFormMode;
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

type RegisterStepKey = "account" | "security" | "address";

const ALERT_DURATION_MS = 3000;
const MOBILE_BREAKPOINT = "(max-width: 760px)";

const registerDefaults: RegisterFormState = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
  accountType: "customer",
  pharmacyName: "",
  pharmacyCnpj: "",
  pharmacyWhatsappDdd: "",
  pharmacyWhatsappNumber: ""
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

function submitPath(mode: AuthFormMode): string {
  return mode === "login" ? "/api/auth/login" : "/api/auth/register";
}

function hasAddressValue(address: RegisterAddressState): boolean {
  return Object.values(address).some((value) => value.trim() !== "");
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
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

function validateRequiredAddress(address: RegisterAddressPayload | null, accountType: RegisterFormState["accountType"]): string | null {
  if (!address) {
    return accountType === "pharmacy" ? "Informe o endereco da farmacia." : "Informe o seu endereco.";
  }

  if (!address.postalCode) {
    return "Informe o CEP do endereco.";
  }

  if (!address.street || !address.city || !address.state) {
    return "Complete rua, cidade e estado do endereco.";
  }

  return null;
}

function registerSteps(accountType: RegisterFormState["accountType"]): Array<{ key: RegisterStepKey; title: string }> {
  if (accountType === "pharmacy") {
    return [
      { key: "account", title: "Conta da farmacia" },
      { key: "security", title: "Contato e acesso" },
      { key: "address", title: "Endereco" }
    ];
  }

  return [
    { key: "account", title: "Dados da conta" },
    { key: "security", title: "Senha" },
    { key: "address", title: "Endereco" }
  ];
}

export function AuthForm({ mode }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorVersion, setErrorVersion] = useState(0);
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [registerForm, setRegisterForm] = useState(registerDefaults);
  const [registerPhoneDdd, setRegisterPhoneDdd] = useState("");
  const [registerPhoneNumber, setRegisterPhoneNumber] = useState("");
  const [registerAddress, setRegisterAddress] = useState(addressDefaults);
  const [resolvingCep, setResolvingCep] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileStepIndex, setMobileStepIndex] = useState(0);

  const title = useMemo(() => (mode === "login" ? "Entrar na conta" : "Criar conta"), [mode]);
  const steps = useMemo(() => registerSteps(registerForm.accountType), [registerForm.accountType]);
  const currentStep = steps[Math.min(mobileStepIndex, steps.length - 1)] ?? steps[0];
  const isFinalMobileStep = mobileStepIndex >= steps.length - 1;

  const showError = (message: string) => {
    setError(message);
    setErrorVersion((current) => current + 1);
  };

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const mediaQuery = window.matchMedia(MOBILE_BREAKPOINT);
    const update = () => setIsMobile(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);

    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!error) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setError(null);
    }, ALERT_DURATION_MS);

    return () => window.clearTimeout(timeout);
  }, [error, errorVersion]);

  useEffect(() => {
    setMobileStepIndex(0);
  }, [registerForm.accountType]);

  const fillAddressFromCep = async () => {
    const cep = normalizeCep(registerAddress.postalCode);
    if (cep.length !== 8) {
      showError("Informe um CEP com 8 digitos.");
      return;
    }

    setResolvingCep(true);
    setError(null);

    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = (await response.json()) as ViaCepResponse;

      if (data.erro) {
        showError("CEP nao encontrado.");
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
      showError("Nao foi possivel consultar o CEP.");
    } finally {
      setResolvingCep(false);
    }
  };

  const validateRegisterStep = (step: RegisterStepKey): string | null => {
    const passwordIssue = validatePasswordStrength(registerForm.password);
    const addressPayload = toRegisterAddressPayload(registerAddress);

    if (step === "account") {
      if (registerForm.accountType === "pharmacy") {
        if (!registerForm.pharmacyName.trim()) {
          return "Informe o nome da farmacia.";
        }

        if (!registerForm.email.trim() || !isValidEmail(registerForm.email)) {
          return "Informe um email valido.";
        }

        return null;
      }

      if (!registerForm.name.trim()) {
        return "Informe seu nome.";
      }

      if (!registerForm.email.trim() || !isValidEmail(registerForm.email)) {
        return "Informe um email valido.";
      }

      if (normalizeDigits(registerPhoneDdd).length !== 2) {
        return "Informe um DDD com 2 digitos.";
      }

      if (normalizeDigits(registerPhoneNumber).length < 8 || normalizeDigits(registerPhoneNumber).length > 9) {
        return "Informe um numero de telefone valido com 8 ou 9 digitos.";
      }

      return null;
    }

    if (step === "security") {
      if (passwordIssue) {
        return passwordIssue;
      }

      if (!registerForm.confirmPassword.trim()) {
        return "Confirme a senha.";
      }

      if (registerForm.password !== registerForm.confirmPassword) {
        return "As senhas nao coincidem.";
      }

      if (registerForm.accountType === "pharmacy" && !isValidCnpj(registerForm.pharmacyCnpj)) {
        return "Informe um CNPJ valido.";
      }

      if (registerForm.accountType === "pharmacy" && normalizeDigits(registerForm.pharmacyWhatsappDdd).length !== 2) {
        return "Informe o DDD do WhatsApp da farmacia.";
      }

      if (
        registerForm.accountType === "pharmacy" &&
        (normalizeDigits(registerForm.pharmacyWhatsappNumber).length < 8 ||
          normalizeDigits(registerForm.pharmacyWhatsappNumber).length > 9)
      ) {
        return "Informe o numero de WhatsApp da farmacia com 8 ou 9 digitos.";
      }

      return null;
    }

    return validateRequiredAddress(addressPayload, registerForm.accountType);
  };

  const validateRegisterForm = (): string | null => {
    for (const step of steps) {
      const issue = validateRegisterStep(step.key);
      if (issue) {
        return issue;
      }
    }

    return null;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (mode === "register") {
      const issue = validateRegisterForm();
      if (issue) {
        showError(issue);
        return;
      }
    }

    setPending(true);
    setError(null);

    const customerPhone = `55${normalizeDigits(registerPhoneDdd)}${normalizeDigits(registerPhoneNumber)}`;
    const pharmacyWhatsapp = `55${normalizeDigits(registerForm.pharmacyWhatsappDdd)}${normalizeDigits(registerForm.pharmacyWhatsappNumber)}`;

    const body =
      mode === "login"
        ? {
            identifier: loginIdentifier,
            password: loginPassword
          }
        : {
            name: registerForm.accountType === "customer" ? registerForm.name : undefined,
            email: registerForm.email,
            phone: registerForm.accountType === "customer" ? customerPhone : pharmacyWhatsapp,
            phoneDdd:
              registerForm.accountType === "customer"
                ? normalizeDigits(registerPhoneDdd)
                : normalizeDigits(registerForm.pharmacyWhatsappDdd),
            phoneNumber:
              registerForm.accountType === "customer"
                ? normalizeDigits(registerPhoneNumber)
                : normalizeDigits(registerForm.pharmacyWhatsappNumber),
            password: registerForm.password,
            accountType: registerForm.accountType,
            pharmacyName: registerForm.accountType === "pharmacy" ? registerForm.pharmacyName : undefined,
            pharmacyCnpj: registerForm.accountType === "pharmacy" ? registerForm.pharmacyCnpj : undefined,
            pharmacyWhatsapp: registerForm.accountType === "pharmacy" ? pharmacyWhatsapp : undefined,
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
        throw new Error(payload.error || `Nao foi possivel concluir (${response.status})`);
      }

      router.replace("/");
      router.refresh();
      return;
    } catch (submitError) {
      showError(submitError instanceof Error ? submitError.message : "Nao foi possivel concluir");
    } finally {
      setPending(false);
    }
  };

  const advanceMobileStep = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();

    const issue = validateRegisterStep(currentStep.key);
    if (issue) {
      showError(issue);
      return;
    }

    setMobileStepIndex((current) => Math.min(current + 1, steps.length - 1));
  };

  const isRegisterFieldVisible = (step: RegisterStepKey) => !isMobile || currentStep.key === step;

  return (
    <form className={`auth-form auth-form--${mode}`} onSubmit={handleSubmit} noValidate>
      <div className="panel-head panel-head--compact auth-form__full">
        <div>
          <p className="eyebrow">{mode === "login" ? "Acesso" : "Cadastro"}</p>
          <h2>{title}</h2>
        </div>
      </div>

      {mode === "register" && isMobile ? (
        <div className="auth-stepper auth-form__full" aria-label="Etapas do cadastro">
          <span>
            Etapa {mobileStepIndex + 1} de {steps.length}
          </span>
          <strong>{currentStep.title}</strong>
        </div>
      ) : null}

      {error ? (
        <div key={errorVersion} className="form-alert is-visible auth-form__full" aria-live="polite" role="alert">
          <div className="form-alert__progress" style={{ animationDuration: `${ALERT_DURATION_MS}ms` }} />
          <strong>Erro</strong>
          <span>{error}</span>
        </div>
      ) : null}

      {mode === "login" ? (
        <>
          <label className="auth-form__full">
            Email ou telefone
            <input
              value={loginIdentifier}
              onChange={(event) => setLoginIdentifier(event.target.value)}
              type="text"
              autoComplete="username"
              required
            />
          </label>
          <label className="auth-form__full">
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
          {isRegisterFieldVisible("account") ? (
            <>
              <div className="segmented-field auth-form__full">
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
                        pharmacyName: "",
                        pharmacyCnpj: "",
                        pharmacyWhatsappDdd: "",
                        pharmacyWhatsappNumber: ""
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
                        accountType: "pharmacy",
                        name: "",
                      }))
                    }
                  >
                    Farmacia
                  </button>
                </div>
              </div>

              {registerForm.accountType === "pharmacy" ? (
                <>
                  <label>
                    Nome da farmacia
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
                  <label>
                    Email
                    <input
                      value={registerForm.email}
                      onChange={(event) => setRegisterForm((current) => ({ ...current, email: event.target.value }))}
                      type="email"
                      autoComplete="email"
                      placeholder="farmacia@exemplo.com"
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
                  <div className="phone-field auth-form__full">
                    <span>Telefone</span>
                    <div className="phone-row">
                      <div className="country-prefix" aria-hidden="true">
                        +55
                      </div>
                      <input
                        value={registerPhoneDdd}
                        onChange={(event) => setRegisterPhoneDdd(event.target.value.replace(/\D+/g, "").slice(0, 2))}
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
                        placeholder="Numero"
                        maxLength={9}
                        required
                      />
                    </div>
                  </div>
                </>
              )}
            </>
          ) : null}

          {isRegisterFieldVisible("security") ? (
            <>
              {registerForm.accountType === "pharmacy" ? (
                <>
                  <label>
                    CNPJ
                    <input
                      value={registerForm.pharmacyCnpj}
                      onChange={(event) =>
                        setRegisterForm((current) => ({ ...current, pharmacyCnpj: formatCnpjInput(event.target.value) }))
                      }
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="00.000.000/0000-00"
                      maxLength={18}
                      required
                    />
                  </label>
                  <div className="phone-field">
                    <span>WhatsApp da farmacia</span>
                    <div className="phone-row">
                      <div className="country-prefix" aria-hidden="true">
                        +55
                      </div>
                      <input
                        value={registerForm.pharmacyWhatsappDdd}
                        onChange={(event) =>
                          setRegisterForm((current) => ({
                            ...current,
                            pharmacyWhatsappDdd: event.target.value.replace(/\D+/g, "").slice(0, 2)
                          }))
                        }
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-area-code"
                        placeholder="DDD"
                        maxLength={2}
                        required
                      />
                      <input
                        value={registerForm.pharmacyWhatsappNumber}
                        onChange={(event) =>
                          setRegisterForm((current) => ({
                            ...current,
                            pharmacyWhatsappNumber: event.target.value.replace(/\D+/g, "").slice(0, 9)
                          }))
                        }
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        placeholder="Numero"
                        maxLength={9}
                        required
                      />
                    </div>
                  </div>
                </>
              ) : null}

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
              <label>
                Confirmar senha
                <input
                  value={registerForm.confirmPassword}
                  onChange={(event) =>
                    setRegisterForm((current) => ({ ...current, confirmPassword: event.target.value }))
                  }
                  type="password"
                  autoComplete="new-password"
                  placeholder="Repita a senha"
                  required
                />
              </label>
            </>
          ) : null}

          {isRegisterFieldVisible("address") ? (
            <div className="auth-subsection auth-form__full">
              <div className="panel-head panel-head--compact">
                <div>
                  <p className="eyebrow">Endereco</p>
                  <h2>{registerForm.accountType === "pharmacy" ? "Onde a farmacia atende" : "Onde voce recebe o pedido"}</h2>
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

              <div className="auth-form__section-grid">
                <input
                  value={registerAddress.label}
                  onChange={(event) => setRegisterAddress((current) => ({ ...current, label: event.target.value }))}
                  placeholder="Nome do endereco"
                  autoComplete="off"
                />
                <input
                  value={registerAddress.street}
                  onChange={(event) => setRegisterAddress((current) => ({ ...current, street: event.target.value }))}
                  placeholder="Rua"
                  autoComplete="street-address"
                />
                <input
                  value={registerAddress.number}
                  onChange={(event) => setRegisterAddress((current) => ({ ...current, number: event.target.value }))}
                  placeholder="Numero"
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
                <input
                  value={registerAddress.district}
                  onChange={(event) => setRegisterAddress((current) => ({ ...current, district: event.target.value }))}
                  placeholder="Bairro"
                  autoComplete="address-level2"
                />
                <input
                  value={registerAddress.city}
                  onChange={(event) => setRegisterAddress((current) => ({ ...current, city: event.target.value }))}
                  placeholder="Cidade"
                  autoComplete="address-level2"
                />
                <input
                  value={registerAddress.state}
                  onChange={(event) => setRegisterAddress((current) => ({ ...current, state: event.target.value }))}
                  placeholder="Estado"
                  autoComplete="address-level1"
                />
              </div>
            </div>
          ) : null}
        </>
      )}

      {mode === "register" && isMobile ? (
        <div className="auth-step-actions auth-form__full">
          {mobileStepIndex > 0 ? (
            <button
              type="button"
              className="auth-form__secondary-button"
              onClick={() => setMobileStepIndex((current) => Math.max(current - 1, 0))}
            >
              Voltar
            </button>
          ) : (
            <span />
          )}
          {isFinalMobileStep ? (
            <button key="register-submit" type="submit" disabled={pending}>
              {pending ? "Enviando..." : "Criar conta"}
            </button>
          ) : (
            <button key={`register-next-${currentStep.key}`} type="button" onClick={advanceMobileStep}>
              Continuar
            </button>
          )}
        </div>
      ) : (
        <button type="submit" disabled={pending} className="auth-form__full">
          {pending ? "Enviando..." : mode === "login" ? "Entrar" : "Criar conta"}
        </button>
      )}
    </form>
  );
}
