export const ORG_TYPE_LABELS: Record<string, string> = {
  STUDENT_UNION: "学生会",
  CLUB: "社团",
  ASSOCIATION: "协会",
  OTHER: "其他",
};

export const ORG_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "正常",
  INACTIVE: "已禁用",
  PENDING: "待审批",
};

export function formatOrgType(type: string) {
  return ORG_TYPE_LABELS[type] ?? type;
}

export function formatOrgStatus(status: string) {
  return ORG_STATUS_LABELS[status] ?? status;
}

export function orgStatusStyle(status: string) {
  switch (status) {
    case "ACTIVE":
      return "bg-green-50 text-green-700";
    case "INACTIVE":
      return "bg-slate-100 text-slate-500";
    case "PENDING":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}
