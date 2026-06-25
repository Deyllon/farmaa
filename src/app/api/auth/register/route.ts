import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";

import {
  isValidBrazilianDdd,
  isValidBrazilianPhoneDigits,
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
    return "Já existe uma conta com este email.";
  }

  if (target.includes("phone_blind_index") || target.includes("phoneBlindIndex")) {
    return "Este telefone já está em uso.";
  }

  if (target.includes("slug")) {
    return "Já existe uma farmácia com este nome.";
  }

  return "Já existe um cadastro com esses dados.";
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
    const formattedPhone = phone || (phoneDdd && phoneNumber ? `55${phoneDdd}${phoneNumber}` : "");

    if (!email) {
      return Response.json({ error: "Informe um email válido." }, { status: 400 });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: "Informe um email válido." }, { status: 400 });
    }

    if (!password) {
      return Response.json({ error: "Informe uma senha." }, { status: 400 });
    }

    const passwordIssue = validatePasswordStrength(password);
    if (passwordIssue) {
      return Response.json({ error: passwordIssue }, { status: 400 });
    }

    if (accountType !== "customer" && accountType !== "pharmacy") {
      return Response.json({ error: "Selecione o tipo de conta." }, { status: 400 });
    }

    if (!formattedPhone) {
      return Response.json({ error: "Informe o DDD e o número de telefone." }, { status: 400 });
    }

    if (!isValidBrazilianPhoneDigits(formattedPhone)) {
      return Response.json({ error: "Telefone brasileiro inválido. Use DDD com 2 dígitos e número com 8 ou 9 dígitos." }, { status: 400 });
    }

    if (!isValidBrazilianDdd(phoneDdd || formattedPhone.slice(2, 4))) {
      return Response.json({ error: "DDD inválido." }, { status: 400 });
    }

    if (accountType === "pharmacy" && !body.pharmacyName?.trim()) {
      return Response.json({ error: "Informe o nome da farmácia." }, { status: 400 });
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

    if (addressHasAnyValue) {
      const postalCode = normalizeCep(address?.postalCode || "");
      const street = address?.street?.trim() || "";
      const city = address?.city?.trim() || "";
      const state = address?.state?.trim() || "";

      if (postalCode.length !== 8) {
        return Response.json({ error: "Informe um CEP válido." }, { status: 400 });
      }

      if (!street || !city || !state) {
        return Response.json({ error: "Complete rua, cidade e estado do endereço." }, { status: 400 });
      }
    }

    const { user, tokens } = await registerAccount(
      {
        name,
        email,
        phone: formattedPhone,
        password,
        accountType,
        pharmacyName: body.pharmacyName?.trim() || undefined,
        address: addressHasAnyValue
          ? {
              label: address?.label || undefined,
              postalCode: normalizeCep(address?.postalCode || ""),
              street: address?.street || undefined,
              number: address?.number || undefined,
              complement: address?.complement || undefined,
              district: address?.district || undefined,
              city: address?.city || undefined,
              state: address?.state || undefined,
              latitude: address?.latitude ?? null,
              longitude: address?.longitude ?? null
            }
          : null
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
    return Response.json({ error: message || "Não foi possível concluir" }, { status: 400 });
  }
}
