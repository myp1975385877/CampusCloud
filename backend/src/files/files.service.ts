import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { FileVisibility, Role } from '@prisma/client';
import { existsSync, unlinkSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFileDto, UpdateFileDto } from './dto/file.dto';
import {
  CreateFileCategoryDto,
  UpdateFileCategoryDto,
} from './dto/file-category.dto';
import { JwtPayload } from '../common/decorators/current-user.decorator';

const ADMIN_ROLES: Role[] = [Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN];

@Injectable()
export class FilesService {
  constructor(private prisma: PrismaService) {}

  private fileInclude = {
    uploadedBy: { select: { id: true, name: true } },
    categoryRef: { select: { id: true, name: true, isArchive: true } },
  } as const;

  private async isOrgAdmin(userId: string, organizationId: string, userRole: Role) {
    if (ADMIN_ROLES.includes(userRole)) return true;
    const member = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    return member?.role === Role.ORG_ADMIN && member.status === 'ACTIVE';
  }

  private async canAccessVisibility(
    visibility: FileVisibility,
    userId: string,
    organizationId: string,
    userRole: Role,
  ) {
    if (ADMIN_ROLES.includes(userRole)) return true;

    const member = await this.prisma.organizationMember.findFirst({
      where: { organizationId, userId, status: 'ACTIVE' },
    });

    if (visibility === FileVisibility.PUBLIC) return true;
    if (!member) return false;
    if (visibility === FileVisibility.MEMBERS) return true;
    if (visibility === FileVisibility.ADMIN_ONLY) {
      return member.role === Role.ORG_ADMIN;
    }
    return false;
  }

  private async buildVisibilityFilter(user: JwtPayload, organizationId: string) {
    if (ADMIN_ROLES.includes(user.role as Role)) {
      return {};
    }

    const member = await this.prisma.organizationMember.findFirst({
      where: { organizationId, userId: user.sub, status: 'ACTIVE' },
    });

    const isOrgAdmin = member?.role === Role.ORG_ADMIN;

    return {
      OR: [
        { visibility: FileVisibility.PUBLIC },
        ...(member ? [{ visibility: FileVisibility.MEMBERS }] : []),
        ...(isOrgAdmin ? [{ visibility: FileVisibility.ADMIN_ONLY }] : []),
      ],
    };
  }

  async findByOrganization(
    organizationId: string,
    user: JwtPayload,
    options: {
      categoryId?: string;
      archived?: boolean;
      keyword?: string;
      term?: string;
    } = {},
  ) {
    const member = await this.prisma.organizationMember.findFirst({
      where: { organizationId, userId: user.sub, status: 'ACTIVE' },
    });
    const isAdmin =
      ADMIN_ROLES.includes(user.role as Role) || member?.role === Role.ORG_ADMIN;

    const visibilityWhere = await this.buildVisibilityFilter(user, organizationId);

    const where = {
      organizationId,
      ...visibilityWhere,
      ...(options.categoryId ? { categoryId: options.categoryId } : {}),
      ...(options.archived !== undefined ? { archived: options.archived } : {}),
      ...(options.term ? { term: options.term } : {}),
      ...(options.keyword
        ? {
            OR: [
              { name: { contains: options.keyword } },
              { description: { contains: options.keyword } },
              { category: { contains: options.keyword } },
              { term: { contains: options.keyword } },
            ],
          }
        : {}),
    };

    const files = await this.prisma.file.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: this.fileInclude,
    });

    return { items: files, canManage: isAdmin };
  }

  findCategories(organizationId: string) {
    return this.prisma.fileCategory.findMany({
      where: { organizationId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { files: true } } },
    });
  }

  async createCategory(dto: CreateFileCategoryDto) {
    const exists = await this.prisma.fileCategory.findUnique({
      where: {
        organizationId_name: {
          organizationId: dto.organizationId,
          name: dto.name,
        },
      },
    });
    if (exists) throw new ConflictException('Category name already exists');

    return this.prisma.fileCategory.create({ data: dto });
  }

  async updateCategory(id: string, dto: UpdateFileCategoryDto) {
    const cat = await this.prisma.fileCategory.findUnique({ where: { id } });
    if (!cat) throw new NotFoundException('Category not found');

    if (dto.name && dto.name !== cat.name) {
      const exists = await this.prisma.fileCategory.findUnique({
        where: {
          organizationId_name: {
            organizationId: cat.organizationId,
            name: dto.name,
          },
        },
      });
      if (exists) throw new ConflictException('Category name already exists');
    }

    const updated = await this.prisma.fileCategory.update({
      where: { id },
      data: dto,
    });

    if (dto.name && dto.name !== cat.name) {
      await this.prisma.file.updateMany({
        where: { categoryId: id },
        data: { category: dto.name },
      });
    }

    return updated;
  }

  async removeCategory(id: string) {
    const cat = await this.prisma.fileCategory.findUnique({
      where: { id },
      include: { _count: { select: { files: true } } },
    });
    if (!cat) throw new NotFoundException('Category not found');
    if (cat._count.files > 0) {
      throw new BadRequestException('Category has files, cannot delete');
    }
    return this.prisma.fileCategory.delete({ where: { id } });
  }

  findOne(id: string) {
    return this.prisma.file.findUnique({
      where: { id },
      include: this.fileInclude,
    });
  }

  async getDownloadableFile(id: string, user: JwtPayload) {
    const file = await this.findOne(id);
    if (!file) throw new NotFoundException('File not found');

    const allowed = await this.canAccessVisibility(
      file.visibility,
      user.sub,
      file.organizationId,
      user.role as Role,
    );
    if (!allowed) throw new ForbiddenException('No permission to access this file');

    if (!file.storagePath || !existsSync(file.storagePath)) {
      throw new NotFoundException('File content not found on server');
    }

    return file;
  }

  async findPublicPaginated(
    organizationId: string,
    page = 1,
    pageSize = 20,
    options: { categoryId?: string; keyword?: string; term?: string } = {},
  ) {
    const where = {
      organizationId,
      visibility: FileVisibility.PUBLIC,
      ...(options.categoryId === '__none__'
        ? { categoryId: null }
        : options.categoryId
          ? { categoryId: options.categoryId }
          : {}),
      ...(options.term ? { term: options.term } : {}),
      ...(options.keyword
        ? {
            OR: [
              { name: { contains: options.keyword } },
              { description: { contains: options.keyword } },
              { category: { contains: options.keyword } },
              { term: { contains: options.keyword } },
            ],
          }
        : {}),
    };

    const skip = (page - 1) * pageSize;

    const [items, total, totalAll, categoryRows] = await Promise.all([
      this.prisma.file.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        include: this.fileInclude,
      }),
      this.prisma.file.count({ where }),
      this.prisma.file.count({
        where: { organizationId, visibility: FileVisibility.PUBLIC },
      }),
      this.prisma.file.groupBy({
        by: ['categoryId', 'category'],
        where: { organizationId, visibility: FileVisibility.PUBLIC },
        _count: { _all: true },
      }),
    ]);

    const categories = categoryRows
      .map((row) => ({
        id: row.categoryId ?? '',
        name: row.category ?? '未分类',
        count: row._count._all,
      }))
      .filter((c) => c.count > 0)
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));

    return {
      items: items.map((file) => ({
        id: file.id,
        name: file.name,
        description: file.description ?? undefined,
        category: file.category ?? undefined,
        categoryRef: file.categoryRef,
        mimeType: file.mimeType ?? undefined,
        size: file.size,
        archived: file.archived,
        term: file.term ?? undefined,
        createdAt: file.createdAt.toISOString(),
      })),
      total,
      totalAll,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      categories,
    };
  }

  async getPublicDownloadableFile(id: string) {
    const file = await this.findOne(id);
    if (!file) throw new NotFoundException('File not found');
    if (file.visibility !== FileVisibility.PUBLIC) {
      throw new ForbiddenException('This file is not publicly available');
    }
    if (!file.storagePath || !existsSync(file.storagePath)) {
      throw new NotFoundException('File content not found on server');
    }
    return file;
  }

  create(dto: CreateFileDto, uploadedById: string) {
    return this.prisma.file.create({
      data: { ...dto, uploadedById },
      include: this.fileInclude,
    });
  }

  async createFromUpload(
    meta: {
      organizationId: string;
      schoolId: string;
      categoryId?: string;
      description?: string;
      archived?: boolean;
      term?: string;
      visibility?: FileVisibility;
    },
    file: Express.Multer.File,
    uploadedById: string,
  ) {
    let categoryName: string | undefined;
    if (meta.categoryId) {
      const cat = await this.prisma.fileCategory.findUnique({
        where: { id: meta.categoryId },
      });
      if (!cat || cat.organizationId !== meta.organizationId) {
        throw new BadRequestException('Invalid category');
      }
      categoryName = cat.name;
    }

    const url = `/api/files/placeholder/download`;
    const created = await this.prisma.file.create({
      data: {
        organizationId: meta.organizationId,
        schoolId: meta.schoolId,
        name: file.originalname,
        url,
        mimeType: file.mimetype,
        category: categoryName,
        categoryId: meta.categoryId,
        description: meta.description,
        archived: meta.archived ?? false,
        term: meta.term,
        storagePath: file.path,
        size: file.size,
        visibility: meta.visibility ?? FileVisibility.MEMBERS,
        uploadedById,
      },
      include: this.fileInclude,
    });

    return this.prisma.file.update({
      where: { id: created.id },
      data: { url: `/api/files/${created.id}/download` },
      include: this.fileInclude,
    });
  }

  async update(id: string, dto: UpdateFileDto) {
    await this.ensureExists(id);

    let categoryName = dto.category;
    if (dto.categoryId !== undefined) {
      if (dto.categoryId) {
        const cat = await this.prisma.fileCategory.findUnique({
          where: { id: dto.categoryId },
        });
        categoryName = cat?.name;
      } else {
        categoryName = undefined;
      }
    }

    return this.prisma.file.update({
      where: { id },
      data: {
        ...dto,
        ...(categoryName !== undefined ? { category: categoryName } : {}),
        ...(dto.categoryId === null ? { categoryId: null, category: null } : {}),
      },
      include: this.fileInclude,
    });
  }

  async remove(id: string) {
    const file = await this.ensureExists(id);
    if (file.storagePath && existsSync(file.storagePath)) {
      try {
        unlinkSync(file.storagePath);
      } catch {
        /* ignore missing file on disk */
      }
    }
    return this.prisma.file.delete({ where: { id } });
  }

  getStats(organizationId: string) {
    return Promise.all([
      this.prisma.file.count({ where: { organizationId } }),
      this.prisma.file.count({ where: { organizationId, archived: true } }),
      this.prisma.fileCategory.count({ where: { organizationId } }),
    ]).then(([total, archived, categories]) => ({ total, archived, categories }));
  }

  private async ensureExists(id: string) {
    const file = await this.prisma.file.findUnique({ where: { id } });
    if (!file) throw new NotFoundException('File not found');
    return file;
  }
}
