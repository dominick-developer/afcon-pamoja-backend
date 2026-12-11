import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CURRENCIES = [
  { code: 'TZS', name: 'Tanzanian Shilling', symbol: 'TSh', decimalPlaces: 0 },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh', decimalPlaces: 0 },
  { code: 'UGX', name: 'Ugandan Shilling', symbol: 'USh', decimalPlaces: 0 },
];

const COUNTRIES = [
  {
    isoCode: 'TZ',
    name: 'Tanzania',
    currencyCode: 'TZS',
    timezone: 'Africa/Dar_es_Salaam',
    phonePrefix: '+255',
    defaultLocale: 'sw',
    supportedLocales: ['sw', 'en'],
  },
  {
    isoCode: 'KE',
    name: 'Kenya',
    currencyCode: 'KES',
    timezone: 'Africa/Nairobi',
    phonePrefix: '+254',
    defaultLocale: 'en',
    supportedLocales: ['en', 'sw'],
  },
  {
    isoCode: 'UG',
    name: 'Uganda',
    currencyCode: 'UGX',
    timezone: 'Africa/Kampala',
    phonePrefix: '+256',
    defaultLocale: 'en',
    supportedLocales: ['en', 'sw'],
  },
];

export async function seedCountries() {
  console.log('🌍 Seeding currencies and countries...');

  for (const c of CURRENCIES) {
    await prisma.currency.upsert({
      where: { code: c.code },
      update: c,
      create: c,
    });
  }
  console.log(`  ✅ ${CURRENCIES.length} currencies`);

  for (const c of COUNTRIES) {
    await prisma.country.upsert({
      where: { isoCode: c.isoCode },
      update: c,
      create: c,
    });
  }
  console.log(`  ✅ ${COUNTRIES.length} countries`);
}

if (require.main === module) {
  seedCountries()
    .catch((e) => {
      console.error('❌ Seed failed:', e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}