"use client";

import { FormEvent, useEffect, useState } from "react";
import { NewsCategory } from "@/lib/api";

export type NewsCategoryFormData = {
  name: string;
  description: string;
  sortOrder: number;
};

interface NewsCategoryModalProps {
  open: boolean;
  mode: "create" | "edit";
  category?: NewsCategory | null;
  onClose: () => void;
  onSubmit: (data: NewsCategoryFormData) => Promise<void>;
}

const empty: NewsCategoryFormData = {
  name: "",
  description: "",
  sortOrder: 0,
};

export function NewsCategoryModal({
  open,
  mode,
  category,
  onClose,
  onSubmit,
}: NewsCategoryModalProps) {
  const [form, setForm] = useState<NewsCategoryFormData>(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (mode === "edit" && category) {
      setForm({
        name: category.name,
        description: category.description ?? "",
        sortOrder: category.sortOrder,
      });
    } else {
      setForm(empty);
    }
  }, [open, mode, category]);

  if (!open) return null;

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
      setError(Array.isArray(msg) ? msg.join(", ") : msg ?? "操作失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">
          {mode === "create" ? "新建分类" : "编辑分类"}
        </h2>
        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>
        )}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">分类名称 *</span>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">描述</span>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">排序</span>
            <input
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
              取消
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
              {saving ? "保存中..." : "保存"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface NewsCategoryPanelProps {
  categories: NewsCategory[];
  selectedId: string;
  onSelect: (id: string) => void;
  canManage: boolean;
  onAdd: () => void;
  onEdit: (cat: NewsCategory) => void;
  onDelete: (cat: NewsCategory) => void;
}

export function NewsCategoryPanel({
  categories,
  selectedId,
  onSelect,
  canManage,
  onAdd,
  onEdit,
  onDelete,
}: NewsCategoryPanelProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800">新闻分类</h3>
        {canManage && (
          <button type="button" onClick={onAdd} className="text-xs text-blue-600 hover:underline">
            + 新建
          </button>
        )}
      </div>
      <ul className="mt-3 space-y-1">
        <li>
          <button
            type="button"
            onClick={() => onSelect("ALL")}
            className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
              selectedId === "ALL" ? "bg-blue-50 font-medium text-blue-700" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            全部分类
          </button>
        </li>
        {categories.map((c) => (
          <li key={c.id} className="group flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelect(c.id)}
              className={`min-w-0 flex-1 rounded-lg px-3 py-2 text-left text-sm ${
                selectedId === c.id ? "bg-blue-50 font-medium text-blue-700" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {c.name}
              <span className="ml-1 text-xs text-slate-400">({c._count?.news ?? 0})</span>
            </button>
            {canManage && (
              <div className="hidden gap-1 group-hover:flex">
                <button type="button" onClick={() => onEdit(c)} className="px-1 text-xs text-blue-600">编</button>
                <button type="button" onClick={() => onDelete(c)} className="px-1 text-xs text-red-600">删</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function newsCategoryName(item: { category?: string; categoryRef?: { name: string } }) {
  return item.categoryRef?.name ?? item.category;
}
