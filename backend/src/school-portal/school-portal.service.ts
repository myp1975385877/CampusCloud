import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role, NewsStatus, ActivityStatus } from '@prisma/client';
import type { JwtPayload } from '../common/decorators/current-user.decorator';
import type { HandoverSnapshot } from '../handovers/handovers.service';
import { AnnouncementsService } from '../announcements/announcements.service';
import {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from '../announcements/dto/announcement.dto';

@Injectable()
export class SchoolPortalService {
  constructor(
    private prisma: PrismaService,
    private announcementsService: AnnouncementsService,
  ) {}

  private assertSchoolAccess(schoolId: string, actor?: JwtPayload) {
    if (
      actor?.role === Role.SCHOOL_ADMIN &&
      actor.schoolId &&
      actor.schoolId !== schoolId
    ) {
      throw new ForbiddenException('无权访问该学校数据');
    }
  }

  async getActivities(schoolId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    return this.prisma.activity.findMany({
      where: { schoolId },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        _count: { select: { registrations: true } },
      },
      orderBy: { startTime: 'desc' },
    });
  }

  async getMembers(schoolId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    return this.prisma.organizationMember.findMany({
      where: {
        organization: { schoolId },
        status: 'ACTIVE',
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            faculty: true,
            grade: true,
            studentId: true,
            phone: true,
          },
        },
        organization: { select: { id: true, name: true } },
      },
      orderBy: [{ organization: { name: 'asc' } }, { joinedAt: 'desc' }],
    });
  }

  async getMemberStats(schoolId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    const members = await this.prisma.organizationMember.findMany({
      where: {
        organization: { schoolId },
        status: 'ACTIVE',
      },
      include: {
        user: { select: { faculty: true, grade: true } },
        organization: { select: { id: true, name: true } },
      },
    });

    const gradeMap = new Map<string, number>();
    const facultyMap = new Map<string, number>();
    const orgMap = new Map<string, { name: string; count: number }>();

    for (const m of members) {
      const grade = m.user.grade?.trim() || '未填写';
      const faculty = m.user.faculty?.trim() || '未填写';
      gradeMap.set(grade, (gradeMap.get(grade) ?? 0) + 1);
      facultyMap.set(faculty, (facultyMap.get(faculty) ?? 0) + 1);
      const orgKey = m.organization.id;
      const existing = orgMap.get(orgKey);
      if (existing) existing.count += 1;
      else orgMap.set(orgKey, { name: m.organization.name, count: 1 });
    }

    const orgRanking = [...orgMap.entries()]
      .map(([id, v]) => ({ organizationId: id, name: v.name, count: v.count }))
      .sort((a, b) => b.count - a.count);

    return {
      total: members.length,
      byGrade: [...gradeMap.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      byFaculty: [...facultyMap.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      orgRanking,
    };
  }

  async getAdvisors(schoolId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    return this.prisma.organizationMember.findMany({
      where: {
        organization: { schoolId },
        role: Role.ADVISOR,
        status: 'ACTIVE',
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true },
        },
        organization: { select: { id: true, name: true } },
      },
      orderBy: { joinedAt: 'desc' },
    });
  }

  async getNews(
    schoolId: string,
    status: NewsStatus | undefined,
    actor?: JwtPayload,
  ) {
    this.assertSchoolAccess(schoolId, actor);
    return this.prisma.news.findMany({
      where: {
        schoolId,
        ...(status ? { status } : {}),
      },
      include: {
        organization: { select: { id: true, name: true } },
        categoryRef: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getHandovers(schoolId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    return this.prisma.handover.findMany({
      where: { organization: { schoolId } },
      include: {
        organization: { select: { id: true, name: true, currentTerm: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getHandoverRosters(
    schoolId: string,
    organizationId: string | undefined,
    actor?: JwtPayload,
  ) {
    this.assertSchoolAccess(schoolId, actor);

    const orgs = await this.prisma.organization.findMany({
      where: {
        schoolId,
        status: 'ACTIVE',
        ...(organizationId ? { id: organizationId } : {}),
      },
      select: { id: true, name: true, currentTerm: true },
      orderBy: { name: 'asc' },
    });

    const orgIds = orgs.map((o) => o.id);
    const [handovers, activeMembers] = await Promise.all([
      this.prisma.handover.findMany({
        where: { organizationId: { in: orgIds } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.organizationMember.findMany({
        where: { organizationId: { in: orgIds }, status: 'ACTIVE' },
        include: {
          user: { select: { name: true, email: true } },
        },
        orderBy: [{ department: 'asc' }, { joinedAt: 'asc' }],
      }),
    ]);

    const handoversByOrg = new Map<string, typeof handovers>();
    for (const h of handovers) {
      const list = handoversByOrg.get(h.organizationId) ?? [];
      list.push(h);
      handoversByOrg.set(h.organizationId, list);
    }

    const membersByOrg = new Map<string, typeof activeMembers>();
    for (const m of activeMembers) {
      const list = membersByOrg.get(m.organizationId) ?? [];
      list.push(m);
      membersByOrg.set(m.organizationId, list);
    }

    return orgs.map((org) => {
      const orgHandovers = handoversByOrg.get(org.id) ?? [];
      const terms: Array<{
        term: string;
        isCurrent: boolean;
        inProgress?: boolean;
        handoverId?: string;
        fromTerm?: string;
        toTerm?: string;
        snapshotAt?: string;
        completedAt?: string | null;
        memberCount: number;
        members: Array<{
          memberId: string;
          name: string;
          email?: string;
          role: string;
          position?: string;
          department?: string;
        }>;
      }> = [];

      for (const h of orgHandovers) {
        const snap = h.dataSnapshot as HandoverSnapshot | null;
        if (!snap?.members?.length && !snap?.cadres?.length) continue;

        const members =
          snap.members?.length
            ? snap.members.map((m) => ({
                memberId: m.memberId,
                name: m.name,
                role: m.role,
                position: m.position,
                department: m.department,
              }))
            : (snap.cadres ?? []).map((c) => ({
                memberId: c.memberId,
                name: c.name,
                email: c.email,
                role: c.role,
                position: c.position,
                department: c.department,
              }));

        terms.push({
          term: h.fromTerm,
          isCurrent: false,
          inProgress: !h.completedAt,
          handoverId: h.id,
          fromTerm: h.fromTerm,
          toTerm: h.toTerm,
          snapshotAt: snap.snapshotAt,
          completedAt: h.completedAt?.toISOString() ?? null,
          memberCount: members.length,
          members,
        });
      }

      const currentMembers = (membersByOrg.get(org.id) ?? []).map((m) => ({
        memberId: m.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        position: m.position ?? undefined,
        department: m.department ?? undefined,
      }));

      const currentTerm = org.currentTerm ?? '当前届';
      const hasCurrent = terms.some((t) => t.isCurrent && t.term === currentTerm);
      if (!hasCurrent) {
        terms.push({
          term: currentTerm,
          isCurrent: true,
          memberCount: currentMembers.length,
          members: currentMembers,
        });
      }

      return {
        organization: org,
        terms,
      };
    });
  }

  async getPendingOrganizations(schoolId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    return this.prisma.organization.findMany({
      where: { schoolId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
    });
  }

  async reviewActivity(
    activityId: string,
    approve: boolean,
    actor?: JwtPayload,
  ) {
    const activity = await this.prisma.activity.findUnique({
      where: { id: activityId },
    });
    if (!activity) throw new ForbiddenException('活动不存在');
    this.assertSchoolAccess(activity.schoolId, actor);

    if (activity.status !== ActivityStatus.PENDING_APPROVAL) {
      throw new ForbiddenException('该活动不在待审批状态');
    }

    return this.prisma.activity.update({
      where: { id: activityId },
      data: {
        status: approve ? ActivityStatus.PUBLISHED : ActivityStatus.CANCELLED,
      },
    });
  }

  async reviewNews(newsId: string, approve: boolean, actor?: JwtPayload) {
    const item = await this.prisma.news.findUnique({ where: { id: newsId } });
    if (!item) throw new ForbiddenException('新闻不存在');
    this.assertSchoolAccess(item.schoolId, actor);

    if (item.status !== NewsStatus.PENDING_APPROVAL) {
      throw new ForbiddenException('该新闻不在待审批状态');
    }

    return this.prisma.news.update({
      where: { id: newsId },
      data: {
        status: approve ? NewsStatus.PUBLISHED : NewsStatus.DRAFT,
        publishedAt: approve ? new Date() : null,
      },
    });
  }

  getAnnouncements(schoolId: string, actor?: JwtPayload) {
    return this.announcementsService.findBySchool(schoolId, actor);
  }

  createAnnouncement(
    schoolId: string,
    dto: CreateAnnouncementDto,
    actor?: JwtPayload,
  ) {
    return this.announcementsService.create(schoolId, dto, actor);
  }

  updateAnnouncement(
    schoolId: string,
    id: string,
    dto: UpdateAnnouncementDto,
    actor?: JwtPayload,
  ) {
    return this.announcementsService.update(schoolId, id, dto, actor);
  }

  deleteAnnouncement(schoolId: string, id: string, actor?: JwtPayload) {
    return this.announcementsService.remove(schoolId, id, actor);
  }
}
