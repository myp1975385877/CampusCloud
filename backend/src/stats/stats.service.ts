import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import type { JwtPayload } from '../common/decorators/current-user.decorator';

@Injectable()
export class StatsService {
  constructor(private prisma: PrismaService) {}

  private assertSchoolAccess(schoolId: string, actor?: JwtPayload) {
    if (
      actor?.role === Role.SCHOOL_ADMIN &&
      actor.schoolId &&
      actor.schoolId !== schoolId
    ) {
      throw new ForbiddenException('无权访问该学校数据');
    }
  }

  async getOrganizationStats(organizationId: string) {
    const [
      memberCount,
      activeMembers,
      activityCount,
      totalRegistrations,
      totalCheckIns,
      newsCount,
      fileCount,
    ] = await Promise.all([
      this.prisma.organizationMember.count({ where: { organizationId } }),
      this.prisma.organizationMember.count({
        where: { organizationId, status: 'ACTIVE' },
      }),
      this.prisma.activity.count({ where: { organizationId } }),
      this.prisma.activityRegistration.count({
        where: { activity: { organizationId } },
      }),
      this.prisma.activityCheckIn.count({
        where: { activity: { organizationId } },
      }),
      this.prisma.news.count({ where: { organizationId } }),
      this.prisma.file.count({ where: { organizationId } }),
    ]);

    const recentActivities = await this.prisma.activity.findMany({
      where: { organizationId, status: 'COMPLETED' },
      take: 10,
      orderBy: { endTime: 'desc' },
      include: {
        _count: { select: { registrations: true, checkIns: true } },
      },
    });

    const participationRate =
      totalRegistrations > 0
        ? Math.round((totalCheckIns / totalRegistrations) * 100)
        : 0;

    return {
      overview: {
        memberCount,
        activeMembers,
        activityCount,
        newsCount,
        fileCount,
        participationRate,
      },
      recentActivities: recentActivities.map((a) => ({
        id: a.id,
        title: a.title,
        registrations: a._count.registrations,
        checkIns: a._count.checkIns,
        endTime: a.endTime,
      })),
    };
  }

  async getSchoolStats(schoolId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);

    const [
      orgCount,
      userCount,
      activityCount,
      newsCount,
      memberCount,
      activeOrgCount,
    ] = await Promise.all([
      this.prisma.organization.count({ where: { schoolId } }),
      this.prisma.user.count({ where: { schoolId } }),
      this.prisma.activity.count({ where: { schoolId } }),
      this.prisma.news.count({ where: { schoolId } }),
      this.prisma.organizationMember.count({
        where: { organization: { schoolId }, status: 'ACTIVE' },
      }),
      this.prisma.organization.count({
        where: { schoolId, status: 'ACTIVE' },
      }),
    ]);

    const orgs = await this.prisma.organization.findMany({
      where: { schoolId },
      include: {
        _count: { select: { members: true, activities: true, news: true } },
        members: {
          where: {
            status: 'ACTIVE',
            role: { in: [Role.ORG_ADMIN, Role.ADVISOR] },
          },
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const organizations = orgs
      .map((o) => ({
        id: o.id,
        name: o.name,
        slug: o.slug,
        type: o.type,
        status: o.status,
        memberCount: o._count.members,
        activityCount: o._count.activities,
        newsCount: o._count.news,
        orgAdmins: o.members
          .filter((m) => m.role === Role.ORG_ADMIN)
          .map((m) => ({
            memberId: m.id,
            id: m.user.id,
            name: m.user.name,
            email: m.user.email,
          })),
        advisors: o.members
          .filter((m) => m.role === Role.ADVISOR)
          .map((m) => ({
            memberId: m.id,
            id: m.user.id,
            name: m.user.name,
            email: m.user.email,
          })),
      }))
      .sort((a, b) => b.memberCount - a.memberCount);

    return {
      overview: {
        orgCount,
        userCount,
        activityCount,
        newsCount,
        memberCount,
        activeOrgCount,
      },
      organizations,
    };
  }

  async getPlatformStats() {
    const [schoolCount, orgCount, userCount, activityCount] =
      await Promise.all([
        this.prisma.school.count(),
        this.prisma.organization.count(),
        this.prisma.user.count(),
        this.prisma.activity.count(),
      ]);

    return { schoolCount, orgCount, userCount, activityCount };
  }
}
