import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { PrismaService } from '../database/prisma.service';

const ALLOWED_MIMES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

@Injectable()
export class DocumentsService {
  private readonly uploadsRoot = path.join(process.cwd(), 'uploads');
  private readonly docsRoot = path.join(this.uploadsRoot, 'business-docs');

  constructor(private readonly prisma: PrismaService) {}

  async save(params: {
    userId: string;
    businessId: string;
    documentType: string;
    file: { buffer: Buffer; originalname: string; mimetype: string; size: number };
  }) {
    const { userId, businessId, documentType, file } = params;

    const biz = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!biz) throw new NotFoundException('Business not found');
    if (biz.ownerId !== userId) throw new ForbiddenException('Not your business');

    if (!file) throw new BadRequestException('No file uploaded');
    if (!ALLOWED_MIMES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Unsupported file type. Allowed: PDF, JPG, PNG`,
      );
    }
    if (file.size > MAX_SIZE) {
      throw new BadRequestException('File exceeds 5MB limit');
    }

    const ext = path.extname(file.originalname) || this.extFromMime(file.mimetype);
    const filename = `${randomUUID()}${ext}`;
    const dir = path.join(this.docsRoot, businessId);
    await fs.mkdir(dir, { recursive: true });
    const fullPath = path.join(dir, filename);
    await fs.writeFile(fullPath, file.buffer);

    // Store as a BusinessVerification record (documentReference = local path token)
    const doc = await this.prisma.businessVerification.create({
      data: {
        businessId,
        documentType,
        documentReference: `${businessId}/${filename}`,
        status: 'pending',
      },
    });

    return {
      id: doc.id,
      documentType: doc.documentType,
      status: doc.status,
      submittedAt: doc.submittedAt,
      originalName: file.originalname,
    };
  }

  async resolveForDownload(params: {
    userId: string;
    businessId: string;
    docId: string;
  }): Promise<{ path: string; mimeType: string; originalName: string }> {
    const { userId, businessId, docId } = params;

    const biz = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!biz) throw new NotFoundException('Business not found');
    if (biz.ownerId !== userId) throw new ForbiddenException('Not your business');

    const doc = await this.prisma.businessVerification.findUnique({
      where: { id: docId },
    });
    if (!doc || doc.businessId !== businessId) {
      throw new NotFoundException('Document not found');
    }

    const fullPath = path.join(this.docsRoot, doc.documentReference);
    try {
      await fs.access(fullPath);
    } catch {
      throw new NotFoundException('File missing on disk');
    }

    const mime = this.mimeFromExt(path.extname(fullPath));
    return {
      path: fullPath,
      mimeType: mime,
      originalName: path.basename(doc.documentReference),
    };
  }

  private extFromMime(mime: string): string {
    switch (mime) {
      case 'application/pdf':
        return '.pdf';
      case 'image/jpeg':
        return '.jpg';
      case 'image/png':
        return '.png';
      default:
        return '';
    }
  }

  private mimeFromExt(ext: string): string {
    switch (ext.toLowerCase()) {
      case '.pdf':
        return 'application/pdf';
      case '.jpg':
      case '.jpeg':
        return 'image/jpeg';
      case '.png':
        return 'image/png';
      default:
        return 'application/octet-stream';
    }
  }
}