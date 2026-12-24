import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateDataSourceDto, UpdateDataSourceDto } from './dto/data-source.dto';

@Injectable()
export class DataSourcesService {
    constructor(private readonly prisma: PrismaService) { }

    list() {
        return this.prisma.dataSource.findMany({
            orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
        });
    }

    async get(id: string) {
        const ds = await this.prisma.dataSource.findUnique({ where: { id } });
        if (!ds) throw new NotFoundException('Data source not found');
        return ds;
    }

    create(dto: CreateDataSourceDto) {
        return this.prisma.dataSource.create({
            data: {
                name: dto.name.trim(),
                sourceType: dto.sourceType,
                url: dto.url,
                reliabilityNotes: dto.reliabilityNotes,
            },
        });
    }

    async update(id: string, dto: UpdateDataSourceDto) {
        await this.get(id);
        return this.prisma.dataSource.update({
            where: { id },
            data: {
                ...(dto.name !== undefined && { name: dto.name.trim() }),
                ...(dto.sourceType !== undefined && { sourceType: dto.sourceType }),
                ...(dto.url !== undefined && { url: dto.url }),
                ...(dto.reliabilityNotes !== undefined && { reliabilityNotes: dto.reliabilityNotes }),
                ...(dto.isActive !== undefined && { isActive: dto.isActive }),
            },
        });
    }
}