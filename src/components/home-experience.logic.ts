export function shouldRenderPharmacyHome(authLoaded: boolean, role: string | null | undefined): boolean {
  return authLoaded && role === "PHARMACY";
}
