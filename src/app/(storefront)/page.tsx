import { getPublicStorefrontData } from "@/lib/services/catalog.service";
import { isDemoStoreAllowed, isMongoConfigured } from "@/lib/env";
import { SetupRequiredScreen } from "@/components/brand/SetupRequiredScreen";
import { HomeClient } from "@/components/storefront/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (!isMongoConfigured() && !isDemoStoreAllowed()) {
    return <SetupRequiredScreen />;
  }
  const data = await getPublicStorefrontData();
  return <HomeClient data={data} />;
}
