import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'fs';
import { extname, join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateOrganizationDto,
  UpdateOrganizationDto,
} from './dto/organization.dto';
import {
  bootstrapOrganizationSite,
  DEFAULT_ORG_THEME,
} from './org-site.bootstrap';

@Injectable()
export class OrganizationsService {
  constructor(private prisma: PrismaService) {}

  findBySchool(schoolId: string) {
    return this.prisma.organization.findMany({
      where: { schoolId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { members: true, activities: true } } },
    });
  }

  async findBySlug(schoolId: string, slug: string) {
    const org = await this.prisma.organization.findUnique({
      where: { schoolId_slug: { schoolId, slug } },
      include: {
        school: { select: { id: true, name: true, code: true } },
        members: {
          where: { status: 'ACTIVE' },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
              },
            },
          },
        },
        news: {
          where: { status: 'PUBLISHED' },
          orderBy: { publishedAt: 'desc' },
          take: 20,
        },
        activities: {
          where: { status: { in: ['PUBLISHED', 'ONGOING'] } },
          orderBy: { startTime: 'asc' },
          take: 20,
        },
        _count: {
          select: {
            members: { where: { status: 'ACTIVE' } },
            news: { where: { status: 'PUBLISHED' } },
            activities: {
              where: { status: { in: ['PUBLISHED', 'ONGOING'] } },
            },
          },
        },
      },
    });

    if (!org || org.status !== 'ACTIVE') return null;

    const roleWeight: Record<string, number> = {
      ORG_ADMIN: 0,
      ADVISOR: 1,
      MEMBER: 2,
    };
    const sortedMembers = [...org.members].sort((a, b) => {
      const rw = (roleWeight[a.role] ?? 9) - (roleWeight[b.role] ?? 9);
      if (rw !== 0) return rw;
      if (a.position && !b.position) return -1;
      if (!a.position && b.position) return 1;
      return a.joinedAt.getTime() - b.joinedAt.getTime();
    });

    const schoolAnnouncements = await this.prisma.schoolAnnouncement.findMany({
      where: { schoolId: org.schoolId, status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
      take: 10,
      select: {
        id: true,
        title: true,
        content: true,
        publishedAt: true,
        createdAt: true,
      },
    });

    const carouselSlides = await this.prisma.orgCarouselSlide.findMany({
      where: {
        organizationId: org.id,
        enabled: true,
        imageUrl: { not: null },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        title: true,
        subtitle: true,
        linkUrl: true,
        imageUrl: true,
        sortOrder: true,
      },
    });

    return { ...org, members: sortedMembers, schoolAnnouncements, carouselSlides };
  }

  getPublicPreview(organizationId: string) {
    return this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        logo: true,
        theme: true,
        school: { select: { code: true, name: true } },
        _count: {
          select: {
            members: { where: { status: 'ACTIVE' } },
            news: true,
            activities: true,
          },
        },
      },
    }).then(async (org) => {
      if (!org) return null;
      const [publishedNews, publishedActivities] = await Promise.all([
        this.prisma.news.count({
          where: { organizationId, status: 'PUBLISHED' },
        }),
        this.prisma.activity.count({
          where: {
            organizationId,
            status: { in: ['PUBLISHED', 'ONGOING'] },
          },
        }),
      ]);
      return {
        ...org,
        publishedNews,
        publishedActivities,
        sitePath: `/site/${org.school.code}/${org.slug}`,
      };
    });
  }

  findOne(id: string) {
    return this.prisma.organization.findUnique({
      where: { id },
      include: {
        school: { select: { id: true, name: true, code: true } },
        _count: { select: { members: true, activities: true, news: true } },
      },
    });
  }

  async create(dto: CreateOrganizationDto) {
    const exists = await this.prisma.organization.findUnique({
      where: {
        schoolId_slug: { schoolId: dto.schoolId, slug: dto.slug },
      },
    });
    if (exists) throw new ConflictException('Organization slug already exists');

    return this.prisma.$transaction(async (tx) => {
      const school = await tx.school.findUnique({
        where: { id: dto.schoolId },
      });
      if (!school) throw new NotFoundException('School not found');

      const org = await tx.organization.create({
        data: {
          ...dto,
          description: dto.description ?? `欢迎访问${dto.name}官方网站`,
          currentTerm: '第1届',
          theme: {
            ...DEFAULT_ORG_THEME,
            siteName: dto.name,
          },
        },
      });

      const sitePath = await bootstrapOrganizationSite(tx, org, school.code);

      return {
        ...org,
        school: { id: school.id, name: school.name, code: school.code },
        sitePath,
      };
    });
  }

  async update(id: string, dto: UpdateOrganizationDto) {
    const existing = await this.ensureExists(id);
    const { theme, logo, ...rest } = dto;

    let mergedTheme = (existing.theme as Record<string, unknown> | null) ?? {};
    if (theme !== undefined) {
      mergedTheme = { ...mergedTheme, ...theme };
    }

    return this.prisma.organization.update({
      where: { id },
      data: {
        ...rest,
        ...(logo !== undefined ? { logo: logo || null } : {}),
        ...(theme !== undefined ? { theme: mergedTheme as object } : {}),
      },
    });
  }

  async uploadLogo(id: string, _file: Express.Multer.File) {
    await this.ensureExists(id);
    const logoUrl = `/api/organizations/${id}/logo?v=${Date.now()}`;
    return this.prisma.organization.update({
      where: { id },
      data: { logo: logoUrl },
    });
  }

  async clearLogo(id: string) {
    await this.ensureExists(id);
    const dir = join(process.cwd(), 'uploads', 'logos');
    if (existsSync(dir)) {
      for (const name of readdirSync(dir)) {
        if (name.startsWith(`${id}.`)) {
          unlinkSync(join(dir, name));
        }
      }
    }
    return this.prisma.organization.update({
      where: { id },
      data: { logo: null },
    });
  }

  async getLogoFile(id: string) {
    await this.ensureExists(id);
    const dir = join(process.cwd(), 'uploads', 'logos');
    if (!existsSync(dir)) throw new NotFoundException('Logo not found');

    const match = readdirSync(dir).find((name) => name.startsWith(`${id}.`));
    if (!match) throw new NotFoundException('Logo not found');

    const storagePath = join(dir, match);
    const ext = extname(match).toLowerCase();
    const mimeTypes: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
    };

    return {
      storagePath,
      mimeType: mimeTypes[ext] ?? 'application/octet-stream',
    };
  }

  async remove(id: string) {
    await this.ensureExists(id);
    return this.prisma.organization.delete({ where: { id } });
  }

  private async ensureExists(id: string) {
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }
}
