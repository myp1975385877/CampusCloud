"use client";

import { FormEvent, useEffect, useState } from "react";
import { SchoolAnnouncementItem } from "@/lib/api";
import { RichTextEditor, isRichTextEmpty } from "@/components/dashboard/RichTextEditor";

export type AnnouncementFormData = {
  title: string;
  content: string;
  status: string;
};

const emptyForm: AnnouncementFormData = {
  title: "",
  content: "",
  status: "DRAFT",
};

export const announcementStatusLabel: Record<string, string> = {
  DRAFT: "草稿",
  PUBLISHED: "已发布（同步至全部组织官网）",
  ARCHIVED: "已归档",
};

export const announcementStatusStyle: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  PUBLISHED: "bg-green-50 text-green-700",
  ARCHIVED: "bg-orange-50 text-orange-600",
};

interface AnnouncementFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  announcement?: SchoolAnnouncementItem | null;
  onClose: () => void;
  onSubmit: (data: AnnouncementFormData) => Promise<void>;
}

export function AnnouncementFormModal({
  open,
  mode,
  announcement,
  onClose,
  onSubmit,
}: AnnouncementFormModalProps) {
  const [form, setForm] = useState<AnnouncementFormData>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && announcement) {
      setForm({
        title: announcement.title,
        content: announcement.content,
        status: announcement.status,
      });
    } else {
      setForm(emptyForm);
    }
    setError("");
  }, [open, mode, announcement]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) {
      setError("请填写标题");
      return;
    }
    if (isRichTextEmpty(form.content)) {
      setError("请填写公告内容");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setError((err as { message?: string }).message ?? "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="sticky top-0 flex items-center justify-between border-b bg-white px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {mode === "create" ? "新建全校公告" : "编辑公告"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 p-6">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              标题
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="请输入公告标题"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              内容
            </label>
            <RichTextEditor
              value={form.content}
              onChange={(content) => setForm((f) => ({ ...f, content }))}
              placeholder="请输入公告正文…"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              状态
            </label>
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="DRAFT">草稿</option>
              <option value="PUBLISHED">已发布（同步至全部组织官网）</option>
              <option value="ARCHIVED">已归档</option>
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              发布后，该公告将展示在本校所有组织官网的「全校公告」栏目
            </p>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 border-t pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? "保存中…" : "保存"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
