import {

  Injectable,

  NotFoundException,

  ConflictException,

  BadRequestException,

  ForbiddenException,

} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { createHmac } from 'crypto';

import { PrismaService } from '../prisma/prisma.service';

import {

  CreateActivityDto,

  UpdateActivityDto,

  LeaveRequestDto,

  UpdateRegistrationDto,

} from './dto/activity.dto';
import { ActivityStatus, Role } from '@prisma/client';
import { JwtPayload } from '../common/decorators/current-user.decorator';



const OPEN_STATUSES = new Set(['PUBLISHED', 'ONGOING']);

const CHECKIN_STATUSES = new Set(['PUBLISHED', 'ONGOING']);



@Injectable()

export class ActivitiesService {

  constructor(

    private prisma: PrismaService,

    private config: ConfigService,

  ) {}



  private registrationInclude = {

    user: { select: { id: true, name: true, email: true, avatar: true, phone: true } },

  };



  findByOrganization(organizationId: string) {

    return this.prisma.activity.findMany({

      where: { organizationId },

      orderBy: { startTime: 'desc' },

      include: {

        _count: { select: { registrations: true, checkIns: true } },

      },

    });

  }



  findOne(id: string) {

    return this.prisma.activity.findUnique({

      where: { id },

      include: {

        registrations: {

          include: this.registrationInclude,

          orderBy: { createdAt: 'desc' },

        },

        _count: { select: { registrations: true, checkIns: true } },

      },

    });

  }



  findRegistrations(activityId: string) {

    return this.prisma.activityRegistration.findMany({

      where: { activityId },

      include: this.registrationInclude,

      orderBy: { createdAt: 'desc' },

    });

  }



  findMyRegistration(activityId: string, userId: string) {

    return this.prisma.activityRegistration.findUnique({

      where: { activityId_userId: { activityId, userId } },

      include: this.registrationInclude,

    });

  }



  async getStats(activityId: string) {

    const activity = await this.ensureActivityExists(activityId);



    const [byStatus, checkIns, recentRegs] = await Promise.all([

      this.prisma.activityRegistration.groupBy({

        by: ['status'],

        where: { activityId },

        _count: { _all: true },

      }),

      this.prisma.activityCheckIn.count({ where: { activityId } }),

      this.prisma.activityRegistration.findMany({

        where: { activityId },

        take: 5,

        orderBy: { createdAt: 'desc' },

        include: { user: { select: { id: true, name: true } } },

      }),

    ]);



    const statusMap = Object.fromEntries(

      byStatus.map((s) => [s.status, s._count._all]),

    );

    const approved = statusMap['APPROVED'] ?? 0;

    const pending = statusMap['PENDING'] ?? 0;

    const leaveRequested = statusMap['LEAVE_REQUESTED'] ?? 0;

    const leaveApproved = statusMap['LEAVE_APPROVED'] ?? 0;

    const total = Object.values(statusMap).reduce((a, b) => a + b, 0);



    return {

      activityId,

      title: activity.title,

      status: activity.status,

      maxParticipants: activity.maxParticipants,

      totalRegistrations: total,

      approved,

      pending,

      leaveRequested,

      leaveApproved,

      checkIns,

      attendanceRate: approved > 0 ? Math.round((checkIns / approved) * 100) : 0,

      fillRate:

        activity.maxParticipants && approved > 0

          ? Math.round((approved / activity.maxParticipants) * 100)

          : null,

      byStatus: byStatus.map((s) => ({

        status: s.status,

        count: s._count._all,

      })),

      recentRegistrations: recentRegs.map((r) => ({

        id: r.id,

        userName: r.user.name,

        status: r.status,

        createdAt: r.createdAt,

      })),

    };

  }



  create(dto: CreateActivityDto, actor?: JwtPayload) {

    return this.resolveStatusForWrite(dto.schoolId, dto.status, actor).then(
      (status) =>
        this.prisma.activity.create({

          data: {

            ...dto,

            status,

            startTime: new Date(dto.startTime),

            endTime: new Date(dto.endTime),

          },

        }),
    );

  }



  async update(id: string, dto: UpdateActivityDto, actor?: JwtPayload) {

    const existing = await this.ensureActivityExists(id);

    const data: Record<string, unknown> = { ...dto };

    if (dto.startTime) data.startTime = new Date(dto.startTime);

    if (dto.endTime) data.endTime = new Date(dto.endTime);

    if (dto.status !== undefined) {
      data.status = await this.resolveStatusForWrite(
        existing.schoolId,
        dto.status,
        actor,
        existing.status,
      );
    }

    return this.prisma.activity.update({ where: { id }, data });

  }

  private async resolveStatusForWrite(
    schoolId: string,
    requested: ActivityStatus | undefined,
    actor?: JwtPayload,
    currentStatus?: ActivityStatus,
  ): Promise<ActivityStatus> {
    const status = requested ?? ActivityStatus.DRAFT;
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { requireActivityApproval: true },
    });
    if (!school) throw new NotFoundException('School not found');

    const isSchoolPortalAdmin =
      actor?.role === Role.SCHOOL_ADMIN || actor?.role === Role.PLATFORM_ADMIN;

    if (isSchoolPortalAdmin) {
      return status;
    }

    const wantsGoLive =
      status === ActivityStatus.PUBLISHED || status === ActivityStatus.ONGOING;

    if (wantsGoLive && school.requireActivityApproval) {
      return ActivityStatus.PENDING_APPROVAL;
    }

    if (
      wantsGoLive &&
      !school.requireActivityApproval &&
      status === ActivityStatus.ONGOING
    ) {
      return ActivityStatus.PUBLISHED;
    }

    if (
      currentStatus === ActivityStatus.PENDING_APPROVAL &&
      status === ActivityStatus.DRAFT
    ) {
      return ActivityStatus.DRAFT;
    }

    if (currentStatus === ActivityStatus.PUBLISHED && wantsGoLive) {
      return status;
    }

    return status;
  }



  async remove(id: string) {

    await this.ensureActivityExists(id);

    return this.prisma.activity.delete({ where: { id } });

  }



  async register(activityId: string, userId: string) {

    const activity = await this.ensureActivityExists(activityId);

    if (!OPEN_STATUSES.has(activity.status)) {

      throw new BadRequestException('活动当前未开放报名');

    }



    const existing = await this.prisma.activityRegistration.findUnique({

      where: { activityId_userId: { activityId, userId } },

    });



    if (existing) {

      if (['APPROVED', 'PENDING', 'LEAVE_REQUESTED'].includes(existing.status)) {

        throw new ConflictException('您已报名该活动');

      }

      if (existing.status === 'CANCELLED' || existing.status === 'REJECTED') {

        await this.assertCapacity(activityId, activity.maxParticipants);

        return this.prisma.activityRegistration.update({

          where: { id: existing.id },

          data: { status: 'APPROVED', leaveReason: null },

          include: this.registrationInclude,

        });

      }

      throw new ConflictException('您已报名该活动');

    }



    await this.assertCapacity(activityId, activity.maxParticipants);



    return this.prisma.activityRegistration.create({

      data: { activityId, userId, status: 'APPROVED' },

      include: this.registrationInclude,

    });

  }



  async cancelRegistration(registrationId: string, userId: string) {

    const reg = await this.ensureRegistrationExists(registrationId);

    if (reg.userId !== userId) {

      throw new ForbiddenException('只能取消自己的报名');

    }

    if (!['APPROVED', 'PENDING'].includes(reg.status)) {

      throw new BadRequestException('当前状态无法取消报名');

    }

    return this.prisma.activityRegistration.update({

      where: { id: registrationId },

      data: { status: 'CANCELLED' },

      include: this.registrationInclude,

    });

  }



  async requestLeave(registrationId: string, userId: string, dto: LeaveRequestDto) {

    const reg = await this.ensureRegistrationExists(registrationId);

    if (reg.userId !== userId) {

      throw new ForbiddenException('只能为自己的报名申请请假');

    }

    if (reg.status !== 'APPROVED') {

      throw new BadRequestException('仅已通过的报名可申请请假');

    }

    return this.prisma.activityRegistration.update({

      where: { id: registrationId },

      data: { status: 'LEAVE_REQUESTED', leaveReason: dto.leaveReason },

      include: this.registrationInclude,

    });

  }



  async updateRegistration(id: string, dto: UpdateRegistrationDto) {

    await this.ensureRegistrationExists(id);

    return this.prisma.activityRegistration.update({

      where: { id },

      data: { status: dto.status },

      include: this.registrationInclude,

    });

  }



  async approveLeave(registrationId: string) {

    const reg = await this.ensureRegistrationExists(registrationId);

    if (reg.status !== 'LEAVE_REQUESTED') {

      throw new BadRequestException('该报名不在请假待审批状态');

    }

    return this.prisma.activityRegistration.update({

      where: { id: registrationId },

      data: { status: 'LEAVE_APPROVED' },

      include: this.registrationInclude,

    });

  }



  async rejectLeave(registrationId: string) {

    const reg = await this.ensureRegistrationExists(registrationId);

    if (reg.status !== 'LEAVE_REQUESTED') {

      throw new BadRequestException('该报名不在请假待审批状态');

    }

    return this.prisma.activityRegistration.update({

      where: { id: registrationId },

      data: { status: 'APPROVED', leaveReason: null },

      include: this.registrationInclude,

    });

  }



  async checkIn(activityId: string, userId: string) {

    const activity = await this.ensureActivityExists(activityId);

    if (!CHECKIN_STATUSES.has(activity.status)) {

      throw new BadRequestException('活动当前未开放签到');

    }



    const registration = await this.prisma.activityRegistration.findUnique({

      where: { activityId_userId: { activityId, userId } },

    });

    if (!registration || registration.status !== 'APPROVED') {

      throw new BadRequestException('请先完成报名并通过审核');

    }



    const exists = await this.prisma.activityCheckIn.findUnique({

      where: { activityId_userId: { activityId, userId } },

    });

    if (exists) throw new ConflictException('您已签到');



    return this.prisma.activityCheckIn.create({

      data: { activityId, userId, method: 'manual' },

      include: {

        user: { select: { id: true, name: true, email: true } },

      },

    });

  }



  async checkInByToken(token: string, userId: string) {

    const activityId = this.verifyCheckInToken(token);

    await this.ensureActivityExists(activityId);

    return this.checkIn(activityId, userId);

  }



  async getCheckInQrData(activityId: string) {

    await this.ensureActivityExists(activityId);

    const token = this.signCheckInToken(activityId);

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    return {

      type: 'activity_checkin',

      activityId,

      token,

      expiresAt,

      payload: token,

    };

  }



  private async assertCapacity(activityId: string, maxParticipants: number | null) {

    if (!maxParticipants) return;

    const count = await this.prisma.activityRegistration.count({

      where: { activityId, status: 'APPROVED' },

    });

    if (count >= maxParticipants) {

      throw new BadRequestException('报名人数已满');

    }

  }



  private signCheckInToken(activityId: string) {

    const secret = this.config.get<string>('JWT_SECRET') ?? 'campuscloud-dev-secret';

    const exp = Date.now() + 24 * 60 * 60 * 1000;

    const payload = `${activityId}:${exp}`;

    const sig = createHmac('sha256', secret).update(payload).digest('hex');

    return `${Buffer.from(payload).toString('base64url')}.${sig}`;

  }



  private verifyCheckInToken(token: string) {

    const secret = this.config.get<string>('JWT_SECRET') ?? 'campuscloud-dev-secret';

    const parts = token.split('.');

    if (parts.length !== 2) {

      throw new BadRequestException('无效的签到二维码');

    }

    const [payloadB64, sig] = parts;

    const payload = Buffer.from(payloadB64, 'base64url').toString();

    const expected = createHmac('sha256', secret).update(payload).digest('hex');

    if (sig !== expected) {

      throw new BadRequestException('无效的签到二维码');

    }

    const [activityId, expStr] = payload.split(':');

    if (Date.now() > Number(expStr)) {

      throw new BadRequestException('签到二维码已过期，请重新扫描');

    }

    return activityId;

  }



  private async ensureActivityExists(id: string) {

    const activity = await this.prisma.activity.findUnique({ where: { id } });

    if (!activity) throw new NotFoundException('Activity not found');

    return activity;

  }



  private async ensureRegistrationExists(id: string) {

    const reg = await this.prisma.activityRegistration.findUnique({ where: { id } });

    if (!reg) throw new NotFoundException('Registration not found');

    return reg;

  }

}


