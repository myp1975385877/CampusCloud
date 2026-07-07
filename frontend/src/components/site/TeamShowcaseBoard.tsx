"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import { RichTextContent, RichTextExcerpt } from "@/components/shared/RichTextContent";
import { getRichTextPlainText } from "@/lib/rich-text";
import { formatMemberRole } from "@/lib/memberRoles";
import { hexToRgba, lightenHex } from "@/lib/color";

export type ShowcaseMember = {
  id: string;
  role?: string;
  department?: string;
  position?: string;
  bio?: string;
  user: { name: string; avatar?: string };
};

interface TeamShowcaseBoardProps {
  members: ShowcaseMember[];
  siteName: string;
  basePath: string;
  primary: string;
  primaryDark: string;
}

function deptLabel(department?: string) {
  return department?.trim() || "未分部门";
}

function isFeatured(m: ShowcaseMember) {
  return (
    m.role === "ORG_ADMIN" ||
    m.role === "ADVISOR" ||
    Boolean(m.position?.trim())
  );
}

function roleBadgeClass(role?: string) {
  if (role === "ORG_ADMIN") return "bg-blue-100 text-blue-800";
  if (role === "ADVISOR") return "bg-purple-100 text-purple-800";
  return "bg-slate-100 text-slate-600";
}

function FeaturedCard({
  member,
  primary,
}: {
  member: ShowcaseMember;
  primary: string;
}) {
  return (
    <article className="group relative overflow-hidden rounded-2xl border border-white/60 bg-white p-5 shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
      <div
        className="absolute inset-x-0 top-0 h-1.5"
        style={{ backgroundColor: primary }}
      />
      <div className="flex flex-col items-center text-center sm:items-start sm:text-left">
        <MemberAvatar
          name={member.user.name}
          avatar={member.user.avatar}
          size={80}
          primary={primary}
          className="ring-4 ring-white shadow-md"
        />
        <div className="mt-4 w-full">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <h3 className="text-lg font-bold text-slate-900">{member.user.name}</h3>
            {member.role && member.role !== "MEMBER" && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${roleBadgeClass(member.role)}`}
              >
                {formatMemberRole(member.role)}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm font-medium" style={{ color: primary }}>
            {member.position?.trim() || "核心成员"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">{deptLabel(member.department)}</p>
          {member.bio && (
            <RichTextExcerpt
              html={member.bio}
              className="mt-3 line-clamp-3 text-left text-sm leading-relaxed text-slate-600"
            />
          )}
        </div>
      </div>
    </article>
  );
}

function MemberRow({
  member,
  primary,
}: {
  member: ShowcaseMember;
  primary: string;
}) {
  return (
    <article className="flex gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:shadow-md sm:gap-5 sm:p-5">
      <MemberAvatar
        name={member.user.name}
        avatar={member.user.avatar}
        size={64}
        primary={primary}
        className="shrink-0 ring-2 ring-slate-100"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="text-base font-bold text-slate-900">{member.user.name}</h3>
          {member.role && member.role !== "MEMBER" && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${roleBadgeClass(member.role)}`}
            >
              {formatMemberRole(member.role)}
            </span>
          )}
          <span
            className="rounded-full px-2 py-0.5 text-[11px] font-medium"
            style={{
              backgroundColor: hexToRgba(primary, 0.1),
              color: primary,
            }}
          >
            {member.position?.trim() || "成员"}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-400">{deptLabel(member.department)}</p>
        {member.bio ? (
          <RichTextContent
            html={member.bio}
            className="rich-text-compact mt-3 text-sm text-slate-600"
          />
        ) : (
          <p className="mt-3 text-sm italic text-slate-300">暂无简介</p>
        )}
      </div>
    </article>
  );
}

export function TeamShowcaseBoard({
  members,
  siteName,
  basePath,
  primary,
  primaryDark,
}: TeamShowcaseBoardProps) {
  const [keyword, setKeyword] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");

  const departments = useMemo(() => {
    const set = new Set(members.map((m) => deptLabel(m.department)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "zh-CN"));
  }, [members]);

  const featured = useMemo(
    () => members.filter(isFeatured).slice(0, 6),
    [members],
  );

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return members.filter((m) => {
      if (deptFilter !== "ALL" && deptLabel(m.department) !== deptFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        m.user.name,
        m.position,
        m.department,
        m.role ? formatMemberRole(m.role) : "",
        getRichTextPlainText(m.bio ?? ""),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [members, keyword, deptFilter]);

  const showFeaturedSection =
    featured.length > 0 && deptFilter === "ALL" && !keyword.trim();

  const directoryMembers = useMemo(() => {
    if (!showFeaturedSection) return filtered;
    const featuredIds = new Set(featured.map((m) => m.id));
    return filtered.filter((m) => !featuredIds.has(m.id));
  }, [filtered, featured, showFeaturedSection]);

  const grouped = useMemo(() => {
    const map = new Map<string, ShowcaseMember[]>();
    for (const m of directoryMembers) {
      const key = deptLabel(m.department);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(m);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b, "zh-CN"));
  }, [directoryMembers]);

  const heroTint = lightenHex(primary, 0.92);

  return (
    <div className="pb-12 sm:pb-16">
      {/* Hero */}
      <section
        className="relative overflow-hidden border-b border-slate-200/80"
        style={{
          background: `linear-gradient(135deg, ${hexToRgba(primary, 0.12)} 0%, ${heroTint} 45%, #ffffff 100%)`,
        }}
      >
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-30 blur-3xl"
          style={{ backgroundColor: primary }}
        />
        <div className="portal-container relative py-10 sm:py-14">
          <nav className="mb-6 text-sm text-slate-500">
            <Link href={basePath} className="hover:underline" style={{ color: primary }}>
              首页
            </Link>
            <span className="mx-2">/</span>
            <span className="text-slate-700">团队风采</span>
          </nav>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p
                className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: primary }}
              >
                Our Team
              </p>
              <h1 className="portal-title mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">
                团队风采
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                认识 {siteName} 的每一位伙伴——从核心骨干到各部门成员，共同书写我们的故事。
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="rounded-xl border border-white/80 bg-white/90 px-4 py-3 shadow-sm backdrop-blur">
                <p className="text-2xl font-bold tabular-nums" style={{ color: primaryDark }}>
                  {members.length}
                </p>
                <p className="text-xs text-slate-500">活跃成员</p>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/90 px-4 py-3 shadow-sm backdrop-blur">
                <p className="text-2xl font-bold tabular-nums text-slate-800">
                  {departments.length}
                </p>
                <p className="text-xs text-slate-500">部门</p>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/90 px-4 py-3 shadow-sm backdrop-blur">
                <p className="text-2xl font-bold tabular-nums text-slate-800">
                  {featured.length}
                </p>
                <p className="text-xs text-slate-500">核心骨干</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="portal-container py-8 sm:py-10">
        {members.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-20 text-center">
            <p className="text-slate-400">暂无成员展示</p>
            <Link
              href={basePath}
              className="mt-4 inline-block text-sm font-medium hover:underline"
              style={{ color: primary }}
            >
              返回首页
            </Link>
          </div>
        ) : (
          <>
            {/* 核心团队 */}
            {showFeaturedSection && (
              <section className="mb-10 sm:mb-12">
                <div className="mb-5 flex items-end justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">核心团队</h2>
                    <p className="mt-1 text-sm text-slate-500">组织骨干与主要负责人</p>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {featured.map((m) => (
                    <FeaturedCard key={m.id} member={m} primary={primary} />
                  ))}
                </div>
              </section>
            )}

            {/* 筛选栏 */}
            <section className="sticky top-0 z-20 -mx-4 mb-6 border-b border-slate-200/80 bg-[#f5f7fa]/95 px-4 py-4 backdrop-blur-md sm:-mx-6 sm:px-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <input
                    type="search"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="搜索姓名、职务、部门…"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-transparent focus:ring-2"
                    style={{ boxShadow: "none" }}
                    onFocus={(e) => {
                      e.currentTarget.style.boxShadow = `0 0 0 2px ${hexToRgba(primary, 0.35)}`;
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  />
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    ⌕
                  </span>
                </div>
                <p className="shrink-0 text-sm text-slate-500">
                  共 <span className="font-semibold text-slate-700">{filtered.length}</span> 人
                </p>
              </div>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  type="button"
                  onClick={() => setDeptFilter("ALL")}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    deptFilter === "ALL"
                      ? "text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                  style={deptFilter === "ALL" ? { backgroundColor: primary } : undefined}
                >
                  全部
                </button>
                {departments.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDeptFilter(d)}
                    className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                      deptFilter === d
                        ? "text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                    style={deptFilter === d ? { backgroundColor: primary } : undefined}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </section>

            {/* 成员名录 */}
            {filtered.length === 0 && !showFeaturedSection ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
                <p className="text-slate-400">没有匹配的成员</p>
                <button
                  type="button"
                  onClick={() => {
                    setKeyword("");
                    setDeptFilter("ALL");
                  }}
                  className="mt-3 text-sm font-medium hover:underline"
                  style={{ color: primary }}
                >
                  清除筛选
                </button>
              </div>
            ) : directoryMembers.length > 0 ? (
              <div className="space-y-10">
                {grouped.map(([department, deptMembers]) => (
                  <section key={department}>
                    <div className="mb-4 flex items-center gap-3">
                      <div
                        className="h-8 w-1 rounded-full"
                        style={{ backgroundColor: primary }}
                      />
                      <div>
                        <h2 className="text-base font-bold text-slate-900">{department}</h2>
                        <p className="text-xs text-slate-400">{deptMembers.length} 人</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {deptMembers.map((m) => (
                        <MemberRow key={m.id} member={m} primary={primary} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
