import "server-only";

import { PharmacyStatus, ProductStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import type { AdminDashboardDto } from "@/shared/api.types";

export async function getAdminDashboard(): Promise<AdminDashboardDto> {
  const [totalOrders, approvedPharmacies, pendingPharmacies, activeProducts, topPharmacyGroups, topOfferGroups] =
    await Promise.all([
      prisma.order.count(),
      prisma.pharmacy.count({ where: { status: PharmacyStatus.APPROVED } }),
      prisma.pharmacy.count({ where: { status: PharmacyStatus.PENDING } }),
      prisma.product.count({ where: { status: ProductStatus.ACTIVE } }),
      prisma.order.groupBy({
        by: ["pharmacyId"],
        _count: { _all: true },
        _sum: { totalCents: true },
        orderBy: {
          _count: {
            pharmacyId: "desc"
          }
        },
        take: 5
      }),
      prisma.orderItem.groupBy({
        by: ["offerId"],
        _count: { _all: true },
        _sum: { quantity: true },
        orderBy: {
          _sum: {
            quantity: "desc"
          }
        },
        take: 20
      })
    ]);

  const pharmacyIds = topPharmacyGroups.map((group) => group.pharmacyId);
  const pharmacies = pharmacyIds.length
    ? await prisma.pharmacy.findMany({
        where: { id: { in: pharmacyIds } },
        select: {
          id: true,
          publicName: true
        }
      })
    : [];

  const pharmacyNameById = new Map(pharmacies.map((pharmacy) => [pharmacy.id, pharmacy.publicName]));

  const topPharmacies = topPharmacyGroups.map((group) => ({
    pharmacyId: group.pharmacyId,
    publicName: pharmacyNameById.get(group.pharmacyId) ?? "Farmacia",
    orderCount: group._count._all,
    revenueCents: group._sum.totalCents ?? 0
  }));

  const offerIds = topOfferGroups.map((group) => group.offerId);
  const offers = offerIds.length
    ? await prisma.pharmacyOffer.findMany({
        where: { id: { in: offerIds } },
        select: {
          id: true,
          product: {
            select: {
              id: true,
              name: true
            }
          }
        }
      })
    : [];

  const productByOfferId = new Map(
    offers.map((offer) => [
      offer.id,
      {
        productId: offer.product.id,
        name: offer.product.name
      }
    ])
  );

  const aggregatedProducts = new Map<
    string,
    { productId: string; name: string; quantity: number; orderCount: number }
  >();

  for (const group of topOfferGroups) {
    const product = productByOfferId.get(group.offerId);
    if (!product) {
      continue;
    }

    const current = aggregatedProducts.get(product.productId) ?? {
      productId: product.productId,
      name: product.name,
      quantity: 0,
      orderCount: 0
    };

    current.quantity += group._sum.quantity ?? 0;
    current.orderCount += group._count._all;
    aggregatedProducts.set(product.productId, current);
  }

  const topProducts = Array.from(aggregatedProducts.values())
    .sort((left, right) => right.quantity - left.quantity || right.orderCount - left.orderCount)
    .slice(0, 5);

  return {
    summary: {
      totalOrders,
      approvedPharmacies,
      pendingPharmacies,
      activeProducts
    },
    topPharmacies,
    topProducts
  };
}
