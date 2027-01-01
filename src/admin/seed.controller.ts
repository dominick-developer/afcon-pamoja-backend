import { Body, Controller, Headers, Post, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../database/prisma.service';
import { Public } from '../common/decorators/public.decorator';
import { seedCountries } from '../../prisma/seed-countries';
import { seedLocations } from '../../prisma/seed-locations';
import { seedFootball } from '../../prisma/seed-football';
import { seedTourism } from '../../prisma/seed-tourism';
import { seedBusinesses } from '../../prisma/seed-businesses';
import { seedProductsOrders } from '../../prisma/seed-products-orders';
import { seedCommunity } from '../../prisma/seed-community';
import { seedSubscriptionPlans } from '../../prisma/seed-subscription-plans';

@ApiTags('Admin')
@Controller('admin/seed')
export class SeedController {
  constructor(private readonly prisma: PrismaService) { }

  @Public()  // ← MUHIMU: inaruhusu request kupita JwtAuthGuard
  @Post()
  async runSeed(@Headers('x-seed-token') token: string) {
    const expected = process.env.SEED_TOKEN ?? '';
    const supplied = Buffer.from(token ?? '');
    const configured = Buffer.from(expected);
    const valid =
      configured.length > 0 &&
      supplied.length === configured.length &&
      timingSafeEqual(supplied, configured);
    if (!valid) {
      throw new UnauthorizedException('Invalid seed token');
    }

    const results: string[] = [];

    try {
      await seedCountries();
      results.push('countries');
    } catch (e: any) {
      results.push(`countries failed: ${e.message}`);
    }

    try {
      await seedLocations();
      results.push('locations');
    } catch (e: any) {
      results.push(`locations failed: ${e.message}`);
    }

    try {
      await seedFootball();
      results.push('football');
    } catch (e: any) {
      results.push(`football failed: ${e.message}`);
    }

    try {
      await seedTourism();
      results.push('tourism');
    } catch (e: any) {
      results.push(`tourism failed: ${e.message}`);
    }

    try {
      await seedBusinesses();
      results.push('businesses');
    } catch (e: any) {
      results.push(`businesses failed: ${e.message}`);
    }

    try {
      await seedProductsOrders();
      results.push('products-orders');
    } catch (e: any) {
      results.push(`products-orders failed: ${e.message}`);
    }

    try {
      await seedCommunity();
      results.push('community');
    } catch (e: any) {
      results.push(`community failed: ${e.message}`);
    }

    return { success: true, results };
  }
}