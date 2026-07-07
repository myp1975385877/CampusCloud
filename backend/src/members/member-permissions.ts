import { Role } from '@prisma/client';

export type OrgPermission =
  | 'members.view'
  | 'members.create'
  | 'members.update'
  | 'members.delete'
  | 'members.role'
  | 'news.view'
  | 'news.manage'
  | 'activities.view'
  | 'activities.manage'
  | 'files.view'
  | 'files.manage'
  | 'files.upload'
  | 'website.manage'
  | 'handovers.view'
  | 'handovers.manage'
  | 'stats.view';

export const PERMISSION_LABELS: Record<OrgPermission, string> = {
  'members.view': '查看成员',
  'members.create': '添加成员',
  'members.update': '编辑成员',
  'members.delete': '删除成员',
  'members.role': '分配角色',
  'news.view': '查看新闻',
  'news.manage': '管理新闻',
  'activities.view': '查看活动',
  'activities.manage': '管理活动',
  'files.view': '查看资料',
  'files.manage': '管理资料库',
  'files.upload': '上传文档',
  'website.manage': '管理官网',
  'handovers.view': '查看换届',
  'handovers.manage': '管理换届',
  'stats.view': '查看统计',
};

export const ORG_ASSIGNABLE_ROLES: Role[] = [
  Role.MEMBER,
  Role.ORG_ADMIN,
  Role.ADVISOR,
];

export const ORG_ROLE_CONFIG: Record<
  string,
  { label: string; description: string; permissions: OrgPermission[] }
> = {
  ORG_ADMIN: {
    label: '社团管理员',
    description: '拥有组织内全部管理权限，可分配成员角色',
    permissions: Object.keys(PERMISSION_LABELS) as OrgPermission[],
  },
  ADVISOR: {
    label: '指导老师',
    description: '可查看与管理活动、新闻，审核组织内容',
    permissions: [
      'members.view',
      'news.view',
      'news.manage',
      'activities.view',
      'activities.manage',
      'files.view',
      'files.upload',
      'stats.view',
      'handovers.view',
    ],
  },
  MEMBER: {
    label: '普通成员',
    description: '可查看组织信息、参与活动、查看成员与公开资料',
    permissions: [
      'members.view',
      'news.view',
      'activities.view',
      'files.view',
      'files.upload',
    ],
  },
};

export function getRolePermissions(role: string): OrgPermission[] {
  return ORG_ROLE_CONFIG[role]?.permissions ?? ORG_ROLE_CONFIG.MEMBER.permissions;
}

export function hasOrgPermission(role: string, permission: OrgPermission): boolean {
  const perms = getRolePermissions(role);
  if (perms.includes(permission)) return true;
  // 兼容旧版 members.manage
  if ((perms as string[]).includes('members.manage')) {
    return (
      permission === 'members.create' ||
      permission === 'members.update' ||
      permission === 'members.delete' ||
      permission === 'members.role'
    );
  }
  return false;
}

export function getRolePermissionsResponse() {
  return {
    permissions: PERMISSION_LABELS,
    roles: ORG_ASSIGNABLE_ROLES.map((role) => ({
      role,
      ...ORG_ROLE_CONFIG[role],
    })),
  };
}
