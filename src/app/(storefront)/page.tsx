import { getPublicStorefrontData } from "@/lib/services/catalog.service";
import { HomeClient } from "@/components/storefront/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getPublicStorefrontData();
  return <HomeClient data={data} />;
}
