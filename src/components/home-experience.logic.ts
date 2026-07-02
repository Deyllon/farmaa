export function shouldRenderPharmacyHome(authLoaded: boolean, role: string | null | undefined): boolean {
  return authLoaded && role === "PHARMACY";
}

export function shouldRenderAdminHome(authLoaded: boolean, role: string | null | undefined): boolean {
  return authLoaded && role === "ADMIN";
}
