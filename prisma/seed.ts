import { PrismaClient } from '@prisma/client';
import { seedCountries } from './seed-countries';
import { seedLocations } from './seed-locations';
import { seedFootball } from './seed-football';
import { seedTourism } from './seed-tourism';
import { seedBusinesses } from './seed-businesses';
import { seedProductsOrders } from './seed-products-orders';
import { seedCommunity } from './seed-community';
import { seedSubscriptionPlans } from './seed-subscription-plans';

const prisma = new PrismaClient();

const SEED_STEPS = [
  { name: '1. Countries + Currencies', fn: seedCountries },
  { name: '2. Locations', fn: seedLocations },
  { name: '3. Football', fn: seedFootball },
  { name: '4. Tourism', fn: seedTourism },
  { name: '5. Businesses', fn: seedBusinesses },
  { name: '6. Products + Orders', fn: seedProductsOrders },
  { name: '7. Community', fn: seedCommunity },
  { name: '8. Subscription plans', fn: seedSubscriptionPlans },
];

async function main() {
  console.log('ðŸš€ MAVO AFRICA â€” Full Seeding\n');
  const start = Date.now();
  for (const step of SEED_STEPS) {
    console.log(`\nâ–¶ï¸  ${step.name}`);
    try {
      await step.fn();
    } catch (e) {
      console.error(`âŒ Step "${step.name}" failed:`, e);
      process.exit(1);
    }
  }
  const duration = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`\nâœ¨ All seeds complete in ${duration}s`);
}

main()
  .catch((e) => {
    console.error('âŒ Seeding failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());