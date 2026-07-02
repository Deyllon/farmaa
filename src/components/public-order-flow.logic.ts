import type { PublicOfferDto } from "@/shared/api.types";
import type { MobileOrderProductItem, MobileResolvedOrderItem } from "@/lib/mobile-order-draft";

export type MobilePharmacyOption = {
  pharmacyId: string;
  pharmacyName: string;
  distanceMeters: number | null;
  estimatedMinutes: number | null;
  totalCents: number;
  items: MobileResolvedOrderItem[];
};

export function buildMobilePharmacyOptions(
  selectedProducts: MobileOrderProductItem[],
  offersByProduct: Record<string, PublicOfferDto[]>,
  lockedPharmacyId: string | null = null
): MobilePharmacyOption[] {
  if (!selectedProducts.length) {
    return [];
  }

  const allPharmacyIds = selectedProducts.map((item) =>
    new Set(
      (offersByProduct[item.productId] ?? [])
        .filter((offer) => offer.availableQuantity >= item.quantity)
        .map((offer) => offer.pharmacyId)
    )
  );

  const commonPharmacyIds = [...allPharmacyIds[0]].filter((pharmacyId) =>
    allPharmacyIds.every((set) => set.has(pharmacyId))
  );

  const pharmacyIds = lockedPharmacyId ? commonPharmacyIds.filter((pharmacyId) => pharmacyId === lockedPharmacyId) : commonPharmacyIds;

  return pharmacyIds
    .map((pharmacyId) => {
      const resolvedItems = selectedProducts
        .map((item) => {
          const matchingOffers = (offersByProduct[item.productId] ?? []).filter(
            (offer) => offer.pharmacyId === pharmacyId && offer.availableQuantity >= item.quantity
          );

          const offer = matchingOffers.sort((left, right) => left.priceCents - right.priceCents)[0] ?? null;
          if (!offer) {
            return null;
          }

          return {
            offerId: offer.id,
            productId: offer.productId,
            productName: offer.product.name,
            pharmacyId: offer.pharmacyId,
            pharmacyName: offer.pharmacy.publicName,
            priceCents: offer.priceCents,
            quantity: item.quantity
          } satisfies MobileResolvedOrderItem;
        })
        .filter(Boolean) as MobileResolvedOrderItem[];

      if (resolvedItems.length !== selectedProducts.length) {
        return null;
      }

      const firstOffer = (offersByProduct[selectedProducts[0].productId] ?? []).find((offer) => offer.pharmacyId === pharmacyId) ?? null;

      return {
        pharmacyId,
        pharmacyName: firstOffer?.pharmacy.publicName ?? resolvedItems[0].pharmacyName,
        distanceMeters: firstOffer?.distanceMeters ?? null,
        estimatedMinutes: firstOffer?.estimatedMinutes ?? null,
        totalCents: resolvedItems.reduce((total, item) => total + item.priceCents * item.quantity, 0),
        items: resolvedItems
      } satisfies MobilePharmacyOption;
    })
    .filter((option): option is MobilePharmacyOption => option !== null)
    .sort((left, right) => {
      if (left.distanceMeters !== null && right.distanceMeters !== null && left.distanceMeters !== right.distanceMeters) {
        return left.distanceMeters - right.distanceMeters;
      }

      return left.totalCents - right.totalCents;
    });
}

export function filterOffersByPharmacy(offers: PublicOfferDto[], pharmacyId: string | null): PublicOfferDto[] {
  if (!pharmacyId) {
    return offers;
  }

  return offers.filter((offer) => offer.pharmacyId === pharmacyId);
}

export function buildOrderAddressOptions<T extends { id: string }>(
  addresses: T[],
  selectedAddressId: string | null,
  limit = 4
): T[] {
  if (limit <= 0) {
    return [];
  }

  const selectedAddress = selectedAddressId
    ? addresses.find((address) => address.id === selectedAddressId) ?? null
    : null;
  const options = selectedAddress ? [selectedAddress] : [];

  for (const address of addresses) {
    if (options.length >= limit) {
      break;
    }

    if (address.id !== selectedAddress?.id) {
      options.push(address);
    }
  }

  return options;
}
