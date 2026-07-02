import { type ProductCategory, type ProductStatus } from "@prisma/client";

export type ProductListFilters = {
  query?: string;
  category?: ProductCategory;
  status?: ProductStatus;
  featured?: boolean;
};

export type ProductView = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  ean: string | null;
  category: ProductCategory;
  status: ProductStatus;
};
