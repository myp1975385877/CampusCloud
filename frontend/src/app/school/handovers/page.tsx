"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  api,
  Organization,
  SchoolHandover,
  SchoolOrgTermRosters,
  SchoolTermRoster,
} from "@/lib/api";
import { useSchool } from "@/components/school/SchoolShell";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardCardHeader,
  DashboardLoading,
  DashboardEmpty,
  FilterSelect,
  FilterToolbar,
  FilterSearch,
  CountBadge,
} from "@/components/dashboard/DashboardUI";
import { formatDate } from "@/components/dashboard/utils";
import { formatMemberRole } from "@/lib/memberRoles";
import { HandoverDetailModal } from "@/components/dashboard/HandoverModals";

function deptLabel(department?: string) {
  return department?.trim() || "未分部门";
}

function sortMembers<T extends { department?: string; position?: string; name: string }>(
  members: T[],
) {
  return [...members].sort((a, b) => {
    const deptA = deptLabel(a.department);
    const deptB = deptLabel(b.department);
    if (deptA !== deptB) return deptA.localeCompare(deptB, "zh-CN");
    const posA = a.position ?? "";
    const posB = b.position ?? "";
    if (posA !== posB) return posA.localeCompare(posB, "zh-CN");
    return a.name.localeCompare(b.name, "zh-CN");
  });
}

function TermMembersTable({ term }: { term: SchoolTermRoster }) {
  const members = sortMembers(term.members);

  return (
    <div className="dash-table-wrap">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-slate-50 text-left text-slate-500">
          <tr>
            <th className="px-4 py-2.5">姓名</th>
            <th className="px-4 py-2.5">部门</th>
            <th className="px-4 py-2.5">职务</th>
            <th className="px-4 py-2.5">角色</th>
          </tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.memberId} className="border-t border-slate-100">
              <td className="px-4 py-2.5 font-medium">{m.name}</td>
              <td className="px-4 py-2.5 text-slate-600">{deptLabel(m.department)}</td>
              <td className="px-4 py-2.5 text-slate-600">{m.position ?? "—"}</td>
              <td className="px-4 py-2.5 text-slate-600">{formatMemberRole(m.role)}</td>
            </tr>
          ))}
          {members.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                该届暂无成员记录
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function SchoolHandoversPage() {
  const { schoolId } = useSchool();
  const [handovers, setHandovers] = useState<SchoolHandover[]>([]);
  const [rosters, setRosters] = useState<SchoolOrgTermRosters[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [orgFilter, setOrgFilter] = useState("ALL");
  const [keyword, setKeyword] = useState("");
  const [expandedTerms, setExpandedTerms] = useState<Set<string>>(new Set());
  const [detailHandoverId, setDetailHandoverId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const orgId = orgFilter !== "ALL" ? orgFilter : undefined;
      const [list, rosterData, orgs] = await Promise.all([
        api.getSchoolHandovers(schoolId),
        api.getSchoolHandoverRosters(schoolId, orgId),
        api.getOrganizations(schoolId),
      ]);
      setHandovers(list);
      setRosters(rosterData);
      setOrganizations(orgs.filter((o) => o.status === "ACTIVE"));
    } catch {
      setHandovers([]);
      setRosters([]);
      setOrganizations([]);
    } finally {
      setLoading(false);
    }
  }, [schoolId, orgFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (orgFilter !== "ALL" && rosters.length === 1) {
      const keys = rosters[0].terms.map(
        (t) => `${rosters[0].organization.id}:${t.term}`,
      );
      setExpandedTerms(new Set(keys));
    } else {
      setExpandedTerms(new Set());
    }
  }, [orgFilter, rosters]);

  const orgOptions = useMemo(() => {
    const fromApi = organizations.map((o) => ({ id: o.id, name: o.name }));
    if (fromApi.length > 0) {
      return fromApi.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
    }
    const map = new Map<string, string>();
    for (const r of rosters) {
      map.set(r.organization.id, r.organization.name);
    }
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  }, [organizations, rosters]);

  const filteredRosters = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return rosters;
    return rosters
      .map((r) => ({
        ...r,
        terms: r.terms.filter((t) => {
          if (t.term.toLowerCase().includes(q)) return true;
          if (r.organization.name.toLowerCase().includes(q)) return true;
          return t.members.some((m) =>
            [m.name, m.department ?? "", m.position ?? "", formatMemberRole(m.role)]
              .join(" ")
              .toLowerCase()
              .includes(q),
          );
        }),
      }))
      .filter(
        (r) =>
          r.organization.name.toLowerCase().includes(q) || r.terms.length > 0,
      );
  }, [rosters, keyword]);

  const filteredHandovers = useMemo(() => {
    return handovers.filter((h) => {
      if (orgFilter !== "ALL" && h.organization.id !== orgFilter) return false;
      const q = keyword.trim().toLowerCase();
      if (!q) return true;
      return [h.organization.name, h.fromTerm, h.toTerm, h.summary ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [handovers, orgFilter, keyword]);

  function toggleTerm(orgId: string, term: string) {
    const key = `${orgId}:${term}`;
    setExpandedTerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function termBadge(term: SchoolTermRoster) {
    if (term.isCurrent) {
      return (
        <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-700">
          当前届
        </span>
      );
    }
    if (term.inProgress) {
      return (
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">
          换届进行中
        </span>
      );
    }
    return (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
        历史归档
      </span>
    );
  }

  const totalTerms = filteredRosters.reduce((n, r) => n + r.terms.length, 0);

  return (
    <>
      <DashboardPageHeader
        title="换届审批"
        description="查看全校各组织历届成员名册与换届记录"
        badge={
          !loading && schoolId ? (
            <CountBadge>
              {orgFilter === "ALL"
                ? `${filteredRosters.length} 个组织 · ${totalTerms} 届`
                : `${totalTerms} 届成员`}
            </CountBadge>
          ) : undefined
        }
      />

      {loading ? (
        <DashboardLoading />
      ) : !schoolId ? (
        <DashboardEmpty title="未绑定学校" />
      ) : (
        <div className="space-y-6">
          <DashboardCard padding={false}>
            <FilterToolbar>
              <FilterSearch
                value={keyword}
                onChange={setKeyword}
                placeholder="搜索组织、届次、成员…"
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
          </DashboardCard>

          {filteredRosters.length === 0 ? (
            <DashboardEmpty title="暂无组织成员数据" />
          ) : (
            filteredRosters.map((r) => (
              <DashboardCard key={r.organization.id} padding={false}>
                <div className="border-b border-slate-100 px-5 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-base font-semibold text-slate-900">
                      {r.organization.name}
                    </h2>
                    {r.organization.currentTerm && (
                      <span className="text-sm text-slate-500">
                        当前届别：{r.organization.currentTerm}
                      </span>
                    )}
                    <span className="text-sm text-slate-400">
                      共 {r.terms.length} 届
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {r.terms.map((t) => {
                    const termKey = `${r.organization.id}:${t.term}`;
                    const expanded = expandedTerms.has(termKey);
                    return (
                      <div key={termKey}>
                        <button
                          type="button"
                          onClick={() => toggleTerm(r.organization.id, t.term)}
                          className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-slate-50"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-slate-800">{t.term}</span>
                            {termBadge(t)}
                            <span className="text-sm text-slate-500">
                              {t.memberCount} 人
                            </span>
                            {t.fromTerm && t.toTerm && !t.isCurrent && (
                              <span className="text-xs text-slate-400">
                                {t.fromTerm} → {t.toTerm}
                              </span>
                            )}
                          </div>
                          <svg
                            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                              expanded ? "rotate-180" : ""
                            }`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 9l-7 7-7-7"
                            />
                          </svg>
                        </button>
                        {expanded && (
                          <div className="border-t border-slate-100 bg-slate-50/50 pb-2">
                            {(t.snapshotAt || t.completedAt) && (
                              <p className="px-5 pt-3 text-xs text-slate-400">
                                {t.snapshotAt &&
                                  `快照：${new Date(t.snapshotAt).toLocaleString("zh-CN")}`}
                                {t.completedAt &&
                                  ` · 完成：${formatDate(t.completedAt)}`}
                              </p>
                            )}
                            <TermMembersTable term={t} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </DashboardCard>
            ))
          )}

          <DashboardCard padding={false}>
            <DashboardCardHeader
              title="换届记录"
              description="各组织换届操作历史"
            />
            <div className="dash-table-wrap">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-slate-500">
                  <tr>
                    <th className="px-4 py-3">组织</th>
                    <th className="px-4 py-3">届次变更</th>
                    <th className="px-4 py-3">摘要</th>
                    <th className="px-4 py-3">状态</th>
                    <th className="px-4 py-3">完成时间</th>
                    <th className="px-4 py-3">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHandovers.map((h) => (
                    <tr key={h.id} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-medium">{h.organization.name}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {h.fromTerm} → {h.toTerm}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-slate-600">
                        {h.summary ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs ${
                            h.completedAt
                              ? "bg-green-50 text-green-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {h.completedAt ? "已完成" : "进行中"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {h.completedAt ? formatDate(h.completedAt) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setDetailHandoverId(h.id)}
                          className="text-indigo-600 hover:underline"
                        >
                          查看快照
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredHandovers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                        暂无换届记录
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </DashboardCard>
        </div>
      )}

      <HandoverDetailModal
        handoverId={detailHandoverId}
        onClose={() => setDetailHandoverId(null)}
      />
    </>
  );
}
