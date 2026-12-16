import { getRepository } from "../db/repository";
import { getISTParts } from "../domain/time";

export async function getAdminDashboardStats(dateFrom?: string, dateTo?: string) {
  const repo = await getRepository();
  const ist = getISTParts(new Date());
  const [orders, products, variants, inventory, waLogs, notifications, slots] =
    await Promise.all([
      repo.listOrders({ dateFrom, dateTo, limit: 1000 }),
      repo.listProducts(),
      repo.listVariants(),
      repo.listInventory(ist.dateKey),
      repo.listWhatsAppLogs(undefined, 200),
      repo.listNotifications(25),
      repo.listDeliverySlots(),
    ]);

  const todayOrders = orders.filter(
    (o) => getISTParts(new Date(o.createdAt)).dateKey === ist.dateKey
  );

  const validSalesStatuses = new Set(["verified", "cash_collected", "cash_due", "partially_refunded"]);
  const totalSalesPaise = orders
    .filter((o) => o.orderStatus !== "cancelled" && o.orderStatus !== "expired" && validSalesStatuses.has(o.paymentStatus))
    .reduce((sum, o) => sum + (o.totalsSnapshot.grandTotalPaise - (o.totalsSnapshot.refundedTotalPaise ?? 0)), 0);

  const todaySalesPaise = todayOrders
    .filter((o) => o.orderStatus !== "cancelled" && o.orderStatus !== "expired" && validSalesStatuses.has(o.paymentStatus))
    .reduce((sum, o) => sum + (o.totalsSnapshot.grandTotalPaise - (o.totalsSnapshot.refundedTotalPaise ?? 0)), 0);

  const pendingPaymentVerificationOrders = orders.filter(
    (o) =>
      o.orderStatus === "payment_review" ||
      o.paymentStatus === "proof_submitted" ||
      o.paymentStatus === "under_review"
  );
  const awaitingPaymentOrders = orders.filter(
    (o) => o.orderStatus === "awaiting_payment"
  );
  const expiredOrders = orders.filter((o) => o.orderStatus === "expired");

  const deliveryCount = orders.filter((o) => o.fulfillmentType === "delivery").length;
  const pickupCount = orders.filter((o) => o.fulfillmentType === "pickup").length;
  const preparingCount = orders.filter((o) => o.orderStatus === "preparing").length;
  const scheduledCount = orders.filter(
    (o) =>
      o.slotSnapshot.mode === "scheduled" &&
      !["delivered", "picked_up", "cancelled", "expired"].includes(o.orderStatus)
  ).length;

  // Low stock / out of stock
  const lowStockItems: Array<{ productName: string; variantName: string; remaining: number | null; status: string }> = [];
  for (const prod of products) {
    if (prod.status === "out_of_stock") {
      lowStockItems.push({
        productName: prod.name,
        variantName: "All variants",
        remaining: 0,
        status: "out_of_stock",
      });
      continue;
    }
    for (const v of variants.filter((x) => x.productId === prod._id)) {
      const inv = inventory.find((i) => i.variantId === v._id);
      const cap = inv ? inv.totalCapacity : v.defaultDailyStock;
      if (cap === null) continue;
      const remaining = Math.max(0, cap - (inv?.reservedCount ?? 0) - (inv?.committedCount ?? 0));
      if (remaining <= 4) {
        lowStockItems.push({
          productName: prod.name,
          variantName: v.name,
          remaining,
          status: remaining === 0 ? "sold_out" : "low_stock",
        });
      }
    }
  }

  // Revenue by day (last 7 or filtered range)
  const revenueByDateMap = new Map<string, { dateKey: string; orders: number; revenuePaise: number }>();
  for (const o of orders) {
    const dk = getISTParts(new Date(o.createdAt)).dateKey;
    const prev = revenueByDateMap.get(dk) ?? { dateKey: dk, orders: 0, revenuePaise: 0 };
    prev.orders += 1;
    if (o.orderStatus !== "cancelled" && o.orderStatus !== "expired" && validSalesStatuses.has(o.paymentStatus)) {
      prev.revenuePaise += o.totalsSnapshot.grandTotalPaise - (o.totalsSnapshot.refundedTotalPaise ?? 0);
    }
    revenueByDateMap.set(dk, prev);
  }
  const revenueSeries = Array.from(revenueByDateMap.values())
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .slice(-14);

  // Upcoming slots today
  const upcomingSlots = slots
    .filter((s) => s.isActive)
    .map((s) => ({
      slotId: s._id,
      label: s.label,
      booked: s.bookedByDate?.[ist.dateKey] ?? 0,
      maxOrders: s.maxOrders,
    }));

  const whatsappFailures = waLogs.filter((l) => l.status === "failed");

  return {
    todayDateKey: ist.dateKey,
    kpis: {
      todayOrdersCount: todayOrders.length,
      totalOrdersCount: orders.length,
      todaySalesPaise,
      totalSalesPaise,
      pendingVerificationCount: pendingPaymentVerificationOrders.length,
      pendingPaymentTotalPaise: [...awaitingPaymentOrders, ...pendingPaymentVerificationOrders].reduce(
        (s, o) => s + o.totalsSnapshot.grandTotalPaise,
        0
      ),
      expiredOrdersCount: expiredOrders.length,
      expiredTotalPaise: expiredOrders.reduce((s, o) => s + o.totalsSnapshot.grandTotalPaise, 0),
      deliveryCount,
      pickupCount,
      preparingCount,
      scheduledCount,
      whatsappFailuresCount: whatsappFailures.length,
    },
    revenueSeries,
    lowStockItems,
    upcomingSlots,
    recentNotifications: notifications,
    recentWhatsappFailures: whatsappFailures.slice(0, 8),
  };
}

export async function getDetailedReports(dateFrom?: string, dateTo?: string) {
  const repo = await getRepository();
  const [orders, products, categories, redemptions] = await Promise.all([
    repo.listOrders({ dateFrom, dateTo, limit: 2000 }),
    repo.listProducts(),
    repo.listCategories(),
    repo.listCouponRedemptions(),
  ]);

  const validOrders = orders.filter(
    (o) => !["cancelled", "expired"].includes(o.orderStatus)
  );

  // Product / category sales
  const prodStats = new Map<string, { name: string; category: string; qty: number; revenuePaise: number }>();
  const catStats = new Map<string, { name: string; qty: number; revenuePaise: number }>();
  const areaStats = new Map<string, { area: string; orders: number; revenuePaise: number }>();

  let turnaroundTotalMins = 0;
  let turnaroundCount = 0;

  for (const o of validOrders) {
    const areaKey =
      o.fulfillmentType === "pickup"
        ? "Self-Pickup (MDA)"
        : o.deliveryCalcSnapshot.zoneName || o.addressSnapshot?.locality || "Other";
    const aEntry = areaStats.get(areaKey) ?? { area: areaKey, orders: 0, revenuePaise: 0 };
    aEntry.orders += 1;
    aEntry.revenuePaise += o.totalsSnapshot.grandTotalPaise;
    areaStats.set(areaKey, aEntry);

    if (o.verifiedAt && o.latestProofSubmittedAt) {
      const diff = (new Date(o.verifiedAt).getTime() - new Date(o.latestProofSubmittedAt).getTime()) / 60000;
      if (diff >= 0 && diff < 24 * 60) {
        turnaroundTotalMins += diff;
        turnaroundCount += 1;
      }
    }

    for (const item of o.itemsSnapshot) {
      const prod = products.find((p) => p._id === item.productId);
      const cat = categories.find((c) => c._id === prod?.categoryId);
      const catName = cat?.name ?? "Uncategorized";

      const pe = prodStats.get(item.productId) ?? {
        name: item.name,
        category: catName,
        qty: 0,
        revenuePaise: 0,
      };
      pe.qty += item.quantity;
      pe.revenuePaise += item.lineTotalPaise;
      prodStats.set(item.productId, pe);

      const ce = catStats.get(catName) ?? { name: catName, qty: 0, revenuePaise: 0 };
      ce.qty += item.quantity;
      ce.revenuePaise += item.lineTotalPaise;
      catStats.set(catName, ce);
    }
  }

  // Coupon usage
  const couponStats = new Map<string, { code: string; redemptions: number; discountPaise: number }>();
  for (const r of redemptions.filter((x) => !x.released)) {
    const ce = couponStats.get(r.couponCode) ?? {
      code: r.couponCode,
      redemptions: 0,
      discountPaise: 0,
    };
    ce.redemptions += 1;
    ce.discountPaise += r.discountPaise;
    couponStats.set(r.couponCode, ce);
  }

  const totalRevenuePaise = validOrders.reduce(
    (s, o) => s + (o.totalsSnapshot.grandTotalPaise - (o.totalsSnapshot.refundedTotalPaise ?? 0)),
    0
  );

  return {
    summary: {
      totalOrders: orders.length,
      validOrders: validOrders.length,
      cancelledOrders: orders.filter((o) => o.orderStatus === "cancelled").length,
      expiredOrders: orders.filter((o) => o.orderStatus === "expired").length,
      totalRevenuePaise,
      avgOrderValuePaise:
        validOrders.length > 0 ? Math.round(totalRevenuePaise / validOrders.length) : 0,
      avgVerificationTurnaroundMins:
        turnaroundCount > 0 ? Number((turnaroundTotalMins / turnaroundCount).toFixed(1)) : 0,
      verifiedCount: turnaroundCount,
    },
    productSales: Array.from(prodStats.values()).sort((a, b) => b.revenuePaise - a.revenuePaise),
    categorySales: Array.from(catStats.values()).sort((a, b) => b.revenuePaise - a.revenuePaise),
    deliveryAreas: Array.from(areaStats.values()).sort((a, b) => b.revenuePaise - a.revenuePaise),
    couponUsage: Array.from(couponStats.values()).sort((a, b) => b.redemptions - a.redemptions),
  };
}
