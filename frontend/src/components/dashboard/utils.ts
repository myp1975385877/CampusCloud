const statusLabels: Record<string, string> = {
  ACTIVE: "活跃",
  INACTIVE: "已退出",
  GRADUATED: "已毕业",
  PLATFORM_ADMIN: "平台管理员",
  SCHOOL_ADMIN: "学校管理员",
  ADVISOR: "指导老师",
  ORG_ADMIN: "社团管理员",
  MEMBER: "普通成员",
};

export function formatStatus(status: string) {
  return statusLabels[status] ?? status;
}

export function formatDate(date: string) {
  return new Date(date).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface MemberFilterOptions {
  keyword?: string;
  status?: string;
  department?: string;
  role?: string;
}

export function filterMembers<T extends {
  user: {
    name: string;
    email: string;
    phone?: string;
    studentId?: string;
    idCard?: string;
    faculty?: string;
    grade?: string;
  };
  department?: string;
  position?: string;
  role: string;
  status: string;
}>(members: T[], options: MemberFilterOptions): T[] {
  const keyword = options.keyword?.trim().toLowerCase();
  return members.filter((m) => {
    if (options.status && options.status !== "ALL" && m.status !== options.status) {
      return false;
    }
    if (options.department && options.department !== "ALL") {
      if ((m.department ?? "") !== options.department) return false;
    }
    if (options.role && options.role !== "ALL" && m.role !== options.role) {
      return false;
    }
    if (!keyword) return true;
    const haystack = [
      m.user.name,
      m.user.email,
      m.user.phone ?? "",
      m.user.studentId ?? "",
      m.user.idCard ?? "",
      m.user.faculty ?? "",
      m.user.grade ?? "",
      m.department ?? "",
      m.position ?? "",
      formatStatus(m.role),
      formatStatus(m.status),
      m.role,
      m.status,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(keyword);
  });
}
