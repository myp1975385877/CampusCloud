"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, Activity } from "@/lib/api";import { useDashboard } from "@/components/dashboard/DashboardShell";
import { formatDate } from "@/components/dashboard/utils";
import {
  ActivityFormModal,
  ActivityFormData,
  activityStatusLabel,
  activityStatusStyle,
} from "@/components/dashboard/ActivityFormModal";
import { Pagination, paginate } from "@/components/dashboard/Pagination";
import { SiteVisibleBadge, isActivityOnSite } from "@/components/dashboard/SiteBadge";
import { canRegisterActivity } from "@/lib/activityLabels";
const MANAGE_ROLES = new Set(["PLATFORM_ADMIN", "SCHOOL_ADMIN", "ORG_ADMIN"]);
const DEFAULT_PAGE_SIZE = 10;

function resolveRequireActivityApproval(
  profile: { school?: { requireActivityApproval?: boolean }; orgMemberships?: Array<{ organization: { id: string; school?: { requireActivityApproval?: boolean } } }> } | null,
  orgId?: string,
) {
  if (profile?.school?.requireActivityApproval !== undefined) {
    return profile.school.requireActivityApproval;
  }
  const org = profile?.orgMemberships?.find((m) => m.organization.id === orgId);
  return org?.organization.school?.requireActivityApproval ?? true;
}

export default function ActivitiesPage() {
  const { orgId, schoolId, profile } = useDashboard();
  const canPublishDirectly =
    !!profile &&
    (profile.role === "PLATFORM_ADMIN" || profile.role === "SCHOOL_ADMIN");
  const requireActivityApproval = resolveRequireActivityApproval(profile, orgId);
  const canManage =
    !!profile &&
    (MANAGE_ROLES.has(profile.role) ||
      profile.orgMemberships?.some(
        (m) => m.role === "ORG_ADMIN" && m.organization.id === orgId,
      ));

  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const loadActivities = useCallback(async () => {
    if (!orgId) {
      setActivities([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api.getActivities(orgId);
      setActivities(data);
    } catch {
      setActivities([]);
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  const filteredActivities = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return activities.filter((a) => {
      if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
      if (!kw) return true;
      const haystack = [
        a.title,
        a.description ?? "",
        a.location ?? "",
        activityStatusLabel[a.status] ?? a.status,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(kw);
    });
  }, [activities, keyword, statusFilter]);

  const { items: pagedActivities, safePage } = useMemo(
    () => paginate(filteredActivities, page, pageSize),
    [filteredActivities, page, pageSize],
  );

  useEffect(() => {
    setPage(1);
  }, [keyword, statusFilter, pageSize]);

  function openCreate() {
    setFormMode("create");
    setEditingActivity(null);
    setFormOpen(true);
  }

  function openEdit(activity: Activity) {
    setFormMode("edit");
    setEditingActivity(activity);
    setFormOpen(true);
  }

  function buildPayload(data: ActivityFormData) {
    return {
      title: data.title,
      description: data.description || undefined,
      location: data.location || undefined,
      startTime: new Date(data.startTime).toISOString(),
      endTime: new Date(data.endTime).toISOString(),
      maxParticipants: data.maxParticipants
        ? Number(data.maxParticipants)
        : undefined,
      status: data.status,
    };
  }

  async function handleFormSubmit(data: ActivityFormData) {
    if (!orgId || !schoolId) return;
    const payload = buildPayload(data);

    if (formMode === "create") {
      await api.createActivity({
        organizationId: orgId,
        schoolId,
        ...payload,
      });
    } else if (editingActivity) {
      await api.updateActivity(editingActivity.id, payload);
    }
    await loadActivities();
  }

  async function handleDelete(activity: Activity) {
    if (!confirm(`确定删除活动「${activity.title}」吗？`)) return;
    await api.deleteActivity(activity.id);
    await loadActivities();
  }

  async function handlePublish(activity: Activity) {
    const label =
      requireActivityApproval && !canPublishDirectly ? "提交审批" : "发布";
    if (!confirm(`确定${label}活动「${activity.title}」吗？`)) return;
    await api.updateActivity(activity.id, { status: "PUBLISHED" });
    await loadActivities();
  }

  async function handleWithdraw(activity: Activity) {
    if (!confirm(`确定撤回活动「${activity.title}」的审批申请吗？`)) return;
    await api.updateActivity(activity.id, { status: "DRAFT" });
    await loadActivities();
  }

  const publishActionLabel =
    requireActivityApproval && !canPublishDirectly ? "提交审批" : "发布";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">活动管理</h1>
          <p className="mt-1 text-slate-600">在线报名、二维码签到、请假审批与数据统计</p>        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-blue-50 px-3 py-1 text-sm text-blue-600">
            共 {activities.length} 个活动
          </span>
          {canManage && orgId && schoolId && (
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              + 发布活动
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
              placeholder="搜索活动标题、地点..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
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
            {Object.entries(activityStatusLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-slate-500">加载中...</p>
      ) : !orgId ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          暂无组织，无法管理活动
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {pagedActivities.map((a) => (
            <div
              key={a.id}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{a.title}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        activityStatusStyle[a.status] ?? "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {activityStatusLabel[a.status] ?? a.status}
                    </span>
                    {isActivityOnSite(a.status) && <SiteVisibleBadge />}
                  </div>
                  {a.description && (
                    <p className="mt-2 text-sm text-slate-600 line-clamp-2">
                      {a.description}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                    {a.location && <span>📍 {a.location}</span>}
                    <span>🕐 {formatDate(a.startTime)} — {formatDate(a.endTime)}</span>
                    {a.maxParticipants != null && (
                      <span>限额 {a.maxParticipants} 人</span>
                    )}
                  </div>
                  {canManage && (
                    <div className="mt-3 flex flex-wrap gap-3 text-sm">
                      <Link
                        href={`/dashboard/activities/${a.id}`}
                        className="text-purple-600 hover:underline"
                      >
                        报名 / 签到 / 统计
                      </Link>
                      <button
                        type="button"
                        onClick={() => openEdit(a)}
                        className="text-blue-600 hover:underline"
                      >
                        编辑
                      </button>
                      {(a.status === "DRAFT" || a.status === "CANCELLED") && (
                        <button
                          type="button"
                          onClick={() => handlePublish(a)}
                          className="text-green-600 hover:underline"
                        >
                          {publishActionLabel}
                        </button>
                      )}
                      {a.status === "PENDING_APPROVAL" && (
                        <button
                          type="button"
                          onClick={() => handleWithdraw(a)}
                          className="text-amber-600 hover:underline"
                        >
                          撤回审批
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(a)}
                        className="text-red-600 hover:underline"
                      >
                        删除
                      </button>
                    </div>
                  )}
                  {!canManage && canRegisterActivity(a.status) && (
                    <div className="mt-3">
                      <Link
                        href={`/dashboard/activities/${a.id}`}
                        className="text-sm text-blue-600 hover:underline"
                      >
                        立即报名 →
                      </Link>
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Link
                    href={`/dashboard/activities/${a.id}`}
                    className="text-xs text-slate-400 hover:text-blue-600"
                  >
                    查看详情
                  </Link>
                  <div className="flex gap-4 text-center text-sm">
                  <div className="rounded-lg bg-slate-50 px-4 py-2">
                    <p className="font-bold text-blue-600">
                      {a._count?.registrations ?? 0}
                    </p>
                    <p className="text-xs text-slate-500">报名</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-4 py-2">
                    <p className="font-bold text-green-600">
                      {a._count?.checkIns ?? 0}
                    </p>
                    <p className="text-xs text-slate-500">签到</p>
                  </div>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {filteredActivities.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
              {activities.length === 0 ? (
                <>
                  暂无活动
                  {canManage && (
                    <>
                      ，
                      <button
                        type="button"
                        onClick={openCreate}
                        className="text-blue-600 hover:underline"
                      >
                        立即发布
                      </button>
                    </>
                  )}
                </>
              ) : (
                <>未找到匹配的活动</>
              )}
            </div>
          )}

          {filteredActivities.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <Pagination
                total={filteredActivities.length}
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
      )}

      <ActivityFormModal
        open={formOpen}
        mode={formMode}
        activity={editingActivity}
        requireActivityApproval={requireActivityApproval}
        canPublishDirectly={canPublishDirectly}
        onClose={() => setFormOpen(false)}
        onSubmit={handleFormSubmit}
      />
    </>
  );
}
