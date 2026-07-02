import { type OrderStatus, type PaymentStatus } from "@prisma/client";

export type CreateOrderInput = {
  items: Array<{
    offerId: string;
    quantity: number;
  }>;
  deliveryAddressId: string;
  clientRequestId?: string;
};

export type OrderItemView = {
  offerId: string;
  productName: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
};

export type OrderView = {
  id: string;
  clientRequestId: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotalCents: number;
  deliveryFeeCents: number;
  platformFeeCents: number;
  totalCents: number;
  distanceMeters: number | null;
  estimatedMinutes: number | null;
  pharmacyId: string;
  pharmacyName: string;
  pharmacySlug: string;
  whatsappUrl: string | null;
  items: OrderItemView[];
};
