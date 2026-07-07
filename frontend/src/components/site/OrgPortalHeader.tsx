import Link from "next/link";
import { OrgPortalNav } from "@/components/site/OrgPortalNav";
import type { OrgSiteContext } from "@/lib/org-site";

interface OrgPortalHeaderProps {
  ctx: OrgSiteContext;
}

export function OrgPortalHeader({ ctx }: OrgPortalHeaderProps) {
  const { basePath, schoolName, org, primary, primaryDark, siteName, logoUrl } = ctx;

  return (
    <header className="portal-header shadow-md">
      <div className="border-b border-white/10 bg-slate-900 text-xs text-slate-300">
        <div className="portal-container flex h-9 items-center justify-between">
          <p>欢迎访问 {siteName}官方网站</p>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-white">
              校园云首页
            </Link>
            <Link href="/login" className="hover:text-white">
              管理登录
            </Link>
          </div>
        </div>
      </div>

      <div className="border-b border-slate-200 bg-white">
        <div className="portal-container flex items-center gap-5 py-5 sm:py-6">
          <Link
            href={basePath}
            className="shrink-0 transition hover:opacity-90"
            aria-label={`返回${siteName}首页`}
          >
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={siteName}
                className="h-16 w-16 rounded-full border-4 object-cover shadow-lg sm:h-20 sm:w-20"
                style={{ borderColor: hexToRgba(primary, 0.2) }}
              />
            ) : (
              <div
                className="flex h-16 w-16 items-center justify-center rounded-full border-4 text-2xl font-bold text-white shadow-lg sm:h-20 sm:w-20"
                style={{
                  borderColor: hexToRgba(primary, 0.2),
                  background: `linear-gradient(145deg, ${primary}, ${primaryDark})`,
                }}
              >
                {siteName.charAt(0)}
              </div>
            )}
          </Link>
          <div className="min-w-0">
            <p className="text-sm font-medium tracking-wide text-slate-500 sm:text-base">
              {schoolName}
            </p>
            <Link href={basePath} className="group inline-block max-w-full">
              <h1 className="portal-title mt-0.5 text-2xl font-bold tracking-tight text-slate-900 transition group-hover:opacity-80 sm:text-3xl lg:text-4xl">
                {siteName}
              </h1>
            </Link>
            <p className="mt-1 hidden text-sm text-slate-500 sm:block">
              {org.description ?? "服务同学 · 连接校园 · 传承组织文化"}
            </p>
          </div>
        </div>
      </div>

      <div className="relative" style={{ backgroundColor: primaryDark }}>
        <div className="portal-container flex items-center justify-between">
          <OrgPortalNav basePath={basePath} primary={primary} orgName={siteName} />
          <Link
            href={`${basePath}/join`}
            className="hidden shrink-0 rounded-lg bg-white px-4 py-2 text-sm font-semibold shadow-sm transition hover:bg-white/90 lg:inline-flex"
            style={{ color: primaryDark }}
          >
            加入我们
          </Link>
        </div>
      </div>
    </header>
  );
}

function hexToRgba(hex: string, alpha: number) {
  const h = hex.slice(1);
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}
