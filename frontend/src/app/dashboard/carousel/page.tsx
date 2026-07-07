"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, OrgCarouselSlide } from "@/lib/api";
import { useDashboard } from "@/components/dashboard/DashboardShell";
import { resolveOrgLogoUrl } from "@/lib/org-site";
import { getOrgSiteUrl } from "@/lib/site";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardLoading,
  BtnPrimary,
  BtnSecondary,
} from "@/components/dashboard/DashboardUI";

const MANAGE_ROLES = new Set(["PLATFORM_ADMIN", "SCHOOL_ADMIN", "ORG_ADMIN"]);

type SlideDraft = {
  title: string;
  subtitle: string;
  linkUrl: string;
  enabled: boolean;
};

function emptyDraft(): SlideDraft {
  return { title: "", subtitle: "", linkUrl: "", enabled: true };
}

export default function CarouselManagePage() {
  const { orgId, profile, schoolCode, orgSlug } = useDashboard();
  const canManage =
    !!profile &&
    (MANAGE_ROLES.has(profile.role) ||
      profile.orgMemberships?.some(
        (m) => m.role === "ORG_ADMIN" && m.organization.id === orgId,
      ));

  const [slides, setSlides] = useState<OrgCarouselSlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [newDraft, setNewDraft] = useState<SlideDraft>(emptyDraft());
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await api.getOrgCarouselSlides(orgId);
      setSlides(list);
    } catch {
      setSlides([]);
      setMessage("加载轮播图失败");
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate() {
    if (!orgId) return;
    setCreating(true);
    setMessage("");
    try {
      await api.createOrgCarouselSlide(orgId, {
        title: newDraft.title.trim() || undefined,
        subtitle: newDraft.subtitle.trim() || undefined,
        linkUrl: newDraft.linkUrl.trim() || undefined,
      });
      setNewDraft(emptyDraft());
      await load();
      setMessage("已添加轮播项，请上传图片");
    } catch {
      setMessage("添加失败");
    } finally {
      setCreating(false);
    }
  }

  async function handleSave(slide: OrgCarouselSlide, draft: SlideDraft) {
    if (!orgId) return;
    setMessage("");
    try {
      await api.updateOrgCarouselSlide(orgId, slide.id, {
        title: draft.title.trim(),
        subtitle: draft.subtitle.trim(),
        linkUrl: draft.linkUrl.trim(),
        enabled: draft.enabled,
      });
      await load();
      setMessage("已保存");
    } catch {
      setMessage("保存失败");
    }
  }

  async function handleUpload(slideId: string, file: File | null) {
    if (!orgId || !file) return;
    setUploadingId(slideId);
    setMessage("");
    try {
      await api.uploadOrgCarouselImage(orgId, slideId, file);
      await load();
      setMessage("图片已上传");
    } catch {
      setMessage("图片上传失败（支持 JPG/PNG/WebP，不超过 5MB）");
    } finally {
      setUploadingId(null);
    }
  }

  async function handleDelete(slideId: string) {
    if (!orgId || !confirm("确定删除该轮播图？")) return;
    setMessage("");
    try {
      await api.deleteOrgCarouselSlide(orgId, slideId);
      await load();
      setMessage("已删除");
    } catch {
      setMessage("删除失败");
    }
  }

  async function moveSlide(index: number, direction: -1 | 1) {
    if (!orgId) return;
    const next = index + direction;
    if (next < 0 || next >= slides.length) return;
    const ordered = [...slides];
    const [item] = ordered.splice(index, 1);
    ordered.splice(next, 0, item);
    try {
      await api.reorderOrgCarouselSlides(
        orgId,
        ordered.map((s) => s.id),
      );
      setSlides(ordered);
    } catch {
      setMessage("排序失败");
    }
  }

  const siteUrl =
    schoolCode && orgSlug ? getOrgSiteUrl(schoolCode, orgSlug) : "";

  if (!canManage) {
    return (
      <DashboardCard>
        <p className="text-slate-500">无权管理轮播图</p>
      </DashboardCard>
    );
  }

  return (
    <>
      <DashboardPageHeader
        title="轮播图管理"
        description="上传图片并配置标题、副标题与跳转链接，将展示在官网首页导航下方"
        actions={
          siteUrl ? (
            <a
              href={siteUrl}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              预览官网 →
            </a>
          ) : null
        }
      />

      {message && (
        <div className="mb-4 rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-700">
          {message}
        </div>
      )}

      <DashboardCard className="mb-6">
        <h2 className="text-base font-semibold text-slate-900">新增轮播</h2>
        <p className="mt-1 text-sm text-slate-500">
          先创建轮播项并上传图片；仅已上传图片且启用的项会在官网展示。
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            placeholder="标题（可选）"
            value={newDraft.title}
            onChange={(e) => setNewDraft({ ...newDraft, title: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="副标题（可选）"
            value={newDraft.subtitle}
            onChange={(e) => setNewDraft({ ...newDraft, subtitle: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="跳转链接（可选，如 /site/.../news/xxx）"
            value={newDraft.linkUrl}
            onChange={(e) => setNewDraft({ ...newDraft, linkUrl: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="mt-4">
          <BtnPrimary onClick={handleCreate} disabled={creating}>
            {creating ? "添加中…" : "添加轮播项"}
          </BtnPrimary>
        </div>
      </DashboardCard>

      {loading ? (
        <DashboardLoading />
      ) : slides.length === 0 ? (
        <DashboardCard>
          <p className="text-center text-slate-400">暂无轮播图，请先添加</p>
        </DashboardCard>
      ) : (
        <div className="space-y-4">
          {slides.map((slide, index) => (
            <SlideEditor
              key={slide.id}
              slide={slide}
              index={index}
              total={slides.length}
              uploading={uploadingId === slide.id}
              onSave={(draft) => handleSave(slide, draft)}
              onUpload={(file) => handleUpload(slide.id, file)}
              onDelete={() => handleDelete(slide.id)}
              onMoveUp={() => moveSlide(index, -1)}
              onMoveDown={() => moveSlide(index, 1)}
            />
          ))}
        </div>
      )}

      <p className="mt-6 text-sm text-slate-500">
        <Link href="/dashboard/website" className="text-blue-600 hover:underline">
          ← 返回官网管理
        </Link>
      </p>
    </>
  );
}

function SlideEditor({
  slide,
  index,
  total,
  uploading,
  onSave,
  onUpload,
  onDelete,
  onMoveUp,
  onMoveDown,
}: {
  slide: OrgCarouselSlide;
  index: number;
  total: number;
  uploading: boolean;
  onSave: (draft: SlideDraft) => void;
  onUpload: (file: File | null) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<SlideDraft>({
    title: slide.title ?? "",
    subtitle: slide.subtitle ?? "",
    linkUrl: slide.linkUrl ?? "",
    enabled: slide.enabled,
  });

  useEffect(() => {
    setDraft({
      title: slide.title ?? "",
      subtitle: slide.subtitle ?? "",
      linkUrl: slide.linkUrl ?? "",
      enabled: slide.enabled,
    });
  }, [slide]);

  const imageUrl = resolveOrgLogoUrl(slide.imageUrl);

  return (
    <DashboardCard>
      <div className="flex flex-col gap-5 lg:flex-row">
        <div className="shrink-0">
          <div className="relative h-36 w-full overflow-hidden rounded-xl bg-slate-100 sm:w-56 lg:h-40">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt={slide.title ?? "轮播图"}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                未上传图片
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onUpload(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="mt-2 w-full rounded-lg border border-slate-200 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:w-56"
          >
            {uploading ? "上传中…" : imageUrl ? "更换图片" : "上传图片"}
          </button>
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400">#{index + 1}</span>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) =>
                  setDraft({ ...draft, enabled: e.target.checked })
                }
              />
              在官网展示
            </label>
            {!slide.imageUrl && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">
                需上传图片后才会显示
              </span>
            )}
          </div>
          <input
            type="text"
            placeholder="标题"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="副标题"
            value={draft.subtitle}
            onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="跳转链接"
            value={draft.linkUrl}
            onChange={(e) => setDraft({ ...draft, linkUrl: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            <BtnPrimary type="button" onClick={() => onSave(draft)}>
              保存
            </BtnPrimary>
            <BtnSecondary type="button" onClick={onMoveUp} disabled={index === 0}>
              上移
            </BtnSecondary>
            <BtnSecondary
              type="button"
              onClick={onMoveDown}
              disabled={index >= total - 1}
            >
              下移
            </BtnSecondary>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
            >
              删除
            </button>
          </div>
        </div>
      </div>
    </DashboardCard>
  );
}
