import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class CountriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.country.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        isoCode: true, name: true, currencyCode: true,
        timezone: true, phonePrefix: true,
        defaultLocale: true, supportedLocales: true,
      },
    });
  }

  findByCode(code: string) {
    return this.prisma.country.findUnique({
      where: { isoCode: code.toUpperCase() },
    });
  }
}
