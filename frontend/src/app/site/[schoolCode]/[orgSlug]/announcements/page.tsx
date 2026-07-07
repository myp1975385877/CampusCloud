import Link from "next/link";
import { PortalNewsRow } from "@/components/site/PortalNewsRow";
import { getOrgSiteContext, getPublicAnnouncementsPage } from "@/lib/org-site";

interface AnnouncementsListPageProps {
  params: Promise<{ schoolCode: string; orgSlug: string }>;
  searchParams: Promise<{ page?: string }>;
}

export default async function AnnouncementsListPage({
  params,
  searchParams,
}: AnnouncementsListPageProps) {
  const { schoolCode, orgSlug } = await params;
  const { page: pageStr } = await searchParams;
  const ctx = await getOrgSiteContext(schoolCode, orgSlug);

  if (!ctx) {
    return (
      <div className="portal-container py-20 text-center text-slate-500">
        页面未找到
      </div>
    );
  }

  const page = Math.max(1, parseInt(pageStr ?? "1", 10) || 1);
  const data = await getPublicAnnouncementsPage(ctx.schoolId, page, 15);
  const { basePath, primary, schoolName } = ctx;

  return (
    <div className="portal-container py-8 sm:py-12">
      <nav className="mb-6 text-sm text-slate-500">
        <Link href={basePath} className="hover:text-blue-600">
          首页
        </Link>
        <span className="mx-2">/</span>
        <span className="text-slate-800">全校公告</span>
      </nav>

      <div className="mb-8 border-b-2 pb-3" style={{ borderColor: primary }}>
        <h1 className="text-2xl font-bold text-slate-900">全校公告</h1>
        <p className="mt-1 text-sm text-slate-500">
          {schoolName} · 共 {data.total} 条已发布公告
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white px-4 shadow-sm sm:px-6">
        {data.items.length === 0 ? (
          <p className="py-16 text-center text-slate-500">暂无全校公告</p>
        ) : (
          data.items.map((item) => (
            <PortalNewsRow
              key={item.id}
              {...item}
              category="全校公告"
              href={`${basePath}/announcements/${item.id}`}
              primary={primary}
            />
          ))
        )}
      </div>

      {data.totalPages > 1 && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {page > 1 && (
            <Link
              href={`${basePath}/announcements?page=${page - 1}`}
              className="rounded border border-slate-200 bg-white px-4 py-2 text-sm hover:bg-slate-50"
            >
              上一页
            </Link>
          )}
          <span className="px-4 text-sm text-slate-600">
            第 {page} / {data.totalPages} 页
          </span>
          {page < data.totalPages && (
            <Link
              href={`${basePath}/announcements?page=${page + 1}`}
              className="rounded border border-slate-200 bg-white px-4 py-2 text-sm hover:bg-slate-50"
            >
              下一页
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
