import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { existsSync, mkdirSync, readdirSync, unlinkSync, renameSync } from 'fs';
import { extname, join } from 'path';
import * as bcrypt from 'bcrypt';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddMemberDto,
  CreateMemberDto,
  UpdateMemberDto,
  ImportMembersDto,
  AssignRoleDto,
  ResetMemberPasswordDto,
} from './dto/member.dto';
import {
  CreateOrgDepartmentDto,
  UpdateOrgDepartmentDto,
  CreateOrgPositionDto,
  UpdateOrgPositionDto,
} from './dto/member-structure.dto';
import {
  getRolePermissionsResponse,
  ORG_ASSIGNABLE_ROLES,
} from './member-permissions';
import { JwtPayload } from '../common/decorators/current-user.decorator';
import {
  assertOrgPermission,
} from './org-access';

function isBioEmpty(bio?: string | null) {
  if (!bio) return true;
  return !bio.replace(/<[^>]+>/g, '').trim();
}

@Injectable()
export class MembersService {
  constructor(private prisma: PrismaService) {}

  private memberInclude = {
    user: {
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        phone: true,
        studentId: true,
        idCard: true,
        faculty: true,
        grade: true,
        role: true,
      },
    },
  };

  private userProfileFields(dto: {
    name?: string;
    phone?: string;
    studentId?: string;
    idCard?: string;
    faculty?: string;
    grade?: string;
  }) {
    const data: {
      name?: string;
      phone?: string | null;
      studentId?: string | null;
      idCard?: string | null;
      faculty?: string | null;
      grade?: string | null;
    } = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.phone !== undefined) data.phone = dto.phone.trim() || null;
    if (dto.studentId !== undefined) data.studentId = dto.studentId.trim() || null;
    if (dto.idCard !== undefined) data.idCard = dto.idCard.trim() || null;
    if (dto.faculty !== undefined) data.faculty = dto.faculty.trim() || null;
    if (dto.grade !== undefined) data.grade = dto.grade.trim() || null;
    return Object.keys(data).length > 0 ? data : null;
  }

  private async applyUserProfile(
    userId: string,
    dto: {
      name?: string;
      phone?: string;
      studentId?: string;
      idCard?: string;
      faculty?: string;
      grade?: string;
    },
  ) {
    const data = this.userProfileFields(dto);
    if (!data) return;
    try {
      await this.prisma.user.update({ where: { id: userId }, data });
    } catch (e) {
      const msg = (e as Error).message ?? '';
      if (msg.includes('phone') || msg.includes('Unique constraint')) {
        throw new ConflictException('手机号或学号已被其他账号使用');
      }
      throw e;
    }
  }

  getRolePermissions() {
    return getRolePermissionsResponse();
  }

  findByOrganization(organizationId: string, actor?: JwtPayload) {
    return assertOrgPermission(
      this.prisma,
      actor,
      organizationId,
      'members.view',
    ).then(() =>
      this.prisma.organizationMember.findMany({
        where: { organizationId },
        include: this.memberInclude,
        orderBy: { joinedAt: 'desc' },
      }),
    );
  }

  private async countActiveOrgAdmins(organizationId: string, excludeMemberId?: string) {
    return this.prisma.organizationMember.count({
      where: {
        organizationId,
        role: Role.ORG_ADMIN,
        status: 'ACTIVE',
        ...(excludeMemberId ? { id: { not: excludeMemberId } } : {}),
      },
    });
  }

  private async syncUserRole(userId: string, newOrgRole: Role) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    if (newOrgRole === Role.ORG_ADMIN && user.role === Role.MEMBER) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { role: Role.ORG_ADMIN },
      });
      return;
    }

    const adminCount = await this.prisma.organizationMember.count({
      where: { userId, role: Role.ORG_ADMIN, status: 'ACTIVE' },
    });
    if (adminCount === 0 && user.role === Role.ORG_ADMIN) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { role: Role.MEMBER },
      });
    }
  }

  private validateAssignableRole(role?: Role) {
    if (role && !ORG_ASSIGNABLE_ROLES.includes(role)) {
      throw new BadRequestException('Invalid organization role');
    }
  }

  async createMember(
    organizationId: string,
    dto: CreateMemberDto,
    actor?: JwtPayload,
  ) {
    await assertOrgPermission(this.prisma, actor, organizationId, 'members.create');
    this.validateAssignableRole(dto.role);
    if (dto.role && dto.role !== Role.MEMBER) {
      await assertOrgPermission(this.prisma, actor, organizationId, 'members.role');
    }

    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });
    if (!org) throw new NotFoundException('Organization not found');

    let user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      const tempPassword = await bcrypt.hash('123456', 10);
      user = await this.prisma.user.create({
        data: {
          email: dto.email,
          name: dto.name,
          password: tempPassword,
          schoolId: org.schoolId,
          role: dto.role === Role.ORG_ADMIN ? Role.ORG_ADMIN : Role.MEMBER,
          phone: dto.phone?.trim() || undefined,
          studentId: dto.studentId?.trim() || undefined,
          idCard: dto.idCard?.trim() || undefined,
          faculty: dto.faculty?.trim() || undefined,
          grade: dto.grade?.trim() || undefined,
        },
      });
    } else {
      await this.applyUserProfile(user.id, {
        name: dto.name,
        phone: dto.phone,
        studentId: dto.studentId,
        idCard: dto.idCard,
        faculty: dto.faculty,
        grade: dto.grade,
      });
      user = (await this.prisma.user.findUnique({ where: { id: user.id } }))!;
    }

    const role = dto.role ?? Role.MEMBER;

    const existing = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: user.id,
        },
      },
    });

    if (existing) {
      if (existing.status === 'ACTIVE') {
        throw new ConflictException('User is already a member');
      }
      const updated = await this.prisma.organizationMember.update({
        where: { id: existing.id },
        data: {
          status: 'ACTIVE',
          leftAt: null,
          role,
          department: dto.department,
          position: dto.position,
          bio: isBioEmpty(dto.bio) ? undefined : dto.bio?.trim(),
        },
        include: this.memberInclude,
      });
      await this.syncUserRole(user.id, role);
      return updated;
    }

    const member = await this.prisma.organizationMember.create({
      data: {
        organizationId,
        userId: user.id,
        role,
        department: dto.department,
        position: dto.position,
        bio: isBioEmpty(dto.bio) ? undefined : dto.bio?.trim(),
      },
      include: this.memberInclude,
    });
    await this.syncUserRole(user.id, role);
    return member;
  }

  async add(organizationId: string, dto: AddMemberDto, actor?: JwtPayload) {
    await assertOrgPermission(this.prisma, actor, organizationId, 'members.create');
    this.validateAssignableRole(dto.role);
    if (dto.role && dto.role !== Role.MEMBER) {
      await assertOrgPermission(this.prisma, actor, organizationId, 'members.role');
    }
    const exists = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: dto.userId,
        },
      },
    });
    if (exists) throw new ConflictException('User is already a member');

    const role = dto.role ?? Role.MEMBER;
    const { userId, role: _role, ...rest } = dto;
    const member = await this.prisma.organizationMember.create({
      data: { organizationId, userId, role, ...rest },
      include: this.memberInclude,
    });
    await this.syncUserRole(dto.userId, role);
    return member;
  }

  async update(memberId: string, dto: UpdateMemberDto, actor?: JwtPayload) {
    const member = await this.ensureExists(memberId);
    const organizationId = member.organizationId;

    if (dto.role !== undefined) {
      await assertOrgPermission(this.prisma, actor, organizationId, 'members.role');
      await this.assignRole(memberId, { role: dto.role }, actor);
    }

    const {
      role: _role,
      phone,
      studentId,
      idCard,
      faculty,
      grade,
      name,
      ...memberFields
    } = dto;

    const userPatch = this.userProfileFields({
      name,
      phone,
      studentId,
      idCard,
      faculty,
      grade,
    });
    if (userPatch) {
      await assertOrgPermission(this.prisma, actor, organizationId, 'members.update');
      await this.applyUserProfile(member.userId, {
        name,
        phone,
        studentId,
        idCard,
        faculty,
        grade,
      });
    }

    if (Object.keys(memberFields).length > 0) {
      await assertOrgPermission(this.prisma, actor, organizationId, 'members.update');
      const { bio, ...rest } = memberFields;
      await this.prisma.organizationMember.update({
        where: { id: memberId },
        data: {
          ...rest,
          ...(bio !== undefined
            ? { bio: isBioEmpty(bio) ? null : bio.trim() }
            : {}),
        },
      });
    }

    return this.prisma.organizationMember.findUnique({
      where: { id: memberId },
      include: this.memberInclude,
    });
  }

  async assignRole(memberId: string, dto: AssignRoleDto, actor?: JwtPayload) {
    const member = await this.ensureExists(memberId);
    await assertOrgPermission(
      this.prisma,
      actor,
      member.organizationId,
      'members.role',
    );
    this.validateAssignableRole(dto.role);

    if (member.role === Role.ORG_ADMIN && dto.role !== Role.ORG_ADMIN) {
      const adminCount = await this.countActiveOrgAdmins(
        member.organizationId,
        memberId,
      );
      if (adminCount === 0) {
        throw new BadRequestException('Cannot remove the last organization admin');
      }
    }

    if (actor && dto.role === Role.ORG_ADMIN) {
      const actorMembership = await this.prisma.organizationMember.findFirst({
        where: {
          organizationId: member.organizationId,
          userId: actor.sub,
          status: 'ACTIVE',
        },
      });
      const isAdmin =
        actor.role === Role.PLATFORM_ADMIN ||
        actor.role === Role.SCHOOL_ADMIN ||
        actorMembership?.role === Role.ORG_ADMIN;
      if (!isAdmin) {
        throw new ForbiddenException('Only admins can assign admin role');
      }
    }

    const updated = await this.prisma.organizationMember.update({
      where: { id: memberId },
      data: { role: dto.role },
      include: this.memberInclude,
    });

    await this.syncUserRole(member.userId, dto.role);
    return updated;
  }

  async resetMemberPassword(
    memberId: string,
    dto: ResetMemberPasswordDto,
    actor?: JwtPayload,
  ) {
    if (!actor) {
      throw new ForbiddenException('未登录');
    }
    if (
      actor.role !== Role.SCHOOL_ADMIN &&
      actor.role !== Role.PLATFORM_ADMIN
    ) {
      throw new ForbiddenException('仅学校管理员可重置成员密码');
    }

    const member = await this.prisma.organizationMember.findUnique({
      where: { id: memberId },
      include: {
        user: {
          select: { id: true, email: true, name: true, role: true },
        },
        organization: {
          select: { id: true, name: true, schoolId: true },
        },
      },
    });
    if (!member) throw new NotFoundException('Member not found');

    if (member.user.role === Role.PLATFORM_ADMIN) {
      throw new ForbiddenException('不能重置平台管理员密码');
    }

    if (
      actor.role === Role.SCHOOL_ADMIN &&
      actor.schoolId !== member.organization.schoolId
    ) {
      throw new ForbiddenException('无权重置该校外成员密码');
    }

    const password = dto.password?.trim() || '123456';
    if (password.length < 6) {
      throw new BadRequestException('密码至少 6 位');
    }

    const hashed = await bcrypt.hash(password, 10);
    await this.prisma.user.update({
      where: { id: member.user.id },
      data: { password: hashed },
    });

    return {
      memberId: member.id,
      email: member.user.email,
      name: member.user.name,
      organizationName: member.organization.name,
      temporaryPassword: password,
    };
  }

  async remove(memberId: string, actor?: JwtPayload) {
    const member = await this.ensureExists(memberId);
    await assertOrgPermission(
      this.prisma,
      actor,
      member.organizationId,
      'members.delete',
    );

    if (member.role === Role.ORG_ADMIN && member.status === 'ACTIVE') {
      const adminCount = await this.countActiveOrgAdmins(
        member.organizationId,
        memberId,
      );
      if (adminCount === 0) {
        throw new BadRequestException('Cannot remove the last organization admin');
      }
    }

    const updated = await this.prisma.organizationMember.update({
      where: { id: memberId },
      data: { status: 'INACTIVE', leftAt: new Date() },
      include: this.memberInclude,
    });

    if (member.role === Role.ORG_ADMIN) {
      await this.syncUserRole(member.userId, Role.MEMBER);
    }

    return updated;
  }

  async importMembers(dto: ImportMembersDto, actor?: JwtPayload) {
    await assertOrgPermission(
      this.prisma,
      actor,
      dto.organizationId,
      'members.create',
    );
    const hasCustomRoles = dto.members.some(
      (row) => row.role && row.role !== Role.MEMBER,
    );
    if (hasCustomRoles) {
      await assertOrgPermission(
        this.prisma,
        actor,
        dto.organizationId,
        'members.role',
      );
    }
    const org = await this.prisma.organization.findUnique({
      where: { id: dto.organizationId },
    });
    if (!org) throw new NotFoundException('Organization not found');

    const results = {
      created: 0,
      skipped: 0,
      errors: [] as string[],
      departmentsSynced: 0,
      positionsSynced: 0,
    };

    for (const row of dto.members) {
      try {
        let user = await this.prisma.user.findUnique({
          where: { email: row.email },
        });

        if (!user) {
          const tempPassword = await bcrypt.hash('123456', 10);
          user = await this.prisma.user.create({
            data: {
              email: row.email,
              name: row.name,
              password: tempPassword,
              schoolId: org.schoolId,
              phone: row.phone?.trim() || undefined,
              studentId: row.studentId?.trim() || undefined,
              idCard: row.idCard?.trim() || undefined,
              faculty: row.faculty?.trim() || undefined,
              grade: row.grade?.trim() || undefined,
            },
          });
        } else {
          await this.applyUserProfile(user.id, {
            name: row.name,
            phone: row.phone,
            studentId: row.studentId,
            idCard: row.idCard,
            faculty: row.faculty,
            grade: row.grade,
          });
        }

        const existing = await this.prisma.organizationMember.findUnique({
          where: {
            organizationId_userId: {
              organizationId: dto.organizationId,
              userId: user.id,
            },
          },
        });

        if (existing) {
          results.skipped++;
          continue;
        }

        let departmentId: string | undefined;
        if (row.department?.trim()) {
          const { department, created } = await this.ensureImportDepartment(
            dto.organizationId,
            row.department,
          );
          departmentId = department.id;
          if (created) results.departmentsSynced++;
        }

        if (row.position?.trim()) {
          const { created } = await this.ensureImportPosition(
            dto.organizationId,
            row.position,
            departmentId,
          );
          if (created) results.positionsSynced++;
        }

        await this.prisma.organizationMember.create({
          data: {
            organizationId: dto.organizationId,
            userId: user.id,
            department: row.department?.trim() || undefined,
            position: row.position?.trim() || undefined,
            role: row.role ?? Role.MEMBER,
          },
        });
        results.created++;
      } catch (e) {
        results.errors.push(`${row.email}: ${(e as Error).message}`);
      }
    }

    return results;
  }

  /** 导入时自动将部门写入字典（不存在则创建） */
  private async ensureImportDepartment(organizationId: string, name: string) {
    const trimmed = name.trim();
    const existing = await this.prisma.orgDepartment.findUnique({
      where: {
        organizationId_name: { organizationId, name: trimmed },
      },
    });
    if (existing) return { department: existing, created: false };

    const department = await this.prisma.orgDepartment.create({
      data: { organizationId, name: trimmed },
    });
    return { department, created: true };
  }

  /** 导入时自动将职务写入字典（不存在则创建，并关联部门） */
  private async ensureImportPosition(
    organizationId: string,
    name: string,
    departmentId?: string,
  ) {
    const trimmed = name.trim();
    const existing = await this.prisma.orgPosition.findUnique({
      where: {
        organizationId_name: { organizationId, name: trimmed },
      },
    });
    if (existing) {
      if (departmentId && !existing.departmentId) {
        await this.prisma.orgPosition.update({
          where: { id: existing.id },
          data: { departmentId },
        });
      }
      return { position: existing, created: false };
    }

    const position = await this.prisma.orgPosition.create({
      data: {
        organizationId,
        name: trimmed,
        departmentId,
      },
    });
    return { position, created: true };
  }

  async findDepartments(organizationId: string, actor?: JwtPayload) {
    await assertOrgPermission(
      this.prisma,
      actor,
      organizationId,
      'members.view',
    );

    const [departments, memberGroups] = await Promise.all([
      this.prisma.orgDepartment.findMany({
        where: { organizationId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: { _count: { select: { positions: true } } },
      }),
      this.prisma.organizationMember.groupBy({
        by: ['department'],
        where: { organizationId, department: { not: null } },
        _count: { department: true },
      }),
    ]);

    const memberCountMap = new Map(
      memberGroups
        .filter((g) => g.department)
        .map((g) => [g.department!, g._count.department]),
    );

    return departments.map((d) => ({
      ...d,
      memberCount: memberCountMap.get(d.name) ?? 0,
    }));
  }

  async createDepartment(dto: CreateOrgDepartmentDto, actor?: JwtPayload) {
    await assertOrgPermission(
      this.prisma,
      actor,
      dto.organizationId,
      'members.update',
    );

    const exists = await this.prisma.orgDepartment.findUnique({
      where: {
        organizationId_name: {
          organizationId: dto.organizationId,
          name: dto.name,
        },
      },
    });
    if (exists) throw new ConflictException('部门名称已存在');

    return this.prisma.orgDepartment.create({ data: dto });
  }

  async updateDepartment(
    id: string,
    dto: UpdateOrgDepartmentDto,
    actor?: JwtPayload,
  ) {
    const dept = await this.prisma.orgDepartment.findUnique({ where: { id } });
    if (!dept) throw new NotFoundException('Department not found');

    await assertOrgPermission(
      this.prisma,
      actor,
      dept.organizationId,
      'members.update',
    );

    if (dto.name && dto.name !== dept.name) {
      const exists = await this.prisma.orgDepartment.findUnique({
        where: {
          organizationId_name: {
            organizationId: dept.organizationId,
            name: dto.name,
          },
        },
      });
      if (exists) throw new ConflictException('部门名称已存在');
    }

    const updated = await this.prisma.orgDepartment.update({
      where: { id },
      data: dto,
    });

    if (dto.name && dto.name !== dept.name) {
      await this.prisma.organizationMember.updateMany({
        where: {
          organizationId: dept.organizationId,
          department: dept.name,
        },
        data: { department: dto.name },
      });
    }

    return updated;
  }

  async removeDepartment(id: string, actor?: JwtPayload) {
    const dept = await this.prisma.orgDepartment.findUnique({ where: { id } });
    if (!dept) throw new NotFoundException('Department not found');

    await assertOrgPermission(
      this.prisma,
      actor,
      dept.organizationId,
      'members.update',
    );

    const memberCount = await this.prisma.organizationMember.count({
      where: {
        organizationId: dept.organizationId,
        department: dept.name,
      },
    });
    if (memberCount > 0) {
      throw new BadRequestException(
        `该部门下仍有 ${memberCount} 名成员，无法删除`,
      );
    }

    return this.prisma.orgDepartment.delete({ where: { id } });
  }

  async findPositions(organizationId: string, actor?: JwtPayload) {
    await assertOrgPermission(
      this.prisma,
      actor,
      organizationId,
      'members.view',
    );

    const [positions, memberGroups] = await Promise.all([
      this.prisma.orgPosition.findMany({
        where: { organizationId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: {
          department: { select: { id: true, name: true } },
        },
      }),
      this.prisma.organizationMember.groupBy({
        by: ['position'],
        where: { organizationId, position: { not: null } },
        _count: { position: true },
      }),
    ]);

    const memberCountMap = new Map(
      memberGroups
        .filter((g) => g.position)
        .map((g) => [g.position!, g._count.position]),
    );

    return positions.map((p) => ({
      ...p,
      memberCount: memberCountMap.get(p.name) ?? 0,
    }));
  }

  async createPosition(dto: CreateOrgPositionDto, actor?: JwtPayload) {
    await assertOrgPermission(
      this.prisma,
      actor,
      dto.organizationId,
      'members.update',
    );

    if (dto.departmentId) {
      const dept = await this.prisma.orgDepartment.findFirst({
        where: { id: dto.departmentId, organizationId: dto.organizationId },
      });
      if (!dept) throw new BadRequestException('所属部门不存在');
    }

    const exists = await this.prisma.orgPosition.findUnique({
      where: {
        organizationId_name: {
          organizationId: dto.organizationId,
          name: dto.name,
        },
      },
    });
    if (exists) throw new ConflictException('职务名称已存在');

    return this.prisma.orgPosition.create({
      data: dto,
      include: { department: { select: { id: true, name: true } } },
    });
  }

  async updatePosition(
    id: string,
    dto: UpdateOrgPositionDto,
    actor?: JwtPayload,
  ) {
    const pos = await this.prisma.orgPosition.findUnique({ where: { id } });
    if (!pos) throw new NotFoundException('Position not found');

    await assertOrgPermission(
      this.prisma,
      actor,
      pos.organizationId,
      'members.update',
    );

    if (dto.departmentId) {
      const dept = await this.prisma.orgDepartment.findFirst({
        where: { id: dto.departmentId, organizationId: pos.organizationId },
      });
      if (!dept) throw new BadRequestException('所属部门不存在');
    }

    if (dto.name && dto.name !== pos.name) {
      const exists = await this.prisma.orgPosition.findUnique({
        where: {
          organizationId_name: {
            organizationId: pos.organizationId,
            name: dto.name,
          },
        },
      });
      if (exists) throw new ConflictException('职务名称已存在');
    }

    const updated = await this.prisma.orgPosition.update({
      where: { id },
      data: dto,
      include: { department: { select: { id: true, name: true } } },
    });

    if (dto.name && dto.name !== pos.name) {
      await this.prisma.organizationMember.updateMany({
        where: {
          organizationId: pos.organizationId,
          position: pos.name,
        },
        data: { position: dto.name },
      });
    }

    return updated;
  }

  async removePosition(id: string, actor?: JwtPayload) {
    const pos = await this.prisma.orgPosition.findUnique({ where: { id } });
    if (!pos) throw new NotFoundException('Position not found');

    await assertOrgPermission(
      this.prisma,
      actor,
      pos.organizationId,
      'members.update',
    );

    const memberCount = await this.prisma.organizationMember.count({
      where: {
        organizationId: pos.organizationId,
        position: pos.name,
      },
    });
    if (memberCount > 0) {
      throw new BadRequestException(
        `该职务下仍有 ${memberCount} 名成员，无法删除`,
      );
    }

    return this.prisma.orgPosition.delete({ where: { id } });
  }

  async uploadAvatar(
    memberId: string,
    file: Express.Multer.File,
    actor?: JwtPayload,
  ) {
    const member = await this.ensureExists(memberId);
    await assertOrgPermission(
      this.prisma,
      actor,
      member.organizationId,
      'members.update',
    );

    const dir = join(process.cwd(), 'uploads', 'avatars');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

    const ext = extname(file.originalname).toLowerCase() || '.jpg';
    if (existsSync(dir)) {
      for (const name of readdirSync(dir)) {
        if (name.startsWith(`${member.userId}.`)) {
          unlinkSync(join(dir, name));
        }
      }
    }

    const targetPath = join(dir, `${member.userId}${ext}`);
    renameSync(file.path, targetPath);

    const avatarUrl = `/api/members/users/${member.userId}/avatar?v=${Date.now()}`;
    await this.prisma.user.update({
      where: { id: member.userId },
      data: { avatar: avatarUrl },
    });
    return this.prisma.organizationMember.findUnique({
      where: { id: memberId },
      include: this.memberInclude,
    });
  }

  async clearAvatar(memberId: string, actor?: JwtPayload) {
    const member = await this.ensureExists(memberId);
    await assertOrgPermission(
      this.prisma,
      actor,
      member.organizationId,
      'members.update',
    );
    const dir = join(process.cwd(), 'uploads', 'avatars');
    if (existsSync(dir)) {
      for (const name of readdirSync(dir)) {
        if (name.startsWith(`${member.userId}.`)) {
          unlinkSync(join(dir, name));
        }
      }
    }
    await this.prisma.user.update({
      where: { id: member.userId },
      data: { avatar: null },
    });
    return this.prisma.organizationMember.findUnique({
      where: { id: memberId },
      include: this.memberInclude,
    });
  }

  async getAvatarFile(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const dir = join(process.cwd(), 'uploads', 'avatars');
    if (!existsSync(dir)) throw new NotFoundException('Avatar not found');

    const match = readdirSync(dir).find((name) => name.startsWith(`${userId}.`));
    if (!match) throw new NotFoundException('Avatar not found');

    const storagePath = join(dir, match);
    const ext = extname(match).toLowerCase();
    const mimeTypes: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
    };

    return {
      storagePath,
      mimeType: mimeTypes[ext] ?? 'application/octet-stream',
    };
  }

  private async ensureExists(id: string) {
    const member = await this.prisma.organizationMember.findUnique({
      where: { id },
    });
    if (!member) throw new NotFoundException('Member not found');
    return member;
  }
}
