"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, Organization, SchoolNewsItem } from "@/lib/api";
import { useSchool } from "@/components/school/SchoolShell";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardLoading,
  DashboardEmpty,
  FilterSelect,
  FilterToolbar,
  FilterSearch,
} from "@/components/dashboard/DashboardUI";
import { formatDate } from "@/components/dashboard/utils";
import { NewsDetailModal } from "@/components/dashboard/NewsDetailModal";

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "草稿",
  PENDING_APPROVAL: "待审批",
  PUBLISHED: "已发布",
  ARCHIVED: "已归档",
};

function statusStyle(status: string) {
  switch (status) {
    case "PENDING_APPROVAL":
      return "bg-amber-50 text-amber-700";
    case "PUBLISHED":
      return "bg-green-50 text-green-700";
    case "ARCHIVED":
      return "bg-orange-50 text-orange-600";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

export default function SchoolNewsReviewPage() {
  const { schoolId, school, refreshSchool } = useSchool();
  const [newsList, setNewsList] = useState<SchoolNewsItem[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [orgFilter, setOrgFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("PENDING_APPROVAL");
  const [savingSetting, setSavingSetting] = useState(false);
  const [viewingNews, setViewingNews] = useState<SchoolNewsItem | null>(null);

  const requireApproval = school?.requireNewsApproval ?? true;

  const load = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [list, orgs] = await Promise.all([
        api.getSchoolNews(schoolId),
        api.getOrganizations(schoolId),
      ]);
      setNewsList(list);
      setOrganizations(orgs.filter((o) => o.status === "ACTIVE"));
    } catch {
      setNewsList([]);
      setOrganizations([]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    load();
  }, [load]);

  const orgOptions = useMemo(() => {
    const fromApi = organizations.map((o) => ({ id: o.id, name: o.name }));
    if (fromApi.length > 0) {
      return fromApi.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
    }
    const map = new Map<string, string>();
    for (const n of newsList) {
      map.set(n.organization.id, n.organization.name);
    }
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  }, [organizations, newsList]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return newsList.filter((n) => {
      if (orgFilter !== "ALL" && n.organization.id !== orgFilter) return false;
      if (statusFilter !== "ALL" && n.status !== statusFilter) return false;
      if (!q) return true;
      return [n.title, n.organization.name]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [newsList, keyword, orgFilter, statusFilter]);

  async function review(id: string, approve: boolean) {
    const action = approve ? "发布" : "驳回";
    if (!confirm(`确定${action}该新闻吗？`)) return;
    await api.reviewSchoolNews(id, approve);
    setViewingNews(null);
    await load();
  }

  async function toggleRequireApproval() {
    if (!schoolId) return;
    const next = !requireApproval;
    const msg = next
      ? "开启后，社团管理员发布新闻需经学校审批。"
      : "关闭后，社团管理员可直接发布新闻，无需审批。";
    if (!confirm(msg)) return;
    setSavingSetting(true);
    try {
      await api.updateSchool(schoolId, { requireNewsApproval: next });
      await refreshSchool();
    } finally {
      setSavingSetting(false);
    }
  }

  const pendingCount = newsList.filter((n) => n.status === "PENDING_APPROVAL").length;

  return (
    <>
      <DashboardPageHeader
        title="新闻审核"
        description={`待审批 ${pendingCount} 篇，审核通过后将公开发布至组织官网`}
      />

      {schoolId && (
        <DashboardCard className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-medium text-slate-800">新闻发布审批</p>
              <p className="mt-1 text-sm text-slate-500">
                {requireApproval
                  ? "社团管理员提交的新闻需经学校管理员审批后才能发布"
                  : "社团管理员可直接发布新闻，无需审批"}
              </p>
            </div>
            <button
              type="button"
              disabled={savingSetting}
              onClick={() => void toggleRequireApproval()}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                requireApproval ? "bg-indigo-600" : "bg-slate-300"
              } disabled:opacity-60`}
              aria-pressed={requireApproval}
              aria-label="切换新闻发布审批"
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  requireApproval ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </DashboardCard>
      )}

      {loading ? (
        <DashboardLoading />
      ) : !schoolId ? (
        <DashboardEmpty title="未绑定学校" />
      ) : (
        <DashboardCard padding={false}>
          <FilterToolbar>
            <FilterSearch
              value={keyword}
              onChange={setKeyword}
              placeholder="搜索标题、组织…"
            />
            <FilterSelect value={orgFilter} onChange={setOrgFilter}>
              <option value="ALL">全部组织</option>
              {orgOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect value={statusFilter} onChange={setStatusFilter}>
              <option value="PENDING_APPROVAL">待审批</option>
              <option value="ALL">全部状态</option>
              <option value="DRAFT">草稿</option>
              <option value="PUBLISHED">已发布</option>
              <option value="ARCHIVED">已归档</option>
            </FilterSelect>
          </FilterToolbar>
          <div className="dash-table-wrap">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-3">标题</th>
                  <th className="px-4 py-3">所属组织</th>
                  <th className="px-4 py-3">状态</th>
                  <th className="px-4 py-3">提交时间</th>
                  <th className="px-4 py-3">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((n) => (
                  <tr key={n.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium">{n.title}</td>
                    <td className="px-4 py-3 text-slate-600">{n.organization.name}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${statusStyle(n.status)}`}>
                        {STATUS_LABELS[n.status] ?? n.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(n.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setViewingNews(n)}
                          className="text-indigo-600 hover:underline"
                        >
                          查看
                        </button>
                        {n.status === "PENDING_APPROVAL" && (
                          <>
                            <button
                              type="button"
                              onClick={() => void review(n.id, true)}
                              className="text-green-600 hover:underline"
                            >
                              通过
                            </button>
                            <button
                              type="button"
                              onClick={() => void review(n.id, false)}
                              className="text-red-600 hover:underline"
                            >
                              驳回
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      暂无新闻
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </DashboardCard>
      )}

      <NewsDetailModal
        open={!!viewingNews}
        news={viewingNews}
        organizationName={viewingNews?.organization.name}
        onClose={() => setViewingNews(null)}
        onApprove={
          viewingNews?.status === "PENDING_APPROVAL"
            ? () => review(viewingNews.id, true)
            : undefined
        }
        onReject={
          viewingNews?.status === "PENDING_APPROVAL"
            ? () => review(viewingNews.id, false)
            : undefined
        }
      />
    </>
  );
}
