"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, SchoolAnnouncementItem } from "@/lib/api";
import { useSchool } from "@/components/school/SchoolShell";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardLoading,
  DashboardEmpty,
  FilterSelect,
  FilterToolbar,
  FilterSearch,
} from "@/components/dashboard/DashboardUI";
import { formatDate } from "@/components/dashboard/utils";
import {
  AnnouncementFormModal,
  AnnouncementFormData,
  announcementStatusLabel,
  announcementStatusStyle,
} from "@/components/school/AnnouncementFormModal";
import { NewsDetailModal } from "@/components/dashboard/NewsDetailModal";

function stripHtml(html: string) {
  return html.replace(/<[^>]+>/g, "").trim();
}

export default function SchoolAnnouncementsPage() {
  const { schoolId } = useSchool();
  const [list, setList] = useState<SchoolAnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editing, setEditing] = useState<SchoolAnnouncementItem | null>(null);
  const [viewing, setViewing] = useState<SchoolAnnouncementItem | null>(null);

  const load = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api.getSchoolAnnouncements(schoolId);
      setList(data);
    } catch {
      setList([]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return list.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!q) return true;
      return [item.title, stripHtml(item.content)]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [list, keyword, statusFilter]);

  const publishedCount = list.filter((a) => a.status === "PUBLISHED").length;

  function openCreate() {
    setFormMode("create");
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(item: SchoolAnnouncementItem) {
    setFormMode("edit");
    setEditing(item);
    setFormOpen(true);
  }

  async function handleSubmit(data: AnnouncementFormData) {
    if (!schoolId) return;
    if (formMode === "create") {
      await api.createSchoolAnnouncement(schoolId, data);
    } else if (editing) {
      await api.updateSchoolAnnouncement(schoolId, editing.id, data);
    }
    await load();
  }

  async function handlePublish(item: SchoolAnnouncementItem) {
    if (!schoolId) return;
    if (!confirm(`确定发布「${item.title}」至全部组织官网吗？`)) return;
    await api.updateSchoolAnnouncement(schoolId, item.id, {
      status: "PUBLISHED",
    });
    await load();
  }

  async function handleArchive(item: SchoolAnnouncementItem) {
    if (!schoolId) return;
    if (!confirm(`确定归档「${item.title}」吗？归档后将从组织官网下架。`)) return;
    await api.updateSchoolAnnouncement(schoolId, item.id, {
      status: "ARCHIVED",
    });
    await load();
  }

  async function handleDelete(item: SchoolAnnouncementItem) {
    if (!schoolId) return;
    if (!confirm(`确定删除「${item.title}」吗？此操作不可恢复。`)) return;
    await api.deleteSchoolAnnouncement(schoolId, item.id);
    if (viewing?.id === item.id) setViewing(null);
    await load();
  }

  return (
    <>
      <DashboardPageHeader
        title="公告发布"
        description={`已发布 ${publishedCount} 条，发布后同步展示在本校全部组织官网`}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            新建公告
          </button>
        }
      />

      <DashboardCard className="mb-6">
        <FilterToolbar>
          <FilterSearch
            value={keyword}
            onChange={setKeyword}
            placeholder="搜索标题或内容…"
          />
          <FilterSelect
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "ALL", label: "全部状态" },
              { value: "DRAFT", label: "草稿" },
              { value: "PUBLISHED", label: "已发布" },
              { value: "ARCHIVED", label: "已归档" },
            ]}
          />
        </FilterToolbar>
      </DashboardCard>

      {loading ? (
        <DashboardLoading />
      ) : filtered.length === 0 ? (
        <DashboardEmpty message="暂无公告，点击「新建公告」开始发布" />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <DashboardCard key={item.id} className="p-0">
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${announcementStatusStyle[item.status] ?? "bg-slate-100 text-slate-600"}`}
                    >
                      {announcementStatusLabel[item.status] ?? item.status}
                    </span>
                    {item.publishedAt && (
                      <span className="text-xs text-slate-400">
                        发布于 {formatDate(item.publishedAt)}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                    {stripHtml(item.content) || "（无正文）"}
                  </p>
                  {item.createdBy && (
                    <p className="mt-2 text-xs text-slate-400">
                      创建人：{item.createdBy.name}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setViewing(item)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    查看
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    编辑
                  </button>
                  {item.status === "DRAFT" && (
                    <button
                      type="button"
                      onClick={() => void handlePublish(item)}
                      className="rounded-lg bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700"
                    >
                      发布
                    </button>
                  )}
                  {item.status === "PUBLISHED" && (
                    <button
                      type="button"
                      onClick={() => void handleArchive(item)}
                      className="rounded-lg border border-orange-200 px-3 py-1.5 text-sm text-orange-600 hover:bg-orange-50"
                    >
                      归档
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                  >
                    删除
                  </button>
                </div>
              </div>
            </DashboardCard>
          ))}
        </div>
      )}

      <AnnouncementFormModal
        open={formOpen}
        mode={formMode}
        announcement={editing}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      {viewing && (
        <NewsDetailModal
          open
          news={{
            id: viewing.id,
            title: viewing.title,
            content: viewing.content,
            status: viewing.status,
            createdAt: viewing.createdAt,
            publishedAt: viewing.publishedAt,
            organizationId: "",
            schoolId: schoolId ?? "",
          }}
          onClose={() => setViewing(null)}
        />
      )}
    </>
  );
}
