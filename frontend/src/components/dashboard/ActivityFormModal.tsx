"use client";

import { FormEvent, useEffect, useState } from "react";
import { Activity } from "@/lib/api";

export type ActivityFormData = {
  title: string;
  description: string;
  location: string;
  startTime: string;
  endTime: string;
  maxParticipants: string;
  status: string;
};

const emptyForm: ActivityFormData = {
  title: "",
  description: "",
  location: "",
  startTime: "",
  endTime: "",
  maxParticipants: "",
  status: "DRAFT",
};

function toDatetimeLocal(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultStartTime() {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return toDatetimeLocal(d.toISOString());
}

function defaultEndTime() {
  const d = new Date();
  d.setHours(d.getHours() + 3, 0, 0, 0);
  return toDatetimeLocal(d.toISOString());
}

interface ActivityFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  activity?: Activity | null;
  requireActivityApproval?: boolean;
  canPublishDirectly?: boolean;
  onClose: () => void;
  onSubmit: (data: ActivityFormData) => Promise<void>;
}

function buildStatusOptions(
  requireActivityApproval: boolean,
  canPublishDirectly: boolean,
  currentStatus?: string,
) {
  const publishLabel =
    requireActivityApproval && !canPublishDirectly ? "提交审批" : "已发布";

  const base = [
    { value: "DRAFT", label: "草稿" },
    { value: "PUBLISHED", label: publishLabel },
    { value: "ONGOING", label: "进行中" },
    { value: "COMPLETED", label: "已结束" },
    { value: "CANCELLED", label: "已取消" },
  ];

  if (currentStatus === "PENDING_APPROVAL") {
    return [
      { value: "PENDING_APPROVAL", label: "待审批" },
      { value: "DRAFT", label: "撤回草稿" },
    ];
  }

  if (requireActivityApproval && !canPublishDirectly) {
    return base.filter((o) => o.value === "DRAFT" || o.value === "PUBLISHED");
  }

  return base;
}

export function ActivityFormModal({
  open,
  mode,
  activity,
  requireActivityApproval = true,
  canPublishDirectly = false,
  onClose,
  onSubmit,
}: ActivityFormModalProps) {
  const [form, setForm] = useState<ActivityFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (mode === "edit" && activity) {
      setForm({
        title: activity.title,
        description: activity.description ?? "",
        location: activity.location ?? "",
        startTime: toDatetimeLocal(activity.startTime),
        endTime: toDatetimeLocal(activity.endTime),
        maxParticipants: activity.maxParticipants?.toString() ?? "",
        status: activity.status,
      });
    } else {
      setForm({
        ...emptyForm,
        startTime: defaultStartTime(),
        endTime: defaultEndTime(),
      });
    }
  }, [open, mode, activity]);

  if (!open) return null;

  const statusOptions = buildStatusOptions(
    requireActivityApproval,
    canPublishDirectly,
    activity?.status,
  );

  const formHint =
    requireActivityApproval && !canPublishDirectly
      ? mode === "create"
        ? "创建后可保存为草稿或提交学校审批"
        : "修改活动信息；选择「提交审批」后由学校管理员审核"
      : mode === "create"
        ? "创建后可保存为草稿或直接发布"
        : "修改活动信息与状态";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (new Date(form.endTime) <= new Date(form.startTime)) {
      setError("结束时间必须晚于开始时间");
      return;
    }

    setSaving(true);
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      const apiErr = err as { message?: string | string[] };
      const msg = apiErr.message;
      setError(Array.isArray(msg) ? msg.join(", ") : msg ?? "操作失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">
          {mode === "create" ? "发布活动" : "编辑活动"}
        </h2>
        <p className="mt-1 text-sm text-slate-500">{formHint}</p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">活动标题 *</span>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              placeholder="如：2026 春季招新说明会"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">活动描述</span>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              placeholder="活动介绍、注意事项等"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">活动地点</span>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              placeholder="如：学生活动中心 201"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">开始时间 *</span>
              <input
                type="datetime-local"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">结束时间 *</span>
              <input
                type="datetime-local"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">人数上限</span>
              <input
                type="number"
                min={1}
                value={form.maxParticipants}
                onChange={(e) =>
                  setForm({ ...form, maxParticipants: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="留空表示不限"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">活动状态</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {statusOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? "保存中..." : mode === "create" ? "创建活动" : "保存修改"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export const activityStatusLabel: Record<string, string> = {
  DRAFT: "草稿",
  PENDING_APPROVAL: "待审批",
  PUBLISHED: "已发布",
  ONGOING: "进行中",
  COMPLETED: "已结束",
  CANCELLED: "已取消",
};

export const activityStatusStyle: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  PENDING_APPROVAL: "bg-amber-50 text-amber-700",
  PUBLISHED: "bg-green-50 text-green-700",
  ONGOING: "bg-blue-50 text-blue-700",
  COMPLETED: "bg-purple-50 text-purple-700",
  CANCELLED: "bg-red-50 text-red-600",
};
