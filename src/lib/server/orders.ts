import "server-only";

import {
  OrderStatus,
  PaymentStatus,
  PharmacyStatus,
  Prisma,
  ProductStatus,
  WhatsAppMessageDirection
} from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { decryptPiiField } from "@/lib/server/pii";
import { normalizePhone } from "@/lib/server/crypto";
import { distanceMetersBetween, estimateDeliveryMinutes } from "@/lib/server/geo";

import type { PharmacyOrderDto } from "@/shared/api.types";
import type { CreateOrderInput, OrderItemView, OrderView } from "./orders.types";

const DEFAULT_RESERVATION_MINUTES = 15;

export function toWhatsAppPhoneNumber(value: string): string {
  const digits = normalizePhone(value);

  if (digits.startsWith("55") && digits.length >= 12) {
    return digits;
  }

  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }

  return digits;
}

function buildWhatsAppMessage(order: {
  id: string;
  totalCents: number;
  estimatedMinutes: number | null;
  pharmacyName: string;
  items: OrderItemView[];
}): string {
  const firstItem = order.items[0];
  const lines = [
    `Novo pedido Farmaa`,
    `Pedido: ${order.id.slice(0, 8)}`,
    `Farmacia: ${order.pharmacyName}`,
    `Produto: ${firstItem.productName}`,
    `Quantidade: ${firstItem.quantity}`,
    `Total: R$ ${(order.totalCents / 100).toFixed(2)}`
  ];

  if (order.estimatedMinutes !== null) {
    lines.push(`Prazo estimado: ${order.estimatedMinutes} min`);
  }

  return lines.join("\n");
}

function buildWhatsAppUrl(phone: string, message: string): string {
  return `https://wa.me/${toWhatsAppPhoneNumber(phone)}?text=${encodeURIComponent(message)}`;
}

function toOrderItemView(item: {
  offerId: string;
  productName: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
}): OrderItemView {
  return item;
}

function toOrderView(order: {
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
  pharmacy: {
    id: string;
    publicName: string;
    slug: string;
    whatsappPhoneCiphertext: Uint8Array<ArrayBufferLike> | null;
  };
  items: Array<{
    offerId: string;
    productName: string;
    quantity: number;
    unitPriceCents: number;
    totalCents: number;
  }>;
}): OrderView {
  const whatsappPhone = order.pharmacy.whatsappPhoneCiphertext
    ? decryptPiiField(Buffer.from(order.pharmacy.whatsappPhoneCiphertext))
    : null;
  const items = order.items.map(toOrderItemView);
  const whatsappUrl = whatsappPhone ? buildWhatsAppUrl(whatsappPhone, buildWhatsAppMessage({
    id: order.id,
    totalCents: order.totalCents,
    estimatedMinutes: order.estimatedMinutes,
    pharmacyName: order.pharmacy.publicName,
    items
  })) : null;

  return {
    id: order.id,
    clientRequestId: order.clientRequestId,
    status: order.status,
    paymentStatus: order.paymentStatus,
    subtotalCents: order.subtotalCents,
    deliveryFeeCents: order.deliveryFeeCents,
    platformFeeCents: order.platformFeeCents,
    totalCents: order.totalCents,
    distanceMeters: order.distanceMeters,
    estimatedMinutes: order.estimatedMinutes,
    pharmacyId: order.pharmacy.id,
    pharmacyName: order.pharmacy.publicName,
    pharmacySlug: order.pharmacy.slug,
    whatsappUrl,
    items
  };
}

function toPharmacyOrderDto(order: {
  id: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: Date;
  totalCents: number;
  estimatedMinutes: number | null;
  distanceMeters: number | null;
  customer: {
    nameCiphertext: Uint8Array<ArrayBufferLike> | null;
  };
  deliveryAddress: {
    label: string | null;
    city: string;
    state: string;
  } | null;
  pharmacy: {
    publicName: string;
    slug: string;
    whatsappPhoneCiphertext: Uint8Array<ArrayBufferLike> | null;
  };
  items: Array<{
    offerId: string;
    productName: string;
    quantity: number;
    unitPriceCents: number;
    totalCents: number;
  }>;
}): PharmacyOrderDto {
  const whatsappPhone = order.pharmacy.whatsappPhoneCiphertext
    ? decryptPiiField(Buffer.from(order.pharmacy.whatsappPhoneCiphertext))
    : null;
  const whatsappUrl = whatsappPhone
    ? buildWhatsAppUrl(
        whatsappPhone,
        buildWhatsAppMessage({
          id: order.id,
          totalCents: order.totalCents,
          estimatedMinutes: order.estimatedMinutes,
          pharmacyName: order.pharmacy.publicName,
          items: order.items.map(toOrderItemView)
        })
      )
    : null;

  return {
    id: order.id,
    status: order.status,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt.toISOString(),
    totalCents: order.totalCents,
    estimatedMinutes: order.estimatedMinutes,
    distanceMeters: order.distanceMeters,
    customerName: order.customer.nameCiphertext ? decryptPiiField(Buffer.from(order.customer.nameCiphertext)) : null,
    customerAddress: order.deliveryAddress
      ? [order.deliveryAddress.label, order.deliveryAddress.city, order.deliveryAddress.state]
          .filter(Boolean)
          .join(" - ")
      : null,
    whatsappUrl,
    items: order.items.map(toOrderItemView)
  };
}

type OrderOfferSnapshot = {
  id: string;
  version: number;
  priceCents: number;
  stockQuantity: number;
  reservedQuantity: number;
  isAvailable: boolean;
  product: {
    id: string;
    name: string;
    status: ProductStatus;
  };
  pharmacy: {
    id: string;
    publicName: string;
    slug: string;
    status: PharmacyStatus;
    averagePreparationMinutes: number;
    whatsappPhoneCiphertext: Uint8Array<ArrayBufferLike> | null;
  };
};

async function loadOrderOffer(tx: Prisma.TransactionClient, offerId: string): Promise<OrderOfferSnapshot | null> {
  return tx.pharmacyOffer.findUnique({
    where: { id: offerId },
    select: {
      id: true,
      version: true,
      priceCents: true,
      stockQuantity: true,
      reservedQuantity: true,
      isAvailable: true,
      product: {
        select: {
          id: true,
          name: true,
          status: true
        }
      },
      pharmacy: {
        select: {
          id: true,
          publicName: true,
          slug: true,
          status: true,
          averagePreparationMinutes: true,
          whatsappPhoneCiphertext: true
        }
      }
    }
  });
}

function assertOrderOfferIsUsable(offer: OrderOfferSnapshot) {
  if (offer.product.status !== ProductStatus.ACTIVE) {
    throw new Error("Product is not active");
  }

  if (offer.pharmacy.status !== PharmacyStatus.APPROVED) {
    throw new Error("Pharmacy is not approved");
  }

  if (!offer.pharmacy.whatsappPhoneCiphertext) {
    throw new Error("Pharmacy WhatsApp not configured");
  }

  if (!offer.isAvailable) {
    throw new Error("Offer is not available");
  }
}

function calculateOrderMetrics(
  offer: OrderOfferSnapshot,
  customerLocation: { latitude: number; longitude: number },
  pharmacyLocation: { latitude: number; longitude: number }
) {
  const distanceMeters = distanceMetersBetween(
    customerLocation,
    pharmacyLocation
  );
  const estimatedMinutes = estimateDeliveryMinutes(distanceMeters, offer.pharmacy.averagePreparationMinutes);

  return {
    distanceMeters,
    estimatedMinutes
  };
}

async function loadOrderOffers(
  tx: Prisma.TransactionClient,
  items: Array<{ offerId: string; quantity: number }>
): Promise<OrderOfferSnapshot[]> {
  const offers = await Promise.all(items.map((item) => loadOrderOffer(tx, item.offerId)));

  if (offers.some((offer) => !offer)) {
    throw new Error("Offer not found");
  }

  return offers as OrderOfferSnapshot[];
}

function assertSinglePharmacyOrder(offers: OrderOfferSnapshot[]) {
  const pharmacyId = offers[0]?.pharmacy.id;
  if (!pharmacyId) {
    throw new Error("Order must have at least one item");
  }

  if (offers.some((offer) => offer.pharmacy.id !== pharmacyId)) {
    throw new Error("All items must belong to the same pharmacy");
  }
}

async function getPharmacyLocation(tx: Prisma.TransactionClient, pharmacyId: string) {
  const address = await tx.address.findFirst({
    where: {
      pharmacyId,
      latitude: { not: null },
      longitude: { not: null }
    },
    select: {
      latitude: true,
      longitude: true
    }
  });

  if (!address || address.latitude === null || address.longitude === null) {
    throw new Error("Pharmacy location not configured");
  }

  return {
    latitude: Number(address.latitude),
    longitude: Number(address.longitude)
  };
}

async function getCustomerDeliveryAddress(
  tx: Prisma.TransactionClient,
  customerId: string,
  deliveryAddressId: string
) {
  const address = await tx.address.findFirst({
    where: {
      id: deliveryAddressId,
      userId: customerId,
      latitude: { not: null },
      longitude: { not: null }
    },
    select: {
      id: true,
      latitude: true,
      longitude: true
    }
  });

  if (!address || address.latitude === null || address.longitude === null) {
    throw new Error("Customer address location not configured");
  }

  return {
    id: address.id,
    latitude: Number(address.latitude),
    longitude: Number(address.longitude)
  };
}

async function loadOrderView(tx: Prisma.TransactionClient, orderId: string): Promise<OrderView> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      clientRequestId: true,
      status: true,
      paymentStatus: true,
      subtotalCents: true,
      deliveryFeeCents: true,
      platformFeeCents: true,
      totalCents: true,
      distanceMeters: true,
      estimatedMinutes: true,
      pharmacy: {
        select: {
          id: true,
          publicName: true,
          slug: true,
          whatsappPhoneCiphertext: true
        }
      },
      items: {
        select: {
          offerId: true,
          productName: true,
          quantity: true,
          unitPriceCents: true,
          totalCents: true
        }
      }
    }
  });

  if (!order) {
    throw new Error("Order not found");
  }

  return toOrderView(order);
}

export async function quoteOrderFromOffer(input: CreateOrderInput, customerId: string): Promise<{
  distanceMeters: number;
  estimatedMinutes: number;
}> {
  if (!input.items.length) {
    throw new Error("Order must have at least one item");
  }

  if (input.items.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1)) {
    throw new Error("Quantity must be at least 1");
  }

  return prisma.$transaction(async (tx) => {
    const offers = await loadOrderOffers(tx, input.items);
    assertSinglePharmacyOrder(offers);

    offers.forEach((offer, index) => {
      assertOrderOfferIsUsable(offer);
      const availableQuantity = Math.max(offer.stockQuantity - offer.reservedQuantity, 0);
      if (availableQuantity < input.items[index].quantity) {
        throw new Error("Insufficient stock");
      }
    });

    const pharmacyLocation = await getPharmacyLocation(tx, offers[0].pharmacy.id);
    const customerAddress = await getCustomerDeliveryAddress(tx, customerId, input.deliveryAddressId);
    return calculateOrderMetrics(offers[0], customerAddress, pharmacyLocation);
  });
}

export async function createOrderFromOffer(input: CreateOrderInput, customerId: string): Promise<OrderView> {
  if (!input.items.length) {
    throw new Error("Order must have at least one item");
  }

  if (input.items.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1)) {
    throw new Error("Quantity must be at least 1");
  }

  const clientRequestId = input.clientRequestId?.trim() || null;

  return prisma.$transaction(async (tx) => {
    if (clientRequestId) {
      const existing = await tx.order.findUnique({
        where: { clientRequestId },
        select: { id: true }
      });

      if (existing) {
        return loadOrderView(tx, existing.id);
      }
    }

    const offers = await loadOrderOffers(tx, input.items);
    assertSinglePharmacyOrder(offers);

    offers.forEach((offer, index) => {
      assertOrderOfferIsUsable(offer);
      const availableQuantity = Math.max(offer.stockQuantity - offer.reservedQuantity, 0);
      if (availableQuantity < input.items[index].quantity) {
        throw new Error("Insufficient stock");
      }
    });

    const pharmacyLocation = await getPharmacyLocation(tx, offers[0].pharmacy.id);
    const customerAddress = await getCustomerDeliveryAddress(tx, customerId, input.deliveryAddressId);
    const { distanceMeters, estimatedMinutes } = calculateOrderMetrics(offers[0], customerAddress, pharmacyLocation);
    const subtotalCents = offers.reduce(
      (total, offer, index) => total + offer.priceCents * input.items[index].quantity,
      0
    );
    const deliveryFeeCents = 0;
    const platformFeeCents = 0;
    const totalCents = subtotalCents + deliveryFeeCents + platformFeeCents;

    for (const [index, offer] of offers.entries()) {
      const updated = await tx.pharmacyOffer.updateMany({
        where: {
          id: offer.id,
          version: offer.version,
          stockQuantity: offer.stockQuantity,
          reservedQuantity: offer.reservedQuantity,
          isAvailable: true
        },
        data: {
          reservedQuantity: { increment: input.items[index].quantity },
          version: { increment: 1 }
        }
      });

      if (updated.count !== 1) {
        throw new Error("Offer changed while reserving");
      }
    }

    const order = await tx.order.create({
      data: {
        ...(clientRequestId ? { clientRequestId } : {}),
        customerId,
        pharmacyId: offers[0].pharmacy.id,
        deliveryAddressId: customerAddress.id,
        status: OrderStatus.AWAITING_PHARMACY,
        paymentStatus: PaymentStatus.NOT_STARTED,
        subtotalCents,
        deliveryFeeCents,
        platformFeeCents,
        totalCents,
        distanceMeters,
        estimatedMinutes,
        items: {
          create: offers.map((offer, index) => ({
            offerId: offer.id,
            productName: offer.product.name,
            unitPriceCents: offer.priceCents,
            quantity: input.items[index].quantity,
            totalCents: offer.priceCents * input.items[index].quantity
          }))
        }
      },
      select: {
        id: true
      }
    });

    await tx.stockReservation.createMany({
      data: offers.map((offer, index) => ({
        orderId: order.id,
        offerId: offer.id,
        quantity: input.items[index].quantity,
        expiresAt: new Date(Date.now() + DEFAULT_RESERVATION_MINUTES * 60 * 1000)
      }))
    });

    const orderView = await loadOrderView(tx, order.id);

    if (orderView.whatsappUrl) {
      await tx.whatsAppMessage.create({
        data: {
          pharmacyId: offers[0].pharmacy.id,
          orderId: order.id,
          direction: WhatsAppMessageDirection.OUTBOUND,
          messageType: "order_created",
          payload: {
            whatsappUrl: orderView.whatsappUrl,
            totalCents,
            estimatedMinutes,
            clientRequestId
          }
        }
      });
    }

    return orderView;
  });
}

export async function getOrderForActor(orderId: string, actorId: string, actorRole: "ADMIN" | "PHARMACY" | "CUSTOMER") {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      customerId: true,
      pharmacy: {
        select: {
          ownerId: true
        }
      }
    }
  });

  if (!order) {
    throw new Error("Order not found");
  }

  if (actorRole !== "ADMIN" && order.customerId !== actorId && order.pharmacy.ownerId !== actorId) {
    throw new Error("Forbidden");
  }

  return prisma.$transaction((tx) => loadOrderView(tx, orderId));
}

export async function confirmOwnOrder(orderId: string, ownerId: string): Promise<OrderView> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        pharmacyId: true,
        pharmacy: {
          select: {
            ownerId: true,
          }
        }
      }
    });

    if (!order) {
      throw new Error("Order not found");
    }

    if (order.pharmacy.ownerId !== ownerId) {
      throw new Error("Forbidden");
    }

    if (order.status !== OrderStatus.AWAITING_PHARMACY) {
      throw new Error("Order cannot be confirmed");
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.CONFIRMED_BY_PHARMACY,
        pharmacyConfirmedAt: new Date()
      }
    });

    await tx.whatsAppMessage.create({
      data: {
        pharmacyId: order.pharmacyId,
        orderId: order.id,
        direction: WhatsAppMessageDirection.OUTBOUND,
        messageType: "order_confirmed",
        payload: {
          orderId: order.id,
          status: OrderStatus.CONFIRMED_BY_PHARMACY
        }
      }
    });

    return loadOrderView(tx, order.id);
  });
}

export async function listOwnPharmacyOrders(
  ownerId: string,
  status?: OrderStatus
): Promise<PharmacyOrderDto[]> {
  const pharmacy = await prisma.pharmacy.findFirst({
    where: { ownerId },
    select: { id: true }
  });

  if (!pharmacy) {
    throw new Error("Pharmacy not found");
  }

  const orders = await prisma.order.findMany({
    where: {
      pharmacyId: pharmacy.id,
      ...(status ? { status } : {})
    },
    select: {
      id: true,
      status: true,
      paymentStatus: true,
      createdAt: true,
      totalCents: true,
      estimatedMinutes: true,
      distanceMeters: true,
      customer: {
        select: {
          nameCiphertext: true
        }
      },
      deliveryAddress: {
        select: {
          label: true,
          city: true,
          state: true
        }
      },
      pharmacy: {
        select: {
          publicName: true,
          slug: true,
          whatsappPhoneCiphertext: true
        }
      },
      items: {
        select: {
          offerId: true,
          productName: true,
          quantity: true,
          unitPriceCents: true,
          totalCents: true
        }
      }
    },
    orderBy: [{ createdAt: "desc" }]
  });

  return orders.map(toPharmacyOrderDto);
}
