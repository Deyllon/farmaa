export const selectedAddressStorageKey = "farmaa:selected-address-id";

type AddressLike = {
  id: string;
  hasCoordinates: boolean;
};

export function pickPreferredAddressId<T extends AddressLike>(
  addresses: T[],
  persistedId: string | null
): string | null {
  if (!addresses.length) {
    return null;
  }

  const persisted = persistedId
    ? addresses.find((address) => address.id === persistedId)?.id ?? null
    : null;

  if (persisted) {
    return persisted;
  }

  return addresses.find((address) => address.hasCoordinates)?.id ?? addresses[0].id;
}
