"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, Organization, SchoolMember, SchoolMemberStats } from "@/lib/api";
import { useSchool } from "@/components/school/SchoolShell";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardCardHeader,
  DashboardLoading,
  DashboardEmpty,
  FilterSearch,
  FilterSelect,
  FilterToolbar,
  BtnSecondary,
  CountBadge,
} from "@/components/dashboard/DashboardUI";
import { Pagination, paginate } from "@/components/dashboard/Pagination";
import { exportSchoolMembersExcel } from "@/lib/memberExcel";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import { getRichTextPlainText } from "@/lib/rich-text";
import { formatMemberRole } from "@/lib/memberRoles";

const DEFAULT_PAGE_SIZE = 10;

export default function SchoolMembersPage() {
  const { schoolId } = useSchool();
  const [members, setMembers] = useState<SchoolMember[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [stats, setStats] = useState<SchoolMemberStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [orgFilter, setOrgFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [list, st, orgs] = await Promise.all([
        api.getSchoolMembers(schoolId),
        api.getSchoolMemberStats(schoolId),
        api.getOrganizations(schoolId),
      ]);
      setMembers(list);
      setStats(st);
      setOrganizations(orgs.filter((o) => o.status === "ACTIVE"));
    } catch {
      setMembers([]);
      setStats(null);
      setOrganizations([]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!exportOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [exportOpen]);

  useEffect(() => {
    setPage(1);
  }, [keyword, orgFilter, pageSize]);

  const orgOptions = useMemo(() => {
    const fromApi = organizations.map((o) => ({ id: o.id, name: o.name }));
    if (fromApi.length > 0) {
      return fromApi.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
    }
    const map = new Map<string, string>();
    for (const m of members) {
      map.set(m.organization.id, m.organization.name);
    }
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  }, [organizations, members]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return members.filter((m) => {
      if (orgFilter !== "ALL" && m.organization.id !== orgFilter) return false;
      if (!q) return true;
      return [
        m.user.name,
        m.user.email,
        m.user.studentId ?? "",
        m.user.faculty ?? "",
        m.user.grade ?? "",
        m.organization.name,
        m.position ?? "",
        m.department ?? "",
        formatMemberRole(m.role),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [members, keyword, orgFilter]);

  const { items: pagedMembers, safePage } = useMemo(
    () => paginate(filtered, page, pageSize),
    [filtered, page, pageSize],
  );

  const hasFilter = keyword.trim() !== "" || orgFilter !== "ALL";

  const selectedOrgName =
    orgFilter === "ALL"
      ? null
      : orgOptions.find((o) => o.id === orgFilter)?.name;

  function toExportRows(list: SchoolMember[]) {
    return list.map((m) => ({
      organization: m.organization.name,
      email: m.user.email,
      name: m.user.name,
      studentId: m.user.studentId,
      phone: m.user.phone,
      faculty: m.user.faculty,
      grade: m.user.grade,
      department: m.department,
      position: m.position,
      role: m.role,
      status: "ACTIVE",
      joinedAt: m.joinedAt,
    }));
  }

  function handleExport(scope: "page" | "all") {
    const list = scope === "page" ? pagedMembers : filtered;
    if (list.length === 0) return;

    const date = new Date().toISOString().slice(0, 10);
    const base = selectedOrgName ? `${selectedOrgName}-成员` : "全校成员";
    const filename =
      scope === "page"
        ? `${base}-第${safePage}页-${date}.xlsx`
        : `${base}-全部-${date}.xlsx`;

    exportSchoolMembersExcel(toExportRows(list), filename);
    setExportOpen(false);
  }

  return (
    <>
      <DashboardPageHeader
        title="全校成员管理"
        description={stats ? `共 ${stats.total} 名活跃成员` : "全校组织成员档案"}
        badge={
          !loading && schoolId ? (
            <CountBadge>
              {hasFilter
                ? `筛选 ${filtered.length} / ${members.length} 人`
                : `共 ${members.length} 人`}
            </CountBadge>
          ) : undefined
        }
        actions={
          !loading && schoolId && members.length > 0 ? (
            <div ref={exportRef} className="relative z-20">
              <BtnSecondary
                onClick={() => setExportOpen((v) => !v)}
                disabled={filtered.length === 0}
              >
                导出 Excel
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </BtnSecondary>
              {exportOpen && (
                <div className="absolute right-0 z-30 mt-1 w-48 rounded-xl border border-slate-200 bg-white py-1 shadow-lg ring-1 ring-black/5">
                  <button
                    type="button"
                    onClick={() => handleExport("page")}
                    disabled={pagedMembers.length === 0}
                    className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    导出当前页
                    <span className="mt-0.5 block text-xs text-slate-400">{pagedMembers.length} 条</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport("all")}
                    className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                  >
                    导出全部
                    <span className="mt-0.5 block text-xs text-slate-400">
                      {filtered.length} 条{hasFilter ? "（含筛选）" : ""}
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : undefined
        }
      />

      {loading ? (
        <DashboardLoading />
      ) : !schoolId ? (
        <DashboardEmpty title="未绑定学校" />
      ) : (
        <div className="space-y-6">
          {stats && (
            <div className="grid gap-4 lg:grid-cols-3">
              <DashboardCard>
                <DashboardCardHeader title="年级统计" />
                <ul className="space-y-2 px-5 pb-4 text-sm">
                  {stats.byGrade.slice(0, 8).map((g) => (
                    <li key={g.name} className="flex justify-between text-slate-600">
                      <span>{g.name}</span>
                      <span className="font-medium">{g.count}</span>
                    </li>
                  ))}
                </ul>
              </DashboardCard>
              <DashboardCard>
                <DashboardCardHeader title="院系统计" />
                <ul className="space-y-2 px-5 pb-4 text-sm">
                  {stats.byFaculty.slice(0, 8).map((f) => (
                    <li key={f.name} className="flex justify-between text-slate-600">
                      <span>{f.name}</span>
                      <span className="font-medium">{f.count}</span>
                    </li>
                  ))}
                </ul>
              </DashboardCard>
              <DashboardCard>
                <DashboardCardHeader title="社团人数排行" />
                <ul className="space-y-2 px-5 pb-4 text-sm">
                  {stats.orgRanking.slice(0, 8).map((o, i) => (
                    <li key={o.organizationId} className="flex justify-between text-slate-600">
                      <span>
                        {i + 1}. {o.name}
                      </span>
                      <span className="font-medium">{o.count}</span>
                    </li>
                  ))}
                </ul>
              </DashboardCard>
            </div>
          )}

          <DashboardCard padding={false}>
            <FilterToolbar>
              <FilterSearch
                value={keyword}
                onChange={setKeyword}
                placeholder="搜索姓名、学号、院系、组织…"
              />
              <FilterSelect value={orgFilter} onChange={setOrgFilter}>
                <option value="ALL">全部组织</option>
                {orgOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </FilterSelect>
            </FilterToolbar>
            <div className="dash-table-wrap">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="bg-slate-50 text-left text-slate-500">
                  <tr>
                    <th className="px-4 py-3">姓名</th>
                    <th className="px-4 py-3">所属组织</th>
                    <th className="px-4 py-3">院系</th>
                    <th className="px-4 py-3">年级</th>
                    <th className="px-4 py-3">学号</th>
                    <th className="px-4 py-3">职务</th>
                    <th className="px-4 py-3">简介</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedMembers.map((m) => (
                    <tr key={m.id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <MemberAvatar
                            name={m.user.name}
                            avatar={m.user.avatar}
                            size={32}
                          />
                          <span className="font-medium">{m.user.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{m.organization.name}</td>
                      <td className="px-4 py-3 text-slate-600">{m.user.faculty ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{m.user.grade ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{m.user.studentId ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{m.position ?? "—"}</td>
                      <td className="max-w-[220px] px-4 py-3">
                        <p
                          className="line-clamp-2 text-slate-600"
                          title={getRichTextPlainText(m.bio ?? "") || undefined}
                        >
                          {getRichTextPlainText(m.bio ?? "") || "—"}
                        </p>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                        暂无成员
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {filtered.length > 0 && (
                <Pagination
                  total={filtered.length}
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
          </DashboardCard>
        </div>
      )}
    </>
  );
}
