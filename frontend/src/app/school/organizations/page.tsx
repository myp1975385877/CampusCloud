"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, Organization, ResetMemberPasswordResult, SchoolStats } from "@/lib/api";
import { useSchool } from "@/components/school/SchoolShell";
import {
  OrgFormModal,
  OrgFormData,
} from "@/components/school/OrgFormModal";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardLoading,
  DashboardEmpty,
  BtnPrimary,
  InfoBanner,
  FilterSearch,
  FilterSelect,
  FilterToolbar,
} from "@/components/dashboard/DashboardUI";
import {
  formatOrgStatus,
  formatOrgType,
  orgStatusStyle,
} from "@/lib/orgLabels";
import { getOrgSitePath } from "@/lib/site";
import { assignOrgMemberRole } from "@/lib/orgRoleAssign";

async function assignOrgRole(
  organizationId: string,
  email: string,
  name: string,
  role: "ORG_ADMIN" | "ADVISOR",
) {
  if (!email.trim() || !name.trim()) return;
  await assignOrgMemberRole(organizationId, email, name, role);
}

export default function SchoolOrganizationsPage() {
  const { schoolId, school } = useSchool();
  const [stats, setStats] = useState<SchoolStats | null>(null);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [createdSite, setCreatedSite] = useState<{
    orgId: string;
    name: string;
    path: string;
  } | null>(null);
  const [passwordResetInfo, setPasswordResetInfo] =
    useState<ResetMemberPasswordResult | null>(null);

  const loadData = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [statsData, orgList] = await Promise.all([
        api.getSchoolStats(schoolId),
        api.getOrganizations(schoolId),
      ]);
      setStats(statsData);
      setOrgs(orgList);
    } catch {
      setStats(null);
      setOrgs([]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const statsMap = useMemo(() => {
    const map = new Map<string, SchoolStats["organizations"][number]>();
    stats?.organizations.forEach((o) => map.set(o.id, o));
    return map;
  }, [stats]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return orgs.filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [o.name, o.slug, formatOrgType(o.type)].join(" ").toLowerCase();
      return haystack.includes(q);
    });
  }, [orgs, keyword, statusFilter]);

  function openCreate() {
    setFormMode("create");
    setEditingOrg(null);
    setFormOpen(true);
  }

  function openEdit(org: Organization) {
    setFormMode("edit");
    setEditingOrg(org);
    setFormOpen(true);
  }

  async function handleFormSubmit(data: OrgFormData) {
    if (!schoolId) return;

    let orgId: string;
    let newSitePath: string | undefined;

    if (formMode === "create") {
      const created = await api.createOrganization({
        schoolId,
        name: data.name.trim(),
        slug: data.slug.trim(),
        type: data.type,
        description: data.description.trim() || undefined,
      });
      orgId = created.id;
      newSitePath =
        created.sitePath ??
        (school?.code
          ? getOrgSitePath(school.code, created.slug)
          : undefined);
      if (newSitePath) {
        setCreatedSite({ orgId: created.id, name: created.name, path: newSitePath });
      }
    } else if (editingOrg) {
      await api.updateOrganization(editingOrg.id, {
        name: data.name.trim(),
        description: data.description.trim(),
        status: data.status,
      });
      orgId = editingOrg.id;
    } else {
      return;
    }

    await Promise.all([
      assignOrgRole(orgId, data.adminEmail, data.adminName, "ORG_ADMIN"),
      assignOrgRole(orgId, data.advisorEmail, data.advisorName, "ADVISOR"),
    ]);

    await loadData();
  }

  async function handleToggleStatus(org: Organization) {
    const next = org.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const label = next === "INACTIVE" ? "禁用" : "启用";
    if (!confirm(`确定${label}组织「${org.name}」吗？`)) return;
    await api.updateOrganization(org.id, { status: next });
    await loadData();
  }

  async function handleResetPassword(memberId: string, name: string) {
    if (!confirm(`确定将「${name}」的登录密码重置为 123456 吗？`)) {
      throw new Error("cancelled");
    }
    const result = await api.resetMemberPassword(memberId);
    setPasswordResetInfo(result);
    return result;
  }

  async function handleDelete(org: Organization) {
    if (
      !confirm(
        `确定删除组织「${org.name}」吗？此操作不可恢复，关联数据将一并删除。`,
      )
    ) {
      return;
    }
    try {
      await api.deleteOrganization(org.id);
      await loadData();
    } catch (err) {
      const apiErr = err as { message?: string | string[] };
      const msg = apiErr.message;
      alert(Array.isArray(msg) ? msg.join(", ") : msg ?? "删除失败");
    }
  }

  const schoolCode = school?.code;

  return (
    <>
      <DashboardPageHeader
        title="组织管理"
        description="创建、编辑、禁用全校学生组织，指定管理员与指导老师"
        actions={
          schoolId ? (
            <BtnPrimary onClick={openCreate}>+ 创建组织</BtnPrimary>
          ) : undefined
        }
      />

      {passwordResetInfo && (
        <InfoBanner variant="success">
          <div>
            已重置「{passwordResetInfo.organizationName}」管理员「{passwordResetInfo.name}」的登录密码
          </div>
          <div className="mt-2 text-sm">
            邮箱：<strong>{passwordResetInfo.email}</strong>
            <span className="mx-2">·</span>
            新密码：<strong>{passwordResetInfo.temporaryPassword}</strong>
          </div>
          <button
            type="button"
            onClick={() => setPasswordResetInfo(null)}
            className="mt-2 text-sm text-green-700 hover:underline"
          >
            关闭
          </button>
        </InfoBanner>
      )}

      {createdSite && (
        <InfoBanner variant="success">
          <span>
            组织「{createdSite.name}」已创建，官网已自动生成。
          </span>
          <span className="mt-2 flex flex-wrap items-center gap-3">
            <Link
              href={createdSite.path}
              target="_blank"
              className="font-medium text-green-800 underline hover:text-green-900"
            >
              打开官网 ↗
            </Link>
            <Link
              href={`/dashboard?orgId=${createdSite.orgId}`}
              className="text-green-700 hover:underline"
            >
              进入组织后台
            </Link>
            <button
              type="button"
              onClick={() => setCreatedSite(null)}
              className="text-green-600/70 hover:text-green-800"
            >
              关闭
            </button>
          </span>
        </InfoBanner>
      )}

      {loading ? (
        <DashboardLoading />
      ) : !schoolId ? (
        <DashboardEmpty title="未绑定学校" description="当前账号无法管理组织" />
      ) : (
        <DashboardCard padding={false}>
          <FilterToolbar>
            <FilterSearch
              value={keyword}
              onChange={setKeyword}
              placeholder="搜索组织名称、标识…"
            />
            <FilterSelect value={statusFilter} onChange={setStatusFilter}>
              <option value="ALL">全部状态</option>
              <option value="ACTIVE">正常</option>
              <option value="INACTIVE">已禁用</option>
              <option value="PENDING">待审批</option>
            </FilterSelect>
          </FilterToolbar>

          <div className="dash-table-wrap">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-3">组织名称</th>
                  <th className="px-4 py-3">类型</th>
                  <th className="px-4 py-3">状态</th>
                  <th className="px-4 py-3">成员</th>
                  <th className="px-4 py-3">社团管理员</th>
                  <th className="px-4 py-3">指导老师</th>
                  <th className="px-4 py-3">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((org) => {
                  const detail = statsMap.get(org.id);
                  return (
                    <tr key={org.id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{org.name}</p>
                        <p className="text-xs text-slate-400">{org.slug}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatOrgType(org.type)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs ${orgStatusStyle(org.status)}`}
                        >
                          {formatOrgStatus(org.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {detail?.memberCount ?? org._count?.members ?? 0}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {detail?.orgAdmins.length ? (
                          <div className="space-y-1">
                            {detail.orgAdmins.map((admin) => (
                              <div key={admin.memberId} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span>{admin.name}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void handleResetPassword(
                                      admin.memberId,
                                      admin.name,
                                    ).catch((err) => {
                                      if ((err as Error).message === "cancelled") return;
                                      const apiErr = err as { message?: string | string[] };
                                      const msg = apiErr.message;
                                      alert(
                                        Array.isArray(msg)
                                          ? msg.join(", ")
                                          : msg ?? "重置失败",
                                      );
                                    });
                                  }}
                                  className="text-xs text-indigo-600 hover:underline"
                                >
                                  重置密码
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {detail?.advisors.map((u) => u.name).join("、") || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-x-3 gap-y-1">
                          <button
                            type="button"
                            onClick={() => openEdit(org)}
                            className="text-indigo-600 hover:underline"
                          >
                            编辑
                          </button>
                          <Link
                            href={`/dashboard?orgId=${org.id}`}
                            className="text-blue-600 hover:underline"
                          >
                            进入后台
                          </Link>
                          {schoolCode && org.status === "ACTIVE" && (
                            <Link
                              href={getOrgSitePath(schoolCode, org.slug)}
                              target="_blank"
                              className="text-slate-500 hover:underline"
                            >
                              官网
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(org)}
                            className="text-amber-600 hover:underline"
                          >
                            {org.status === "ACTIVE" ? "禁用" : "启用"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(org)}
                            className="text-red-600 hover:underline"
                          >
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      {orgs.length === 0 ? (
                        <>
                          暂无组织，
                          <button
                            type="button"
                            onClick={openCreate}
                            className="text-indigo-600 hover:underline"
                          >
                            立即创建
                          </button>
                        </>
                      ) : (
                        "未找到匹配的组织"
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </DashboardCard>
      )}

      <OrgFormModal
        open={formOpen}
        mode={formMode}
        org={editingOrg}
        orgStats={editingOrg ? statsMap.get(editingOrg.id) ?? null : null}
        onClose={() => setFormOpen(false)}
        onSubmit={handleFormSubmit}
        onResetPassword={async (memberId) => {
          const admin = editingOrg
            ? statsMap.get(editingOrg.id)?.orgAdmins.find((a) => a.memberId === memberId)
            : null;
          return handleResetPassword(memberId, admin?.name ?? "管理员");
        }}
      />
    </>
  );
}
