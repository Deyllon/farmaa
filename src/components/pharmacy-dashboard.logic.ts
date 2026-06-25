import type { PublicProductDto } from "@/shared/api.types";
import { normalizeDigits } from "@/lib/brazil";

export function formatMoneyInputFromDigits(value: string): string {
  const digits = normalizeDigits(value);
  if (!digits) {
    return "";
  }

  const cents = Number.parseInt(digits, 10);
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(cents / 100);
}

export function sanitizeStockQuantityInput(value: string): string {
  return normalizeDigits(value).slice(0, 6);
}

export function filterDrawerProducts(
  products: PublicProductDto[],
  query: string,
  limit = 5
): PublicProductDto[] {
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? products.filter((product) => {
        const haystack = [product.name, product.brand, product.slug, product.category]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      })
    : products;

  return filtered.slice(0, limit);
}
