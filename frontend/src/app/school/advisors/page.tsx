"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  api,
  Organization,
  ResetMemberPasswordResult,
  SchoolAdvisor,
} from "@/lib/api";
import { useSchool } from "@/components/school/SchoolShell";
import {
  AdvisorFormModal,
  AdvisorFormData,
} from "@/components/school/AdvisorFormModal";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardLoading,
  DashboardEmpty,
  BtnPrimary,
  FilterSearch,
  FilterSelect,
  FilterToolbar,
  CountBadge,
  InfoBanner,
} from "@/components/dashboard/DashboardUI";
import { assignOrgMemberRole } from "@/lib/orgRoleAssign";

export default function SchoolAdvisorsPage() {
  const { schoolId } = useSchool();
  const [advisors, setAdvisors] = useState<SchoolAdvisor[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [orgFilter, setOrgFilter] = useState("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingAdvisor, setEditingAdvisor] = useState<SchoolAdvisor | null>(null);
  const [passwordResetInfo, setPasswordResetInfo] =
    useState<ResetMemberPasswordResult | null>(null);

  const load = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [list, orgs] = await Promise.all([
        api.getSchoolAdvisors(schoolId),
        api.getOrganizations(schoolId),
      ]);
      setAdvisors(list);
      setOrganizations(orgs.filter((o) => o.status === "ACTIVE"));
    } catch {
      setAdvisors([]);
      setOrganizations([]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return advisors.filter((a) => {
      if (orgFilter !== "ALL" && a.organization.id !== orgFilter) return false;
      if (!q) return true;
      return [a.user.name, a.user.email, a.user.phone ?? "", a.organization.name]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [advisors, keyword, orgFilter]);

  function openCreate() {
    setFormMode("create");
    setEditingAdvisor(null);
    setFormOpen(true);
  }

  function openEdit(advisor: SchoolAdvisor) {
    setFormMode("edit");
    setEditingAdvisor(advisor);
    setFormOpen(true);
  }

  async function handleSubmit(data: AdvisorFormData) {
    if (formMode === "create") {
      await assignOrgMemberRole(
        data.organizationId,
        data.email,
        data.name,
        "ADVISOR",
        { phone: data.phone },
      );
    } else if (editingAdvisor) {
      const orgChanged = data.organizationId !== editingAdvisor.organization.id;

      if (orgChanged) {
        await api.removeMember(editingAdvisor.id);
        await assignOrgMemberRole(
          data.organizationId,
          data.email,
          data.name,
          "ADVISOR",
          { phone: data.phone },
        );
      } else {
        await api.updateMember(editingAdvisor.id, {
          name: data.name.trim(),
          phone: data.phone.trim() || undefined,
        });
      }
    }
    await load();
  }

  async function handleDelete(advisor: SchoolAdvisor) {
    if (
      !confirm(
        `确定解除「${advisor.user.name}」与「${advisor.organization.name}」的指导老师绑定吗？`,
      )
    ) {
      return;
    }
    await api.removeMember(advisor.id);
    await load();
  }

  async function handleResetPassword(advisor: SchoolAdvisor) {
    if (!confirm(`确定将「${advisor.user.name}」的登录密码重置为 123456 吗？`)) {
      return;
    }
    const result = await api.resetMemberPassword(advisor.id);
    setPasswordResetInfo(result);
  }

  return (
    <>
      <DashboardPageHeader
        title="指导老师管理"
        description="添加、编辑或解绑全校指导老师与社团关系"
        badge={
          !loading && schoolId ? (
            <CountBadge>共 {advisors.length} 人</CountBadge>
          ) : undefined
        }
        actions={
          schoolId && organizations.length > 0 ? (
            <BtnPrimary onClick={openCreate}>+ 添加指导老师</BtnPrimary>
          ) : undefined
        }
      />

      {passwordResetInfo && (
        <InfoBanner variant="success">
          已重置「{passwordResetInfo.name}」密码为{" "}
          <strong>{passwordResetInfo.temporaryPassword}</strong>
          <button
            type="button"
            onClick={() => setPasswordResetInfo(null)}
            className="ml-3 text-sm text-indigo-600 hover:underline"
          >
            关闭
          </button>
        </InfoBanner>
      )}

      {loading ? (
        <DashboardLoading />
      ) : !schoolId ? (
        <DashboardEmpty title="未绑定学校" />
      ) : organizations.length === 0 ? (
        <DashboardEmpty title="暂无活跃组织，请先创建组织" />
      ) : (
        <DashboardCard padding={false}>
          <FilterToolbar>
            <FilterSearch
              value={keyword}
              onChange={setKeyword}
              placeholder="搜索姓名、邮箱、社团…"
            />
            <FilterSelect value={orgFilter} onChange={setOrgFilter}>
              <option value="ALL">全部组织</option>
              {organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </FilterSelect>
          </FilterToolbar>

          <div className="dash-table-wrap">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-3">姓名</th>
                  <th className="px-4 py-3">邮箱</th>
                  <th className="px-4 py-3">联系方式</th>
                  <th className="px-4 py-3">绑定社团</th>
                  <th className="px-4 py-3">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium">{a.user.name}</td>
                    <td className="px-4 py-3 text-slate-600">{a.user.email}</td>
                    <td className="px-4 py-3 text-slate-600">{a.user.phone ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{a.organization.name}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => openEdit(a)}
                          className="text-indigo-600 hover:underline"
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResetPassword(a)}
                          className="text-slate-600 hover:underline"
                        >
                          重置密码
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(a)}
                          className="text-red-600 hover:underline"
                        >
                          解绑
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      {advisors.length === 0
                        ? "暂无指导老师，点击上方按钮添加"
                        : "未找到匹配的指导老师"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </DashboardCard>
      )}

      <AdvisorFormModal
        open={formOpen}
        mode={formMode}
        advisor={editingAdvisor}
        organizations={organizations}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />
    </>
  );
}
