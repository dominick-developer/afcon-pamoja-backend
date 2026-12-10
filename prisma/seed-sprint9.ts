import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Sprint 9 models...');

  const testUser = await prisma.user.findFirst({ where: { email: 'test@example.com' } });
  if (!testUser) { console.log('⚠️  test@example.com haipo'); return; }

  // 1. Tour Guides
  const guidesData = [
    {
      name: 'Joseph Mwangi',
      bio: 'Certified safari guide with 10+ years in Serengeti and Ngorongoro.',
      languages: ['English', 'Kiswahili'],
      areas: ['Serengeti', 'Ngorongoro', 'Arusha'],
      phone: '+255700100200',
    },
    {
      name: 'Amina Hassan',
      bio: 'Zanzibar cultural guide specializing in Stone Town heritage tours.',
      languages: ['English', 'Kiswahili', 'Arabic'],
      areas: ['Stone Town', 'Nungwi', 'Paje'],
      phone: '+255700100201',
    },
    {
      name: 'David Ochieng',
      bio: 'Maasai Mara expert guide and wildlife photographer.',
      languages: ['English', 'Kiswahili', 'Dholuo'],
      areas: ['Maasai Mara', 'Nairobi', 'Lake Naivasha'],
      phone: '+254700100202',
    },
  ];

  for (const g of guidesData) {
    const existing = await prisma.tourGuide.findFirst({ where: { name: g.name } });
    if (existing) continue;

    // Create a guide user
    const guideUser = await prisma.user.create({
      data: {
        email: `guide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@demo.local`,
        status: 'ACTIVE',
        profile: { create: { fullName: g.name } },
      },
    });

    await prisma.tourGuide.create({
      data: {
        userId: guideUser.id,
        name: g.name,
        biography: g.bio,
        languages: g.languages,
        serviceAreas: g.areas,
        contactPhone: g.phone,
        verificationStatus: 'verified',
      },
    });
  }
  console.log(`  ✅ ${guidesData.length} tour guides`);

  // 2. Opportunities
  const oppsData = [
    { title: 'Event Volunteers for AFCON 2027', type: 'volunteer', desc: 'Join the organizing team' },
    { title: 'Match Day Stewards', type: 'job', desc: 'Stadium management roles' },
    { title: 'Tourism Ambassadors', type: 'job', desc: 'Guide visitors in TZ, KE, UG' },
    { title: 'Business Partnership Program', type: 'partnership', desc: 'Become an official partner' },
  ];
  for (const o of oppsData) {
    const existing = await prisma.opportunity.findFirst({ where: { title: o.title } });
    if (!existing) {
      await prisma.opportunity.create({
        data: {
          title: o.title,
          type: o.type,
          description: o.desc,
          status: 'active',
          closingAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
    }
  }
  console.log(`  ✅ ${oppsData.length} opportunities`);

  // 3. Advertisements
  const adsData = [
    { title: 'Serengeti Lodge — AFCON Special', placement: 'home_top' },
    { title: 'Pamoja Sports Shop — Jerseys', placement: 'marketplace_banner' },
    { title: 'Pamoja Rides — Airport Transfers', placement: 'sidebar' },
  ];
  for (const a of adsData) {
    const existing = await prisma.advertisement.findFirst({ where: { title: a.title } });
    if (!existing) {
      await prisma.advertisement.create({
        data: {
          title: a.title,
          placement: a.placement,
          budgetMinor: BigInt(50000000),
          currencyCode: 'TZS',
          status: 'active',
        },
      });
    }
  }
  console.log(`  ✅ ${adsData.length} advertisements`);

  // 4. Notification Templates
  const templatesData = [
    { code: 'match_reminder', title: 'Mechi inakuja', body: 'Mechi yako inaanza hivi karibuni!' },
    { code: 'booking_confirmed', title: 'Booking imethibitishwa', body: 'Provider amethibitisha booking yako.' },
    { code: 'order_shipped', title: 'Order imetumwa', body: 'Bidhaa yako iko njiani.' },
    { code: 'subscription_renewal', title: 'Subscription inaisha', body: 'Subscription yako inaisha hivi karibuni.' },
  ];
  for (const t of templatesData) {
    const existing = await prisma.notificationTemplate.findUnique({ where: { templateCode: t.code } });
    if (!existing) {
      await prisma.notificationTemplate.create({
        data: { templateCode: t.code, title: t.title, body: t.body, language: 'sw', channel: 'push', active: true },
      });
    }
  }
  console.log(`  ✅ ${templatesData.length} notification templates`);

  // 5. Content pages (if none)
  const pagesData = [
    { slug: 'about', title: 'Kuhusu AFCON PAMOJA', body: 'AFCON PAMOJA ni jukwaa huru la AFCON 2027.' },
    { slug: 'terms', title: 'Masharti ya Matumizi', body: 'Masharti na sheria za matumizi ya jukwaa.' },
    { slug: 'privacy', title: 'Sera ya Faragha', body: 'Jinsi tunavyolinda data yako.' },
  ];
  for (const p of pagesData) {
    const existing = await prisma.contentPage.findUnique({ where: { slug: p.slug } });
    if (!existing) {
      await prisma.contentPage.create({
        data: { slug: p.slug, title: p.title, body: p.body, language: 'sw', status: 'published' },
      });
    }
  }
  console.log(`  ✅ ${pagesData.length} content pages`);

  console.log('🎉 Sprint 9 seed complete!');
}

main()
  .catch((e) => { console.error('❌', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
