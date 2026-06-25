export type PharmacyOfferUpsertBody = {
  productId?: string;
  priceCents?: number;
  stockQuantity?: number;
  reservedQuantity?: number;
  isAvailable?: boolean;
};

export type PharmacyOfferUpdateBody = {
  priceCents?: number;
  stockQuantity?: number;
  reservedQuantity?: number;
  isAvailable?: boolean;
};
