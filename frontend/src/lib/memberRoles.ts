export const memberRoleLabel: Record<string, string> = {
  MEMBER: "普通成员",
  ORG_ADMIN: "社团管理员",
  ADVISOR: "指导老师",
  PLATFORM_ADMIN: "平台管理员",
  SCHOOL_ADMIN: "学校管理员",
};

export const memberRoleStyle: Record<string, string> = {
  MEMBER: "bg-slate-100 text-slate-700",
  ORG_ADMIN: "bg-blue-100 text-blue-700",
  ADVISOR: "bg-purple-100 text-purple-700",
  PLATFORM_ADMIN: "bg-red-100 text-red-700",
  SCHOOL_ADMIN: "bg-amber-100 text-amber-700",
};

export function formatMemberRole(role: string) {
  return memberRoleLabel[role] ?? role;
}
