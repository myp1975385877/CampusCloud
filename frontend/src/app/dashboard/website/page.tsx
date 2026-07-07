"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, SitePreview } from "@/lib/api";
import { useDashboard } from "@/components/dashboard/DashboardShell";
import { getOrgSiteUrl } from "@/lib/site";
import { resolveOrgLogoUrl } from "@/lib/org-site";
import {
  defaultFooterContactLines,
  formatFooterContactLines,
  parseFooterContactLines,
} from "@/lib/site-footer";

const MANAGE_ROLES = new Set(["PLATFORM_ADMIN", "SCHOOL_ADMIN", "ORG_ADMIN"]);

export default function WebsitePage() {
  const { orgId, profile, sitePath, schoolCode, orgSlug, refreshProfile } = useDashboard();
  const canManage =
    !!profile &&
    (MANAGE_ROLES.has(profile.role) ||
      profile.orgMemberships?.some(
        (m) => m.role === "ORG_ADMIN" && m.organization.id === orgId,
      ));

  const org = profile?.orgMemberships?.[0]?.organization;
  const [preview, setPreview] = useState<SitePreview | null>(null);
  const [siteName, setSiteName] = useState("");
  const [description, setDescription] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#2563eb");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [footerIntro, setFooterIntro] = useState("");
  const [footerContactTitle, setFooterContactTitle] = useState("联系我们");
  const [footerContactLines, setFooterContactLines] = useState("");
  const [footerCopyright, setFooterCopyright] = useState("");
  const logoInputRef = useRef<HTMLInputElement>(null);

  function applyFooterFromTheme(
    theme?: SitePreview["theme"],
    code?: string,
  ) {
    const footer = theme?.footer;
    setFooterIntro(footer?.intro ?? "");
    setFooterContactTitle(footer?.contactTitle ?? "联系我们");
    setFooterContactLines(
      footer?.contactLines?.length
        ? formatFooterContactLines(footer.contactLines)
        : formatFooterContactLines(defaultFooterContactLines(code ?? "demo")),
    );
    setFooterCopyright(footer?.copyright ?? "");
  }

  useEffect(() => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    api
      .getSitePreview(orgId)
      .then((p) => {
        setPreview(p);
        setSiteName(p.theme?.siteName ?? p.name ?? org?.name ?? "");
        setDescription(p.description ?? org?.description ?? "");
        const theme = p.theme ?? (org?.theme as SitePreview["theme"]);
        setPrimaryColor(theme?.primaryColor ?? "#2563eb");
        setLogoUrl(resolveOrgLogoUrl(p.logo ?? org?.logo));
        applyFooterFromTheme(theme, p.school?.code ?? schoolCode);
      })
      .finally(() => setLoading(false));
  }, [orgId, org?.description, org?.name, org?.logo, org?.theme, schoolCode]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    setSaving(true);
    setMessage("");
    try {
      await api.updateOrganization(orgId, {
        description,
        theme: {
          primaryColor,
          siteName: siteName.trim() || undefined,
          footer: {
            intro: footerIntro.trim() || undefined,
            contactTitle: footerContactTitle.trim() || undefined,
            contactLines: parseFooterContactLines(footerContactLines),
            copyright: footerCopyright.trim() || undefined,
          },
        },
      });
      await refreshProfile();
      const p = await api.getSitePreview(orgId);
      setPreview(p);
      setSiteName(p.theme?.siteName ?? p.name);
      setLogoUrl(resolveOrgLogoUrl(p.logo));
      applyFooterFromTheme(p.theme, p.school?.code ?? schoolCode);
      setMessage("已保存，官网内容已同步更新");
    } catch {
      setMessage("保存失败，请重试");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoSelect(file: File | null) {
    if (!file || !orgId) return;
    setLogoUploading(true);
    setMessage("");
    try {
      const updated = await api.uploadOrgLogo(orgId, file);
      setLogoUrl(resolveOrgLogoUrl(updated.logo));
      await refreshProfile();
      setMessage("Logo 已更新");
    } catch {
      setMessage("Logo 上传失败，请重试");
    } finally {
      setLogoUploading(false);
    }
  }

  async function handleRemoveLogo() {
    if (!orgId || !logoUrl) return;
    if (!confirm("确定移除官网 Logo？")) return;
    setLogoUploading(true);
    setMessage("");
    try {
      await api.removeOrgLogo(orgId);
      setLogoUrl(null);
      if (logoInputRef.current) logoInputRef.current.value = "";
      await refreshProfile();
      setMessage("Logo 已移除");
    } catch {
      setMessage("移除 Logo 失败");
    } finally {
      setLogoUploading(false);
    }
  }

  const siteUrl = schoolCode && orgSlug ? getOrgSiteUrl(schoolCode, orgSlug) : "";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">官网管理</h1>
          <p className="mt-1 text-slate-600">
            编辑官网品牌、简介与主题，与成员、活动、新闻数据实时同步
          </p>
        </div>
        {sitePath && (
          <Link
            href={sitePath}
            target="_blank"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            预览官网 ↗
          </Link>
        )}
      </div>

      {loading ? (
        <p className="mt-8 text-slate-500">加载中...</p>
      ) : !orgId || !preview ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          暂无组织，无法管理官网
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-semibold">官网地址</h2>
            <p className="mt-2 break-all text-sm text-blue-600">{siteUrl || sitePath}</p>
            <p className="mt-4 text-xs text-slate-500">
              {preview.school.name} · 后台组织名：{preview.name}
            </p>
            <Link
              href="/dashboard/carousel"
              className="mt-4 inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100"
            >
              管理首页轮播图 →
            </Link>

            <div className="mt-6 flex items-center gap-4 rounded-lg border border-slate-100 bg-slate-50 p-4">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={siteName}
                  className="h-16 w-16 shrink-0 rounded-full border-2 border-white object-cover shadow"
                />
              ) : (
                <div
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-xl font-bold text-white shadow"
                  style={{ backgroundColor: primaryColor }}
                >
                  {(siteName || preview.name).charAt(0)}
                </div>
              )}
              <div>
                <p className="font-semibold text-slate-900">{siteName || preview.name}</p>
                <p className="mt-1 text-xs text-slate-500">官网头部预览</p>
              </div>
            </div>

            <h3 className="mt-6 font-semibold">官网展示规则</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>· 网站名称、Logo：在本页设置，显示于官网头部</li>
              <li>· 页脚简介、联系信息：在本页「页脚设置」中配置</li>
              <li>· 成员：展示全部活跃成员（干部优先）</li>
              <li>· 活动：仅展示「已发布」「进行中」状态</li>
              <li>· 新闻：仅展示「已发布」状态</li>
            </ul>

            <div className="mt-6 grid grid-cols-3 gap-3">
              <Link
                href="/dashboard/members"
                className="rounded-lg bg-slate-50 p-3 text-center hover:bg-slate-100"
              >
                <p className="text-xl font-bold text-blue-600">{preview._count.members}</p>
                <p className="text-xs text-slate-500">活跃成员</p>
              </Link>
              <Link
                href="/dashboard/activities"
                className="rounded-lg bg-slate-50 p-3 text-center hover:bg-slate-100"
              >
                <p className="text-xl font-bold text-green-600">{preview.publishedActivities}</p>
                <p className="text-xs text-slate-500">官网活动</p>
                <p className="text-[10px] text-slate-400">共 {preview._count.activities} 个</p>
              </Link>
              <Link
                href="/dashboard/news"
                className="rounded-lg bg-slate-50 p-3 text-center hover:bg-slate-100"
              >
                <p className="text-xl font-bold text-purple-600">{preview.publishedNews}</p>
                <p className="text-xs text-slate-500">官网新闻</p>
                <p className="text-[10px] text-slate-400">共 {preview._count.news} 篇</p>
              </Link>
            </div>
          </div>

          {canManage ? (
            <form
              onSubmit={handleSave}
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <h2 className="font-semibold">官网设置</h2>
              {message && (
                <p
                  className={`mt-3 text-sm ${message.includes("失败") ? "text-red-600" : "text-green-600"}`}
                >
                  {message}
                </p>
              )}

              <label className="mt-4 block text-sm">
                <span className="font-medium text-slate-700">网站名称</span>
                <input
                  type="text"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  placeholder={preview.name}
                />
                <span className="mt-1 block text-xs text-slate-400">
                  显示在官网头部，留空则使用组织名称「{preview.name}」
                </span>
              </label>

              <div className="mt-4">
                <span className="text-sm font-medium text-slate-700">官网 Logo</span>
                <div className="mt-2 flex flex-wrap items-center gap-4">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="Logo"
                      className="h-20 w-20 rounded-full border border-slate-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-full border border-dashed border-slate-300 text-xs text-slate-400">
                      未上传
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      disabled={logoUploading}
                      onChange={(e) => handleLogoSelect(e.target.files?.[0] ?? null)}
                      className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-blue-700"
                    />
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        disabled={logoUploading}
                        className="text-left text-xs text-red-600 hover:underline disabled:opacity-50"
                      >
                        移除 Logo
                      </button>
                    )}
                    <span className="text-xs text-slate-400">支持 PNG/JPG/WebP，最大 2MB</span>
                  </div>
                </div>
              </div>

              <label className="mt-4 block text-sm">
                <span className="font-medium text-slate-700">组织简介</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={5}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  placeholder="将在官网首页和简介板块展示"
                />
              </label>

              <label className="mt-4 block text-sm">
                <span className="font-medium text-slate-700">主题色</span>
                <div className="mt-1 flex items-center gap-3">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-10 w-14 cursor-pointer rounded border border-slate-300"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </label>

              <div
                className="mt-4 rounded-lg p-4 text-sm text-white"
                style={{ backgroundColor: primaryColor }}
              >
                主题色预览
              </div>

              <div className="mt-8 border-t border-slate-200 pt-6">
                <h3 className="font-semibold text-slate-900">页脚设置</h3>
                <p className="mt-1 text-xs text-slate-500">
                  配置官网底部展示内容；简介留空时将使用上方「组织简介」
                </p>

                <label className="mt-4 block text-sm">
                  <span className="font-medium text-slate-700">页脚简介</span>
                  <textarea
                    value={footerIntro}
                    onChange={(e) => setFooterIntro(e.target.value)}
                    rows={3}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                    placeholder="留空则使用组织简介"
                  />
                </label>

                <label className="mt-4 block text-sm">
                  <span className="font-medium text-slate-700">联系栏标题</span>
                  <input
                    type="text"
                    value={footerContactTitle}
                    onChange={(e) => setFooterContactTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>

                <label className="mt-4 block text-sm">
                  <span className="font-medium text-slate-700">联系信息</span>
                  <textarea
                    value={footerContactLines}
                    onChange={(e) => setFooterContactLines(e.target.value)}
                    rows={4}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    placeholder="每行一条，如：办公地点：学生活动中心"
                  />
                </label>

                <label className="mt-4 block text-sm">
                  <span className="font-medium text-slate-700">版权信息</span>
                  <input
                    type="text"
                    value={footerCopyright}
                    onChange={(e) => setFooterCopyright(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                    placeholder="留空则自动生成"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={saving || logoUploading}
                className="mt-6 w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? "保存中..." : "保存并同步到官网"}
              </button>
            </form>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
              仅管理员可编辑官网设置
            </div>
          )}
        </div>
      )}
    </>
  );
}
