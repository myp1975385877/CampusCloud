"use client";

import { FormEvent, useEffect, useState } from "react";
import { NewsItem } from "@/lib/api";
import { RichTextEditor, isRichTextEmpty } from "@/components/dashboard/RichTextEditor";

export type NewsFormData = {
  title: string;
  content: string;
  categoryId: string;
  status: string;
};

const emptyForm: NewsFormData = {
  title: "",
  content: "",
  categoryId: "",
  status: "DRAFT",
};

export const newsStatusLabel: Record<string, string> = {
  DRAFT: "草稿",
  PENDING_APPROVAL: "待审批",
  PUBLISHED: "已发布",
  ARCHIVED: "已归档",
};

export const newsStatusStyle: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  PENDING_APPROVAL: "bg-amber-50 text-amber-700",
  PUBLISHED: "bg-green-50 text-green-700",
  ARCHIVED: "bg-orange-50 text-orange-600",
};

function buildStatusOptions(
  requireNewsApproval: boolean,
  canPublishDirectly: boolean,
  currentStatus?: string,
) {
  const publishLabel =
    requireNewsApproval && !canPublishDirectly
      ? "提交审批（同步官网）"
      : "已发布（同步官网）";

  const base = [
    { value: "DRAFT", label: "草稿" },
    { value: "PUBLISHED", label: publishLabel },
    { value: "ARCHIVED", label: "已归档" },
  ];

  if (currentStatus === "PENDING_APPROVAL") {
    return [
      { value: "PENDING_APPROVAL", label: "待审批" },
      { value: "DRAFT", label: "撤回草稿" },
    ];
  }

  if (requireNewsApproval && !canPublishDirectly) {
    return base.filter((o) => o.value === "DRAFT" || o.value === "PUBLISHED");
  }

  return base;
}

interface NewsFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  news?: NewsItem | null;
  categories: Array<{ id: string; name: string }>;
  requireNewsApproval?: boolean;
  canPublishDirectly?: boolean;
  onClose: () => void;
  onSubmit: (data: NewsFormData) => Promise<void>;
}

export function NewsFormModal({
  open,
  mode,
  news,
  categories,
  requireNewsApproval = true,
  canPublishDirectly = false,
  onClose,
  onSubmit,
}: NewsFormModalProps) {
  const [form, setForm] = useState<NewsFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [contentError, setContentError] = useState("");
  const editorKey = open ? (news?.id ?? "create") : "closed";

  useEffect(() => {
    if (!open) return;
    setError("");
    setContentError("");
    if (mode === "edit" && news) {
      setForm({
        title: news.title,
        content: news.content,
        categoryId: news.categoryId ?? news.categoryRef?.id ?? "",
        status: news.status,
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, mode, news]);

  if (!open) return null;

  const statusOptions = buildStatusOptions(
    requireNewsApproval,
    canPublishDirectly,
    news?.status,
  );

  const formHint =
    requireNewsApproval && !canPublishDirectly
      ? "选择「提交审批」后由学校管理员审核，通过后同步至组织官网"
      : "状态为「已发布」时将同步显示在组织官网";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isRichTextEmpty(form.content)) {
      setContentError("请输入新闻正文");
      return;
    }
    setContentError("");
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
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">
          {mode === "create" ? "新建新闻" : "编辑新闻"}
        </h2>
        <p className="mt-1 text-sm text-slate-500">{formHint}</p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">标题 *</span>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">分类</span>
            <select
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">未分类</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {categories.length === 0 && (
              <p className="mt-1 text-xs text-slate-400">请先在左侧新建新闻分类</p>
            )}
          </label>

          <div className="block text-sm">
            <span className="font-medium text-slate-700">内容 *</span>
            <div className="mt-1">
              <RichTextEditor
                editorKey={editorKey}
                value={form.content}
                onChange={(content) => {
                  setForm({ ...form, content });
                  if (!isRichTextEmpty(content)) setContentError("");
                }}
                placeholder="在此输入新闻正文，可使用加粗、标题、列表等格式…"
              />
            </div>
            {contentError && (
              <p className="mt-1.5 text-xs text-red-600">{contentError}</p>
            )}
          </div>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">状态</span>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            >
              {statusOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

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
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? "保存中..." : "保存"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
