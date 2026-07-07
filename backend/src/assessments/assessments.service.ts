import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import {
  AssessmentCycleStatus,
  AssessmentSubmissionStatus,
  AssessmentTargetType,
  Role,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { JwtPayload } from '../common/decorators/current-user.decorator';
import {
  computeOrgAutoScore,
  type OrgMetricsSnapshot,
} from './assessment-scoring';
import {
  CreateAssessmentCycleDto,
  UpdateAssessmentCycleDto,
  UpdateOrgSubmissionDto,
  ReviewSubmissionDto,
  CreateAwardDto,
} from './dto/assessment.dto';

@Injectable()
export class AssessmentsService {
  constructor(private prisma: PrismaService) {}

  private submissionInclude = {
    organization: {
      select: { id: true, name: true, slug: true, type: true, schoolId: true },
    },
    awards: true,
    reviewLogs: {
      orderBy: { createdAt: 'desc' as const },
      include: { reviewer: { select: { id: true, name: true } } },
    },
  };

  private assertSchoolAccess(schoolId: string, actor?: JwtPayload) {
    if (
      actor?.role === Role.SCHOOL_ADMIN &&
      actor.schoolId &&
      actor.schoolId !== schoolId
    ) {
      throw new ForbiddenException('无权访问该学校数据');
    }
  }

  private async assertOrgAdmin(orgId: string, actor?: JwtPayload) {
    if (!actor) throw new ForbiddenException('未登录');
    if (actor.role === Role.PLATFORM_ADMIN || actor.role === Role.SCHOOL_ADMIN)
      return;
    const member = await this.prisma.organizationMember.findFirst({
      where: {
        organizationId: orgId,
        userId: actor.sub,
        role: Role.ORG_ADMIN,
        status: 'ACTIVE',
      },
    });
    if (!member) throw new ForbiddenException('无权操作该组织考核');
  }

  findCycles(schoolId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    return this.prisma.assessmentCycle.findMany({
      where: { schoolId },
      orderBy: { startDate: 'desc' },
      include: { _count: { select: { submissions: true } } },
    });
  }

  async createCycle(
    schoolId: string,
    dto: CreateAssessmentCycleDto,
    actor?: JwtPayload,
  ) {
    this.assertSchoolAccess(schoolId, actor);
    const cycle = await this.prisma.assessmentCycle.create({
      data: {
        schoolId,
        name: dto.name,
        academicYear: dto.academicYear,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
        status: AssessmentCycleStatus.DRAFT,
      },
    });

    const orgs = await this.prisma.organization.findMany({
      where: { schoolId, status: 'ACTIVE' },
      select: { id: true },
    });

    if (orgs.length) {
      await this.prisma.assessmentSubmission.createMany({
        data: orgs.map((o) => ({
          cycleId: cycle.id,
          organizationId: o.id,
          targetType: AssessmentTargetType.ORGANIZATION,
        })),
      });
    }

    return cycle;
  }

  async updateCycle(
    schoolId: string,
    cycleId: string,
    dto: UpdateAssessmentCycleDto,
    actor?: JwtPayload,
  ) {
    this.assertSchoolAccess(schoolId, actor);
    const cycle = await this.getCycleOrThrow(schoolId, cycleId);
    return this.prisma.assessmentCycle.update({
      where: { id: cycle.id },
      data: dto,
    });
  }

  async activateCycle(schoolId: string, cycleId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    const cycle = await this.getCycleOrThrow(schoolId, cycleId);
    await this.prisma.assessmentCycle.updateMany({
      where: { schoolId, status: AssessmentCycleStatus.ACTIVE },
      data: { status: AssessmentCycleStatus.CLOSED },
    });
    return this.prisma.assessmentCycle.update({
      where: { id: cycle.id },
      data: { status: AssessmentCycleStatus.ACTIVE },
    });
  }

  async getCycleSubmissions(
    schoolId: string,
    cycleId: string,
    actor?: JwtPayload,
  ) {
    this.assertSchoolAccess(schoolId, actor);
    await this.getCycleOrThrow(schoolId, cycleId);
    const submissions = await this.prisma.assessmentSubmission.findMany({
      where: { cycleId, targetType: AssessmentTargetType.ORGANIZATION },
      include: this.submissionInclude,
      orderBy: [{ rank: 'asc' }, { finalScore: 'desc' }],
    });
    return submissions;
  }

  async refreshCycleScores(
    schoolId: string,
    cycleId: string,
    actor?: JwtPayload,
  ) {
    this.assertSchoolAccess(schoolId, actor);
    const cycle = await this.getCycleOrThrow(schoolId, cycleId);
    const submissions = await this.prisma.assessmentSubmission.findMany({
      where: { cycleId: cycle.id, targetType: AssessmentTargetType.ORGANIZATION },
      include: { awards: true },
    });

    for (const sub of submissions) {
      await this.recomputeSubmission(sub.id, cycle, sub.awards);
    }

    await this.updateRankings(cycleId);
    return this.getCycleSubmissions(schoolId, cycleId, actor);
  }

  async collegeReview(
    schoolId: string,
    submissionId: string,
    dto: ReviewSubmissionDto,
    actor?: JwtPayload,
  ) {
    this.assertSchoolAccess(schoolId, actor);
    const sub = await this.getSubmissionInSchool(schoolId, submissionId);
    if (sub.status !== AssessmentSubmissionStatus.SELF_SUBMITTED) {
      throw new BadRequestException('仅待学院审核的自评可处理');
    }
    const cycle = await this.prisma.assessmentCycle.findUniqueOrThrow({
      where: { id: sub.cycleId },
    });
    await this.recomputeSubmission(
      sub.id,
      cycle,
      sub.awards,
      dto.reviewAdjustScore ?? sub.reviewAdjustScore ?? 0,
      sub.manualFinanceScore ?? 0,
    );
    await this.logReview(sub.id, 'COLLEGE', '学院审核通过', actor?.sub, dto.comment);
    return this.prisma.assessmentSubmission.update({
      where: { id: sub.id },
      data: {
        status: AssessmentSubmissionStatus.COLLEGE_REVIEWED,
        collegeComment: dto.comment,
        collegeReviewedAt: new Date(),
        reviewAdjustScore: dto.reviewAdjustScore ?? sub.reviewAdjustScore ?? 0,
      },
      include: this.submissionInclude,
    });
  }

  async schoolConfirm(
    schoolId: string,
    submissionId: string,
    dto: ReviewSubmissionDto,
    actor?: JwtPayload,
  ) {
    this.assertSchoolAccess(schoolId, actor);
    const sub = await this.getSubmissionInSchool(schoolId, submissionId);
    if (sub.status !== AssessmentSubmissionStatus.COLLEGE_REVIEWED) {
      throw new BadRequestException('仅学院已审核的记录可校团委确认');
    }
    const updated = await this.prisma.assessmentSubmission.update({
      where: { id: sub.id },
      data: {
        status: AssessmentSubmissionStatus.SCHOOL_CONFIRMED,
        schoolComment: dto.comment,
        schoolConfirmedAt: new Date(),
        reviewAdjustScore:
          dto.reviewAdjustScore ?? sub.reviewAdjustScore ?? 0,
      },
      include: this.submissionInclude,
    });
    const cycle = await this.prisma.assessmentCycle.findUniqueOrThrow({
      where: { id: sub.cycleId },
    });
    await this.recomputeSubmission(
      sub.id,
      cycle,
      sub.awards,
      updated.reviewAdjustScore ?? 0,
      sub.manualFinanceScore ?? 0,
    );
    await this.logReview(sub.id, 'SCHOOL', '校团委确认', actor?.sub, dto.comment);
    await this.updateRankings(sub.cycleId);
    return this.prisma.assessmentSubmission.findUnique({
      where: { id: sub.id },
      include: this.submissionInclude,
    });
  }

  async publishCycle(schoolId: string, cycleId: string, actor?: JwtPayload) {
    this.assertSchoolAccess(schoolId, actor);
    const cycle = await this.getCycleOrThrow(schoolId, cycleId);
    await this.updateRankings(cycleId);
    await this.prisma.assessmentSubmission.updateMany({
      where: {
        cycleId,
        status: AssessmentSubmissionStatus.SCHOOL_CONFIRMED,
      },
      data: {
        status: AssessmentSubmissionStatus.PUBLISHED,
        publishedAt: new Date(),
      },
    });
    return this.prisma.assessmentCycle.update({
      where: { id: cycle.id },
      data: {
        status: AssessmentCycleStatus.PUBLISHED,
        publishedAt: new Date(),
      },
    });
  }

  async getOrgSubmission(orgId: string, cycleId: string, actor?: JwtPayload) {
    await this.assertOrgAdmin(orgId, actor);
    const sub = await this.prisma.assessmentSubmission.findFirst({
      where: {
        organizationId: orgId,
        cycleId,
        targetType: AssessmentTargetType.ORGANIZATION,
      },
      include: this.submissionInclude,
    });
    if (!sub) throw new NotFoundException('考核记录不存在');
    return sub;
  }

  async findOrgCycles(orgId: string, actor?: JwtPayload) {
    await this.assertOrgAdmin(orgId, actor);
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!org) throw new NotFoundException('组织不存在');
    return this.prisma.assessmentCycle.findMany({
      where: {
        schoolId: org.schoolId,
        status: { in: ['ACTIVE', 'CLOSED', 'PUBLISHED'] },
      },
      orderBy: { startDate: 'desc' },
      include: {
        submissions: {
          where: { organizationId: orgId },
          take: 1,
        },
      },
    });
  }

  async updateOrgSubmission(
    orgId: string,
    submissionId: string,
    dto: UpdateOrgSubmissionDto,
    actor?: JwtPayload,
  ) {
    await this.assertOrgAdmin(orgId, actor);
    const sub = await this.getOrgSubmissionById(orgId, submissionId);
    if (
      sub.status !== AssessmentSubmissionStatus.DRAFT &&
      sub.status !== AssessmentSubmissionStatus.SELF_SUBMITTED
    ) {
      throw new BadRequestException('当前状态不可编辑');
    }
    const cycle = await this.prisma.assessmentCycle.findUniqueOrThrow({
      where: { id: sub.cycleId },
    });
    const updated = await this.prisma.assessmentSubmission.update({
      where: { id: sub.id },
      data: dto,
      include: { awards: true },
    });
    await this.recomputeSubmission(
      sub.id,
      cycle,
      updated.awards,
      updated.reviewAdjustScore ?? 0,
      dto.manualFinanceScore ?? updated.manualFinanceScore ?? 0,
    );
    return this.prisma.assessmentSubmission.findUnique({
      where: { id: sub.id },
      include: this.submissionInclude,
    });
  }

  async submitOrgSelfAssessment(
    orgId: string,
    submissionId: string,
    actor?: JwtPayload,
  ) {
    await this.assertOrgAdmin(orgId, actor);
    const sub = await this.getOrgSubmissionById(orgId, submissionId);
    if (sub.status !== AssessmentSubmissionStatus.DRAFT) {
      throw new BadRequestException('仅草稿可提交自评');
    }
    if (!sub.summary?.trim()) {
      throw new BadRequestException('请填写年度总结');
    }
    const cycle = await this.prisma.assessmentCycle.findUniqueOrThrow({
      where: { id: sub.cycleId },
    });
    await this.recomputeSubmission(
      sub.id,
      cycle,
      sub.awards,
      sub.reviewAdjustScore ?? 0,
      sub.manualFinanceScore ?? 0,
    );
    await this.logReview(sub.id, 'SELF', '提交自评', actor?.sub);
    return this.prisma.assessmentSubmission.update({
      where: { id: sub.id },
      data: {
        status: AssessmentSubmissionStatus.SELF_SUBMITTED,
        submittedAt: new Date(),
      },
      include: this.submissionInclude,
    });
  }

  async addAward(
    orgId: string,
    submissionId: string,
    dto: CreateAwardDto,
    actor?: JwtPayload,
  ) {
    await this.assertOrgAdmin(orgId, actor);
    const sub = await this.getOrgSubmissionById(orgId, submissionId);
    if (sub.status === AssessmentSubmissionStatus.PUBLISHED) {
      throw new BadRequestException('已公示不可修改');
    }
    await this.prisma.assessmentAward.create({
      data: { submissionId: sub.id, ...dto },
    });
    const cycle = await this.prisma.assessmentCycle.findUniqueOrThrow({
      where: { id: sub.cycleId },
    });
    const awards = await this.prisma.assessmentAward.findMany({
      where: { submissionId: sub.id },
    });
    await this.recomputeSubmission(
      sub.id,
      cycle,
      awards,
      sub.reviewAdjustScore ?? 0,
      sub.manualFinanceScore ?? 0,
    );
    return this.prisma.assessmentSubmission.findUnique({
      where: { id: sub.id },
      include: this.submissionInclude,
    });
  }

  async removeAward(
    orgId: string,
    submissionId: string,
    awardId: string,
    actor?: JwtPayload,
  ) {
    await this.assertOrgAdmin(orgId, actor);
    const sub = await this.getOrgSubmissionById(orgId, submissionId);
    await this.prisma.assessmentAward.deleteMany({
      where: { id: awardId, submissionId: sub.id },
    });
    const cycle = await this.prisma.assessmentCycle.findUniqueOrThrow({
      where: { id: sub.cycleId },
    });
    const awards = await this.prisma.assessmentAward.findMany({
      where: { submissionId: sub.id },
    });
    await this.recomputeSubmission(
      sub.id,
      cycle,
      awards,
      sub.reviewAdjustScore ?? 0,
      sub.manualFinanceScore ?? 0,
    );
    return this.prisma.assessmentSubmission.findUnique({
      where: { id: sub.id },
      include: this.submissionInclude,
    });
  }

  async getSubmissionReport(schoolId: string, submissionId: string) {
    const sub = await this.getSubmissionInSchool(schoolId, submissionId);
    const cycle = await this.prisma.assessmentCycle.findUniqueOrThrow({
      where: { id: sub.cycleId },
    });
    return { cycle, submission: sub };
  }

  private async getCycleOrThrow(schoolId: string, cycleId: string) {
    const cycle = await this.prisma.assessmentCycle.findFirst({
      where: { id: cycleId, schoolId },
    });
    if (!cycle) throw new NotFoundException('考核周期不存在');
    return cycle;
  }

  private async getSubmissionInSchool(schoolId: string, submissionId: string) {
    const sub = await this.prisma.assessmentSubmission.findUnique({
      where: { id: submissionId },
      include: this.submissionInclude,
    });
    if (!sub || sub.organization.schoolId !== schoolId) {
      throw new NotFoundException('考核记录不存在');
    }
    return sub;
  }

  private async getOrgSubmissionById(orgId: string, submissionId: string) {
    const sub = await this.prisma.assessmentSubmission.findFirst({
      where: { id: submissionId, organizationId: orgId },
      include: { awards: true },
    });
    if (!sub) throw new NotFoundException('考核记录不存在');
    return sub;
  }

  private async logReview(
    submissionId: string,
    step: string,
    action: string,
    reviewerId?: string,
    comment?: string,
  ) {
    await this.prisma.assessmentReviewLog.create({
      data: { submissionId, step, action, reviewerId, comment },
    });
  }

  private async updateRankings(cycleId: string) {
    const subs = await this.prisma.assessmentSubmission.findMany({
      where: {
        cycleId,
        targetType: AssessmentTargetType.ORGANIZATION,
        finalScore: { not: null },
      },
      orderBy: { finalScore: 'desc' },
    });
    for (let i = 0; i < subs.length; i++) {
      await this.prisma.assessmentSubmission.update({
        where: { id: subs[i].id },
        data: { rank: i + 1 },
      });
    }
  }

  private async recomputeSubmission(
    submissionId: string,
    cycle: { startDate: Date; endDate: Date },
    awards: Array<{ level: string }>,
    reviewAdjustScore = 0,
    manualFinanceScore = 0,
  ) {
    const sub = await this.prisma.assessmentSubmission.findUniqueOrThrow({
      where: { id: submissionId },
    });
    const metrics = await this.collectOrgMetrics(
      sub.organizationId,
      cycle.startDate,
      cycle.endDate,
      awards,
    );
    const result = computeOrgAutoScore(
      metrics,
      manualFinanceScore,
      reviewAdjustScore,
    );
    await this.prisma.assessmentSubmission.update({
      where: { id: submissionId },
      data: {
        metricsSnapshot: metrics as unknown as Prisma.InputJsonValue,
        scoreBreakdown: result.categories as unknown as Prisma.InputJsonValue,
        autoScore: result.autoScore,
        finalScore: result.finalScore,
        grade: result.grade as never,
      },
    });
  }

  private async collectOrgMetrics(
    organizationId: string,
    startDate: Date,
    endDate: Date,
    awards: Array<{ level: string }>,
  ): Promise<OrgMetricsSnapshot> {
    const period = {
      gte: startDate,
      lte: endDate,
    };

    const [
      members,
      departmentCount,
      positionCount,
      handoverCount,
      org,
      activityCount,
      completedActivityCount,
      publishedNewsCount,
      archivedFileCount,
      totalFileCount,
      regAgg,
      checkInAgg,
    ] = await Promise.all([
      this.prisma.organizationMember.findMany({
        where: { organizationId, status: 'ACTIVE' },
        include: {
          user: {
            select: { faculty: true, grade: true, studentId: true, phone: true },
          },
        },
      }),
      this.prisma.orgDepartment.count({ where: { organizationId } }),
      this.prisma.orgPosition.count({ where: { organizationId } }),
      this.prisma.handover.count({
        where: {
          organizationId,
          completedAt: { gte: startDate, lte: endDate },
        },
      }),
      this.prisma.organization.findUnique({ where: { id: organizationId } }),
      this.prisma.activity.count({
        where: { organizationId, createdAt: period },
      }),
      this.prisma.activity.count({
        where: {
          organizationId,
          status: 'COMPLETED',
          endTime: period,
        },
      }),
      this.prisma.news.count({
        where: {
          organizationId,
          status: 'PUBLISHED',
          publishedAt: period,
        },
      }),
      this.prisma.file.count({
        where: { organizationId, archived: true },
      }),
      this.prisma.file.count({ where: { organizationId } }),
      this.prisma.activityRegistration.count({
        where: {
          activity: { organizationId, startTime: period },
          status: 'APPROVED',
        },
      }),
      this.prisma.activityCheckIn.count({
        where: { activity: { organizationId, startTime: period } },
      }),
    ]);

    const membersWithPosition = members.filter((m) => m.position?.trim()).length;
    const profileComplete = members.filter((m) => {
      const u = m.user;
      return !!(u.faculty?.trim() && u.grade?.trim() && u.studentId?.trim());
    }).length;
    const memberProfileCompleteRate =
      members.length > 0 ? profileComplete / members.length : 0;

    const awardCounts = {
      school: awards.filter((a) => a.level === 'SCHOOL').length,
      provincial: awards.filter((a) => a.level === 'PROVINCIAL').length,
      national: awards.filter((a) => a.level === 'NATIONAL').length,
    };

    const participationRate =
      regAgg > 0 ? Math.round((checkInAgg / regAgg) * 100) : 0;

    return {
      memberCount: members.length,
      activeMemberCount: members.length,
      memberProfileCompleteRate,
      departmentCount,
      positionCount,
      membersWithPosition,
      handoverInPeriod: handoverCount > 0,
      hasCurrentTerm: !!org?.currentTerm?.trim(),
      activityCount,
      completedActivityCount,
      totalRegistrations: regAgg,
      totalCheckIns: checkInAgg,
      participationRate,
      publishedNewsCount,
      archivedFileCount,
      totalFileCount,
      awardCounts,
    };
  }
}
