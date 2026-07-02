import { type ProductCategory } from "@prisma/client";

export type PharmacyCatalogCreateInput = {
  productId?: string;
  name: string;
  brand?: string | null;
  description?: string | null;
  category: ProductCategory;
  ean?: string | null;
  basePriceCents: number;
  discountPercent?: number;
  stockQuantity: number;
  isAvailable?: boolean;
};
