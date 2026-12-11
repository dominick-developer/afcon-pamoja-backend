import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CATEGORIES = ['Safari', 'Beach', 'Mountain', 'Cultural', 'City'];

const DESTINATIONS = [
  // Tanzania
  { name: 'Serengeti National Park', countryIso: 'TZ', city: 'Arusha', cat: 'Safari', desc: 'World-famous wildlife migration' },
  { name: 'Ngorongoro Crater', countryIso: 'TZ', city: 'Arusha', cat: 'Safari', desc: 'UNESCO World Heritage crater' },
  { name: 'Mount Kilimanjaro', countryIso: 'TZ', city: 'Moshi', cat: 'Mountain', desc: "Africa's highest peak" },
  { name: 'Zanzibar Stone Town', countryIso: 'TZ', city: 'Zanzibar City', cat: 'Cultural', desc: 'Historic Swahili trading town' },
  { name: 'Nungwi Beach', countryIso: 'TZ', city: 'Nungwi', cat: 'Beach', desc: 'Pristine white sand beach' },
  { name: 'Dar es Salaam City', countryIso: 'TZ', city: 'Dar es Salaam', cat: 'City', desc: 'Vibrant coastal commercial hub' },
  { name: 'Lake Manyara', countryIso: 'TZ', city: 'Arusha', cat: 'Safari', desc: 'Famous for tree-climbing lions' },
  { name: 'Tarangire National Park', countryIso: 'TZ', city: 'Arusha', cat: 'Safari', desc: 'Elephant herds and baobabs' },
  { name: 'Mafia Island', countryIso: 'TZ', city: 'Zanzibar City', cat: 'Beach', desc: 'Diving and whale sharks' },
  { name: 'Ruaha National Park', countryIso: 'TZ', city: 'Dodoma', cat: 'Safari', desc: 'Untouched wilderness' },
  // Kenya
  { name: 'Maasai Mara', countryIso: 'KE', city: 'Nairobi', cat: 'Safari', desc: 'Great migration spectacle' },
  { name: 'Diani Beach', countryIso: 'KE', city: 'Diani', cat: 'Beach', desc: 'Award-winning white beach' },
  { name: 'Mount Kenya', countryIso: 'KE', city: 'Nairobi', cat: 'Mountain', desc: 'Snow-capped volcanic peak' },
  { name: 'Amboseli National Park', countryIso: 'KE', city: 'Nairobi', cat: 'Safari', desc: 'Elephants with Kilimanjaro views' },
  { name: 'Nairobi National Park', countryIso: 'KE', city: 'Nairobi', cat: 'Safari', desc: 'Wildlife near the city' },
  { name: 'Lamu Old Town', countryIso: 'KE', city: 'Mombasa', cat: 'Cultural', desc: 'UNESCO Swahili island town' },
  { name: 'Tsavo East', countryIso: 'KE', city: 'Mombasa', cat: 'Safari', desc: 'Vast savannah wilderness' },
  { name: 'Lake Nakuru', countryIso: 'KE', city: 'Nairobi', cat: 'Safari', desc: 'Flamingo-filled rift lake' },
  { name: 'Hell\'s Gate', countryIso: 'KE', city: 'Nairobi', cat: 'Mountain', desc: 'Dramatic volcanic gorge' },
  { name: 'Mombasa Old Town', countryIso: 'KE', city: 'Mombasa', cat: 'Cultural', desc: 'Historic coastal Swahili city' },
  // Uganda
  { name: 'Bwindi Impenetrable Forest', countryIso: 'UG', city: 'Kampala', cat: 'Safari', desc: 'Mountain gorilla trekking' },
  { name: 'Murchison Falls', countryIso: 'UG', city: 'Jinja', cat: 'Safari', desc: 'Powerful Nile waterfall' },
  { name: 'Queen Elizabeth NP', countryIso: 'UG', city: 'Kampala', cat: 'Safari', desc: 'Tree-climbing lions, crater lakes' },
  { name: 'Lake Bunyonyi', countryIso: 'UG', city: 'Kampala', cat: 'Beach', desc: 'Bilharzia-free lake with islands' },
  { name: 'Kampala City', countryIso: 'UG', city: 'Kampala', cat: 'City', desc: 'Buzzing East African capital' },
  { name: 'Jinja Source of the Nile', countryIso: 'UG', city: 'Jinja', cat: 'Cultural', desc: 'Where the Nile begins' },
  { name: 'Rwenzori Mountains', countryIso: 'UG', city: 'Kampala', cat: 'Mountain', desc: 'Mountains of the Moon' },
  { name: 'Kibale Forest', countryIso: 'UG', city: 'Kampala', cat: 'Safari', desc: 'Chimpanzee tracking' },
  { name: 'Ssese Islands', countryIso: 'UG', city: 'Entebbe', cat: 'Beach', desc: 'Island paradise on Lake Victoria' },
  { name: 'Mgahinga Gorilla NP', countryIso: 'UG', city: 'Kampala', cat: 'Safari', desc: 'Gorilla and golden monkey trekking' },
];

const ACTIVITIES: Record<string, string[]> = {
  Safari: ['Game Drive', 'Walking Safari', 'Bird Watching', 'Photography Safari'],
  Beach: ['Snorkeling', 'Dhow Cruise', 'Sunset Walk', 'Diving'],
  Mountain: ['Hiking', 'Summit Trek', 'Mountain Biking', 'Rock Climbing'],
  Cultural: ['Museum Tour', 'Village Visit', 'Cooking Class', 'Music Performance'],
  City: ['City Walk', 'Market Tour', 'Street Food Tour', 'Art Gallery'],
};

export async function seedTourism() {
  console.log('🏝️  Seeding tourism (categories, destinations, activities)...');

  const countries = await prisma.country.findMany();
  const countryMap = new Map(countries.map((c) => [c.isoCode, c.id]));

  // 1. Categories
  const catMap = new Map<string, string>();
  for (const name of CATEGORIES) {
    const existing = await prisma.destinationCategory.findUnique({ where: { name } });
    const record =
      existing ??
      (await prisma.destinationCategory.create({
        data: { name, sortOrder: CATEGORIES.indexOf(name) },
      }));
    catMap.set(name, record.id);
  }
  console.log(`  ✅ ${catMap.size} categories`);

  // 2. Destinations
  let destCount = 0;
  for (const d of DESTINATIONS) {
    const countryId = countryMap.get(d.countryIso);
    if (!countryId) continue;
    const city = await prisma.city.findFirst({
      where: { countryId, name: d.city },
    });
    if (!city) continue;
    const location = await prisma.location.findFirst({
      where: { countryId, name: d.city },
    });
    if (!location) continue;

    const existing = await prisma.destination.findFirst({
      where: { locationId: location.id, name: d.name },
    });
    if (existing) continue;

    const dest = await prisma.destination.create({
      data: {
        locationId: location.id,
        categoryId: catMap.get(d.cat) ?? null,
        name: d.name,
        description: d.desc,
        coverUrl: `https://picsum.photos/seed/${encodeURIComponent(d.name)}/800/600`,
        isFeatured: destCount < 5,
      },
    });
    destCount++;

    // Media (2 per destination)
    for (let m = 0; m < 2; m++) {
      await prisma.destinationMedia.create({
        data: {
          destinationId: dest.id,
          mediaUrl: `https://picsum.photos/seed/${encodeURIComponent(d.name)}-${m}/800/600`,
          sortOrder: m,
        },
      });
    }

    // Activities (2-3 per destination)
    const acts = ACTIVITIES[d.cat] ?? [];
    for (let a = 0; a < Math.min(3, acts.length); a++) {
      await prisma.tourismActivity.create({
        data: { destinationId: dest.id, name: acts[a] },
      });
    }
  }
  console.log(`  ✅ ${destCount} destinations (with media + activities)`);
}