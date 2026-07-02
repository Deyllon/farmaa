import type { UserAddressDto } from "@/shared/api.types";

export function formatAddressLine(address: UserAddressDto): string {
  const line = [address.street, address.number].filter(Boolean).join(", ").trim();

  if (line && address.complement) {
    return `${line} • ${address.complement}`;
  }

  if (line) {
    return line;
  }

  return [address.city, address.state].filter(Boolean).join(" / ");
}
