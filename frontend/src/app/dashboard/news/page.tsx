"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, NewsCategory, NewsItem } from "@/lib/api";
import { useDashboard } from "@/components/dashboard/DashboardShell";
import { formatDate } from "@/components/dashboard/utils";
import {
  NewsFormModal,
  NewsFormData,
  newsStatusLabel,
  newsStatusStyle,
} from "@/components/dashboard/NewsFormModal";
import { NewsDetailModal } from "@/components/dashboard/NewsDetailModal";
import {
  NewsCategoryModal,
  NewsCategoryPanel,
  NewsCategoryFormData,
  newsCategoryName,
} from "@/components/dashboard/NewsCategoryModal";
import { Pagination, paginate } from "@/components/dashboard/Pagination";
import { SiteVisibleBadge, isNewsOnSite } from "@/components/dashboard/SiteBadge";

const MANAGE_ROLES = new Set(["PLATFORM_ADMIN", "SCHOOL_ADMIN", "ORG_ADMIN"]);
const DEFAULT_PAGE_SIZE = 10;

function stripHtml(html: string) {
  return html.replace(/<[^>]+>/g, "").trim();
}

function resolveRequireNewsApproval(
  profile: {
    school?: { requireNewsApproval?: boolean };
    orgMemberships?: Array<{ organization: { id: string; school?: { requireNewsApproval?: boolean } } }>;
  } | null,
  orgId?: string,
) {
  if (profile?.school?.requireNewsApproval !== undefined) {
    return profile.school.requireNewsApproval;
  }
  const org = profile?.orgMemberships?.find((m) => m.organization.id === orgId);
  return org?.organization.school?.requireNewsApproval ?? true;
}

export default function NewsPage() {
  const { orgId, schoolId, profile } = useDashboard();
  const canPublishDirectly =
    !!profile &&
    (profile.role === "PLATFORM_ADMIN" || profile.role === "SCHOOL_ADMIN");
  const requireNewsApproval = resolveRequireNewsApproval(profile, orgId);
  const canManage =
    !!profile &&
    (MANAGE_ROLES.has(profile.role) ||
      profile.orgMemberships?.some(
        (m) => m.role === "ORG_ADMIN" && m.organization.id === orgId,
      ));

  const [newsList, setNewsList] = useState<NewsItem[]>([]);
  const [categories, setCategories] = useState<NewsCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingNews, setEditingNews] = useState<NewsItem | null>(null);
  const [viewingNews, setViewingNews] = useState<NewsItem | null>(null);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [categoryMode, setCategoryMode] = useState<"create" | "edit">("create");
  const [editingCategory, setEditingCategory] = useState<NewsCategory | null>(null);

  const loadData = useCallback(async () => {
    if (!orgId) {
      setNewsList([]);
      setCategories([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [news, cats] = await Promise.all([
        api.getNews(orgId),
        api.getNewsCategories(orgId),
      ]);
      setNewsList(news);
      setCategories(cats);
    } catch {
      setNewsList([]);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredNews = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return newsList.filter((n) => {
      if (statusFilter !== "ALL" && n.status !== statusFilter) return false;
      if (categoryFilter !== "ALL") {
        const cat = categories.find((c) => c.id === categoryFilter);
        if (n.categoryId !== categoryFilter && n.category !== cat?.name) return false;
      }
      if (!kw) return true;
      const haystack = [
        n.title,
        newsCategoryName(n) ?? "",
        stripHtml(n.content),
        newsStatusLabel[n.status] ?? n.status,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(kw);
    });
  }, [newsList, keyword, statusFilter, categoryFilter]);

  const { items: pagedNews, safePage } = useMemo(
    () => paginate(filteredNews, page, pageSize),
    [filteredNews, page, pageSize],
  );

  useEffect(() => {
    setPage(1);
  }, [keyword, statusFilter, categoryFilter, pageSize]);

  const publishedCount = newsList.filter((n) => n.status === "PUBLISHED").length;

  function openCreate() {
    setFormMode("create");
    setEditingNews(null);
    setFormOpen(true);
  }

  function openEdit(news: NewsItem) {
    setFormMode("edit");
    setEditingNews(news);
    setFormOpen(true);
  }

  async function handleSubmit(data: NewsFormData) {
    if (!orgId || !schoolId) return;
    const payload = {
      title: data.title,
      content: data.content,
      categoryId: data.categoryId || undefined,
      status: data.status,
    };
    if (formMode === "create") {
      await api.createNews({ organizationId: orgId, schoolId, ...payload });
    } else if (editingNews) {
      await api.updateNews(editingNews.id, {
        ...payload,
        categoryId: data.categoryId || null,
      });
    }
    await loadData();
  }

  async function handleDelete(item: NewsItem) {
    if (!confirm(`确定删除「${item.title}」吗？`)) return;
    await api.deleteNews(item.id);
    if (viewingNews?.id === item.id) setViewingNews(null);
    await loadData();
  }

  async function handlePublish(item: NewsItem) {
    const label =
      requireNewsApproval && !canPublishDirectly ? "提交审批" : "发布到官网";
    if (!confirm(`确定${label}「${item.title}」吗？`)) return;
    await api.updateNews(item.id, { status: "PUBLISHED" });
    await loadData();
  }

  async function handleWithdraw(item: NewsItem) {
    if (!confirm(`确定撤回「${item.title}」的审批申请吗？`)) return;
    await api.updateNews(item.id, { status: "DRAFT" });
    await loadData();
  }

  const publishActionLabel =
    requireNewsApproval && !canPublishDirectly ? "提交审批" : "发布到官网";

  async function handleArchive(item: NewsItem) {
    await api.updateNews(item.id, { status: "ARCHIVED" });
    await loadData();
  }

  async function handleCategorySubmit(data: NewsCategoryFormData) {
    if (!orgId) return;
    if (categoryMode === "create") {
      await api.createNewsCategory({ organizationId: orgId, ...data });
    } else if (editingCategory) {
      await api.updateNewsCategory(editingCategory.id, data);
    }
    await loadData();
  }

  async function handleCategoryDelete(cat: NewsCategory) {
    if (!confirm(`确定删除分类「${cat.name}」吗？`)) return;
    try {
      await api.deleteNewsCategory(cat.id);
      if (categoryFilter === cat.id) setCategoryFilter("ALL");
      await loadData();
    } catch (err) {
      const apiErr = err as { message?: string };
      alert(apiErr.message ?? "删除失败，该分类下可能还有新闻");
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">新闻公告</h1>
          <p className="mt-1 text-slate-600">
            分类管理、新建编辑发布，已发布 {publishedCount} 篇同步至官网
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-blue-50 px-3 py-1 text-sm text-blue-600">
            共 {newsList.length} 篇 · {categories.length} 个分类
          </span>
          {canManage && orgId && schoolId && (
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              + 新建新闻
            </button>
          )}
        </div>
      </div>

      {orgId && !loading && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <input
              type="search"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="搜索标题、分类、内容..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
            <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">全部状态</option>
            {Object.entries(newsStatusLabel).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-slate-500">加载中...</p>
      ) : !orgId ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          暂无组织，无法管理新闻
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-4">
          <div className="lg:col-span-1">
            <NewsCategoryPanel
              categories={categories}
              selectedId={categoryFilter}
              onSelect={setCategoryFilter}
              canManage={!!canManage}
              onAdd={() => {
                setCategoryMode("create");
                setEditingCategory(null);
                setCategoryModalOpen(true);
              }}
              onEdit={(cat) => {
                setCategoryMode("edit");
                setEditingCategory(cat);
                setCategoryModalOpen(true);
              }}
              onDelete={handleCategoryDelete}
            />
          </div>

          <div className="space-y-4 lg:col-span-3">
            {pagedNews.map((n) => (
              <article key={n.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{n.title}</h3>
                  {newsCategoryName(n) && (
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-600">
                      {newsCategoryName(n)}
                    </span>
                  )}
                  <span className={`rounded-full px-2 py-0.5 text-xs ${newsStatusStyle[n.status] ?? "bg-slate-100 text-slate-600"}`}>
                    {newsStatusLabel[n.status] ?? n.status}
                  </span>
                  {isNewsOnSite(n.status) && <SiteVisibleBadge />}
                </div>
                <p className="mt-2 text-sm text-slate-600 line-clamp-2">
                  {stripHtml(n.content) || "（无正文）"}
                </p>
                <p className="mt-3 text-xs text-slate-400">
                  {n.publishedAt ? `发布于 ${formatDate(n.publishedAt)}` : `创建于 ${formatDate(n.createdAt)}`}
                </p>
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  <button type="button" onClick={() => setViewingNews(n)} className="text-slate-600 hover:underline">查看</button>
                  {canManage && (
                    <>
                      <button type="button" onClick={() => openEdit(n)} className="text-blue-600 hover:underline">编辑</button>
                      {n.status === "DRAFT" && (
                        <button type="button" onClick={() => handlePublish(n)} className="text-green-600 hover:underline">
                          {publishActionLabel}
                        </button>
                      )}
                      {n.status === "PENDING_APPROVAL" && (
                        <button type="button" onClick={() => handleWithdraw(n)} className="text-amber-600 hover:underline">
                          撤回审批
                        </button>
                      )}
                      {n.status === "PUBLISHED" && (
                        <button type="button" onClick={() => handleArchive(n)} className="text-orange-600 hover:underline">归档</button>
                      )}
                      <button type="button" onClick={() => handleDelete(n)} className="text-red-600 hover:underline">删除</button>
                    </>
                  )}
                </div>
              </article>
            ))}

            {filteredNews.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
                {newsList.length === 0 ? (
                  <>暂无新闻{canManage && (<>, <button type="button" onClick={openCreate} className="text-blue-600 hover:underline">立即新建</button></>)}</>
                ) : (
                  <>未找到匹配的新闻</>
                )}
              </div>
            )}

            {filteredNews.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <Pagination
                  total={filteredNews.length}
                  page={safePage}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    setPage(1);
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      <NewsFormModal
        open={formOpen}
        mode={formMode}
        news={editingNews}
        categories={categories}
        requireNewsApproval={requireNewsApproval}
        canPublishDirectly={canPublishDirectly}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <NewsDetailModal
        open={!!viewingNews}
        news={viewingNews}
        onClose={() => setViewingNews(null)}
        onEdit={canManage ? openEdit : undefined}
      />

      <NewsCategoryModal
        open={categoryModalOpen}
        mode={categoryMode}
        category={editingCategory}
        onClose={() => setCategoryModalOpen(false)}
        onSubmit={handleCategorySubmit}
      />
    </>
  );
}
