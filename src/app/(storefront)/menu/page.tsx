import { getPublicStorefrontData } from "@/lib/services/catalog.service";
import { MenuClient } from "@/components/storefront/MenuClient";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const data = await getPublicStorefrontData();
  return <MenuClient data={data} />;
}
