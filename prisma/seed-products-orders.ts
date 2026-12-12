import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PRODUCTS_BY_CAT: Record<string, { name: string; priceMinor: number }[]> = {
  Retail: [
    { name: 'Cotton T-Shirt', priceMinor: 15000 },
    { name: 'Leather Wallet', priceMinor: 35000 },
    { name: 'Canvas Bag', priceMinor: 25000 },
  ],
  'Food & Restaurants': [
    { name: 'Chicken Pilau', priceMinor: 8000 },
    { name: 'Beef Samosa (6pcs)', priceMinor: 5000 },
    { name: 'Fresh Juice', priceMinor: 3000 },
  ],
  'Sports Equipment': [
    { name: 'Football (Size 5)', priceMinor: 45000 },
    { name: 'Training Cones (10pcs)', priceMinor: 20000 },
    { name: 'Sports Jersey', priceMinor: 55000 },
  ],
  Fashion: [
    { name: 'Ankara Dress', priceMinor: 65000 },
    { name: 'Kente Scarf', priceMinor: 25000 },
    { name: 'Leather Sandals', priceMinor: 40000 },
  ],
  Electronics: [
    { name: 'USB-C Cable', priceMinor: 12000 },
    { name: 'Power Bank 10000mAh', priceMinor: 55000 },
    { name: 'Wireless Earbuds', priceMinor: 85000 },
  ],
  Supermarkets: [
    { name: 'Rice 5kg', priceMinor: 15000 },
    { name: 'Cooking Oil 2L', priceMinor: 12000 },
    { name: 'Soap (3-pack)', priceMinor: 6000 },
  ],
  'General Trading': [
    { name: 'Plastic Chair', priceMinor: 18000 },
    { name: 'Broom', priceMinor: 4000 },
    { name: 'Bucket 20L', priceMinor: 8000 },
  ],
  'Online Business': [
    { name: 'E-Book Bundle', priceMinor: 5000 },
    { name: 'Online Course', priceMinor: 35000 },
    { name: 'Digital Template', priceMinor: 8000 },
  ],
};

export async function seedProductsOrders() {
  console.log('📦 Seeding products, variants, orders...');

  const businesses = await prisma.business.findMany({
    where: { status: 'PENDING' },
    include: { categoryLinks: { include: { category: true } }, country: true },
  });

  let productCount = 0;
  let variantCount = 0;
  let orderCount = 0;

  for (const biz of businesses) {
    const cat = biz.categoryLinks[0]?.category.name ?? 'General Trading';
    const products = PRODUCTS_BY_CAT[cat] ?? PRODUCTS_BY_CAT['General Trading'];

    for (let p = 0; p < products.length; p++) {
      const template = products[p];
      const sku = `SEED-${biz.id.slice(0, 8)}-${p}`;
      const existing = await prisma.productVariant.findUnique({ where: { sku } });
      if (existing) continue;

      const product = await prisma.product.create({
        data: {
          businessId: biz.id,
          name: `${template.name}`,
          description: `Sample product for ${biz.name}`,
          status: 'ACTIVE',
          media: {
            create: {
              mediaUrl: `https://picsum.photos/seed/prod${p}${biz.id.slice(0, 6)}/400/400`,
            },
          },
        },
      });
      productCount++;

      for (const biz of businesses) {
        const cat = biz.categoryLinks[0]?.category.name ?? 'General Trading';
        const products = PRODUCTS_BY_CAT[cat] ?? PRODUCTS_BY_CAT['General Trading'];

        for (let p = 0; p < products.length; p++) {
          const template = products[p];

          // FIX: Unda SKU ya kipekee kwa kutumia product ID (UUID) badala ya index tu
          // Hii inazuia "Unique constraint failed on sku" ikiwa seed inarudiwa
          const sku = `SEED-${biz.id.slice(0, 8)}-${p}-${Math.random().toString(36).substring(2, 8)}`;

          const existing = await prisma.productVariant.findFirst({
            where: { sku },
          });
          if (existing) continue;

          const product = await prisma.product.create({
            data: {
              businessId: biz.id,
              name: `${template.name}`,
              description: `Sample product for ${biz.name}`,
              status: 'ACTIVE',
              media: {
                create: {
                  mediaUrl: `https://picsum.photos/seed/prod${p}${biz.id.slice(0, 6)}/400/400`,
                },
              },
            },
          });
          productCount++;

          // Hapa ndipo code yako ilipoanzia
          const currency = biz.country.currencyCode;
          const variant = await prisma.productVariant.create({
            data: {
              productId: product.id,
              sku, // Sasa sku ni ya kipekee kila mara
              name: 'Standard',
              priceMinor: BigInt(template.priceMinor),
              currency,
              inventory: {
                create: { quantity: 50, reservedQuantity: 0 },
              },
            },
          });
          variantCount++;
        }
      }
  console.log(`  ✅ ${productCount} products`);
  console.log(`  ✅ ${variantCount} variants + inventory`);

  // Orders (5 per business, no fake sales — just PENDING/CONFIRMED)
  const buyers = await prisma.user.findMany({
    where: { email: { startsWith: 'seed-business' } },
    take: 10,
  });

  for (let i = 0; i < businesses.length && i < 40; i++) {
    const biz = businesses[i];
    const buyer = buyers[i % buyers.length];
    const variants = await prisma.productVariant.findMany({
      where: { product: { businessId: biz.id } },
      take: 2,
    });
    if (variants.length === 0) continue;

    const orderNumber = `SEED-ORD-${i.toString().padStart(5, '0')}`;
    const existing = await prisma.order.findUnique({ where: { orderNumber } });
    if (existing) continue;

    const subtotal = variants.reduce(
      (sum, v) => sum + Number(v.priceMinor) * 2,
      0,
    );

    await prisma.order.create({
      data: {
        userId: buyer.id,
        businessId: biz.id,
        orderNumber,
        currencyCode: biz.country.currencyCode,
        subtotalMinor: BigInt(subtotal),
        totalMinor: BigInt(subtotal),
        status: i % 3 === 0 ? 'PENDING' : i % 3 === 1 ? 'CONFIRMED' : 'PROCESSING',
        deliveryAddress: 'Sample delivery address',
        items: {
          create: variants.map((v) => ({
            variantId: v.id,
            quantity: 2,
            unitPriceMinor: v.priceMinor,
            currencyCode: v.currency,
            subtotalMinor: BigInt(Number(v.priceMinor) * 2),
          })),
        },
      },
    });
    orderCount++;
  }
  console.log(`  ✅ ${orderCount} orders (no fake sales totals)`);
}