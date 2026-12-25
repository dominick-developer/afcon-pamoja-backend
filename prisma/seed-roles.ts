// prisma/seed-roles.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const ROLES = [
  { name: 'data_operator', description: 'Enters football data (fixtures, scores, events) — cannot approve own work' },
  { name: 'data_verifier', description: 'Verifies/approves football data submitted by operators' },
  { name: 'football_editor', description: 'Editorial decisions on football content and match announcements' },
  { name: 'media_partner_editor', description: 'Media partner — submits news articles' },
  { name: 'team_representative', description: 'Team rep — manages team profile (Phase 7)' },
];

export async function seedRoles() {
  console.log('🔐 Seeding MAVO FAN roles...');
  for (const r of ROLES) {
    const existing = await prisma.role.findUnique({ where: { name: r.name } });
    if (existing) {
      console.log(`  ✓ ${r.name} (exists)`);
      continue;
    }
    await prisma.role.create({ data: { name: r.name, description: r.description, isSystem: true } });
    console.log(`  ✓ ${r.name} (created)`);
  }
  console.log('  ✅ Roles seeded');
}

// Can run standalone: npx ts-node prisma/seed-roles.ts
if (require.main === module) {
  seedRoles()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
}