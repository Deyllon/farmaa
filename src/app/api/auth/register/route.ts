import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";

import {
  isValidBrazilianDdd,
  isValidBrazilianPhoneDigits,
  isValidCnpj,
  normalizeCep,
  normalizeDigits,
  validatePasswordStrength
} from "@/lib/brazil";
import { buildAuthResponse, registerAccount, assertSameOrigin } from "@/lib/server/auth";
import type { AuthUserDto } from "@/shared/api.types";

export const runtime = "nodejs";

function uniqueRegisterErrorMessage(error: unknown): string | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return null;
  }

  const target = Array.isArray(error.meta?.target) ? error.meta.target.map(String) : [];
  if (target.includes("email_blind_index") || target.includes("emailBlindIndex")) {
    return "Ja existe uma conta com este email.";
  }

  if (target.includes("phone_blind_index") || target.includes("phoneBlindIndex")) {
    return "Este telefone ja esta em uso.";
  }

  if (target.includes("slug")) {
    return "Ja existe uma farmacia com este nome.";
  }

  return "Ja existe um cadastro com esses dados.";
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const body = (await request.json()) as {
      name?: string;
      email?: string;
      phone?: string;
      phoneDdd?: string;
      phoneNumber?: string;
      password?: string;
      accountType?: "customer" | "pharmacy";
      pharmacyName?: string;
      pharmacyCnpj?: string;
      pharmacyWhatsapp?: string;
      address?: {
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
      } | null;
    };

    const name = body.name?.trim() || undefined;
    const email = body.email?.trim() || "";
    const password = body.password || "";
    const accountType = body.accountType;
    const phone = body.phone?.trim() || "";
    const phoneDdd = normalizeDigits(body.phoneDdd || "");
    const phoneNumber = normalizeDigits(body.phoneNumber || "");
    const pharmacyWhatsappDigits = normalizeDigits(body.pharmacyWhatsapp || "");
    const formattedPhone =
      phone ||
      (phoneDdd && phoneNumber ? `55${phoneDdd}${phoneNumber}` : "") ||
      (accountType === "pharmacy" ? pharmacyWhatsappDigits : "");

    if (accountType !== "customer" && accountType !== "pharmacy") {
      return Response.json({ error: "Selecione o tipo de conta." }, { status: 400 });
    }

    if (accountType === "customer" && !name) {
      return Response.json({ error: "Informe seu nome." }, { status: 400 });
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: "Informe um email valido." }, { status: 400 });
    }

    if (!password) {
      return Response.json({ error: "Informe uma senha." }, { status: 400 });
    }

    const passwordIssue = validatePasswordStrength(password);
    if (passwordIssue) {
      return Response.json({ error: passwordIssue }, { status: 400 });
    }

    if (!formattedPhone) {
      return Response.json({ error: "Informe o DDD e o numero de telefone." }, { status: 400 });
    }

    if (!isValidBrazilianPhoneDigits(formattedPhone)) {
      return Response.json(
        { error: "Telefone brasileiro invalido. Use DDD com 2 digitos e numero com 8 ou 9 digitos." },
        { status: 400 }
      );
    }

    if (!isValidBrazilianDdd(phoneDdd || formattedPhone.slice(2, 4))) {
      return Response.json({ error: "DDD invalido." }, { status: 400 });
    }

    if (accountType === "customer" && (!phoneDdd || !phoneNumber)) {
      return Response.json({ error: "Informe o DDD e o numero de telefone." }, { status: 400 });
    }

    if (accountType === "pharmacy" && !body.pharmacyName?.trim()) {
      return Response.json({ error: "Informe o nome da farmacia." }, { status: 400 });
    }

    if (accountType === "pharmacy" && !body.pharmacyCnpj?.trim()) {
      return Response.json({ error: "Informe o CNPJ da farmacia." }, { status: 400 });
    }

    if (accountType === "pharmacy" && !isValidCnpj(body.pharmacyCnpj || "")) {
      return Response.json({ error: "Informe um CNPJ valido." }, { status: 400 });
    }

    if (accountType === "pharmacy" && !body.pharmacyWhatsapp?.trim()) {
      return Response.json({ error: "Informe o WhatsApp da farmacia." }, { status: 400 });
    }

    if (accountType === "pharmacy" && !isValidBrazilianPhoneDigits(pharmacyWhatsappDigits)) {
      return Response.json({ error: "Informe um WhatsApp brasileiro valido para a farmacia." }, { status: 400 });
    }

    const address = body.address;
    const addressHasAnyValue = Boolean(
      address &&
        [
          address.label,
          address.postalCode,
          address.street,
          address.number,
          address.complement,
          address.district,
          address.city,
          address.state
        ].some((value) => typeof value === "string" && value.trim().length > 0)
    );

    if (!addressHasAnyValue) {
      return Response.json(
        { error: accountType === "pharmacy" ? "Informe o endereco da farmacia." : "Informe o seu endereco." },
        { status: 400 }
      );
    }

    const postalCode = normalizeCep(address?.postalCode || "");
    const street = address?.street?.trim() || "";
    const city = address?.city?.trim() || "";
    const state = address?.state?.trim() || "";

    if (postalCode.length !== 8) {
      return Response.json({ error: "Informe um CEP valido." }, { status: 400 });
    }

    if (!street || !city || !state) {
      return Response.json({ error: "Complete rua, cidade e estado do endereco." }, { status: 400 });
    }

    const { user, tokens } = await registerAccount(
      {
        name,
        email,
        phone: formattedPhone,
        password,
        accountType,
        pharmacyName: body.pharmacyName?.trim() || undefined,
        pharmacyCnpj: body.pharmacyCnpj?.trim() || undefined,
        pharmacyWhatsapp: body.pharmacyWhatsapp?.trim() || undefined,
        address: {
          label: address?.label || undefined,
          postalCode,
          street: address?.street || undefined,
          number: address?.number || undefined,
          complement: address?.complement || undefined,
          district: address?.district || undefined,
          city: address?.city || undefined,
          state: address?.state || undefined,
          latitude: address?.latitude ?? null,
          longitude: address?.longitude ?? null
        }
      },
      request
    );

    return buildAuthResponse(
      {
        user: {
          id: user.id,
          role: user.role,
          createdAt: user.createdAt.toISOString()
        } satisfies AuthUserDto
      },
      tokens
    );
  } catch (error) {
    const message = uniqueRegisterErrorMessage(error);
    return Response.json({ error: message || "Nao foi possivel concluir" }, { status: 400 });
  }
}
