export type MobileOrderProductItem = {
  productId: string;
  productName: string;
  productSubtitle: string;
  quantity: number;
};

export type MobileResolvedOrderItem = {
  offerId: string;
  productId: string;
  productName: string;
  pharmacyId: string;
  pharmacyName: string;
  priceCents: number;
  quantity: number;
};

export type MobileOrderDraft = {
  selectedAddressId: string | null;
  selectedPharmacyId: string | null;
  items: MobileOrderProductItem[];
  resolvedItems: MobileResolvedOrderItem[];
};

export const mobileOrderDraftStorageKey = "farmaa:mobile-order-draft";

const emptyDraft: MobileOrderDraft = {
  selectedAddressId: null,
  selectedPharmacyId: null,
  items: [],
  resolvedItems: []
};

export function readMobileOrderDraft(): MobileOrderDraft {
  if (typeof window === "undefined") {
    return emptyDraft;
  }

  try {
    const raw = window.sessionStorage.getItem(mobileOrderDraftStorageKey);
    if (!raw) {
      return emptyDraft;
    }

    const parsed = JSON.parse(raw) as Partial<MobileOrderDraft>;
    return {
      selectedAddressId: typeof parsed.selectedAddressId === "string" ? parsed.selectedAddressId : null,
      selectedPharmacyId: typeof parsed.selectedPharmacyId === "string" ? parsed.selectedPharmacyId : null,
      items: Array.isArray(parsed.items) ? parsed.items : [],
      resolvedItems: Array.isArray(parsed.resolvedItems) ? parsed.resolvedItems : []
    };
  } catch {
    return emptyDraft;
  }
}

export function writeMobileOrderDraft(draft: MobileOrderDraft): void {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.setItem(mobileOrderDraftStorageKey, JSON.stringify(draft));
}

export function clearMobileOrderDraft(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.removeItem(mobileOrderDraftStorageKey);
}
