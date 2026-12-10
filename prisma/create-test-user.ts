import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
const prisma = new PrismaClient();

async function main() {
  const email = 'test@example.com';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log('✅ User ipo tayari:', email);

    // Ensure super_admin + adminUser even if user exists
    const superAdmin = await prisma.role.findUnique({ where: { name: 'super_admin' } });
    if (superAdmin) {
      const hasRole = await prisma.userRole.findFirst({
        where: { userId: existing.id, roleId: superAdmin.id },
      });
      if (!hasRole) {
        await prisma.userRole.create({
          data: { userId: existing.id, roleId: superAdmin.id, status: 'active' },
        });
        console.log('  ✅ Added super_admin role');
      }
      await prisma.adminUser.upsert({
        where: { userId: existing.id },
        update: {},
        create: { userId: existing.id, adminStatus: 'active', mfaEnabled: false },
      });
      console.log('  ✅ AdminUser record ensured');
    }
    return;
  }

  const country = await prisma.country.findUnique({ where: { isoCode: 'TZ' } });
  if (!country) { console.error('❌ Tanzania haipo. Run seed.ts kwanza.'); process.exit(1); }

  const passwordHash = await argon2.hash('password123', { type: argon2.argon2id });

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      profile: {
        create: { fullName: 'Test User', countryId: country.id, language: 'sw' },
      },
      preferences: { create: {} },
      userRoles: {
        create: {
          role: {
            connectOrCreate: {
              where: { name: 'fan' },
              create: { name: 'fan', isSystem: true },
            },
          },
        },
      },
    },
  });

  const superAdmin = await prisma.role.findUnique({ where: { name: 'super_admin' } });
  if (superAdmin) {
    await prisma.userRole.create({
      data: { userId: user.id, roleId: superAdmin.id, status: 'active' },
    }).catch(() => {});

    await prisma.adminUser.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, adminStatus: 'active', mfaEnabled: false },
    });
    console.log('✅ User + super_admin + AdminUser created');
  } else {
    console.log('✅ User created (super_admin role haipo — run seed.ts)');
  }
}

main()
  .catch((e) => { console.error('❌', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
