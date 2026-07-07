"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, SchoolActivity } from "@/lib/api";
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

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "草稿",
  PENDING_APPROVAL: "待审批",
  PUBLISHED: "已发布",
  ONGOING: "进行中",
  COMPLETED: "已结束",
  CANCELLED: "已驳回",
};

function statusStyle(status: string) {
  switch (status) {
    case "PENDING_APPROVAL":
      return "bg-amber-50 text-amber-700";
    case "DRAFT":
      return "bg-slate-100 text-slate-600";
    case "PUBLISHED":
    case "ONGOING":
      return "bg-green-50 text-green-700";
    case "CANCELLED":
      return "bg-red-50 text-red-600";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

export default function SchoolActivitiesPage() {
  const { schoolId, school, refreshSchool } = useSchool();
  const [activities, setActivities] = useState<SchoolActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [savingSetting, setSavingSetting] = useState(false);

  const requireApproval = school?.requireActivityApproval ?? true;

  const load = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setActivities(await api.getSchoolActivities(schoolId));
    } catch {
      setActivities([]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return activities.filter((a) => {
      if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
      if (!q) return true;
      return [a.title, a.organization.name, a.location ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [activities, keyword, statusFilter]);

  async function review(id: string, approve: boolean) {
    const action = approve ? "通过" : "驳回";
    if (!confirm(`确定${action}该活动吗？`)) return;
    await api.reviewSchoolActivity(id, approve);
    await load();
  }

  async function toggleRequireApproval() {
    if (!schoolId) return;
    const next = !requireApproval;
    const msg = next
      ? "开启后，社团管理员发布活动需经学校审批。"
      : "关闭后，社团管理员可直接发布活动，无需审批。";
    if (!confirm(msg)) return;
    setSavingSetting(true);
    try {
      await api.updateSchool(schoolId, { requireActivityApproval: next });
      await refreshSchool();
    } finally {
      setSavingSetting(false);
    }
  }

  const pendingCount = activities.filter((a) => a.status === "PENDING_APPROVAL").length;

  return (
    <>
      <DashboardPageHeader
        title="全校活动管理"
        description={`查看全校组织活动，待审批 ${pendingCount} 项`}
      />

      {schoolId && (
        <DashboardCard className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-medium text-slate-800">活动发布审批</p>
              <p className="mt-1 text-sm text-slate-500">
                {requireApproval
                  ? "社团管理员提交的活动需经学校管理员审批后才能发布"
                  : "社团管理员可直接发布活动，无需审批"}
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
              aria-label="切换活动发布审批"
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
              placeholder="搜索活动、组织…"
            />
            <FilterSelect value={statusFilter} onChange={setStatusFilter}>
              <option value="ALL">全部状态</option>
              <option value="PENDING_APPROVAL">待审批</option>
              <option value="DRAFT">草稿</option>
              <option value="PUBLISHED">已发布</option>
              <option value="ONGOING">进行中</option>
              <option value="COMPLETED">已结束</option>
              <option value="CANCELLED">已驳回</option>
            </FilterSelect>
          </FilterToolbar>

          <div className="dash-table-wrap">
            <table className="w-full min-w-[800px] text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-3">活动名称</th>
                  <th className="px-4 py-3">所属组织</th>
                  <th className="px-4 py-3">时间</th>
                  <th className="px-4 py-3">地点</th>
                  <th className="px-4 py-3">报名</th>
                  <th className="px-4 py-3">状态</th>
                  <th className="px-4 py-3">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium">{a.title}</td>
                    <td className="px-4 py-3 text-slate-600">{a.organization.name}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(a.startTime)}</td>
                    <td className="px-4 py-3 text-slate-600">{a.location ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{a._count.registrations}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${statusStyle(a.status)}`}>
                        {STATUS_LABELS[a.status] ?? a.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {a.status === "PENDING_APPROVAL" ? (
                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={() => void review(a.id, true)}
                            className="text-green-600 hover:underline"
                          >
                            通过
                          </button>
                          <button
                            type="button"
                            onClick={() => void review(a.id, false)}
                            className="text-red-600 hover:underline"
                          >
                            驳回
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      暂无活动
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </DashboardCard>
      )}
    </>
  );
}
