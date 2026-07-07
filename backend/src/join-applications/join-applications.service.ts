import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  SubmitJoinApplicationDto,
  ReviewJoinApplicationDto,
} from './dto/join-application.dto';
import { MembersService } from '../members/members.service';
import { JwtPayload } from '../common/decorators/current-user.decorator';
import { assertOrgPermission } from '../members/org-access';

@Injectable()
export class JoinApplicationsService {
  constructor(
    private prisma: PrismaService,
    private membersService: MembersService,
  ) {}

  async submitPublic(
    schoolId: string,
    slug: string,
    dto: SubmitJoinApplicationDto,
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { schoolId_slug: { schoolId, slug } },
    });
    if (!org) throw new NotFoundException('Organization not found');

    const existingMember = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: {
        orgMemberships: {
          where: { organizationId: org.id, status: 'ACTIVE' },
        },
      },
    });
    if (existingMember?.orgMemberships.length) {
      throw new ConflictException('您已是本组织成员，请直接登录后台');
    }

    const pending = await this.prisma.joinApplication.findFirst({
      where: {
        organizationId: org.id,
        email: dto.email,
        status: 'PENDING',
      },
    });
    if (pending) {
      throw new ConflictException('您已提交过申请，请耐心等待审核');
    }

    return this.prisma.joinApplication.create({
      data: {
        organizationId: org.id,
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        department: dto.department,
        grade: dto.grade,
        message: dto.message,
      },
    });
  }

  findByOrganization(organizationId: string, actor?: JwtPayload) {
    return assertOrgPermission(
      this.prisma,
      actor,
      organizationId,
      'members.view',
    ).then(() =>
      this.prisma.joinApplication.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async approve(id: string, actor?: JwtPayload, dto?: ReviewJoinApplicationDto) {
    const app = await this.ensureExists(id);
    await assertOrgPermission(
      this.prisma,
      actor,
      app.organizationId,
      'members.create',
    );

    if (app.status !== 'PENDING') {
      throw new BadRequestException('该申请已处理');
    }

    const org = await this.prisma.organization.findUnique({
      where: { id: app.organizationId },
    });
    if (!org) throw new NotFoundException('Organization not found');

    await this.membersService.createMember(
      app.organizationId,
      {
        email: app.email,
        name: app.name,
        department: app.department ?? undefined,
        role: undefined,
      },
      actor,
    );

    return this.prisma.joinApplication.update({
      where: { id },
      data: {
        status: 'APPROVED',
        reviewNote: dto?.reviewNote,
        reviewedAt: new Date(),
      },
    });
  }

  async reject(id: string, actor?: JwtPayload, dto?: ReviewJoinApplicationDto) {
    const app = await this.ensureExists(id);
    await assertOrgPermission(
      this.prisma,
      actor,
      app.organizationId,
      'members.create',
    );

    if (app.status !== 'PENDING') {
      throw new BadRequestException('该申请已处理');
    }

    return this.prisma.joinApplication.update({
      where: { id },
      data: {
        status: 'REJECTED',
        reviewNote: dto?.reviewNote,
        reviewedAt: new Date(),
      },
    });
  }

  private async ensureExists(id: string) {
    const app = await this.prisma.joinApplication.findUnique({ where: { id } });
    if (!app) throw new NotFoundException('Application not found');
    return app;
  }
}
