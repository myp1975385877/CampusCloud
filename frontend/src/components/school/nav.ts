export type SchoolNavIcon =
  | "organizations"
  | "approvals"
  | "activities"
  | "calendar"
  | "members"
  | "advisors"
  | "news"
  | "announcements"
  | "assessment"
  | "handovers"
  | "stats";

export interface SchoolNavItem {
  href: string;
  label: string;
  icon: SchoolNavIcon;
}

export const schoolNavItems: SchoolNavItem[] = [
  { href: "/school/organizations", label: "组织管理", icon: "organizations" },
  { href: "/school/approvals", label: "组织审批", icon: "approvals" },
  { href: "/school/activities", label: "全校活动管理", icon: "activities" },
  { href: "/school/calendar", label: "活动日历", icon: "calendar" },
  { href: "/school/members", label: "全校成员管理", icon: "members" },
  { href: "/school/advisors", label: "指导老师管理", icon: "advisors" },
  { href: "/school/news", label: "新闻审核", icon: "news" },
  { href: "/school/announcements", label: "公告发布", icon: "announcements" },
  { href: "/school/assessment", label: "年度考核系统", icon: "assessment" },
  { href: "/school/handovers", label: "换届审批", icon: "handovers" },
  { href: "/school/stats", label: "数据统计中心", icon: "stats" },
];

const PAGE_META: Record<string, { title: string; description: string }> = {
  "/school/organizations": {
    title: "组织管理",
    description: "创建、编辑与禁用全校学生组织",
  },
  "/school/approvals": {
    title: "组织审批",
    description: "新社团成立与注销审批",
  },
  "/school/activities": {
    title: "全校活动管理",
    description: "查看与审批全校组织活动",
  },
  "/school/calendar": {
    title: "活动日历",
    description: "全校活动安排与冲突查看",
  },
  "/school/members": {
    title: "全校成员管理",
    description: "成员档案与年级、院系统计",
  },
  "/school/advisors": {
    title: "指导老师管理",
    description: "指导老师名册与社团绑定",
  },
  "/school/news": {
    title: "新闻审核",
    description: "审核组织新闻后发布",
  },
  "/school/announcements": {
    title: "公告发布",
    description: "全校公告与指定组织公告",
  },
  "/school/assessment": {
    title: "年度考核系统",
    description: "社团量化考核、自动评分与排名公示",
  },
  "/school/handovers": {
    title: "换届审批",
    description: "换届记录与名单审核",
  },
  "/school/stats": {
    title: "数据统计中心",
    description: "全校组织运营数据总览",
  },
};

export function resolveSchoolPageMeta(pathname: string) {
  const exact = PAGE_META[pathname];
  if (exact) return exact;
  for (const [path, meta] of Object.entries(PAGE_META)) {
    if (pathname.startsWith(`${path}/`)) return meta;
  }
  return { title: "学校管理", description: "全校学生组织管理" };
}
