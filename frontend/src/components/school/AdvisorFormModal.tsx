"use client";

import { FormEvent, useEffect, useState } from "react";
import { Organization, SchoolAdvisor } from "@/lib/api";

export type AdvisorFormData = {
  organizationId: string;
  name: string;
  email: string;
  phone: string;
};

const emptyForm: AdvisorFormData = {
  organizationId: "",
  name: "",
  email: "",
  phone: "",
};

interface AdvisorFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  advisor?: SchoolAdvisor | null;
  organizations: Organization[];
  onClose: () => void;
  onSubmit: (data: AdvisorFormData) => Promise<void>;
}

export function AdvisorFormModal({
  open,
  mode,
  advisor,
  organizations,
  onClose,
  onSubmit,
}: AdvisorFormModalProps) {
  const [form, setForm] = useState<AdvisorFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (mode === "edit" && advisor) {
      setForm({
        organizationId: advisor.organization.id,
        name: advisor.user.name,
        email: advisor.user.email,
        phone: advisor.user.phone ?? "",
      });
    } else {
      setForm({
        ...emptyForm,
        organizationId: organizations[0]?.id ?? "",
      });
    }
  }, [open, mode, advisor, organizations]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.organizationId) {
      setError("请选择绑定社团");
      return;
    }
    setSaving(true);
    setError("");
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
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">
          {mode === "create" ? "添加指导老师" : "编辑指导老师"}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "create"
            ? "新建账号默认密码为 123456，已存在邮箱将绑定为指导老师"
            : "可修改姓名、联系方式与绑定社团"}
        </p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">绑定社团 *</span>
            <select
              required
              value={form.organizationId}
              onChange={(e) => setForm({ ...form, organizationId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="" disabled>
                请选择组织
              </option>
              {organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">姓名 *</span>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">邮箱 *</span>
            <input
              type="email"
              required
              readOnly={mode === "edit"}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={`mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 ${
                mode === "edit" ? "bg-slate-50 text-slate-500" : ""
              }`}
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">联系方式</span>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              placeholder="手机号等"
            />
          </label>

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
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? "保存中..." : "保存"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
