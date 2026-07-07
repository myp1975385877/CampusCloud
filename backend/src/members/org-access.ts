import {
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from '../common/decorators/current-user.decorator';
import {
  OrgPermission,
  PERMISSION_LABELS,
  hasOrgPermission,
} from './member-permissions';

const PLATFORM_ROLES = new Set<Role>([Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN]);

export function isPlatformAdmin(role: string) {
  return PLATFORM_ROLES.has(role as Role);
}

export async function assertOrgPermission(
  prisma: PrismaService,
  actor: JwtPayload | undefined,
  organizationId: string,
  permission: OrgPermission,
) {
  if (!actor) {
    throw new ForbiddenException('未登录');
  }
  if (isPlatformAdmin(actor.role)) {
    return;
  }

  const membership = await prisma.organizationMember.findFirst({
    where: {
      organizationId,
      userId: actor.sub,
      status: 'ACTIVE',
    },
  });

  if (!membership || !hasOrgPermission(membership.role, permission)) {
    throw new ForbiddenException(`缺少权限：${PERMISSION_LABELS[permission]}`);
  }
}

export async function getMemberOrganizationId(
  prisma: PrismaService,
  memberId: string,
) {
  const member = await prisma.organizationMember.findUnique({
    where: { id: memberId },
    select: { organizationId: true },
  });
  if (!member) {
    throw new NotFoundException('Member not found');
  }
  return member.organizationId;
}
