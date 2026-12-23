import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('ðŸ¨ Seeding hospitality + transport...');

  const owner = await prisma.user.findFirst({ where: { email: 'test@example.com' } });
  if (!owner) { console.log('âš ï¸  test@example.com haipo'); return; }
  const tz = await prisma.country.findUnique({ where: { isoCode: 'TZ' } });
  if (!tz) { console.log('âŒ Tanzania haipo'); return; }

  // ---- 1. Accommodation business ----
  let hotelBiz = await prisma.business.findFirst({ where: { name: 'Serengeti Lodge (Demo)' } });
  if (!hotelBiz) {
    hotelBiz = await prisma.business.create({
      data: {
        ownerId: owner.id, countryId: tz.id,
        name: 'Serengeti Lodge (Demo)', status: 'VERIFIED',
        profile: { create: { description: 'Demo lodge', phone: '+255700222222' } },
      },
    });
  }

  let hotel = await prisma.accommodation.findFirst({ where: { businessId: hotelBiz.id, name: 'Serengeti Safari Lodge' } });
  if (!hotel) {
    hotel = await prisma.accommodation.create({
      data: {
        businessId: hotelBiz.id,
        name: 'Serengeti Safari Lodge',
        description: 'Comfortable lodge with views of the Serengeti plains.',
        address: 'Serengeti, Tanzania',
        latitude: -2.3333, longitude: 34.8333,
        status: 'active',
      },
    });
  }

  // Units
  const unitsData = [
    { name: 'Standard Room', capacity: 2, price: 150000 },
    { name: 'Deluxe Room', capacity: 2, price: 250000 },
    { name: 'Family Suite', capacity: 4, price: 400000 },
  ];
  const units: Record<string, any> = {};
  for (const u of unitsData) {
    const existing = await prisma.accommodationUnit.findFirst({ where: { accommodationId: hotel.id, unitName: u.name } });
    const unit = existing ?? await prisma.accommodationUnit.create({
      data: { accommodationId: hotel.id, unitName: u.name, capacity: u.capacity },
    });
    units[u.name] = unit;

    // Rate
    const hasRate = await prisma.accommodationRate.findFirst({ where: { unitId: unit.id } });
    if (!hasRate) {
      await prisma.accommodationRate.create({
        data: {
          unitId: unit.id, currencyCode: 'TZS', priceMinor: BigInt(u.price * 100),
          validFrom: new Date('2026-01-01'), validTo: new Date('2028-12-31'),
        },
      });
    }

    // Availability: 3 units per unit type for next 90 days
    for (let i = 0; i < 90; i++) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i);
      await prisma.accommodationAvailability.upsert({
        where: { unitId_date: { unitId: unit.id, date: d } },
        update: {},
        create: { unitId: unit.id, date: d, availableUnits: 3 },
      });
    }
  }
  console.log('  âœ… Accommodation + units + availability');

  // ---- 2. Transport provider ----
  let transBiz = await prisma.business.findFirst({ where: { name: 'Mavo Rides (Demo)' } });
  if (!transBiz) {
    transBiz = await prisma.business.create({
      data: {
        ownerId: owner.id, countryId: tz.id,
        name: 'Mavo Rides (Demo)', status: 'VERIFIED',
        profile: { create: { description: 'Airport transfers and city rides', phone: '+255700333333' } },
      },
    });
  }

  const cats = ['Taxi', 'Minibus', 'Airport Transfer', 'Car Rental'];
  const catMap: Record<string, any> = {};
  for (let i = 0; i < cats.length; i++) {
    const found = await prisma.transportCategory.findUnique({ where: { name: cats[i] } });
    catMap[cats[i]] = found ?? await prisma.transportCategory.create({ data: { name: cats[i], sortOrder: i + 1 } });
  }

  let provider = await prisma.transportProvider.findFirst({ where: { businessId: transBiz.id } });
  if (!provider) {
    provider = await prisma.transportProvider.create({
      data: {
        businessId: transBiz.id,
        categoryId: catMap['Airport Transfer'].id,
        providerType: 'airport_transfer',
        description: 'Reliable airport pickups in Dar es Salaam and Arusha.',
        phone: '+255700333333',
        serviceAreas: ['Dar es Salaam', 'Arusha', 'Zanzibar'],
        status: 'active',
      },
    });

    await prisma.transportVehicle.create({
      data: { providerId: provider.id, vehicleType: 'Sedan', capacity: 4, plateNumber: 'T123ABC' },
    });
    await prisma.transportVehicle.create({
      data: { providerId: provider.id, vehicleType: 'Van', capacity: 8, plateNumber: 'T456DEF' },
    });

    await prisma.transportService.create({
      data: {
        providerId: provider.id,
        serviceName: 'Airport Transfer',
        description: 'Dar es Salaam Airport to city centre',
        basePriceMinor: BigInt(50000 * 100),
        currencyCode: 'TZS',
      },
    });
  }
  console.log('  âœ… Transport provider + vehicles + services');
  console.log('ðŸŽ‰ Hospitality seed complete!');
}

main()
  .catch((e) => { console.error('âŒ', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
