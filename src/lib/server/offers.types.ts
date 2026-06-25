import { type ProductCategory, type ProductStatus } from "@prisma/client";

export type PharmacyOfferUpsertInput = {
  productId: string;
  priceCents: number;
  stockQuantity?: number;
  reservedQuantity?: number;
  isAvailable?: boolean;
};

export type PharmacyOfferUpdateInput = {
  priceCents?: number;
  stockQuantity?: number;
  reservedQuantity?: number;
  isAvailable?: boolean;
};

export type PharmacyOfferView = {
  id: string;
  pharmacyId: string;
  productId: string;
  productName: string;
  productSlug: string;
  productCategory: ProductCategory;
  productStatus: ProductStatus;
  priceCents: number;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  isAvailable: boolean;
};
