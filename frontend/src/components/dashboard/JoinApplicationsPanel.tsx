"use client";

import { useCallback, useEffect, useState } from "react";
import { api, JoinApplication } from "@/lib/api";
import { formatDate } from "@/components/dashboard/utils";

interface JoinApplicationsPanelProps {
  orgId: string;
  canReview: boolean;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: "待审核",
  APPROVED: "已通过",
  REJECTED: "已拒绝",
};

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-slate-100 text-slate-600",
};

export function JoinApplicationsPanel({ orgId, canReview }: JoinApplicationsPanelProps) {
  const [items, setItems] = useState<JoinApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "PENDING">("PENDING");
  const [actingId, setActingId] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!orgId) return;
    setLoading(true);
    api
      .getJoinApplications(orgId)
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [orgId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleApprove(id: string) {
    setActingId(id);
    try {
      await api.approveJoinApplication(id);
      load();
    } finally {
      setActingId(null);
    }
  }

  async function handleReject(id: string) {
    const note = window.prompt("拒绝原因（选填）");
    if (note === null) return;
    setActingId(id);
    try {
      await api.rejectJoinApplication(id, note || undefined);
      load();
    } finally {
      setActingId(null);
    }
  }

  const filtered =
    filter === "PENDING" ? items.filter((a) => a.status === "PENDING") : items;
  const pendingCount = items.filter((a) => a.status === "PENDING").length;

  return (
    <div className="dash-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">招新申请</h2>
          <p className="text-sm text-slate-500">
            来自官网「加入我们」的报名
            {pendingCount > 0 && (
              <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                {pendingCount} 待审核
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          {(["PENDING", "ALL"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-sm ${
                filter === f
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {f === "PENDING" ? "待审核" : "全部"}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="px-5 py-10 text-center text-sm text-slate-500">加载中…</p>
      ) : filtered.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-slate-500">暂无申请记录</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-slate-600">
                <th className="px-5 py-3 font-medium">姓名</th>
                <th className="px-5 py-3 font-medium">邮箱</th>
                <th className="px-5 py-3 font-medium">院系</th>
                <th className="px-5 py-3 font-medium">申请时间</th>
                <th className="px-5 py-3 font-medium">状态</th>
                {canReview && <th className="px-5 py-3 font-medium">操作</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((app) => (
                <tr key={app.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                  <td className="px-5 py-3 font-medium text-slate-900">{app.name}</td>
                  <td className="px-5 py-3 text-slate-600">{app.email}</td>
                  <td className="px-5 py-3 text-slate-600">
                    {[app.department, app.grade].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className="px-5 py-3 text-slate-500">{formatDate(app.createdAt)}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[app.status] ?? ""}`}
                    >
                      {STATUS_LABEL[app.status] ?? app.status}
                    </span>
                  </td>
                  {canReview && (
                    <td className="px-5 py-3">
                      {app.status === "PENDING" ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={actingId === app.id}
                            onClick={() => handleApprove(app.id)}
                            className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            通过
                          </button>
                          <button
                            type="button"
                            disabled={actingId === app.id}
                            onClick={() => handleReject(app.id)}
                            className="rounded border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                          >
                            拒绝
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
