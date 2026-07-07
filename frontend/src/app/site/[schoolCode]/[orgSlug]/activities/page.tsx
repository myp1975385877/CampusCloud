import Link from "next/link";
import { getOrgSiteContext } from "@/lib/org-site";

interface ActivitiesPageProps {
  params: Promise<{ schoolCode: string; orgSlug: string }>;
}

function formatActivityDate(iso: string) {
  const d = new Date(iso);
  return {
    day: d.getDate(),
    month: d.toLocaleDateString("zh-CN", { month: "short" }),
    full: d.toLocaleString("zh-CN", {
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

export default async function ActivitiesPage({ params }: ActivitiesPageProps) {
  const { schoolCode, orgSlug } = await params;
  const ctx = await getOrgSiteContext(schoolCode, orgSlug);

  if (!ctx) {
    return (
      <div className="portal-container py-20 text-center text-slate-500">页面未找到</div>
    );
  }

  const { basePath, primary, siteName } = ctx;
  const activities = ctx.org.activities ?? [];

  return (
    <div className="portal-container py-8 sm:py-12">
      <nav className="mb-6 text-sm text-slate-500">
        <Link href={basePath} className="hover:text-blue-600">
          首页
        </Link>
        <span className="mx-2">/</span>
        <span className="text-slate-800">活动专栏</span>
      </nav>

      <div className="mb-8 border-b-2 pb-3" style={{ borderColor: primary }}>
        <h1 className="text-2xl font-bold text-slate-900">活动专栏</h1>
        <p className="mt-1 text-sm text-slate-500">
          {siteName} 共 {activities.length} 个进行中 / 已发布活动
        </p>
      </div>

      {activities.length === 0 ? (
        <p className="py-16 text-center text-slate-500">暂无已发布活动</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activities.map((a) => {
            const d = formatActivityDate(a.startTime);
            return (
              <div
                key={a.id}
                className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
              >
                <div
                  className="px-5 py-3 text-sm font-medium text-white"
                  style={{ backgroundColor: primary }}
                >
                  {d.full}
                </div>
                <div className="p-5">
                  <h2 className="font-bold text-slate-900">{a.title}</h2>
                  {a.description && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{a.description}</p>
                  )}
                  {a.location && (
                    <p className="mt-3 text-xs text-slate-500">📍 {a.location}</p>
                  )}
                  <Link
                    href="/login"
                    className="mt-4 inline-block rounded px-4 py-2 text-xs font-semibold text-white"
                    style={{ backgroundColor: primary }}
                  >
                    立即报名
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
