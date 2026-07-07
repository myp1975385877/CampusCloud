import Link from "next/link";
import { PortalNewsRow } from "@/components/site/PortalNewsRow";
import { getOrgSiteContext, getPublicNewsPage } from "@/lib/org-site";

interface NewsListPageProps {
  params: Promise<{ schoolCode: string; orgSlug: string }>;
  searchParams: Promise<{ page?: string; category?: string }>;
}

export default async function NewsListPage({ params, searchParams }: NewsListPageProps) {
  const { schoolCode, orgSlug } = await params;
  const { page: pageStr, category } = await searchParams;
  const ctx = await getOrgSiteContext(schoolCode, orgSlug);

  if (!ctx) {
    return (
      <div className="portal-container py-20 text-center text-slate-500">页面未找到</div>
    );
  }

  const page = Math.max(1, parseInt(pageStr ?? "1", 10) || 1);
  const data = await getPublicNewsPage(ctx.org.id, page, 15, category);
  const { basePath, primary } = ctx;

  return (
    <div className="portal-container py-8 sm:py-12">
      {/* 面包屑 */}
      <nav className="mb-6 text-sm text-slate-500">
        <Link href={basePath} className="hover:text-blue-600">首页</Link>
        <span className="mx-2">/</span>
        <span className="text-slate-800">新闻中心</span>
      </nav>

      <div className="mb-8 border-b-2 pb-3" style={{ borderColor: primary }}>
        <h1 className="text-2xl font-bold text-slate-900">新闻中心</h1>
        <p className="mt-1 text-sm text-slate-500">共 {data.total} 篇已发布新闻</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-4">
        {/* 分类侧栏 */}
        <aside className="lg:col-span-1">
          <div className="sticky top-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800">新闻分类</h3>
            <ul className="mt-3 space-y-1">
              <li>
                <Link
                  href={`${basePath}/news`}
                  className={`block rounded px-3 py-2 text-sm ${!category ? "font-medium text-white" : "text-slate-600 hover:bg-slate-50"}`}
                  style={!category ? { backgroundColor: primary } : undefined}
                >
                  全部 ({data.totalAll})
                </Link>
              </li>
              {data.categories.map((c) => (
                <li key={c.name}>
                  <Link
                    href={`${basePath}/news?category=${encodeURIComponent(c.name)}`}
                    className={`block rounded px-3 py-2 text-sm ${
                      category === c.name ? "font-medium text-white" : "text-slate-600 hover:bg-slate-50"
                    }`}
                    style={category === c.name ? { backgroundColor: primary } : undefined}
                  >
                    {c.name} ({c.count})
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* 新闻列表 */}
        <div className="lg:col-span-3">
          <div className="rounded-lg border border-slate-200 bg-white px-4 shadow-sm sm:px-6">
            {data.items.length === 0 ? (
              <p className="py-16 text-center text-slate-500">暂无新闻</p>
            ) : (
              data.items.map((n) => (
                <PortalNewsRow
                  key={n.id}
                  {...n}
                  href={`${basePath}/news/${n.id}`}
                  primary={primary}
                />
              ))
            )}
          </div>

          {/* 分页 */}
          {data.totalPages > 1 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {page > 1 && (
                <Link
                  href={`${basePath}/news?page=${page - 1}${category ? `&category=${encodeURIComponent(category)}` : ""}`}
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
                  href={`${basePath}/news?page=${page + 1}${category ? `&category=${encodeURIComponent(category)}` : ""}`}
                  className="rounded border border-slate-200 bg-white px-4 py-2 text-sm hover:bg-slate-50"
                >
                  下一页
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
