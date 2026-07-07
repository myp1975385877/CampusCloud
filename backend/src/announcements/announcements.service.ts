import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { AnnouncementStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from './dto/announcement.dto';
import type { JwtPayload } from '../common/decorators/current-user.decorator';

@Injectable()
export class AnnouncementsService {
  constructor(private prisma: PrismaService) {}

  private include = {
    createdBy: { select: { id: true, name: true } },
  } as const;

  private assertSchoolAccess(schoolId: string, actor?: JwtPayload) {
    if (
      actor?.role === Role.SCHOOL_ADMIN &&
      actor.schoolId &&
      actor.schoolId !== schoolId
    ) {
      throw new ForbiddenException('无权访问该学校数据');
    }
  }

  findBySchool(schoolId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    return this.prisma.schoolAnnouncement.findMany({
      where: { schoolId },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      include: this.include,
    });
  }

  findPublishedBySchool(schoolId: string, limit = 20) {
    return this.prisma.schoolAnnouncement.findMany({
      where: { schoolId, status: AnnouncementStatus.PUBLISHED },
      orderBy: { publishedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        title: true,
        content: true,
        publishedAt: true,
        createdAt: true,
      },
    });
  }

  async findPublishedPage(schoolId: string, page = 1, pageSize = 15) {
    const where = { schoolId, status: AnnouncementStatus.PUBLISHED };
    const [items, total] = await Promise.all([
      this.prisma.schoolAnnouncement.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          title: true,
          content: true,
          publishedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.schoolAnnouncement.count({ where }),
    ]);
    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async findOnePublic(id: string) {
    const item = await this.prisma.schoolAnnouncement.findUnique({
      where: { id },
      select: {
        id: true,
        schoolId: true,
        title: true,
        content: true,
        publishedAt: true,
        createdAt: true,
        status: true,
      },
    });
    if (!item || item.status !== AnnouncementStatus.PUBLISHED) return null;
    const { status: _, ...rest } = item;
    return rest;
  }

  async create(
    schoolId: string,
    dto: CreateAnnouncementDto,
    actor?: JwtPayload,
  ) {
    this.assertSchoolAccess(schoolId, actor);
    const status = dto.status ?? AnnouncementStatus.DRAFT;
    return this.prisma.schoolAnnouncement.create({
      data: {
        schoolId,
        title: dto.title,
        content: dto.content,
        status,
        publishedAt:
          status === AnnouncementStatus.PUBLISHED ? new Date() : null,
        createdById: actor?.sub,
      },
      include: this.include,
    });
  }

  async update(
    schoolId: string,
    id: string,
    dto: UpdateAnnouncementDto,
    actor?: JwtPayload,
  ) {
    this.assertSchoolAccess(schoolId, actor);
    const existing = await this.prisma.schoolAnnouncement.findUnique({
      where: { id },
    });
    if (!existing || existing.schoolId !== schoolId) {
      throw new NotFoundException('公告不存在');
    }

    const nextStatus = dto.status ?? existing.status;
    if (
      nextStatus === AnnouncementStatus.PUBLISHED &&
      !dto.title?.trim() &&
      !existing.title.trim()
    ) {
      throw new BadRequestException('标题不能为空');
    }
    if (
      nextStatus === AnnouncementStatus.PUBLISHED &&
      !dto.content?.trim() &&
      !existing.content.trim()
    ) {
      throw new BadRequestException('内容不能为空');
    }

    let publishedAt = existing.publishedAt;
    if (nextStatus === AnnouncementStatus.PUBLISHED && !publishedAt) {
      publishedAt = new Date();
    }
    if (nextStatus === AnnouncementStatus.DRAFT) {
      publishedAt = null;
    }

    return this.prisma.schoolAnnouncement.update({
      where: { id },
      data: {
        ...dto,
        publishedAt,
      },
      include: this.include,
    });
  }

  async remove(schoolId: string, id: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    const existing = await this.prisma.schoolAnnouncement.findUnique({
      where: { id },
    });
    if (!existing || existing.schoolId !== schoolId) {
      throw new NotFoundException('公告不存在');
    }
    return this.prisma.schoolAnnouncement.delete({ where: { id } });
  }
}
