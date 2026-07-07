import Link from "next/link";

interface QuickLink {
  href: string;
  label: string;
  icon: string;
  desc: string;
}

interface OrgQuickLinksProps {
  basePath: string;
  primary: string;
}

const LINKS: Omit<QuickLink, "href">[] = [
  { label: "全校公告", icon: "📢", desc: "学校通知" },
  { label: "新闻中心", icon: "📰", desc: "组织动态" },
  { label: "资料下载", icon: "📁", desc: "公开文档" },
  { label: "活动专栏", icon: "📅", desc: "报名参与" },
  { label: "组织概况", icon: "🏛️", desc: "了解我们" },
  { label: "团队风采", icon: "👥", desc: "核心成员" },
  { label: "加入我们", icon: "✨", desc: "招新报名" },
  { label: "管理登录", icon: "🔐", desc: "成员后台" },
];

export function OrgQuickLinks({ basePath, primary }: OrgQuickLinksProps) {
  const hrefs = [
    `${basePath}/announcements`,
    `${basePath}/news`,
    `${basePath}/files`,
    `${basePath}#activities`,
    `${basePath}#about`,
    `${basePath}#members`,
    `${basePath}/join`,
    "/login",
  ];

  return (
    <div className="portal-container -mt-8 relative z-10">
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg sm:grid-cols-4 lg:grid-cols-8 sm:gap-4 sm:p-5">
        {LINKS.map((link, i) => (
          <Link
            key={link.label}
            href={hrefs[i]}
            className="group flex flex-col items-center rounded-lg px-2 py-3 text-center transition hover:bg-slate-50"
          >
            <span
              className="flex h-11 w-11 items-center justify-center rounded-full text-lg transition group-hover:scale-110"
              style={{ backgroundColor: `${primary}12` }}
            >
              {link.icon}
            </span>
            <span className="mt-2 text-xs font-bold text-slate-800 sm:text-sm">{link.label}</span>
            <span className="mt-0.5 hidden text-[10px] text-slate-400 sm:block">{link.desc}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
