import { getPublicStorefrontData } from "@/lib/services/catalog.service";
import { isDemoStoreAllowed, isMongoConfigured } from "@/lib/env";
import { SetupRequiredScreen } from "@/components/brand/SetupRequiredScreen";
import { MenuClient } from "@/components/storefront/MenuClient";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  if (!isMongoConfigured() && !isDemoStoreAllowed()) {
    return <SetupRequiredScreen />;
  }
  const data = await getPublicStorefrontData();
  return <MenuClient data={data} />;
}
