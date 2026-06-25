import "server-only";

import { type UserRole } from "@prisma/client";

export function assertRole(role: UserRole, allowed: UserRole | UserRole[]): void {
  const list = Array.isArray(allowed) ? allowed : [allowed];
  if (!list.includes(role)) {
    throw new Error("Forbidden");
  }
}

export function canAccessPharmacyArea(role: UserRole): boolean {
  return role === "PHARMACY" || role === "ADMIN";
}

export function canAccessAdminArea(role: UserRole): boolean {
  return role === "ADMIN";
}
