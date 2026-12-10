// Sprint 4 — Tourism + Business Seed (demo only)
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('🏝️  Seeding tourism + business...');

  // 1. Destination categories (Section 10: Safari, beaches, culture, nature)
  const destCats = [
    { name: 'Safari',  sortOrder: 1 },
    { name: 'Beaches', sortOrder: 2 },
    { name: 'Culture', sortOrder: 3 },
    { name: 'Nature',  sortOrder: 4 },
    { name: 'Mountains', sortOrder: 5 },
  ];
  for (const c of destCats) {
    await prisma.destinationCategory.upsert({ where: { name: c.name }, update: {}, create: c });
  }

  // 2. Business categories (Section 11: Hotels, food, transport, retail)
  const bizCats = [
    { name: 'Hotels & Accommodation', sortOrder: 1 },
    { name: 'Restaurants & Food',     sortOrder: 2 },
    { name: 'Transport',              sortOrder: 3 },
    { name: 'Retail & Shopping',      sortOrder: 4 },
    { name: 'Tour Operators',         sortOrder: 5 },
    { name: 'Entertainment',          sortOrder: 6 },
  ];
  for (const c of bizCats) {
    await prisma.businessCategory.upsert({
      where: { name_parentId: { name: c.name, parentId: null as any } },
      update: {}, create: c,
    }).catch(async () => {
      const existing = await prisma.businessCategory.findFirst({ where: { name: c.name, parentId: null } });
      if (!existing) await prisma.businessCategory.create({ data: c });
    });
  }

  // 3. Destinations — real locations (public info, no fabrication)
  const tz = await prisma.country.findUnique({ where: { isoCode: 'TZ' } });
  const ke = await prisma.country.findUnique({ where: { isoCode: 'KE' } });
  const ug = await prisma.country.findUnique({ where: { isoCode: 'UG' } });

  const destData = [
    // Tanzania
    { country: tz, name: 'Serengeti National Park', cat: 'Safari',  lat: -2.3333, lng: 34.8333,
      desc: 'World-famous national park known for the Great Migration.' },
    { country: tz, name: 'Mount Kilimanjaro', cat: 'Mountains', lat: -3.0674, lng: 37.3556,
      desc: "Africa's highest peak, standing at 5,895m." },
    { country: tz, name: 'Zanzibar Stone Town', cat: 'Culture', lat: -6.1622, lng: 39.1920,
      desc: 'UNESCO World Heritage site with rich Swahili-Arab heritage.' },
    { country: tz, name: 'Nungwi Beach', cat: 'Beaches', lat: -5.7267, lng: 39.2986,
      desc: 'Popular white-sand beach on the northern tip of Zanzibar.' },
    // Kenya
    { country: ke, name: 'Maasai Mara National Reserve', cat: 'Safari', lat: -1.5000, lng: 35.1500,
      desc: 'Home of the Great Migration and abundant wildlife.' },
    { country: ke, name: 'Diani Beach', cat: 'Beaches', lat: -4.2833, lng: 39.5833,
      desc: 'Award-winning white-sand beach on the Indian Ocean.' },
    { country: ke, name: 'Mount Kenya', cat: 'Mountains', lat: -0.1521, lng: 37.3084,
      desc: "Kenya's highest mountain and a UNESCO World Heritage site." },
    // Uganda
    { country: ug, name: 'Bwindi Impenetrable Forest', cat: 'Nature', lat: -1.0667, lng: 29.6667,
      desc: 'Ancient rainforest home to endangered mountain gorillas.' },
    { country: ug, name: 'Murchison Falls National Park', cat: 'Safari', lat: 2.2833, lng: 31.6833,
      desc: "Uganda's largest national park, bisected by the Nile." },
    { country: ug, name: 'Lake Bunyonyi', cat: 'Nature', lat: -1.2833, lng: 29.9167,
      desc: 'One of Africa\'s deepest lakes, dotted with 29 islands.' },
  ];

  for (const d of destData) {
    if (!d.country) continue;
    const cat = await prisma.destinationCategory.findUnique({ where: { name: d.cat } });
    const existing = await prisma.destination.findFirst({ where: { name: d.name } });
    if (existing) continue;

    const loc = await prisma.location.create({
      data: {
        countryId: d.country.id,
        name: d.name,
        latitude: d.lat,
        longitude: d.lng,
      },
    });

    await prisma.destination.create({
      data: {
        locationId: loc.id,
        categoryId: cat?.id,
        name: d.name,
        description: d.desc,
        isFeatured: true,
        status: 'active',
      },
    });
  }
  console.log(`  ✅ ${destData.length} destinations`);

  // 4. Sample business (VERIFIED) for demo — Section 40 Sprint 4 acceptance
  const owner = await prisma.user.findFirst({ where: { email: 'test@example.com' } });
  if (owner && tz) {
    const existing = await prisma.business.findFirst({ where: { name: 'Serengeti Lodge (Demo)' } });
    if (!existing) {
      const biz = await prisma.business.create({
        data: {
          ownerId: owner.id,
          countryId: tz.id,
          name: 'Serengeti Lodge (Demo)',
          status: 'VERIFIED',
          profile: {
            create: {
              description: 'Demo lodge near Serengeti National Park.',
              phone: '+255700000000',
              email: 'info@serengetilodge.example',
            },
          },
        },
      });

      const hotelCat = await prisma.businessCategory.findFirst({ where: { name: 'Hotels & Accommodation' } });
      if (hotelCat) {
        await prisma.businessCategoryLink.create({
          data: { businessId: biz.id, categoryId: hotelCat.id },
        });
      }

      const loc = await prisma.location.create({
        data: {
          countryId: tz.id,
          name: 'Serengeti Lodge',
          address: 'Serengeti, Tanzania',
          latitude: -2.3333,
          longitude: 34.8333,
        },
      });
      await prisma.businessLocation.create({
        data: { businessId: biz.id, locationId: loc.id, isPrimary: true },
      });
    }
  }
  console.log('  ✅ Demo business');
  console.log('🎉 Tourism seed complete!');
}

main()
  .catch((e) => { console.error('❌', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
