import "server-only";

import { UserRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { toDbBytes } from "@/lib/server/bytes";
import { hashPassword, passwordPolicy } from "@/lib/server/password";
import { encryptEmail, encryptPhone } from "@/lib/server/pii";
import {
  isValidBrazilianDdd,
  isValidBrazilianPhoneDigits,
  validatePasswordStrength
} from "@/lib/brazil";
import { encryptText, normalizeBrazilianPhone, normalizeEmail } from "./crypto";

import type { BootstrapAdminInput, BootstrapAdminResult } from "./admin.types";

function assertBootstrapPassword(password: string): void {
  if (!passwordPolicy(password)) {
    throw new Error("A senha ultrapassa o tamanho permitido.");
  }

  const issue = validatePasswordStrength(password);
  if (issue) {
    throw new Error(issue);
  }
}

export async function bootstrapAdminAccount(input: BootstrapAdminInput): Promise<BootstrapAdminResult> {
  const email = normalizeEmail(input.email);
  const emailData = encryptEmail(email);

  const existingUser = await prisma.user.findUnique({
    where: { emailBlindIndex: emailData.blindIndex },
    select: {
      id: true,
      role: true,
      createdAt: true
    }
  });

  if (existingUser) {
    const updatedUser = await prisma.user.update({
      where: { id: existingUser.id },
      data: { role: UserRole.ADMIN },
      select: {
        id: true,
        role: true,
        createdAt: true
      }
    });

    await prisma.refreshToken.updateMany({
      where: { userId: existingUser.id, revokedAt: null },
      data: { revokedAt: new Date() }
    });

    return {
      mode: "promoted",
      user: updatedUser
    };
  }

  const name = input.name?.trim();
  const phone = input.phone?.trim();
  const password = input.password ?? "";

  if (!name) {
    throw new Error("Informe o nome do admin.");
  }

  if (!phone) {
    throw new Error("Informe o telefone do admin.");
  }

  assertBootstrapPassword(password);

  const normalizedPhone = normalizeBrazilianPhone(phone);
  if (!isValidBrazilianPhoneDigits(normalizedPhone)) {
    throw new Error("Telefone brasileiro inválido.");
  }

  if (!isValidBrazilianDdd(normalizedPhone.slice(2, 4))) {
    throw new Error("DDD inválido.");
  }

  const phoneData = encryptPhone(normalizedPhone);

  const createdUser = await prisma.user.create({
    data: {
      role: UserRole.ADMIN,
      emailCiphertext: toDbBytes(emailData.ciphertext),
      emailBlindIndex: emailData.blindIndex,
      phoneCiphertext: toDbBytes(phoneData.ciphertext),
      phoneBlindIndex: phoneData.blindIndex,
      nameCiphertext: toDbBytes(encryptText(name)),
      passwordHash: hashPassword(password)
    },
    select: {
      id: true,
      role: true,
      createdAt: true
    }
  });

  return {
    mode: "created",
    user: createdUser
  };
}
