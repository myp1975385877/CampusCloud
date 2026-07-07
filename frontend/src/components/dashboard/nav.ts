export type DashboardNavItem = {
  label: string;
  href: string;
  icon: "overview" | "website" | "members" | "activities" | "news" | "files" | "handovers" | "assessment";
  group?: "main" | "manage";
};

export const dashboardNavItems: DashboardNavItem[] = [
  { label: "数据概览", href: "/dashboard", icon: "overview", group: "main" },
  { label: "官网管理", href: "/dashboard/website", icon: "website", group: "main" },
  { label: "轮播图", href: "/dashboard/carousel", icon: "website", group: "main" },
  { label: "成员管理", href: "/dashboard/members", icon: "members", group: "manage" },
  { label: "活动管理", href: "/dashboard/activities", icon: "activities", group: "manage" },
  { label: "新闻公告", href: "/dashboard/news", icon: "news", group: "manage" },
  { label: "资料库", href: "/dashboard/files", icon: "files", group: "manage" },
  { label: "换届交接", href: "/dashboard/handovers", icon: "handovers", group: "manage" },
  { label: "年度考核", href: "/dashboard/assessment", icon: "assessment", group: "manage" },
];

export const dashboardPageMeta: Record<string, { title: string; description?: string }> = {
  "/dashboard": { title: "数据概览", description: "组织运营核心指标一览" },
  "/dashboard/website": { title: "官网管理", description: "Logo、网站名称、简介、页脚与主题" },
  "/dashboard/carousel": { title: "轮播图管理", description: "首页轮播图片与链接配置" },
  "/dashboard/members": { title: "成员管理", description: "成员档案、部门职务与权限" },
  "/dashboard/activities": { title: "活动管理", description: "发布活动、报名与签到" },
  "/dashboard/news": { title: "新闻公告", description: "组织新闻与通知发布" },
  "/dashboard/files": { title: "资料库", description: "文档分类与归档管理" },
  "/dashboard/handovers": { title: "换届交接", description: "干部交接与届次管理" },
  "/dashboard/assessment": { title: "年度考核", description: "年度自评、获奖填报与得分查看" },
};

export function resolvePageMeta(pathname: string) {
  if (dashboardPageMeta[pathname]) return dashboardPageMeta[pathname];
  for (const [path, meta] of Object.entries(dashboardPageMeta)) {
    if (path !== "/dashboard" && pathname.startsWith(path)) return meta;
  }
  return { title: "管理后台" };
}
