export type AuthUserDto = {
  id: string;
  role: string;
  createdAt: string;
};

export type PublicProductDto = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  category: string;
};

export type PublicOfferDto = {
  id: string;
  pharmacyId: string;
  productId: string;
  priceCents: number;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  isAvailable: boolean;
  product: {
    name: string;
    slug: string;
    category: string;
    status: string;
  };
  distanceMeters: number | null;
  estimatedMinutes: number | null;
  pharmacy: {
    id: string;
    publicName: string;
    slug: string;
    deliveryRadiusMeters: number;
    averagePreparationMinutes: number;
  };
};

export type UserAddressDto = {
  id: string;
  label: string | null;
  street: string;
  number: string | null;
  complement: string | null;
  city: string;
  state: string;
  hasCoordinates: boolean;
  latitude: number | null;
  longitude: number | null;
};

export type OrderResultDto = {
  id: string;
  status: string;
  paymentStatus: string;
  totalCents: number;
  distanceMeters: number | null;
  estimatedMinutes: number | null;
  pharmacyName: string;
  pharmacySlug: string;
  whatsappUrl: string | null;
  items: Array<{
    offerId: string;
    productName: string;
    quantity: number;
    unitPriceCents: number;
    totalCents: number;
  }>;
};

export type OrderQuoteDto = {
  distanceMeters: number;
  estimatedMinutes: number;
};

export type PharmacyProfileDto = {
  id: string;
  publicName: string;
  slug: string;
  status: string;
  deliveryRadiusMeters: number;
  averagePreparationMinutes: number;
  hasCnpj: boolean;
  hasWhatsappPhone: boolean;
  hasLocation: boolean;
};

export type PharmacyOrderItemDto = {
  offerId: string;
  productName: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
};

export type PharmacyOrderDto = {
  id: string;
  status: string;
  paymentStatus: string;
  createdAt: string;
  totalCents: number;
  estimatedMinutes: number | null;
  distanceMeters: number | null;
  customerName: string | null;
  customerAddress: string | null;
  whatsappUrl: string | null;
  items: PharmacyOrderItemDto[];
};

export type PharmacyOfferDto = {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  productCategory: string;
  productStatus: string;
  priceCents: number;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  isAvailable: boolean;
};

export type AdminPendingPharmacyDto = {
  id: string;
  publicName: string;
  slug: string;
  status: string;
  deliveryRadiusMeters: number;
  averagePreparationMinutes: number;
  createdAt: string;
};

export type AdminDashboardDto = {
  summary: {
    totalOrders: number;
    approvedPharmacies: number;
    pendingPharmacies: number;
    activeProducts: number;
  };
  topPharmacies: Array<{
    pharmacyId: string;
    publicName: string;
    orderCount: number;
    revenueCents: number;
  }>;
  topProducts: Array<{
    productId: string;
    name: string;
    quantity: number;
    orderCount: number;
  }>;
};

export type AdminBootstrapResultDto = {
  mode: "created" | "promoted";
  user: AuthUserDto;
};
