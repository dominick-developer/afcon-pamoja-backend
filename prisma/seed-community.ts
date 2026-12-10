import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('📣 Seeding community + events...');

  const testUser = await prisma.user.findFirst({ where: { email: 'test@example.com' } });
  if (!testUser) { console.log('⚠️  test@example.com haipo'); return; }

  // ---- 1. Sample posts ----
  const postsData = [
    'Karibu AFCON PAMOJA 2027! Niko tayari kwa mechi za kusisimua. 🇹🇿⚽',
    'Nani atashinda AFCON 2027? Nitarudia hii post baada ya fainali! 😎',
    'Serengeti iko tayari kuwakaribisha mashabiki wote. Karibuni Tanzania! 🌍',
  ];
  const posts: any[] = [];
  for (const content of postsData) {
    const existing = await prisma.post.findFirst({ where: { content, userId: testUser.id } });
    const p = existing ?? await prisma.post.create({ data: { userId: testUser.id, content } });
    posts.push(p);
  }
  console.log(`  ✅ ${posts.length} posts`);

  // ---- 2. Fan groups ----
  const groupsData = [
    { name: 'Taifa Stars Fans', description: 'Mashabiki wa timu ya Tanzania' },
    { name: 'Harambee Stars', description: 'Kenya national team fans' },
    { name: 'Uganda Cranes', description: 'Uganda national team fans' },
  ];
  for (const g of groupsData) {
    const existing = await prisma.fanGroup.findFirst({ where: { name: g.name } });
    if (!existing) {
      await prisma.fanGroup.create({
        data: { name: g.name, description: g.description, createdBy: testUser.id },
      });
    }
  }
  console.log(`  ✅ ${groupsData.length} fan groups`);

  // ---- 3. Event categories ----
  const evCats = [
    { name: 'Fan Zone',     sortOrder: 1 },
    { name: 'Watch Party',  sortOrder: 2 },
    { name: 'Cultural',     sortOrder: 3 },
    { name: 'Concert',      sortOrder: 4 },
  ];
  const catMap: Record<string, any> = {};
  for (const c of evCats) {
    const found = await prisma.eventCategory.findUnique({ where: { name: c.name } });
    catMap[c.name] = found ?? await prisma.eventCategory.create({ data: c });
  }
  console.log(`  ✅ ${evCats.length} event categories`);

  // ---- 4. Sample events ----
  const tz = await prisma.country.findUnique({ where: { isoCode: 'TZ' } });
  const eventsData = [
    {
      name: 'AFCON 2027 Kickoff Fan Zone — Dar es Salaam',
      description: 'Opening fan zone with live music, food, and big screens for the opening match.',
      category: 'Fan Zone',
      location: 'Mnazi Mmoja Grounds, Dar es Salaam',
      lat: -6.8161, lng: 39.2804,
      startAt: new Date('2027-06-01T14:00:00Z'),
      endAt:   new Date('2027-06-01T23:00:00Z'),
      capacity: 5000,
    },
    {
      name: 'Pamoja Watch Party — Nairobi',
      description: 'Community watch party for the group stage matches with fellow fans.',
      category: 'Watch Party',
      location: 'KICC Grounds, Nairobi',
      lat: -1.2864, lng: 36.8219,
      startAt: new Date('2027-06-05T16:00:00Z'),
      endAt:   new Date('2027-06-05T22:00:00Z'),
      capacity: 2000,
    },
    {
      name: 'Kampala Cultural Night',
      description: 'Celebrate East African culture with music, dance, and food from Uganda, Kenya, and Tanzania.',
      category: 'Cultural',
      location: 'Ndere Centre, Kampala',
      lat: 0.3476, lng: 32.5825,
      startAt: new Date('2027-06-10T18:00:00Z'),
      endAt:   new Date('2027-06-10T23:30:00Z'),
      capacity: 800,
    },
    {
      name: 'Pamoja Concert — Zanzibar',
      description: 'Live music concert featuring top East African artists to celebrate AFCON 2027.',
      category: 'Concert',
      location: 'Forodhani Gardens, Stone Town, Zanzibar',
      lat: -6.1622, lng: 39.1920,
      startAt: new Date('2027-06-15T19:00:00Z'),
      endAt:   new Date('2027-06-15T23:59:00Z'),
      capacity: 3000,
    },
  ];

  for (const e of eventsData) {
    const existing = await prisma.event.findFirst({ where: { name: e.name } });
    if (!existing) {
      await prisma.event.create({
        data: {
          organizerUserId: testUser.id,
          categoryId: catMap[e.category]?.id,
          name: e.name,
          description: e.description,
          location: e.location,
          latitude: e.lat,
          longitude: e.lng,
          startAt: e.startAt,
          endAt: e.endAt,
          capacity: e.capacity,
          status: 'published',
        },
      });
    }
  }
  console.log(`  ✅ ${eventsData.length} events`);
  console.log('🎉 Community seed complete!');
}

main()
  .catch((e) => { console.error('❌', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
