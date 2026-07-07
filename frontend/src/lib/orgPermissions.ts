import { UserProfile } from "./api";

export type OrgPermission =
  | "members.view"
  | "members.create"
  | "members.update"
  | "members.delete"
  | "members.role"
  | "news.view"
  | "news.manage"
  | "activities.view"
  | "activities.manage"
  | "files.view"
  | "files.manage"
  | "files.upload"
  | "website.manage"
  | "handovers.view"
  | "handovers.manage"
  | "stats.view";

const PLATFORM_ROLES = new Set(["PLATFORM_ADMIN", "SCHOOL_ADMIN"]);

const MEMBER_MANAGE_PERMISSIONS: OrgPermission[] = [
  "members.create",
  "members.update",
  "members.delete",
  "members.role",
];

function permissionMatches(perms: string[], permission: OrgPermission) {
  if (perms.includes(permission)) return true;
  // 兼容旧版 members.manage
  if (perms.includes("members.manage")) {
    return MEMBER_MANAGE_PERMISSIONS.includes(permission);
  }
  return false;
}

function resolveRolePermissions(
  orgRole: string,
  rolePermissions?: Record<string, string[]>,
) {
  const fromApi = rolePermissions?.[orgRole] ?? [];
  const fromDefaults = defaultRolePermissions[orgRole] ?? [];
  return [...new Set([...fromApi, ...fromDefaults])];
}

export function getOrgMembershipRole(
  profile: UserProfile | null | undefined,
  orgId: string | undefined,
) {
  if (!profile || !orgId) return null;
  return (
    profile.orgMemberships?.find((m) => m.organization.id === orgId)?.role ??
    null
  );
}

/** 组织内有效角色：优先成员表角色，账号为 ORG_ADMIN 且在组织内时视为管理员 */
export function getEffectiveOrgRole(
  profile: UserProfile | null | undefined,
  orgId: string | undefined,
) {
  if (!profile || !orgId) return null;

  const membershipRole = getOrgMembershipRole(profile, orgId);
  if (membershipRole) return membershipRole;

  const inOrg = profile.orgMemberships?.some(
    (m) => m.organization.id === orgId,
  );
  if (inOrg && profile.role === "ORG_ADMIN") {
    return "ORG_ADMIN";
  }

  return null;
}

export function hasOrgPermission(
  profile: UserProfile | null | undefined,
  orgId: string | undefined,
  permission: OrgPermission,
  rolePermissions?: Record<string, string[]>,
) {
  if (!profile) return false;
  if (PLATFORM_ROLES.has(profile.role)) return true;

  const orgRole = getEffectiveOrgRole(profile, orgId);
  if (!orgRole) return false;

  const perms = resolveRolePermissions(orgRole, rolePermissions);
  return permissionMatches(perms, permission);
}

const defaultRolePermissions: Record<string, OrgPermission[]> = {
  ORG_ADMIN: [
    "members.view",
    "members.create",
    "members.update",
    "members.delete",
    "members.role",
    "news.view",
    "news.manage",
    "activities.view",
    "activities.manage",
    "files.view",
    "files.manage",
    "files.upload",
    "website.manage",
    "handovers.view",
    "handovers.manage",
    "stats.view",
  ],
  ADVISOR: [
    "members.view",
    "news.view",
    "news.manage",
    "activities.view",
    "activities.manage",
    "files.view",
    "files.upload",
    "stats.view",
    "handovers.view",
  ],
  MEMBER: [
    "members.view",
    "news.view",
    "activities.view",
    "files.view",
    "files.upload",
  ],
};

export function buildRolePermissionMap(
  roles: Array<{ role: string; permissions: string[] }>,
) {
  const map: Record<string, string[]> = {};
  roles.forEach((r) => {
    map[r.role] = r.permissions;
  });
  return map;
}

export function getMemberPermissions(
  profile: UserProfile | null | undefined,
  orgId: string | undefined,
  rolePermissions?: Record<string, string[]>,
) {
  return {
    canView: hasOrgPermission(profile, orgId, "members.view", rolePermissions),
    canCreate: hasOrgPermission(profile, orgId, "members.create", rolePermissions),
    canUpdate: hasOrgPermission(profile, orgId, "members.update", rolePermissions),
    canDelete: hasOrgPermission(profile, orgId, "members.delete", rolePermissions),
    canAssignRole: hasOrgPermission(profile, orgId, "members.role", rolePermissions),
  };
}

export function getHandoverPermissions(
  profile: UserProfile | null | undefined,
  orgId: string | undefined,
  rolePermissions?: Record<string, string[]>,
) {
  return {
    canView: hasOrgPermission(profile, orgId, "handovers.view", rolePermissions),
    canManage: hasOrgPermission(profile, orgId, "handovers.manage", rolePermissions),
  };
}
