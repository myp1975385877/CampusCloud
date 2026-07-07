"use client";

import { FormEvent, useRef, useState } from "react";

export const visibilityLabel: Record<string, string> = {
  PUBLIC: "公开",
  MEMBERS: "成员可见",
  ADMIN_ONLY: "仅管理员",
};

export type FileUploadData = {
  file: File;
  categoryId: string;
  description: string;
  visibility: string;
  archived: boolean;
  term: string;
};

interface FileUploadModalProps {
  open: boolean;
  categories: Array<{ id: string; name: string; isArchive: boolean }>;
  onClose: () => void;
  onSubmit: (data: FileUploadData) => Promise<void>;
}

export function FileUploadModal({
  open,
  categories,
  onClose,
  onSubmit,
}: FileUploadModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("MEMBERS");
  const [archived, setArchived] = useState(false);
  const [term, setTerm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  function reset() {
    setFile(null);
    setCategoryId("");
    setDescription("");
    setVisibility("MEMBERS");
    setArchived(false);
    setTerm("");
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("请选择文件");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSubmit({
        file,
        categoryId,
        description,
        visibility,
        archived,
        term,
      });
      reset();
      onClose();
    } catch (err) {
      const apiErr = err as { message?: string | string[] };
      const msg = apiErr.message;
      setError(Array.isArray(msg) ? msg.join(", ") : msg ?? "上传失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">上传文档</h2>
        <p className="mt-1 text-sm text-slate-500">支持 PDF、Word、Excel、PPT、图片等，最大 20MB</p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">选择文件 *</span>
            <input
              ref={inputRef}
              type="file"
              className="mt-1 w-full text-sm"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            {file && (
              <p className="mt-1 text-xs text-slate-500">
                {file.name} · {(file.size / 1024).toFixed(1)} KB
              </p>
            )}
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">分类</span>
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                const cat = categories.find((c) => c.id === e.target.value);
                if (cat?.isArchive) setArchived(true);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              <option value="">未分类</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.isArchive ? "（历史）" : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">描述</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              placeholder="文档说明（可选）"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">访问权限</span>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {Object.entries(visibilityLabel).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={archived}
                onChange={(e) => setArchived(e.target.checked)}
              />
              归入历史资料
            </label>
          </div>

          {archived && (
            <label className="block text-sm">
              <span className="font-medium text-slate-700">届别</span>
              <input
                type="text"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="如：2024-2025"
              />
            </label>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => { reset(); onClose(); }}
              className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? "上传中..." : "上传"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
