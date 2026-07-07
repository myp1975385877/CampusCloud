"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, FileCategory, FileItem } from "@/lib/api";
import { useDashboard } from "@/components/dashboard/DashboardShell";
import { formatDate, formatFileSize } from "@/components/dashboard/utils";
import { Pagination, paginate } from "@/components/dashboard/Pagination";
import { FileUploadModal, FileUploadData, visibilityLabel } from "@/components/dashboard/FileUploadModal";
import { FileEditModal, FileEditData } from "@/components/dashboard/FileEditModal";
import {
  FileCategoryModal,
  FileCategoryPanel,
  CategoryFormData,
} from "@/components/dashboard/FileCategoryModal";

const DEFAULT_PAGE_SIZE = 10;

type TabKey = "ALL" | "CURRENT" | "ARCHIVE";

export default function FilesPage() {
  const { orgId, schoolId } = useDashboard();

  const [files, setFiles] = useState<FileItem[]>([]);
  const [categories, setCategories] = useState<FileCategory[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [stats, setStats] = useState({ total: 0, archived: 0, categories: 0 });
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<TabKey>("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [keyword, setKeyword] = useState("");
  const [termFilter, setTermFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [editFile, setEditFile] = useState<FileItem | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [categoryMode, setCategoryMode] = useState<"create" | "edit">("create");
  const [editingCategory, setEditingCategory] = useState<FileCategory | null>(null);

  const loadData = useCallback(async () => {
    if (!orgId) {
      setFiles([]);
      setCategories([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const archivedParam =
        tab === "ARCHIVE" ? true : tab === "CURRENT" ? false : undefined;

      const [fileRes, cats, st] = await Promise.all([
        api.getFiles(orgId, {
          categoryId: categoryFilter !== "ALL" ? categoryFilter : undefined,
          archived: archivedParam,
          keyword: keyword.trim() || undefined,
          term: termFilter.trim() || undefined,
        }),
        api.getFileCategories(orgId),
        api.getFileStats(orgId),
      ]);
      setFiles(fileRes.items);
      setCanManage(fileRes.canManage);
      setCategories(cats);
      setStats(st);
    } catch {
      setFiles([]);
    } finally {
      setLoading(false);
    }
  }, [orgId, tab, categoryFilter, keyword, termFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const { items: pagedFiles, safePage } = useMemo(
    () => paginate(files, page, pageSize),
    [files, page, pageSize],
  );

  useEffect(() => {
    setPage(1);
  }, [tab, categoryFilter, keyword, termFilter, pageSize]);

  async function handleUpload(data: FileUploadData) {
    if (!orgId || !schoolId) return;
    const formData = new FormData();
    formData.append("file", data.file);
    formData.append("organizationId", orgId);
    formData.append("schoolId", schoolId);
    if (data.categoryId) formData.append("categoryId", data.categoryId);
    if (data.description) formData.append("description", data.description);
    formData.append("visibility", data.visibility);
    formData.append("archived", String(data.archived));
    if (data.term) formData.append("term", data.term);
    await api.uploadFile(formData);
    await loadData();
  }

  async function handleEdit(data: FileEditData) {
    if (!editFile) return;
    await api.updateFile(editFile.id, {
      name: data.name,
      categoryId: data.categoryId || null,
      description: data.description || undefined,
      visibility: data.visibility,
      archived: data.archived,
      term: data.term || undefined,
    });
    await loadData();
  }

  async function handleDelete(file: FileItem) {
    if (!confirm(`确定删除「${file.name}」吗？`)) return;
    await api.deleteFile(file.id);
    await loadData();
  }

  async function handleDownload(file: FileItem) {
    try {
      await api.downloadFile(file.id, file.name);
    } catch (err) {
      const apiErr = err as { message?: string };
      alert(apiErr.message ?? "下载失败");
    }
  }

  async function handleCategorySubmit(data: CategoryFormData) {
    if (!orgId) return;
    if (categoryMode === "create") {
      await api.createFileCategory({ organizationId: orgId, ...data });
    } else if (editingCategory) {
      await api.updateFileCategory(editingCategory.id, data);
    }
    await loadData();
  }

  async function handleCategoryDelete(cat: FileCategory) {
    if (!confirm(`确定删除分类「${cat.name}」吗？`)) return;
    try {
      await api.deleteFileCategory(cat.id);
      if (categoryFilter === cat.id) setCategoryFilter("ALL");
      await loadData();
    } catch (err) {
      const apiErr = err as { message?: string };
      alert(apiErr.message ?? "删除失败");
    }
  }

  const terms = useMemo(() => {
    const set = new Set<string>();
    files.forEach((f) => { if (f.term) set.add(f.term); });
    return Array.from(set).sort().reverse();
  }, [files]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">资料库</h1>
          <p className="mt-1 text-slate-600">
            文档上传、分类管理、权限控制与历史资料沉淀
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-blue-50 px-3 py-1 text-sm text-blue-600">
            {stats.total} 个文件 · {stats.archived} 份历史
          </span>
          {orgId && schoolId && (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              + 上传文档
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      {orgId && (
        <div className="mt-6 flex flex-wrap gap-2">
          {([
            ["ALL", "全部资料"],
            ["CURRENT", "当前资料"],
            ["ARCHIVE", "历史沉淀"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === key
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-slate-500">加载中...</p>
      ) : !orgId ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          暂无组织，无法管理资料
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-4">
          <div className="lg:col-span-1">
            <FileCategoryPanel
              categories={categories}
              selectedId={categoryFilter}
              onSelect={setCategoryFilter}
              canManage={canManage}
              onAdd={() => {
                setCategoryMode("create");
                setEditingCategory(null);
                setCategoryModalOpen(true);
              }}
              onEdit={(cat) => {
                setCategoryMode("edit");
                setEditingCategory(cat);
                setCategoryModalOpen(true);
              }}
              onDelete={handleCategoryDelete}
            />
          </div>

          <div className="lg:col-span-3">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="relative min-w-[200px] flex-1">
                <input
                  type="search"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="搜索文件名、描述、届别..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
                <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              {tab !== "CURRENT" && terms.length > 0 && (
                <select
                  value={termFilter}
                  onChange={(e) => setTermFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">全部届别</option>
                  {terms.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-slate-500">
                  <tr>
                    <th className="px-4 py-3">文件名</th>
                    <th className="hidden px-4 py-3 sm:table-cell">分类</th>
                    <th className="px-4 py-3">大小</th>
                    <th className="hidden px-4 py-3 md:table-cell">权限</th>
                    <th className="hidden px-4 py-3 lg:table-cell">上传者</th>
                    <th className="hidden px-4 py-3 md:table-cell">时间</th>
                    <th className="px-4 py-3">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedFiles.map((f) => (
                    <tr key={f.id} className="border-t border-slate-100 hover:bg-slate-50/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownload(f)}
                            className="font-medium text-blue-600 hover:underline"
                          >
                            {f.name}
                          </button>
                          {f.archived && (
                            <span className="rounded bg-orange-50 px-1.5 py-0.5 text-[10px] text-orange-600">
                              历史{f.term ? ` · ${f.term}` : ""}
                            </span>
                          )}
                        </div>
                        {f.description && (
                          <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">{f.description}</p>
                        )}
                      </td>
                      <td className="hidden px-4 py-3 sm:table-cell">
                        {f.categoryRef?.name ?? f.category ?? "-"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{formatFileSize(f.size)}</td>
                      <td className="hidden px-4 py-3 md:table-cell">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                          {visibilityLabel[f.visibility] ?? f.visibility}
                        </span>
                      </td>
                      <td className="hidden px-4 py-3 lg:table-cell">{f.uploadedBy.name}</td>
                      <td className="hidden px-4 py-3 text-slate-500 md:table-cell whitespace-nowrap">
                        {formatDate(f.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2 text-xs">
                          <button type="button" onClick={() => handleDownload(f)} className="text-blue-600 hover:underline">
                            下载
                          </button>
                          {canManage && (
                            <>
                              <button type="button" onClick={() => setEditFile(f)} className="text-slate-600 hover:underline">
                                编辑
                              </button>
                              <button type="button" onClick={() => handleDelete(f)} className="text-red-600 hover:underline">
                                删除
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {files.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                        暂无文件
                        {canManage && (
                          <>
                            ，
                            <button type="button" onClick={() => setUploadOpen(true)} className="text-blue-600 hover:underline">
                              立即上传
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {files.length > 0 && (
                <Pagination
                  total={files.length}
                  page={safePage}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    setPage(1);
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      <FileUploadModal
        open={uploadOpen}
        categories={categories}
        onClose={() => setUploadOpen(false)}
        onSubmit={handleUpload}
      />

      <FileEditModal
        open={!!editFile}
        file={editFile}
        categories={categories}
        onClose={() => setEditFile(null)}
        onSubmit={handleEdit}
      />

      <FileCategoryModal
        open={categoryModalOpen}
        mode={categoryMode}
        category={editingCategory}
        onClose={() => setCategoryModalOpen(false)}
        onSubmit={handleCategorySubmit}
      />
    </>
  );
}
