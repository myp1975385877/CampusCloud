import Link from "next/link";
import type { OrgSiteContext } from "@/lib/org-site";
import { resolveOrgSiteFooter } from "@/lib/site-footer";

interface OrgPortalFooterProps {
  ctx: OrgSiteContext;
}

export function OrgPortalFooter({ ctx }: OrgPortalFooterProps) {
  const { basePath, schoolName, org, primary, siteName, schoolCode } = ctx;
  const footer = resolveOrgSiteFooter({
    theme: org.theme,
    description: org.description,
    schoolCode,
    siteName,
    schoolName,
  });

  return (
    <footer className="mt-auto border-t-4 bg-slate-900 text-slate-400" style={{ borderColor: primary }}>
      <div className="portal-container grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <h4 className="text-sm font-bold text-white">{siteName}</h4>
          <p className="mt-3 text-sm leading-relaxed">{schoolName}</p>
          <p className="mt-2 text-xs leading-relaxed whitespace-pre-line">{footer.intro}</p>
        </div>
        <div>
          <h4 className="text-sm font-bold text-white">快速导航</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href={basePath} className="hover:text-white">网站首页</Link></li>
            <li><Link href={`${basePath}/news`} className="hover:text-white">新闻中心</Link></li>
            <li><Link href={`${basePath}/files`} className="hover:text-white">资料下载</Link></li>
            <li><Link href={`${basePath}/activities`} className="hover:text-white">活动专栏</Link></li>
            <li><Link href={`${basePath}/members`} className="hover:text-white">团队风采</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-bold text-white">服务入口</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href={`${basePath}/join`} className="hover:text-white">加入我们</Link></li>
            <li><Link href="/login" className="hover:text-white">成员登录</Link></li>
            <li><Link href={`${basePath}/announcements`} className="hover:text-white">全校公告</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-bold text-white">{footer.contactTitle}</h4>
          <ul className="mt-3 space-y-2 text-sm">
            {footer.contactLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800">
        <div className="portal-container flex flex-col items-center justify-between gap-2 py-5 text-xs sm:flex-row">
          <p>{footer.copyright}</p>
          <p>
            Powered by{" "}
            <Link href="/" className="hover:text-white">
              校园云 CampusCloud
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
