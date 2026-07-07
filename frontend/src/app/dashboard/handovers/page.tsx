"use client";

import { useCallback, useEffect, useState } from "react";
import { api, Handover } from "@/lib/api";
import { useDashboard } from "@/components/dashboard/DashboardShell";
import { formatDate } from "@/components/dashboard/utils";
import {
  HandoverExecuteModal,
  HandoverDetailModal,
} from "@/components/dashboard/HandoverModals";
import {
  getHandoverPermissions,
} from "@/lib/orgPermissions";

export default function HandoversPage() {
  const { orgId, profile } = useDashboard();
  const [handovers, setHandovers] = useState<Handover[]>([]);
  const [currentTerm, setCurrentTerm] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [executeOpen, setExecuteOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  const { canView, canManage } = getHandoverPermissions(profile, orgId);
  const canExecute = canManage;

  const loadData = useCallback(async () => {
    if (!orgId) {
      setHandovers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (!canView) {
        setHandovers([]);
        setLoading(false);
        return;
      }
      const [list, preview] = await Promise.all([
        api.getHandovers(orgId),
        api.getHandoverPreview(orgId).catch(() => null),
      ]);
      setHandovers(list);
      setCurrentTerm(preview?.currentTerm ?? null);
    } catch {
      setHandovers([]);
    } finally {
      setLoading(false);
    }
  }, [orgId, canView]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleComplete(h: Handover) {
    if (!confirm(`完成换届「${h.fromTerm} → ${h.toTerm}」并归档资料？`)) return;
    await api.completeHandover(h.id, { archiveFiles: true });
    await loadData();
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">换届管理</h1>
          <p className="mt-1 text-slate-600">干部交接、一键换届与历史数据保留</p>
          {currentTerm && (
            <p className="mt-1 text-sm text-blue-600">当前届别：{currentTerm}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-blue-50 px-3 py-1 text-sm text-blue-600">
            共 {handovers.length} 次换届
          </span>
          {canExecute && orgId && (
            <button
              type="button"
              onClick={() => setExecuteOpen(true)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              一键换届
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { title: "干部交接", desc: "离任干部标记、新管理员任命，角色自动同步" },
          { title: "一键换届", desc: "快照 + 归档 + 届别更新，一次完成" },
          { title: "历史保留", desc: "成员/活动/新闻/文件全量快照，资料库按届归档" },
        ].map((item) => (
          <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="font-medium text-slate-800">{item.title}</p>
            <p className="mt-1 text-xs text-slate-500">{item.desc}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <p className="mt-8 text-slate-500">加载中...</p>
      ) : !orgId ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          暂无组织，无法查看换届记录
        </div>
      ) : !canView ? (
        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-amber-800">
          您没有查看换届记录的权限
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {handovers.map((h) => (
            <div key={h.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold">
                    {h.fromTerm} → {h.toTerm}
                  </h3>
                  {h.summary && (
                    <p className="mt-2 text-sm text-slate-600">{h.summary}</p>
                  )}
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs ${
                    h.completedAt
                      ? "bg-green-50 text-green-700"
                      : "bg-yellow-50 text-yellow-700"
                  }`}
                >
                  {h.completedAt ? "已完成" : "进行中"}
                </span>
              </div>

              {h.dataSnapshot && (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    { label: "成员", value: h.dataSnapshot.memberCount },
                    { label: "活动", value: h.dataSnapshot.activityCount },
                    { label: "新闻", value: h.dataSnapshot.newsCount },
                    { label: "文件", value: h.dataSnapshot.fileCount },
                    {
                      label: "干部",
                      value: h.dataSnapshot.cadres?.length ?? "-",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg bg-slate-50 px-3 py-2 text-center"
                    >
                      <p className="text-lg font-bold text-blue-600">{item.value}</p>
                      <p className="text-xs text-slate-500">{item.label}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                <button
                  type="button"
                  onClick={() => setDetailId(h.id)}
                  className="text-blue-600 hover:underline"
                >
                  查看历史快照
                </button>
                {!h.completedAt && canExecute && (
                  <button
                    type="button"
                    onClick={() => handleComplete(h)}
                    className="text-green-600 hover:underline"
                  >
                    完成换届
                  </button>
                )}
              </div>

              <p className="mt-3 text-xs text-slate-400">
                创建于 {formatDate(h.createdAt)}
                {h.completedAt && ` · 完成于 ${formatDate(h.completedAt)}`}
              </p>
            </div>
          ))}
          {handovers.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
              暂无换届记录
              {canExecute && (
                <>
                  ，
                  <button
                    type="button"
                    onClick={() => setExecuteOpen(true)}
                    className="text-blue-600 hover:underline"
                  >
                    开始第一次换届
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <HandoverExecuteModal
        open={executeOpen}
        orgId={orgId ?? ""}
        onClose={() => setExecuteOpen(false)}
        onSuccess={loadData}
      />

      <HandoverDetailModal handoverId={detailId} onClose={() => setDetailId(null)} />
    </>
  );
}
