import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { existsSync, mkdirSync, readdirSync, unlinkSync, renameSync } from 'fs';
import { extname, join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateOrgCarouselSlideDto,
  UpdateOrgCarouselSlideDto,
} from './org-carousel.dto';

@Injectable()
export class OrgCarouselService {
  constructor(private prisma: PrismaService) {}

  private carouselDir() {
    return join(process.cwd(), 'uploads', 'carousel');
  }

  private ensureCarouselDir() {
    const dir = this.carouselDir();
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    return dir;
  }

  private async ensureOrg(orgId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  private async ensureSlide(orgId: string, slideId: string) {
    const slide = await this.prisma.orgCarouselSlide.findFirst({
      where: { id: slideId, organizationId: orgId },
    });
    if (!slide) throw new NotFoundException('Carousel slide not found');
    return slide;
  }

  listSlides(orgId: string) {
    return this.prisma.orgCarouselSlide.findMany({
      where: { organizationId: orgId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  listPublicSlides(orgId: string) {
    return this.prisma.orgCarouselSlide.findMany({
      where: { organizationId: orgId, enabled: true, imageUrl: { not: null } },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createSlide(orgId: string, dto: CreateOrgCarouselSlideDto) {
    await this.ensureOrg(orgId);
    const max = await this.prisma.orgCarouselSlide.aggregate({
      where: { organizationId: orgId },
      _max: { sortOrder: true },
    });
    return this.prisma.orgCarouselSlide.create({
      data: {
        organizationId: orgId,
        title: dto.title?.trim() || null,
        subtitle: dto.subtitle?.trim() || null,
        linkUrl: dto.linkUrl?.trim() || null,
        sortOrder: (max._max.sortOrder ?? -1) + 1,
      },
    });
  }

  async updateSlide(
    orgId: string,
    slideId: string,
    dto: UpdateOrgCarouselSlideDto,
  ) {
    await this.ensureSlide(orgId, slideId);
    return this.prisma.orgCarouselSlide.update({
      where: { id: slideId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() || null } : {}),
        ...(dto.subtitle !== undefined
          ? { subtitle: dto.subtitle.trim() || null }
          : {}),
        ...(dto.linkUrl !== undefined
          ? { linkUrl: dto.linkUrl.trim() || null }
          : {}),
        ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
  }

  async reorderSlides(orgId: string, orderedIds: string[]) {
    await this.ensureOrg(orgId);
    const slides = await this.prisma.orgCarouselSlide.findMany({
      where: { organizationId: orgId },
      select: { id: true },
    });
    const validIds = new Set(slides.map((s) => s.id));
    if (orderedIds.length !== slides.length) {
      throw new BadRequestException('排序列表不完整');
    }
    for (const id of orderedIds) {
      if (!validIds.has(id)) {
        throw new BadRequestException('包含无效的轮播项');
      }
    }
    await this.prisma.$transaction(
      orderedIds.map((id, index) =>
        this.prisma.orgCarouselSlide.update({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );
    return this.listSlides(orgId);
  }

  async deleteSlide(orgId: string, slideId: string) {
    await this.ensureSlide(orgId, slideId);
    this.removeSlideImageFile(slideId);
    await this.prisma.orgCarouselSlide.delete({ where: { id: slideId } });
    return { success: true };
  }

  async uploadSlideImage(
    orgId: string,
    slideId: string,
    file: Express.Multer.File,
  ) {
    await this.ensureSlide(orgId, slideId);
    const dir = this.ensureCarouselDir();
    for (const name of readdirSync(dir)) {
      if (name.startsWith(`${slideId}.`)) {
        unlinkSync(join(dir, name));
      }
    }
    const ext = extname(file.originalname).toLowerCase() || '.jpg';
    const targetPath = join(dir, `${slideId}${ext}`);
    renameSync(file.path, targetPath);
    const imageUrl = `/api/organizations/${orgId}/carousel/${slideId}/image?v=${Date.now()}`;
    return this.prisma.orgCarouselSlide.update({
      where: { id: slideId },
      data: { imageUrl },
    });
  }

  async getSlideImageFile(orgId: string, slideId: string) {
    await this.ensureSlide(orgId, slideId);
    const dir = this.carouselDir();
    if (!existsSync(dir)) throw new NotFoundException('Image not found');
    const match = readdirSync(dir).find((name) => name.startsWith(`${slideId}.`));
    if (!match) throw new NotFoundException('Image not found');
    const storagePath = join(dir, match);
    const ext = extname(match).toLowerCase();
    const mimeTypes: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
    };
    return {
      storagePath,
      mimeType: mimeTypes[ext] ?? 'application/octet-stream',
    };
  }

  private removeSlideImageFile(slideId: string) {
    const dir = this.carouselDir();
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      if (name.startsWith(`${slideId}.`)) {
        unlinkSync(join(dir, name));
      }
    }
  }
}
