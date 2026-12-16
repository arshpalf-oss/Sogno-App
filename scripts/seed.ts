import { getRepository } from "../src/lib/db/repository";
import { buildSeedData } from "../src/lib/db/seed-data";

async function main() {
  const repo = await getRepository();
  const seed = buildSeedData({ includeSampleOrders: process.argv.includes("--with-sample") });

  console.log(`Seeding Sogno database using driver="${repo.driver}"...`);

  await repo.saveStoreSettings(seed.storeSettings);
  await repo.saveDeliveryConfig(seed.deliveryConfig);

  for (const z of seed.deliveryZones) await repo.upsertDeliveryZone(z);
  for (const s of seed.deliverySlots) await repo.upsertDeliverySlot(s);
  for (const a of seed.adminUsers) await repo.upsertAdminUser(a);
  for (const st of seed.staffUsers) await repo.upsertStaffUser(st);
  for (const c of seed.categories) await repo.upsertCategory(c);
  for (const p of seed.products) await repo.upsertProduct(p);
  for (const v of seed.variants) await repo.upsertVariant(v);
  for (const inv of seed.inventory) await repo.upsertInventory(inv);
  for (const cpn of seed.coupons) await repo.upsertCoupon(cpn);

  console.log("Seed complete!");
  console.log(`  Categories: ${seed.categories.length}`);
  console.log(`  Products:   ${seed.products.length}`);
  console.log(`  Variants:   ${seed.variants.length}`);
  console.log(`  Zones:      ${seed.deliveryZones.length}`);
  console.log(`  Slots:      ${seed.deliverySlots.length}`);
  console.log(`  Owner email: ${seed.adminUsers[0].email}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
