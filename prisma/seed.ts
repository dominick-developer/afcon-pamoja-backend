// ============================================================
// AFCON PAMOJA 2027 — Seed Data
// Idempotent: can be run multiple times safely
// ============================================================

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // ---------- CURRENCIES ----------
  const currencies = [
    { code: 'TZS', name: 'Tanzanian Shilling',  symbol: 'TSh', decimalPlaces: 0 },
    { code: 'KES', name: 'Kenyan Shilling',     symbol: 'KSh', decimalPlaces: 2 },
    { code: 'UGX', name: 'Ugandan Shilling',    symbol: 'USh', decimalPlaces: 0 },
    { code: 'USD', name: 'US Dollar',           symbol: '$',   decimalPlaces: 2 },
  ];
  for (const c of currencies) {
    await prisma.currency.upsert({
      where: { code: c.code },
      update: {},
      create: c,
    });
  }
  console.log(`  ✅ ${currencies.length} currencies`);

  // ---------- COUNTRIES ----------
  const countries = [
    {
      isoCode: 'TZ', name: 'Tanzania', currencyCode: 'TZS',
      timezone: 'Africa/Dar_es_Salaam', phonePrefix: '+255',
      defaultLocale: 'sw', supportedLocales: ['sw', 'en'],
    },
    {
      isoCode: 'KE', name: 'Kenya', currencyCode: 'KES',
      timezone: 'Africa/Nairobi', phonePrefix: '+254',
      defaultLocale: 'en', supportedLocales: ['en', 'sw'],
    },
    {
      isoCode: 'UG', name: 'Uganda', currencyCode: 'UGX',
      timezone: 'Africa/Kampala', phonePrefix: '+256',
      defaultLocale: 'en', supportedLocales: ['en', 'sw'],
    },
  ];
  for (const c of countries) {
    await prisma.country.upsert({
      where: { isoCode: c.isoCode },
      update: {},
      create: c,
    });
  }
  console.log(`  ✅ ${countries.length} countries`);

  // ---------- ROLES ----------
  const roles = [
    { name: 'fan',           description: 'Public user (fan/tourist)' },
    { name: 'seller',        description: 'Marketplace seller' },
    { name: 'hotel_owner',   description: 'Accommodation provider' },
    { name: 'transport_provider', description: 'Transport provider' },
    { name: 'event_organizer', description: 'Event organizer' },
    { name: 'tour_guide',    description: 'Tour guide' },
    { name: 'moderator',     description: 'Community moderator' },
    { name: 'country_admin', description: 'Country-level administrator' },
    { name: 'super_admin',   description: 'Global administrator' },
  ];
  for (const r of roles) {
    await prisma.role.upsert({
      where: { name: r.name },
      update: {},
      create: { ...r, isSystem: true },
    });
  }
  console.log(`  ✅ ${roles.length} roles`);

  // ---------- PERMISSIONS ----------
  const permissions = [
    // Users
    'user.read', 'user.update', 'user.suspend', 'user.delete',
    // Businesses
    'business.read', 'business.create', 'business.verify', 'business.suspend',
    // Marketplace
    'product.create', 'product.update', 'product.delete',
    'order.read', 'order.update', 'order.refund',
    // Payments
    'payment.read', 'payment.refund',
    // Subscriptions
    'subscription.read', 'subscription.manage',
    // Content
    'content.create', 'content.update', 'content.delete', 'content.publish',
    // Admin
    'admin.dashboard', 'admin.settings', 'admin.audit_log',
    // Community
    'community.moderate',
  ];
  for (const p of permissions) {
    await prisma.permission.upsert({
      where: { code: p },
      update: {},
      create: { code: p, description: p },
    });
  }
  console.log(`  ✅ ${permissions.length} permissions`);

  // ---------- ROLE-PERMISSION MAPPING ----------
  const superAdmin = await prisma.role.findUnique({ where: { name: 'super_admin' } });
  const allPerms = await prisma.permission.findMany();

  if (superAdmin) {
    for (const perm of allPerms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: superAdmin.id, permissionId: perm.id } },
        update: {},
        create: { roleId: superAdmin.id, permissionId: perm.id },
      });
    }
  }

  const countryAdmin = await prisma.role.findUnique({ where: { name: 'country_admin' } });
  if (countryAdmin) {
    const countryAdminPerms = allPerms.filter(p =>
      !p.code.startsWith('admin.settings') &&
      !p.code.startsWith('user.delete')
    );
    for (const perm of countryAdminPerms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: countryAdmin.id, permissionId: perm.id } },
        update: {},
        create: { roleId: countryAdmin.id, permissionId: perm.id },
      });
    }
  }

  const moderator = await prisma.role.findUnique({ where: { name: 'moderator' } });
  if (moderator) {
    const modPerms = allPerms.filter(p => p.code === 'community.moderate');
    for (const perm of modPerms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: moderator.id, permissionId: perm.id } },
        update: {},
        create: { roleId: moderator.id, permissionId: perm.id },
      });
    }
  }
  console.log(`  ✅ Role-permission mappings`);

  // ---------- SUBSCRIPTION PLANS ----------
  for (const country of ['TZS', 'KES', 'UGX']) {
    const plans = [
      { name: 'Free',         price: 0,     billingPeriod: 'monthly' },
      { name: 'Starter',      price: 20000, billingPeriod: 'monthly' },
      { name: 'Professional', price: 50000, billingPeriod: 'monthly' },
    ];
    for (const p of plans) {
      await prisma.subscriptionPlan.upsert({
        where: { name_currencyCode_billingPeriod: {
          name: p.name, currencyCode: country, billingPeriod: p.billingPeriod,
        }},
        update: {},
        create: {
          name: p.name,
          price: p.price,
          currencyCode: country,
          billingPeriod: p.billingPeriod,
          features: { tier: p.name.toLowerCase() },
        },
      });
    }
  }
  console.log(`  ✅ Subscription plans (TZ, KE, UG)`);

  // ---------- HOMEPAGE SECTIONS (defaults) ----------
  const sections = [
    'featured_football', 'upcoming_matches', 'explore_countries',
    'recommended_destinations', 'nearby_businesses', 'popular_accommodation',
    'marketplace_highlights', 'upcoming_events', 'business_opportunities',
    'featured_announcements',
  ];
  for (let i = 0; i < sections.length; i++) {
    await prisma.homepageSection.upsert({
      where: { sectionKey_countryId: { sectionKey: sections[i], countryId: null as any } },
      update: {},
      create: { sectionKey: sections[i], sortOrder: i, isActive: true },
    }).catch(async () => {
      // Fallback: handle null in unique constraint
      const existing = await prisma.homepageSection.findFirst({
        where: { sectionKey: sections[i], countryId: null },
      });
      if (!existing) {
        await prisma.homepageSection.create({
          data: { sectionKey: sections[i], sortOrder: i, isActive: true },
        });
      }
    });
  }
  console.log(`  ✅ Homepage sections`);

  console.log('\n🎉 Seed complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
