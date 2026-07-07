import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { NewsStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateNewsDto, UpdateNewsDto } from './dto/news.dto';
import {
  CreateNewsCategoryDto,
  UpdateNewsCategoryDto,
} from './dto/news-category.dto';
import type { JwtPayload } from '../common/decorators/current-user.decorator';

@Injectable()
export class NewsService {
  constructor(private prisma: PrismaService) {}

  private newsInclude = {
    categoryRef: { select: { id: true, name: true } },
  } as const;

  findByOrganization(organizationId: string, publishedOnly = false) {
    return this.prisma.news.findMany({
      where: {
        organizationId,
        ...(publishedOnly ? { status: 'PUBLISHED' } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: this.newsInclude,
    });
  }

  findCategories(organizationId: string) {
    return this.prisma.newsCategory.findMany({
      where: { organizationId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { news: true } } },
    });
  }

  async createCategory(dto: CreateNewsCategoryDto) {
    const exists = await this.prisma.newsCategory.findUnique({
      where: {
        organizationId_name: {
          organizationId: dto.organizationId,
          name: dto.name,
        },
      },
    });
    if (exists) throw new ConflictException('Category name already exists');
    return this.prisma.newsCategory.create({ data: dto });
  }

  async updateCategory(id: string, dto: UpdateNewsCategoryDto) {
    const cat = await this.prisma.newsCategory.findUnique({ where: { id } });
    if (!cat) throw new NotFoundException('Category not found');

    if (dto.name && dto.name !== cat.name) {
      const exists = await this.prisma.newsCategory.findUnique({
        where: {
          organizationId_name: {
            organizationId: cat.organizationId,
            name: dto.name,
          },
        },
      });
      if (exists) throw new ConflictException('Category name already exists');
    }

    const updated = await this.prisma.newsCategory.update({
      where: { id },
      data: dto,
    });

    if (dto.name && dto.name !== cat.name) {
      await this.prisma.news.updateMany({
        where: { categoryId: id },
        data: { category: dto.name },
      });
    }

    return updated;
  }

  async removeCategory(id: string) {
    const cat = await this.prisma.newsCategory.findUnique({
      where: { id },
      include: { _count: { select: { news: true } } },
    });
    if (!cat) throw new NotFoundException('Category not found');
    if (cat._count.news > 0) {
      throw new BadRequestException('Category has news, cannot delete');
    }
    return this.prisma.newsCategory.delete({ where: { id } });
  }

  findPublicPaginated(
    organizationId: string,
    page = 1,
    pageSize = 15,
    category?: string,
  ) {
    const safePage = Math.max(1, page);
    const safeSize = Math.min(50, Math.max(1, pageSize));

    const categoryWhere = category
      ? {
          OR: [{ category }, { categoryRef: { name: category } }],
        }
      : {};

    const where = {
      organizationId,
      status: 'PUBLISHED' as const,
      ...categoryWhere,
    };

    return Promise.all([
      this.prisma.news.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        skip: (safePage - 1) * safeSize,
        take: safeSize,
        select: {
          id: true,
          title: true,
          content: true,
          category: true,
          publishedAt: true,
          createdAt: true,
          categoryRef: { select: { id: true, name: true } },
        },
      }),
      this.prisma.news.count({ where }),
      this.prisma.news.count({
        where: { organizationId, status: 'PUBLISHED' },
      }),
      this.prisma.newsCategory.findMany({
        where: { organizationId },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: {
          _count: {
            select: {
              news: { where: { status: 'PUBLISHED' } },
            },
          },
        },
      }),
    ]).then(([items, total, totalAll, categories]) => ({
      items: items.map((n) => ({
        ...n,
        category: n.categoryRef?.name ?? n.category,
      })),
      total,
      totalAll,
      page: safePage,
      pageSize: safeSize,
      totalPages: Math.ceil(total / safeSize),
      categories: categories.map((c) => ({
        name: c.name,
        count: c._count.news,
      })),
    }));
  }

  async findPublicOne(id: string) {
    const news = await this.prisma.news.findFirst({
      where: { id, status: 'PUBLISHED' },
      include: this.newsInclude,
    });
    if (!news) throw new NotFoundException('News not found');
    return {
      ...news,
      category: news.categoryRef?.name ?? news.category,
    };
  }

  findOne(id: string) {
    return this.prisma.news.findUnique({
      where: { id },
      include: this.newsInclude,
    });
  }

  private async resolveCategory(
    organizationId: string,
    categoryId?: string,
    category?: string,
  ) {
    if (categoryId) {
      const cat = await this.prisma.newsCategory.findUnique({
        where: { id: categoryId },
      });
      if (!cat || cat.organizationId !== organizationId) {
        throw new BadRequestException('Invalid category');
      }
      return { categoryId, category: cat.name };
    }
    return { categoryId: undefined, category: category || undefined };
  }

  async create(dto: CreateNewsDto, actor?: JwtPayload) {
    const { categoryId, category } = await this.resolveCategory(
      dto.organizationId,
      dto.categoryId,
      dto.category,
    );

    const status = await this.resolveStatusForWrite(
      dto.schoolId,
      dto.status,
      actor,
    );

    const data: Prisma.NewsUncheckedCreateInput = {
      organizationId: dto.organizationId,
      schoolId: dto.schoolId,
      title: dto.title,
      content: dto.content,
      cover: dto.cover,
      category,
      categoryId,
      status,
      publishedAt: status === NewsStatus.PUBLISHED ? new Date() : undefined,
    };
    return this.prisma.news.create({
      data,
      include: this.newsInclude,
    });
  }

  async update(id: string, dto: UpdateNewsDto, actor?: JwtPayload) {
    const existing = await this.ensureExists(id);
    const { categoryId, category, status: requestedStatus, ...rest } = dto;

    let categoryData: { category?: string | null; categoryId?: string | null } = {};
    if (categoryId !== undefined || category !== undefined) {
      const resolved = await this.resolveCategory(
        existing.organizationId,
        categoryId,
        category,
      );
      categoryData = {
        categoryId: resolved.categoryId ?? null,
        category: resolved.category ?? null,
      };
    }

    const data: Prisma.NewsUpdateInput = {
      ...rest,
      ...categoryData,
    };

    if (requestedStatus !== undefined) {
      const status = await this.resolveStatusForWrite(
        existing.schoolId,
        requestedStatus,
        actor,
        existing.status,
      );
      data.status = status;
      if (status === NewsStatus.PUBLISHED) {
        data.publishedAt = new Date();
      } else if (
        status === NewsStatus.PENDING_APPROVAL ||
        (status === NewsStatus.DRAFT && existing.status !== NewsStatus.PUBLISHED)
      ) {
        data.publishedAt = null;
      }
    }

    return this.prisma.news.update({
      where: { id },
      data,
      include: this.newsInclude,
    });
  }

  private async resolveStatusForWrite(
    schoolId: string,
    requested: NewsStatus | undefined,
    actor?: JwtPayload,
    currentStatus?: NewsStatus,
  ): Promise<NewsStatus> {
    const status = requested ?? NewsStatus.DRAFT;
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { requireNewsApproval: true },
    });
    if (!school) throw new NotFoundException('School not found');

    const isSchoolPortalAdmin =
      actor?.role === Role.SCHOOL_ADMIN || actor?.role === Role.PLATFORM_ADMIN;

    if (isSchoolPortalAdmin) {
      return status;
    }

    if (status === NewsStatus.PUBLISHED && school.requireNewsApproval) {
      return NewsStatus.PENDING_APPROVAL;
    }

    if (
      currentStatus === NewsStatus.PENDING_APPROVAL &&
      status === NewsStatus.DRAFT
    ) {
      return NewsStatus.DRAFT;
    }

    return status;
  }

  async remove(id: string) {
    await this.ensureExists(id);
    return this.prisma.news.delete({ where: { id } });
  }

  private async ensureExists(id: string) {
    const news = await this.prisma.news.findUnique({ where: { id } });
    if (!news) throw new NotFoundException('News not found');
    return news;
  }
}
