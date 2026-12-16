import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { evaluateDeliveryServiceability } from "@/lib/domain/delivery";
import { getMapProvider } from "@/lib/maps/provider";
import { serviceabilityRequestSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = serviceabilityRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid location input." },
        { status: 400 }
      );
    }

    const repo = await getRepository();
    const [config, zones, settings] = await Promise.all([
      repo.getDeliveryConfig(),
      repo.listDeliveryZones(),
      repo.getStoreSettings(),
    ]);

    let coordinates = parsed.data.coordinates ?? null;
    if (!coordinates && (parsed.data.pinCode || parsed.data.locality)) {
      const maps = getMapProvider();
      if (maps.name !== "haversine") {
        const geo = await maps.geocode(
          [parsed.data.locality, parsed.data.pinCode].filter(Boolean).join(" ")
        );
        if (geo) coordinates = geo.coordinates;
      }
    }

    const result = evaluateDeliveryServiceability({
      config,
      zones,
      coordinates,
      pinCode: parsed.data.pinCode || undefined,
      locality: parsed.data.locality || undefined,
      orderSubtotalAfterDiscountPaise: parsed.data.orderSubtotalPaise ?? 0,
      prepTimeMinutes: settings.defaultPrepTimeMinutes,
      pickupEnabled: settings.pickupEnabled,
      deliveryEnabled: settings.deliveryEnabled,
    });

    return NextResponse.json({
      ...result,
      centerName: config.centerName,
      pickupAvailable: settings.pickupEnabled,
      storeAddress: settings.storeAddress,
      pickupInstructions: settings.pickupInstructions,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to check delivery serviceability." },
      { status: 500 }
    );
  }
}
