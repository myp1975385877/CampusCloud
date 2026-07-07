import Link from "next/link";
import { PortalFileRow, PortalFilesSearch } from "@/components/site/PortalFileRow";
import { getOrgSiteContext, getPublicFilesPage } from "@/lib/org-site";

interface FilesPageProps {
  params: Promise<{ schoolCode: string; orgSlug: string }>;
  searchParams: Promise<{ page?: string; categoryId?: string; keyword?: string }>;
}

export default async function PublicFilesPage({ params, searchParams }: FilesPageProps) {
  const { schoolCode, orgSlug } = await params;
  const { page: pageStr, categoryId, keyword } = await searchParams;
  const ctx = await getOrgSiteContext(schoolCode, orgSlug);

  if (!ctx) {
    return (
      <div className="portal-container py-20 text-center text-slate-500">页面未找到</div>
    );
  }

  const page = Math.max(1, parseInt(pageStr ?? "1", 10) || 1);
  const data = await getPublicFilesPage(ctx.org.id, page, 20, {
    categoryId: categoryId || undefined,
    keyword: keyword || undefined,
  });
  const { basePath, primary } = ctx;

  function pageHref(nextPage: number) {
    const params = new URLSearchParams({ page: String(nextPage) });
    if (categoryId) params.set("categoryId", categoryId);
    if (keyword) params.set("keyword", keyword);
    return `${basePath}/files?${params}`;
  }

  return (
    <div className="portal-container py-8 sm:py-12">
      <nav className="mb-6 text-sm text-slate-500">
        <Link href={basePath} className="hover:text-blue-600">
          首页
        </Link>
        <span className="mx-2">/</span>
        <span className="text-slate-800">资料下载</span>
      </nav>

      <div className="mb-8 border-b-2 pb-3" style={{ borderColor: primary }}>
        <h1 className="text-2xl font-bold text-slate-900">资料下载</h1>
        <p className="mt-1 text-sm text-slate-500">
          公开资料共 {data.total} 份，可直接下载
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-4">
        <aside className="lg:col-span-1">
          <div className="sticky top-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800">资料分类</h3>
            <ul className="mt-3 space-y-1">
              <li>
                <Link
                  href={`${basePath}/files${keyword ? `?keyword=${encodeURIComponent(keyword)}` : ""}`}
                  className={`block rounded px-3 py-2 text-sm ${
                    !categoryId ? "font-medium text-white" : "text-slate-600 hover:bg-slate-50"
                  }`}
                  style={!categoryId ? { backgroundColor: primary } : undefined}
                >
                  全部 ({data.totalAll})
                </Link>
              </li>
              {data.categories.map((c) => {
                const params = new URLSearchParams();
                if (c.id) params.set("categoryId", c.id);
                else params.set("categoryId", "__none__");
                if (keyword) params.set("keyword", keyword);
                const href = `${basePath}/files?${params}`;
                const active =
                  categoryId === c.id || (categoryId === "__none__" && !c.id);
                return (
                  <li key={c.id || c.name}>
                    <Link
                      href={href}
                      className={`block rounded px-3 py-2 text-sm ${
                        active ? "font-medium text-white" : "text-slate-600 hover:bg-slate-50"
                      }`}
                      style={active ? { backgroundColor: primary } : undefined}
                    >
                      {c.name} ({c.count})
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        <div className="lg:col-span-3">
          <PortalFilesSearch
            basePath={basePath}
            keyword={keyword}
            categoryId={categoryId}
          />

          <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
            {data.items.length === 0 ? (
              <p className="py-16 text-center text-slate-500">
                暂无公开资料
                <span className="mt-2 block text-xs text-slate-400">
                  管理员可在后台「资料库」上传并设置为「公开」可见
                </span>
              </p>
            ) : (
              data.items.map((file) => (
                <PortalFileRow key={file.id} {...file} primary={primary} />
              ))
            )}
          </div>

          {data.totalPages > 1 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {page > 1 && (
                <Link
                  href={pageHref(page - 1)}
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
                  href={pageHref(page + 1)}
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
