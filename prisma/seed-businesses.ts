import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const BUSINESS_CATEGORIES = ['Retail', 'Food & Restaurants', 'Sports Equipment', 'Fashion', 'Electronics', 'Supermarkets', 'General Trading', 'Online Business'];

const BUSINESS_TEMPLATES = [
  { suffix: 'Store', cat: 'Retail' },
  { suffix: 'Restaurant', cat: 'Food & Restaurants' },
  { suffix: 'Sports', cat: 'Sports Equipment' },
  { suffix: 'Fashion', cat: 'Fashion' },
  { suffix: 'Electronics', cat: 'Electronics' },
  { suffix: 'Supermarket', cat: 'Supermarkets' },
  { suffix: 'Traders', cat: 'General Trading' },
  { suffix: 'Online', cat: 'Online Business' },
];

const CITIES_BY_COUNTRY: Record<string, string[]> = {
  TZ: ['Dar es Salaam', 'Arusha', 'Zanzibar City', 'Mwanza', 'Dodoma'],
  KE: ['Nairobi', 'Mombasa', 'Diani', 'Kisumu'],
  UG: ['Kampala', 'Entebbe', 'Jinja'],
};

async function ensureBusinessUser(
  email: string,
  fullName: string,
  countryIso: string,
): Promise<string> {
  const country = await prisma.country.findUnique({ where: { isoCode: countryIso } });
  if (!country) throw new Error(`Country not found: ${countryIso}`);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing.id;

  const passwordHash = await argon2.hash('Test12345', { type: argon2.argon2id });
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      profile: {
        create: { fullName, countryId: country.id, language: country.defaultLocale },
      },
      preferences: { create: {} },
      userRoles: {
        create: {
          role: {
            connectOrCreate: {
              where: { name: 'business' },
              create: { name: 'business', isSystem: true },
            },
          },
        },
      },
    },
  });
  return user.id;
}

export async function seedBusinesses() {
  console.log('ðŸª Seeding business users, businesses, profiles...');

  const countries = await prisma.country.findMany();
  const countryMap = new Map(countries.map((c) => [c.isoCode, c]));

  // 1. Categories
  const catMap = new Map<string, string>();
  for (const name of BUSINESS_CATEGORIES) {
    const existing = await prisma.businessCategory.findFirst({
      where: { name, parentId: null },
    });
    const record =
      existing ??
      (await prisma.businessCategory.create({
        data: { name, sortOrder: BUSINESS_CATEGORIES.indexOf(name) },
      }));
    catMap.set(name, record.id);
  }
  console.log(`  âœ… ${catMap.size} business categories`);

  // 2. Businesses (8 users Ã— 2 = 16 per country â†’ 48 total)
  let bizCount = 0;
  let userCount = 0;
  let idx = 0;

  for (const [iso, cities] of Object.entries(CITIES_BY_COUNTRY)) {
    const country = countryMap.get(iso);
    if (!country) continue;

    for (let u = 0; u < 5; u++) {
      idx++;
      const email = `seed-business-${idx}@mavo-seed.test`;
      const fullName = `Seed Owner ${idx}`;
      const ownerId = await ensureBusinessUser(email, fullName, iso);
      userCount++;

      const template = BUSINESS_TEMPLATES[u % BUSINESS_TEMPLATES.length];
      const city = cities[u % cities.length];
      const cityRec = await prisma.city.findFirst({ where: { countryId: country.id, name: city } });
      const locRec = await prisma.location.findFirst({ where: { countryId: country.id, name: city } });

      const regNum = `SEED-${iso}-${idx.toString().padStart(3, '0')}`;
      const existingBiz = await prisma.business.findFirst({ where: { registrationNumber: regNum } });

      let biz;
      if (existingBiz) {
        biz = existingBiz;
      } else {
        biz = await prisma.business.create({
          data: {
            ownerId,
            countryId: country.id,
            name: `${city} ${template.suffix} ${idx}`,
            registrationNumber: regNum,
            status: 'PENDING', // NEVER VERIFIED for seed data
            profile: {
              create: {
                description: `A sample ${template.cat} business in ${city} for testing.`,
                phone: `+${country.phonePrefix.replace('+', '')}7${(10000000 + idx).toString().slice(-8)}`,
                email,
                logoUrl: `https://picsum.photos/seed/biz${idx}/200/200`,
                coverUrl: `https://picsum.photos/seed/bizcover${idx}/800/400`,
              },
            },
          },
        });
        bizCount++;

        // Category link
        if (catMap.has(template.cat)) {
          await prisma.businessCategoryLink.create({
            data: { businessId: biz.id, categoryId: catMap.get(template.cat)! },
          });
        }

        // Location
        if (locRec) {
          await prisma.businessLocation.create({
            data: {
              businessId: biz.id,
              locationId: locRec.id,
              address: `${city} main street`,
              isPrimary: true,
            },
          });
        }

        // Hours (Mon-Sat 9-18, Sun closed)
        for (let d = 1; d <= 6; d++) {
          await prisma.businessHour.create({
            data: { businessId: biz.id, dayOfWeek: d, openingTime: '09:00', closingTime: '18:00' },
          });
        }
      }
    }
  }
  console.log(`  âœ… ${userCount} business users`);
  console.log(`  âœ… ${bizCount} businesses (status: PENDING)`);
}