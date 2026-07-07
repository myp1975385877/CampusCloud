"use client";

import { FormEvent, useEffect, useState } from "react";
import { Organization, ResetMemberPasswordResult, SchoolStats } from "@/lib/api";
import { formatOrgStatus, formatOrgType, orgStatusStyle } from "@/lib/orgLabels";
import { nameToOrgSlug } from "@/lib/slugify";

export type OrgFormData = {
  name: string;
  slug: string;
  type: string;
  description: string;
  status: string;
  adminEmail: string;
  adminName: string;
  advisorEmail: string;
  advisorName: string;
};

const ORG_TYPES = [
  { value: "STUDENT_UNION", label: "学生会" },
  { value: "CLUB", label: "社团" },
  { value: "ASSOCIATION", label: "协会" },
  { value: "OTHER", label: "其他" },
];

const ORG_STATUSES = [
  { value: "ACTIVE", label: "正常" },
  { value: "INACTIVE", label: "已禁用" },
  { value: "PENDING", label: "待审批" },
];

interface OrgFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  org?: Organization | null;
  orgStats?: SchoolStats["organizations"][number] | null;
  onClose: () => void;
  onSubmit: (data: OrgFormData) => Promise<void>;
  onResetPassword?: (memberId: string) => Promise<ResetMemberPasswordResult>;
}

export function OrgFormModal({
  open,
  mode,
  org,
  orgStats,
  onClose,
  onSubmit,
  onResetPassword,
}: OrgFormModalProps) {
  const [form, setForm] = useState<OrgFormData>({
    name: "",
    slug: "",
    type: "CLUB",
    description: "",
    status: "ACTIVE",
    adminEmail: "",
    adminName: "",
    advisorEmail: "",
    advisorName: "",
  });
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSlugTouched(false);
    if (mode === "edit" && org) {
      setForm({
        name: org.name,
        slug: org.slug,
        type: org.type,
        description: org.description ?? "",
        status: org.status,
        adminEmail: orgStats?.orgAdmins[0]?.email ?? "",
        adminName: orgStats?.orgAdmins[0]?.name ?? "",
        advisorEmail: orgStats?.advisors[0]?.email ?? "",
        advisorName: orgStats?.advisors[0]?.name ?? "",
      });
    } else {
      setForm({
        name: "",
        slug: "",
        type: "CLUB",
        description: "",
        status: "ACTIVE",
        adminEmail: "",
        adminName: "",
        advisorEmail: "",
        advisorName: "",
      });
    }
  }, [open, mode, org, orgStats]);

  if (!open) return null;

  const primaryAdmin = orgStats?.orgAdmins[0];

  async function handleResetAdminPassword() {
    if (!primaryAdmin?.memberId || !onResetPassword) return;
    setResetting(true);
    setError("");
    try {
      await onResetPassword(primaryAdmin.memberId);
    } catch (err) {
      if ((err as Error).message === "cancelled") return;
      const apiErr = err as { message?: string | string[] };
      const msg = apiErr.message;
      setError(Array.isArray(msg) ? msg.join(", ") : msg ?? "重置失败");
    } finally {
      setResetting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      const apiErr = err as { message?: string | string[] };
      const msg = apiErr.message;
      setError(Array.isArray(msg) ? msg.join(", ") : msg ?? "保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="sticky top-0 border-b border-slate-100 bg-white px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {mode === "create" ? "创建组织" : "编辑组织"}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {mode === "create"
              ? "在本校新建学生组织，系统将自动生成独立官网"
              : "修改组织信息与负责人"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          <label className="block text-sm font-medium text-slate-700">
            组织名称
            <input
              required
              value={form.name}
              onChange={(e) => {
                const name = e.target.value;
                setForm((f) => ({
                  ...f,
                  name,
                  slug: !slugTouched && mode === "create" ? nameToOrgSlug(name) : f.slug,
                }));
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            网址标识（slug）
            <input
              required
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setForm({ ...form, slug: e.target.value });
              }}
              disabled={mode === "edit"}
              placeholder="she-ying-she"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50 disabled:text-slate-500"
            />
            {mode === "create" && (
              <span className="mt-1 block text-xs text-slate-400">
                根据组织名称自动生成拼音标识，也可手动修改；创建后不可更改
              </span>
            )}
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              组织类型
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
              >
                {ORG_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

            {mode === "edit" && (
              <label className="block text-sm font-medium text-slate-700">
                状态
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
                >
                  {ORG_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <label className="block text-sm font-medium text-slate-700">
            简介
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </label>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-medium text-slate-800">指定社团管理员</p>
            <p className="mt-0.5 text-xs text-slate-500">
              填写邮箱与姓名，保存后将设为该组织的社团管理员。新账号默认密码为 123456。
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                type="email"
                placeholder="管理员邮箱"
                value={form.adminEmail}
                onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <input
                placeholder="管理员姓名"
                value={form.adminName}
                onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            {mode === "edit" && primaryAdmin && onResetPassword && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                <span className="text-slate-600">
                  当前管理员：{primaryAdmin.name}（{primaryAdmin.email}）
                </span>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => void handleResetAdminPassword()}
                  className="text-indigo-600 hover:underline disabled:opacity-50"
                >
                  {resetting ? "重置中…" : "重置密码为 123456"}
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-medium text-slate-800">指定指导老师</p>
            <p className="mt-0.5 text-xs text-slate-500">
              填写邮箱与姓名，保存后将设为该组织的指导老师
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                type="email"
                placeholder="老师邮箱"
                value={form.advisorEmail}
                onChange={(e) => setForm({ ...form, advisorEmail: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <input
                placeholder="老师姓名"
                value={form.advisorName}
                onChange={(e) => setForm({ ...form, advisorName: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {mode === "edit" && org && (
            <div className="flex flex-wrap gap-2 text-xs text-slate-500">
              <span className={`rounded-full px-2 py-0.5 ${orgStatusStyle(org.status)}`}>
                {formatOrgStatus(org.status)}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                {formatOrgType(org.type)}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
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
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? "保存中…" : mode === "create" ? "创建" : "保存"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
