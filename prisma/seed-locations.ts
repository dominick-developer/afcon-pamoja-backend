import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const LOCATIONS = {
    TZ: {
        regions: [
            { name: 'Dar es Salaam', cities: [{ name: 'Dar es Salaam', lat: -6.7924, lng: 39.2083 }, { name: 'Kinondoni', lat: -6.7833, lng: 39.2667 }] },
            { name: 'Arusha', cities: [{ name: 'Arusha', lat: -3.3869, lng: 36.6830 }, { name: 'Moshi', lat: -3.3349, lng: 37.3404 }] },
            { name: 'Zanzibar', cities: [{ name: 'Zanzibar City', lat: -6.1659, lng: 39.2026 }, { name: 'Nungwi', lat: -5.7262, lng: 39.2983 }] },
            { name: 'Mwanza', cities: [{ name: 'Mwanza', lat: -2.5164, lng: 32.9175 }] },
            { name: 'Dodoma', cities: [{ name: 'Dodoma', lat: -6.1630, lng: 35.7516 }] },
        ],
    },
    KE: {
        regions: [
            { name: 'Nairobi', cities: [{ name: 'Nairobi', lat: -1.2864, lng: 36.8172 }] },
            { name: 'Mombasa', cities: [{ name: 'Mombasa', lat: -4.0435, lng: 39.6682 }, { name: 'Diani', lat: -4.3217, lng: 39.5775 }] },
            { name: 'Kisumu', cities: [{ name: 'Kisumu', lat: -0.0917, lng: 34.7680 }] },
        ],
    },
    UG: {
        regions: [
            { name: 'Central', cities: [{ name: 'Kampala', lat: 0.3476, lng: 32.5825 }, { name: 'Entebbe', lat: 0.0512, lng: 32.4637 }] },
            { name: 'Eastern', cities: [{ name: 'Jinja', lat: 0.4244, lng: 33.2041 }] },
        ],
    },
};

export async function seedLocations() {
    console.log('📍 Seeding regions and cities...');

    let regionCount = 0;
    let cityCount = 0;
    let locationCount = 0;

    for (const [isoCode, data] of Object.entries(LOCATIONS)) {
        const country = await prisma.country.findUnique({ where: { isoCode } });
        if (!country) continue;

        for (const region of data.regions) {
            const existing = await prisma.region.findFirst({
                where: { countryId: country.id, name: region.name },
            });
            const regionRecord = existing ?? (await prisma.region.create({
                data: { countryId: country.id, name: region.name },
            }));
            if (!existing) regionCount++;

            for (const city of region.cities) {
                const existingCity = await prisma.city.findFirst({
                    where: { countryId: country.id, name: city.name },
                });
                const cityRecord = existingCity ?? (await prisma.city.create({
                    data: { countryId: country.id, regionId: regionRecord.id, name: city.name },
                }));
                if (!existingCity) cityCount++;

                const existingLoc = await prisma.location.findFirst({
                    where: { countryId: country.id, name: city.name },
                });
                if (!existingLoc) {
                    await prisma.location.create({
                        data: {
                            countryId: country.id,
                            cityId: cityRecord.id,
                            name: city.name,
                            address: city.name,
                            latitude: city.lat,
                            longitude: city.lng,
                        },
                    });
                    locationCount++;
                }
            }
        }
    }

    console.log(`  ✅ ${regionCount} regions, ${cityCount} cities, ${locationCount} locations`);
}