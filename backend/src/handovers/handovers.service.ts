import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Role, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateHandoverDto,
  CompleteHandoverDto,
  ExecuteHandoverDto,
} from './dto/handover.dto';
import { JwtPayload } from '../common/decorators/current-user.decorator';
import { assertOrgPermission } from '../members/org-access';

export interface HandoverSnapshot {
  snapshotAt: string;
  fromTerm: string;
  memberCount: number;
  activityCount: number;
  newsCount: number;
  fileCount: number;
  archivedFileCount: number;
  cadres: Array<{
    memberId: string;
    name: string;
    email: string;
    role: string;
    position?: string;
    department?: string;
  }>;
  members: Array<{
    memberId: string;
    name: string;
    role: string;
    position?: string;
    department?: string;
  }>;
  activities: Array<{ id: string; title: string; status: string; startTime: string }>;
  news: Array<{ id: string; title: string; status: string; publishedAt?: string }>;
  actions?: {
    retiredMemberIds: string[];
    promotions: ExecuteHandoverDto['promotions'];
    successions?: ExecuteHandoverDto['successions'];
    filesArchived: boolean;
  };
}

@Injectable()
export class HandoversService {
  constructor(private prisma: PrismaService) {}

  findByOrganization(organizationId: string, actor?: JwtPayload) {
    return assertOrgPermission(
      this.prisma,
      actor,
      organizationId,
      'handovers.view',
    ).then(() =>
      this.prisma.handover.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async findOne(id: string, actor?: JwtPayload) {
    const handover = await this.prisma.handover.findUnique({ where: { id } });
    if (!handover) throw new NotFoundException('Handover not found');
    await assertOrgPermission(
      this.prisma,
      actor,
      handover.organizationId,
      'handovers.view',
    );
    return handover;
  }

  async getPreview(organizationId: string, actor?: JwtPayload) {
    await assertOrgPermission(
      this.prisma,
      actor,
      organizationId,
      'handovers.view',
    );
    const org = await this.loadOrgData(organizationId);
    const snapshot = this.buildSnapshot(org, org.currentTerm ?? '当前届');
    const cadres = this.getCadres(org.members);
    const positionSlots = await this.buildPositionSlots(organizationId, org, cadres);

    return {
      currentTerm: org.currentTerm,
      organizationName: org.name,
      snapshot,
      cadres: cadres.map((m) => this.mapCadreMember(m)),
      activeMembers: this.sortMembersByDeptPosition(
        org.members.map((m) => ({
          memberId: m.id,
          name: m.user.name,
          role: m.role,
          position: m.position ?? undefined,
          department: m.department ?? undefined,
        })),
      ),
      positionSlots,
    };
  }

  async create(dto: CreateHandoverDto, actor?: JwtPayload) {
    await assertOrgPermission(
      this.prisma,
      actor,
      dto.organizationId,
      'handovers.manage',
    );
    const org = await this.loadOrgData(dto.organizationId);
    const dataSnapshot = this.buildSnapshot(org, dto.fromTerm);

    return this.prisma.handover.create({
      data: { ...dto, dataSnapshot: dataSnapshot as unknown as Prisma.InputJsonValue },
    });
  }

  async execute(dto: ExecuteHandoverDto, actor?: JwtPayload) {
    await assertOrgPermission(
      this.prisma,
      actor,
      dto.organizationId,
      'handovers.manage',
    );

    const inProgress = await this.prisma.handover.findFirst({
      where: { organizationId: dto.organizationId, completedAt: null },
    });
    if (inProgress) {
      throw new BadRequestException('存在进行中的换届记录，请先完成或删除');
    }

    return this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.findUnique({
        where: { id: dto.organizationId },
        include: {
          members: {
            where: { status: 'ACTIVE' },
            include: {
              user: { select: { id: true, name: true, email: true, role: true } },
            },
          },
          activities: { orderBy: { startTime: 'desc' }, take: 100 },
          news: { orderBy: { createdAt: 'desc' }, take: 100 },
          files: { where: { archived: false } },
        },
      });
      if (!org) throw new NotFoundException('Organization not found');

      const successions = dto.successions ?? [];
      const incomingUsed = new Map<string, string>();

      for (const s of successions) {
        if (s.incomingMemberId) {
          const existing = incomingUsed.get(s.incomingMemberId);
          if (existing) {
            throw new BadRequestException('同一人不能接任多个职务');
          }
          incomingUsed.set(s.incomingMemberId, s.outgoingMemberId);
        }
      }

      const processedRetire = new Set<string>();
      const promotions: NonNullable<ExecuteHandoverDto['promotions']> = [
        ...(dto.promotions ?? []),
      ];

      for (const s of successions) {
        const outgoing = org.members.find((m) => m.id === s.outgoingMemberId);
        if (!outgoing) continue;

        const incomingId = s.incomingMemberId;
        if (s.vacate) {
          await this.retireMember(tx, outgoing);
          processedRetire.add(outgoing.id);
          continue;
        }

        if (!incomingId || incomingId === outgoing.id) continue;

        const incoming = org.members.find((m) => m.id === incomingId);
        if (!incoming) continue;

        await tx.organizationMember.update({
          where: { id: incoming.id },
          data: {
            role: outgoing.role,
            position: outgoing.position,
            department: outgoing.department,
          },
        });

        if (
          outgoing.role === Role.ORG_ADMIN &&
          incoming.user.role === Role.MEMBER
        ) {
          await tx.user.update({
            where: { id: incoming.userId },
            data: { role: Role.ORG_ADMIN },
          });
        }

        promotions.push({
          memberId: incoming.id,
          role: outgoing.role,
          position: outgoing.position ?? undefined,
          department: outgoing.department ?? undefined,
        });

        await this.retireMember(tx, outgoing);
        processedRetire.add(outgoing.id);
      }

      const retireIds = [
        ...new Set([
          ...(dto.retireMemberIds ?? []),
          ...Array.from(processedRetire),
        ]),
      ];

      const snapshot = this.buildSnapshot(org, dto.fromTerm);
      snapshot.actions = {
        retiredMemberIds: retireIds,
        promotions,
        successions,
        filesArchived: dto.archiveFiles !== false,
      };

      if (dto.archiveFiles !== false) {
        await tx.file.updateMany({
          where: { organizationId: dto.organizationId, archived: false },
          data: { archived: true, term: dto.fromTerm },
        });
        snapshot.archivedFileCount = org.files.length;
      }

      for (const memberId of retireIds) {
        if (processedRetire.has(memberId)) continue;
        const member = org.members.find((m) => m.id === memberId);
        if (!member) continue;
        await this.retireMember(tx, member);
      }

      const promotedIds = new Set(
        successions
          .map((s) => s.incomingMemberId)
          .filter((id): id is string => !!id),
      );

      for (const promo of dto.promotions ?? []) {
        if (promotedIds.has(promo.memberId) || retireIds.includes(promo.memberId)) {
          continue;
        }
        const member = org.members.find((m) => m.id === promo.memberId);
        if (!member) continue;

        const newRole = (promo.role as Role) ?? Role.ORG_ADMIN;
        await tx.organizationMember.update({
          where: { id: promo.memberId },
          data: {
            role: newRole,
            position: promo.position ?? member.position,
            department: promo.department ?? member.department,
          },
        });

        if (newRole === Role.ORG_ADMIN && member.user.role === Role.MEMBER) {
          await tx.user.update({
            where: { id: member.userId },
            data: { role: Role.ORG_ADMIN },
          });
        }
      }

      await tx.organization.update({
        where: { id: dto.organizationId },
        data: { currentTerm: dto.toTerm },
      });

      return tx.handover.create({
        data: {
          organizationId: dto.organizationId,
          fromTerm: dto.fromTerm,
          toTerm: dto.toTerm,
          summary: dto.summary ?? `${dto.fromTerm} 至 ${dto.toTerm} 一键换届完成`,
          dataSnapshot: snapshot as unknown as Prisma.InputJsonValue,
          completedAt: new Date(),
        },
      });
    });
  }

  async complete(id: string, dto: CompleteHandoverDto, actor?: JwtPayload) {
    const handover = await this.ensureExists(id);
    await assertOrgPermission(
      this.prisma,
      actor,
      handover.organizationId,
      'handovers.manage',
    );

    if (handover.completedAt) {
      throw new BadRequestException('该换届记录已完成');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.archiveFiles) {
        await tx.file.updateMany({
          where: {
            organizationId: handover.organizationId,
            archived: false,
          },
          data: { archived: true, term: handover.fromTerm },
        });
      }

      await tx.organization.update({
        where: { id: handover.organizationId },
        data: { currentTerm: handover.toTerm },
      });

      return tx.handover.update({
        where: { id },
        data: {
          summary: dto.summary ?? handover.summary,
          completedAt: new Date(),
        },
      });
    });
  }

  private buildSnapshot(
    org: Awaited<ReturnType<HandoversService['loadOrgData']>>,
    fromTerm: string,
  ): HandoverSnapshot {
    const cadres = this.getCadres(org.members);

    return {
      snapshotAt: new Date().toISOString(),
      fromTerm,
      memberCount: org.members.length,
      activityCount: org.activities.length,
      newsCount: org.news.length,
      fileCount: org.files.length,
      archivedFileCount: org.files.filter((f) => f.archived).length,
      cadres: cadres.map((m) => ({
        memberId: m.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        position: m.position ?? undefined,
        department: m.department ?? undefined,
      })),
      members: org.members.map((m) => ({
        memberId: m.id,
        name: m.user.name,
        role: m.role,
        position: m.position ?? undefined,
        department: m.department ?? undefined,
      })),
      activities: org.activities.map((a) => ({
        id: a.id,
        title: a.title,
        status: a.status,
        startTime: a.startTime.toISOString(),
      })),
      news: org.news.map((n) => ({
        id: n.id,
        title: n.title,
        status: n.status,
        publishedAt: n.publishedAt?.toISOString(),
      })),
    };
  }

  private async loadOrgData(organizationId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        members: {
          where: { status: 'ACTIVE' },
          include: {
            user: { select: { id: true, name: true, email: true, role: true } },
          },
        },
        activities: { orderBy: { startTime: 'desc' }, take: 100 },
        news: { orderBy: { createdAt: 'desc' }, take: 100 },
        files: true,
      },
    });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  private async syncUserRole(
    tx: {
      organizationMember: { count: typeof this.prisma.organizationMember.count };
      user: { update: typeof this.prisma.user.update };
    },
    userId: string,
  ) {
    const adminCount = await tx.organizationMember.count({
      where: { userId, role: Role.ORG_ADMIN, status: 'ACTIVE' },
    });
    if (adminCount === 0) {
      await tx.user.update({
        where: { id: userId },
        data: { role: Role.MEMBER },
      });
    }
  }

  private async ensureExists(id: string) {
    const handover = await this.prisma.handover.findUnique({ where: { id } });
    if (!handover) throw new NotFoundException('Handover not found');
    return handover;
  }

  private getCadres(
    members: Awaited<ReturnType<HandoversService['loadOrgData']>>['members'],
  ) {
    return members.filter(
      (m) =>
        m.role === Role.ORG_ADMIN ||
        m.role === Role.ADVISOR ||
        (m.position && m.position.length > 0),
    );
  }

  private sortMembersByDeptPosition<
    T extends { department?: string; position?: string; name: string },
  >(members: T[]) {
    return [...members].sort((a, b) => {
      const deptA = a.department?.trim() || '未分部门';
      const deptB = b.department?.trim() || '未分部门';
      if (deptA !== deptB) return deptA.localeCompare(deptB, 'zh-CN');
      const posA = a.position ?? '';
      const posB = b.position ?? '';
      if (posA !== posB) return posA.localeCompare(posB, 'zh-CN');
      return a.name.localeCompare(b.name, 'zh-CN');
    });
  }

  private mapCadreMember(
    m: Awaited<ReturnType<HandoversService['loadOrgData']>>['members'][number],
  ) {
    return {
      memberId: m.id,
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      position: m.position ?? undefined,
      department: m.department ?? undefined,
    };
  }

  private async buildPositionSlots(
    organizationId: string,
    org: Awaited<ReturnType<HandoversService['loadOrgData']>>,
    cadres: Awaited<ReturnType<HandoversService['loadOrgData']>>['members'],
  ) {
    const departments = await this.prisma.orgDepartment.findMany({
      where: { organizationId },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        positions: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
      },
    });
    const orgLevelPositions = await this.prisma.orgPosition.findMany({
      where: { organizationId, departmentId: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    const coveredMemberIds = new Set<string>();
    const slots: Array<{
      slotKey: string;
      department?: string;
      position: string;
      role: string;
      outgoing?: ReturnType<HandoversService['mapCadreMember']>;
    }> = [];

    const findHolder = (deptName: string | undefined, positionName: string) =>
      org.members.find(
        (m) =>
          m.position === positionName &&
          (deptName
            ? m.department === deptName
            : !m.department || m.department.length === 0),
      );

    const pushSlot = (
      department: string | undefined,
      positionName: string,
      holder?: (typeof org.members)[number],
    ) => {
      if (holder) coveredMemberIds.add(holder.id);
      slots.push({
        slotKey: holder?.id ?? `${department ?? ''}|${positionName}`,
        department,
        position: positionName,
        role: holder?.role ?? Role.MEMBER,
        outgoing: holder ? this.mapCadreMember(holder) : undefined,
      });
    };

    for (const dept of departments) {
      for (const pos of dept.positions) {
        pushSlot(dept.name, pos.name, findHolder(dept.name, pos.name));
      }
    }

    for (const pos of orgLevelPositions) {
      pushSlot(undefined, pos.name, findHolder(undefined, pos.name));
    }

    for (const cadre of cadres) {
      if (coveredMemberIds.has(cadre.id)) continue;
      coveredMemberIds.add(cadre.id);
      slots.push({
        slotKey: cadre.id,
        department: cadre.department ?? undefined,
        position:
          cadre.position ??
          (cadre.role === Role.ORG_ADMIN ? '组织管理员' : cadre.role),
        role: cadre.role,
        outgoing: this.mapCadreMember(cadre),
      });
    }

    return slots.sort((a, b) => {
      const deptA = a.department ?? '';
      const deptB = b.department ?? '';
      if (deptA !== deptB) return deptA.localeCompare(deptB, 'zh-CN');
      return a.position.localeCompare(b.position, 'zh-CN');
    });
  }

  private async retireMember(
    tx: {
      organizationMember: {
        update: typeof this.prisma.organizationMember.update;
        count: typeof this.prisma.organizationMember.count;
      };
      user: { update: typeof this.prisma.user.update };
    },
    member: Awaited<ReturnType<HandoversService['loadOrgData']>>['members'][number],
  ) {
    await tx.organizationMember.update({
      where: { id: member.id },
      data: {
        status: 'GRADUATED',
        leftAt: new Date(),
        role: Role.MEMBER,
        position: null,
        department: null,
      },
    });

    if (member.role === Role.ORG_ADMIN) {
      await this.syncUserRole(tx, member.userId);
    }
  }
}
