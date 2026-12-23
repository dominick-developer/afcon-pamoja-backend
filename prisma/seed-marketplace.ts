// Sprint 5 â€” Marketplace demo seed
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('ðŸ›’ Seeding marketplace...');

  // 1. Product categories
  const cats = [
    { name: 'Jerseys & Apparel', sortOrder: 1 },
    { name: 'Football Gear',     sortOrder: 2 },
    { name: 'Souvenirs',         sortOrder: 3 },
    { name: 'Accessories',       sortOrder: 4 },
  ];
  const catMap: Record<string, any> = {};
  for (const c of cats) {
    const found = await prisma.productCategory.findFirst({ where: { name: c.name, parentId: null } });
    const cat = found ?? await prisma.productCategory.create({ data: c });
    catMap[c.name] = cat;
  }
  console.log(`  âœ… ${cats.length} categories`);

  // 2. Seller business â€” Mavo Sports Shop (owned by test@example.com)
  const owner = await prisma.user.findFirst({ where: { email: 'test@example.com' } });
  if (!owner) {
    console.log('  âš ï¸  test@example.com haipo. Endesha seed-tourism kwanza.');
    return;
  }

  const tz = await prisma.country.findUnique({ where: { isoCode: 'TZ' } });
  if (!tz) { console.log('  âŒ Tanzania haipo'); return; }

  let shop = await prisma.business.findFirst({ where: { name: 'Mavo Sports Shop (Demo)' } });
  if (!shop) {
    shop = await prisma.business.create({
      data: {
        ownerId: owner.id,
        countryId: tz.id,
        name: 'Mavo Sports Shop (Demo)',
        status: 'VERIFIED',
        profile: {
          create: {
            description: 'Demo sports shop for MAVO AFRICA marketplace.',
            phone: '+255700111111',
            email: 'shop@mavoafrica.example',
          },
        },
      },
    });

    const retailCat = await prisma.businessCategory.findFirst({ where: { name: 'Retail & Shopping' } });
    if (retailCat) {
      await prisma.businessCategoryLink.create({ data: { businessId: shop.id, categoryId: retailCat.id } });
    }
  }

  // 3. Products with variants
  const productsData = [
    { name: 'MAVO Africa Home Jersey', cat: 'Jerseys & Apparel', priceMinor: 5000000, currency: 'TZS', qty: 100, sku: 'JERSEY-001', variantName: 'Size M' },
    { name: 'MAVO Africa Away Jersey', cat: 'Jerseys & Apparel', priceMinor: 5000000, currency: 'TZS', qty: 80, sku: 'JERSEY-002', variantName: 'Size L' },
    { name: 'Mavo Football (Size 5)', cat: 'Football Gear', priceMinor: 3500000, currency: 'TZS', qty: 50, sku: 'BALL-001', variantName: 'Standard' },
    { name: 'Kenya Scarf', cat: 'Souvenirs', priceMinor: 1500000, currency: 'TZS', qty: 200, sku: 'SCARF-KE', variantName: 'One Size' },
    { name: 'Tanzania Cap', cat: 'Accessories', priceMinor: 1200000, currency: 'TZS', qty: 150, sku: 'CAP-TZ', variantName: 'Adjustable' },
  ];

  for (const p of productsData) {
    const existing = await prisma.product.findFirst({ where: { name: p.name, businessId: shop.id } });
    if (existing) continue;

    const product = await prisma.product.create({
      data: {
        businessId: shop.id,
        categoryId: catMap[p.cat]?.id,
        name: p.name,
        description: `Demo product â€” ${p.name}`,
        status: 'ACTIVE',
      },
    });

    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        sku: p.sku,
        name: p.variantName,
        priceMinor: BigInt(p.priceMinor),
        currency: p.currency,
      },
    });

    await prisma.inventory.create({
      data: { variantId: variant.id, quantity: p.qty },
    });
  }
  console.log(`  âœ… ${productsData.length} products + inventory`);
  console.log('ðŸŽ‰ Marketplace seed complete!');
}

main()
  .catch((e) => { console.error('âŒ', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
