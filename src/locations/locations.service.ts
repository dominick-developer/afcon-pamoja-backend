import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class LocationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listCountries() {
    return this.prisma.country.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        isoCode: true,
        name: true,
        phonePrefix: true,
        defaultLocale: true,
      },
    });
  }

  async listRegions(countryIsoCode: string) {
    const country = await this.prisma.country.findUnique({
      where: { isoCode: countryIsoCode.toUpperCase() },
    });
    if (!country) throw new NotFoundException('Country not found');

    return this.prisma.region.findMany({
      where: { countryId: country.id },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, countryId: true },
    });
  }

  async listCities(regionId: string) {
    const region = await this.prisma.region.findUnique({
      where: { id: regionId },
    });
    if (!region) throw new NotFoundException('Region not found');

    return this.prisma.city.findMany({
      where: { regionId },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, regionId: true, countryId: true },
    });
  }

  async listCitiesByCountry(countryIsoCode: string) {
    const country = await this.prisma.country.findUnique({
      where: { isoCode: countryIsoCode.toUpperCase() },
    });
    if (!country) throw new NotFoundException('Country not found');

    return this.prisma.city.findMany({
      where: { countryId: country.id },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, regionId: true },
    });
  }
}