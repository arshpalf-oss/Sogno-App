import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { getAvailableSlotsForWindow, getStoreOpenStatus } from "@/lib/domain/time";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const fulfillment = url.searchParams.get("fulfillment") === "pickup" ? "pickup" : "delivery";
    const prepParam = Number(url.searchParams.get("prepMinutes") ?? "0");

    const repo = await getRepository();
    const [settings, slots] = await Promise.all([
      repo.getStoreSettings(),
      repo.listDeliverySlots(),
    ]);

    const prepTimeMinutes = Math.max(
      settings.defaultPrepTimeMinutes,
      Number.isFinite(prepParam) ? prepParam : 0
    );

    const openStatus = getStoreOpenStatus({
      businessHours: settings.businessHours,
      holidayClosures: settings.holidayClosures,
      sameDayCutoffTime: settings.sameDayCutoffTime,
    });

    const availableSlots = getAvailableSlotsForWindow({
      slots,
      fulfillmentType: fulfillment,
      businessHours: settings.businessHours,
      holidayClosures: settings.holidayClosures,
      sameDayCutoffTime: settings.sameDayCutoffTime,
      prepTimeMinutes,
      daysAhead: 5,
    });

    return NextResponse.json({
      openStatus,
      immediateAvailable:
        settings.immediateOrderingEnabled &&
        openStatus.isOpenNow &&
        !openStatus.pastSameDayCutoff,
      scheduledEnabled: settings.scheduledOrderingEnabled,
      slots: availableSlots,
      serverNow: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to load delivery/pickup slots." },
      { status: 500 }
    );
  }
}
