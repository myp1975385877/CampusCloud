"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, OrgMember, OrgDepartment, OrgPosition, RolePermissionsResponse } from "@/lib/api";
import { useDashboard } from "@/components/dashboard/DashboardShell";
import { formatDate, formatStatus, filterMembers } from "@/components/dashboard/utils";
import {
  MemberFormModal,
  MemberFormData,
  ImportMembersModal,
} from "@/components/dashboard/MemberFormModal";
import {
  MemberRoleModal,
  RolePermissionPanel,
} from "@/components/dashboard/MemberRoleModal";
import { formatMemberRole, memberRoleStyle } from "@/lib/memberRoles";
import {
  buildRolePermissionMap,
  getMemberPermissions,
} from "@/lib/orgPermissions";
import { ImportMemberRow, exportMembersExcel } from "@/lib/memberExcel";
import { Pagination, paginate } from "@/components/dashboard/Pagination";
import { JoinApplicationsPanel } from "@/components/dashboard/JoinApplicationsPanel";
import { EditableMemberField } from "@/components/dashboard/EditableMemberField";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import {
  getRichTextPlainText,
  isRichTextEmpty,
} from "@/lib/rich-text";
import {
  MemberStructurePanel,
  MemberStructureModal,
  StructureFormData,
} from "@/components/dashboard/MemberStructurePanel";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardLoading,
  DashboardEmpty,
  InfoBanner,
  CountBadge,
  BtnPrimary,
  BtnSecondary,
  FilterToolbar,
  FilterSearch,
  FilterSelect,
} from "@/components/dashboard/DashboardUI";

const DEFAULT_PAGE_SIZE = 10;

export default function MembersPage() {
  const { orgId, profile, orgName } = useDashboard();

  const [members, setMembers] = useState<OrgMember[]>([]);
  const [orgDepartments, setOrgDepartments] = useState<OrgDepartment[]>([]);
  const [orgPositions, setOrgPositions] = useState<OrgPosition[]>([]);
  const [structureModalOpen, setStructureModalOpen] = useState(false);
  const [structureKind, setStructureKind] = useState<"department" | "position">("department");
  const [structureMode, setStructureMode] = useState<"create" | "edit">("create");
  const [editingStructureId, setEditingStructureId] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<RolePermissionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingMember, setEditingMember] = useState<OrgMember | null>(null);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleMember, setRoleMember] = useState<OrgMember | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  const rolePermissionMap = useMemo(
    () => (permissions ? buildRolePermissionMap(permissions.roles) : undefined),
    [permissions],
  );

  const memberPerms = useMemo(
    () => getMemberPermissions(profile, orgId, rolePermissionMap),
    [profile, orgId, rolePermissionMap],
  );

  const { canView, canCreate, canUpdate, canDelete, canAssignRole } = memberPerms;
  const hasManageActions = canUpdate || canDelete || canAssignRole;

  const stickyActionClass =
    "sticky right-0 z-10 bg-white px-4 py-3 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.08)]";
  const stickyActionHeadClass =
    "sticky right-0 z-10 bg-slate-50 px-4 py-3 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.08)]";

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
    api.getMemberRolePermissions().then(setPermissions).catch(() => setPermissions(null));
  }, []);

  const loadMembers = useCallback(async () => {
    if (!orgId || !canView) {
      setMembers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api.getMembers(orgId);
      setMembers(data);
    } catch {
      setMembers([]);
    } finally {
      setLoading(false);
    }
  }, [orgId, canView]);

  const loadStructure = useCallback(async () => {
    if (!orgId || !canView) {
      setOrgDepartments([]);
      setOrgPositions([]);
      return;
    }
    try {
      const [depts, positions] = await Promise.all([
        api.getOrgDepartments(orgId),
        api.getOrgPositions(orgId),
      ]);
      setOrgDepartments(depts);
      setOrgPositions(positions);
    } catch {
      setOrgDepartments([]);
      setOrgPositions([]);
    }
  }, [orgId, canView]);

  useEffect(() => {
    loadMembers();
    loadStructure();
  }, [loadMembers, loadStructure]);

  function openCreate() {
    setFormMode("create");
    setEditingMember(null);
    setFormOpen(true);
  }

  function openEdit(member: OrgMember) {
    setFormMode("edit");
    setEditingMember(member);
    setFormOpen(true);
  }

  function openRoleAssign(member: OrgMember) {
    setRoleMember(member);
    setRoleModalOpen(true);
  }

  async function handleFormSubmit(
    data: MemberFormData,
    extras?: { avatarFile?: File | null; removeAvatar?: boolean },
  ) {
    if (!orgId) return;
    if (formMode === "create") {
      const created = await api.createMember(orgId, {
        email: data.email,
        name: data.name,
        role: canAssignRole ? data.role : undefined,
        department: data.department || undefined,
        position: data.position || undefined,
        phone: data.phone.trim() || undefined,
        studentId: data.studentId.trim() || undefined,
        idCard: data.idCard.trim() || undefined,
        faculty: data.faculty.trim() || undefined,
        grade: data.grade.trim() || undefined,
        bio: isRichTextEmpty(data.bio) ? undefined : data.bio,
      });
      if (extras?.avatarFile) {
        await api.uploadMemberAvatar(created.id, extras.avatarFile);
      }
    } else if (editingMember) {
      const payload: Parameters<typeof api.updateMember>[1] = {
        department: data.department.trim(),
        position: data.position.trim(),
        status: data.status,
        phone: data.phone.trim(),
        studentId: data.studentId.trim(),
        idCard: data.idCard.trim(),
        faculty: data.faculty.trim(),
        grade: data.grade.trim(),
        bio: data.bio,
      };
      if (canAssignRole) payload.role = data.role;
      await api.updateMember(editingMember.id, payload);
      if (extras?.avatarFile) {
        await api.uploadMemberAvatar(editingMember.id, extras.avatarFile);
      } else if (extras?.removeAvatar) {
        await api.removeMemberAvatar(editingMember.id);
      }
    }
    await loadMembers();
  }

  async function handleRoleAssign(role: string) {
    if (!roleMember) return;
    await api.assignMemberRole(roleMember.id, role);
    setRoleFilter("ALL");
    setPage(1);
    await loadMembers();
  }

  async function handleRemove(member: OrgMember) {
    if (!confirm(`确定将「${member.user.name}」移出组织吗？`)) return;
    try {
      await api.removeMember(member.id);
      await loadMembers();
    } catch (err) {
      const apiErr = err as { message?: string | string[] };
      const msg = apiErr.message;
      alert(Array.isArray(msg) ? msg.join(", ") : msg ?? "移除失败");
    }
  }

  async function handleImport(rows: ImportMemberRow[]) {
    if (!orgId) return { created: 0, skipped: 0, errors: ["无组织"] };
    const result = await api.importMembers(orgId, rows);
    await Promise.all([loadMembers(), loadStructure()]);
    return result;
  }

  async function handleInlineFieldUpdate(
    member: OrgMember,
    field: "department" | "position",
    value: string,
  ) {
    await api.updateMember(member.id, { [field]: value });
    setMembers((prev) =>
      prev.map((m) =>
        m.id === member.id ? { ...m, [field]: value || undefined } : m,
      ),
    );
    await loadStructure();
  }

  function openStructureCreate(kind: "department" | "position") {
    setStructureKind(kind);
    setStructureMode("create");
    setEditingStructureId(null);
    setStructureModalOpen(true);
  }

  function openStructureEdit(kind: "department" | "position", id: string) {
    setStructureKind(kind);
    setStructureMode("edit");
    setEditingStructureId(id);
    setStructureModalOpen(true);
  }

  async function handleStructureSubmit(data: StructureFormData) {
    if (!orgId) return;
    if (structureKind === "department") {
      if (structureMode === "create") {
        await api.createOrgDepartment({
          organizationId: orgId,
          name: data.name.trim(),
          description: data.description.trim() || undefined,
          sortOrder: data.sortOrder,
        });
      } else if (editingStructureId) {
        await api.updateOrgDepartment(editingStructureId, {
          name: data.name.trim(),
          description: data.description.trim() || undefined,
          sortOrder: data.sortOrder,
        });
        await loadMembers();
      }
    } else if (structureMode === "create") {
      await api.createOrgPosition({
        organizationId: orgId,
        name: data.name.trim(),
        departmentId: data.departmentId || undefined,
        description: data.description.trim() || undefined,
        sortOrder: data.sortOrder,
      });
    } else if (editingStructureId) {
      await api.updateOrgPosition(editingStructureId, {
        name: data.name.trim(),
        departmentId: data.departmentId || null,
        description: data.description.trim() || undefined,
        sortOrder: data.sortOrder,
      });
      await loadMembers();
    }
    await loadStructure();
  }

  async function handleStructureDelete(kind: "department" | "position", id: string) {
    const item =
      kind === "department"
        ? orgDepartments.find((d) => d.id === id)
        : orgPositions.find((p) => p.id === id);
    if (!item) return;
    if (
      !confirm(
        `确定删除${kind === "department" ? "部门" : "职务"}「${item.name}」吗？`,
      )
    ) {
      return;
    }
    try {
      if (kind === "department") await api.deleteOrgDepartment(id);
      else await api.deleteOrgPosition(id);
      await loadStructure();
    } catch (err) {
      const apiErr = err as { message?: string | string[] };
      const msg = apiErr.message;
      alert(Array.isArray(msg) ? msg.join(", ") : msg ?? "删除失败");
    }
  }

  function positionsForDepartment(deptName?: string | null) {
    const names = orgPositions.map((p) => p.name);
    if (!deptName) return names;
    const deptId = orgDepartments.find((d) => d.name === deptName)?.id;
    if (!deptId) return names;
    return orgPositions
      .filter((p) => !p.departmentId || p.departmentId === deptId)
      .map((p) => p.name);
  }

  const activeCount = members.filter((m) => m.status === "ACTIVE").length;

  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    members.forEach((m) => {
      counts[m.role] = (counts[m.role] ?? 0) + 1;
    });
    return counts;
  }, [members]);

  const departmentNames = useMemo(() => {
    const set = new Set(orgDepartments.map((d) => d.name));
    members.forEach((m) => {
      if (m.department) set.add(m.department);
    });
    return Array.from(set).sort();
  }, [orgDepartments, members]);

  const positionNames = useMemo(
    () => orgPositions.map((p) => p.name).sort(),
    [orgPositions],
  );

  const filteredMembers = useMemo(
    () =>
      filterMembers(members, {
        keyword,
        status: statusFilter,
        department: departmentFilter,
        role: roleFilter,
      }),
    [members, keyword, statusFilter, departmentFilter, roleFilter],
  );

  const { items: pagedMembers, safePage } = useMemo(
    () => paginate(filteredMembers, page, pageSize),
    [filteredMembers, page, pageSize],
  );

  useEffect(() => {
    setPage(1);
  }, [keyword, statusFilter, departmentFilter, roleFilter, pageSize]);

  const hasFilter =
    keyword.trim() !== "" ||
    statusFilter !== "ALL" ||
    departmentFilter !== "ALL" ||
    roleFilter !== "ALL";

  function clearFilters() {
    setKeyword("");
    setStatusFilter("ALL");
    setDepartmentFilter("ALL");
    setRoleFilter("ALL");
    setPage(1);
  }

  function applyRoleFilter(role: string) {
    setRoleFilter(role);
    setPage(1);
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function toExportRows(list: OrgMember[]) {
    return list.map((m) => ({
      email: m.user.email,
      name: m.user.name,
      studentId: m.user.studentId,
      phone: m.user.phone,
      idCard: m.user.idCard,
      faculty: m.user.faculty,
      grade: m.user.grade,
      department: m.department,
      position: m.position,
      role: m.role,
      status: m.status,
      joinedAt: m.joinedAt,
    }));
  }

  function handleExport(scope: "page" | "all") {
    const list = scope === "page" ? pagedMembers : filteredMembers;
    if (list.length === 0) return;

    const date = new Date().toISOString().slice(0, 10);
    const base = orgName ? `${orgName}-成员` : "成员列表";
    const filename =
      scope === "page"
        ? `${base}-第${safePage}页-${date}.xlsx`
        : `${base}-全部-${date}.xlsx`;

    exportMembersExcel(toExportRows(list), filename);
    setExportOpen(false);
  }

  function handlePanelRoleSelect(role: string) {
    applyRoleFilter(role);
  }

  const roleFilterLabel =
    roleFilter === "ALL"
      ? null
      : permissions?.roles.find((r) => r.role === roleFilter)?.label ??
        formatMemberRole(roleFilter);

  return (
    <>
      <DashboardPageHeader
        title="成员管理"
        description="成员档案、部门职务分配与角色权限"
        badge={
          <CountBadge>
            {hasFilter
              ? `筛选 ${filteredMembers.length} / ${members.length} 人`
              : `共 ${members.length} 人 · 活跃 ${activeCount}`}
          </CountBadge>
        }
        actions={
          <>
            {orgId && members.length > 0 && canView && (
              <div ref={exportRef} className="relative z-20">
                <BtnSecondary
                  onClick={() => setExportOpen((v) => !v)}
                  disabled={filteredMembers.length === 0}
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
                        {filteredMembers.length} 条{hasFilter ? "（含筛选）" : ""}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
            {canCreate && orgId && (
              <>
                <BtnSecondary onClick={() => setImportOpen(true)}>批量导入</BtnSecondary>
                <BtnPrimary onClick={openCreate}>+ 添加成员</BtnPrimary>
              </>
            )}
          </>
        }
      />

      {!canView && orgId && !loading && (
        <InfoBanner variant="warning">您没有查看成员的权限</InfoBanner>
      )}

      {canView && orgId && !loading && !hasManageActions && (
        <InfoBanner>
          当前账号仅可查看成员。编辑、删除需<strong className="mx-1">社团管理员</strong>
          权限（如 org@demo.edu）。
        </InfoBanner>
      )}

      {loading ? (
        <DashboardLoading />
      ) : !orgId ? (
        <DashboardEmpty title="暂无组织" description="无法管理成员，请先加入组织" />
      ) : !canView ? null : (
        <div className="space-y-6">
          <DashboardCard padding={false}>
            {canView && (
              <FilterToolbar>
                <FilterSearch
                  value={keyword}
                  onChange={(v) => {
                    setKeyword(v);
                    setPage(1);
                  }}
                  placeholder="搜索姓名、邮箱、学号、院系、年级…"
                />
                <FilterSelect value={statusFilter} onChange={(v) => { setStatusFilter(v); setPage(1); }}>
                  <option value="ALL">全部状态</option>
                  <option value="ACTIVE">活跃</option>
                  <option value="INACTIVE">已退出</option>
                  <option value="GRADUATED">已毕业</option>
                </FilterSelect>
                <FilterSelect value={roleFilter} onChange={applyRoleFilter}>
                  <option value="ALL">全部角色</option>
                  {(permissions?.roles ?? [
                    { role: "MEMBER", label: "普通成员" },
                    { role: "ORG_ADMIN", label: "社团管理员" },
                    { role: "ADVISOR", label: "指导老师" },
                  ]).map((r) => (
                    <option key={r.role} value={r.role}>
                      {r.label}
                      {roleCounts[r.role] != null ? ` (${roleCounts[r.role]})` : ""}
                    </option>
                  ))}
                </FilterSelect>
                {departmentNames.length > 0 && (
                  <FilterSelect
                    value={departmentFilter}
                    onChange={(v) => {
                      setDepartmentFilter(v);
                      setPage(1);
                    }}
                  >
                    <option value="ALL">全部部门</option>
                    {departmentNames.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </FilterSelect>
                )}
                {hasFilter && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-sm text-slate-500 hover:text-blue-600"
                  >
                    清除筛选
                  </button>
                )}
              </FilterToolbar>
            )}

            <div className="grid gap-0 lg:grid-cols-4">
              <div className="border-b border-slate-100 p-4 lg:border-b-0 lg:border-r">
                <RolePermissionPanel
                  permissions={permissions}
                  selectedRole={roleFilter}
                  roleCounts={roleCounts}
                  onSelectRole={handlePanelRoleSelect}
                />
              </div>

              <div ref={tableRef} className="dash-table-wrap lg:col-span-3">
            {roleFilterLabel && (
              <div className="flex items-center justify-between border-b border-blue-100 bg-blue-50 px-4 py-2 text-sm text-blue-800">
                <span>
                  角色筛选：<strong>{roleFilterLabel}</strong>
                  <span className="ml-2 text-blue-600">({filteredMembers.length} 人)</span>
                </span>
                <button
                  type="button"
                  onClick={() => applyRoleFilter("ALL")}
                  className="text-xs text-blue-600 hover:underline"
                >
                  清除角色筛选
                </button>
              </div>
            )}
            <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-400 md:hidden">
              表格可左右滑动，操作列固定在右侧
            </p>
            <table className="w-full min-w-[1250px] text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-3">姓名</th>
                  <th className="px-4 py-3">邮箱</th>
                  <th className="px-4 py-3">学号</th>
                  <th className="px-4 py-3">联系方式</th>
                  <th className="px-4 py-3">身份证号</th>
                  <th className="px-4 py-3">院系</th>
                  <th className="px-4 py-3">年级</th>
                  <th className="px-4 py-3">部门</th>
                  <th className="px-4 py-3">职务</th>
                  <th className="px-4 py-3">简介</th>
                  <th className="px-4 py-3">角色</th>
                  <th className="px-4 py-3">状态</th>
                  <th className="px-4 py-3">加入时间</th>
                  {hasManageActions && (
                    <th className={stickyActionHeadClass}>操作</th>
                  )}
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
                    <td className="px-4 py-3 text-slate-600">{m.user.email}</td>
                    <td className="px-4 py-3 text-slate-600">{m.user.studentId ?? "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{m.user.phone ?? "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{m.user.idCard ?? "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{m.user.faculty ?? "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{m.user.grade ?? "-"}</td>
                    <td className="px-4 py-3">
                      <EditableMemberField
                        value={m.department}
                        placeholder="设置部门"
                        options={departmentNames}
                        disabled={!canUpdate}
                        onSave={(value) =>
                          handleInlineFieldUpdate(m, "department", value)
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <EditableMemberField
                        value={m.position}
                        placeholder="设置职务"
                        options={positionsForDepartment(m.department)}
                        disabled={!canUpdate}
                        onSave={(value) =>
                          handleInlineFieldUpdate(m, "position", value)
                        }
                      />
                    </td>
                    <td className="max-w-[200px] px-4 py-3">
                      <p
                        className="line-clamp-2 text-slate-600"
                        title={getRichTextPlainText(m.bio ?? "") || undefined}
                      >
                        {getRichTextPlainText(m.bio ?? "") || "-"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          memberRoleStyle[m.role] ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {formatMemberRole(m.role)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          m.status === "ACTIVE"
                            ? "bg-green-50 text-green-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {formatStatus(m.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(m.joinedAt)}</td>
                    {hasManageActions && (
                      <td className={stickyActionClass}>
                        <div className="flex min-w-[140px] flex-wrap gap-x-3 gap-y-1">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => openEdit(m)}
                              className="whitespace-nowrap text-blue-600 hover:underline"
                            >
                              编辑
                            </button>
                          )}
                          {canAssignRole && m.status === "ACTIVE" && (
                            <button
                              type="button"
                              onClick={() => openRoleAssign(m)}
                              className="whitespace-nowrap text-purple-600 hover:underline"
                            >
                              分配角色
                            </button>
                          )}
                          {canDelete && m.status === "ACTIVE" && (
                            <button
                              type="button"
                              onClick={() => handleRemove(m)}
                              className="whitespace-nowrap text-red-600 hover:underline"
                            >
                              删除
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {filteredMembers.length === 0 && (
                  <tr>
                    <td
                      colSpan={hasManageActions ? 13 : 12}
                      className="px-4 py-10 text-center text-slate-400"
                    >
                      {members.length === 0 ? (
                        <>
                          暂无成员
                          {canCreate && (
                            <>
                              ，
                              <button onClick={openCreate} className="text-blue-600 hover:underline">
                                立即添加
                              </button>
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          {roleFilter !== "ALL" ? (
                            <>「{roleFilterLabel}」下暂无成员</>
                          ) : (
                            <>未找到匹配的成员，请调整搜索条件</>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {filteredMembers.length > 0 && (
              <Pagination
                total={filteredMembers.length}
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
          </DashboardCard>

          <MemberStructurePanel
            departments={orgDepartments}
            positions={orgPositions}
            canManage={canUpdate}
            onAddDepartment={() => openStructureCreate("department")}
            onEditDepartment={(id) => openStructureEdit("department", id)}
            onDeleteDepartment={(id) => void handleStructureDelete("department", id)}
            onAddPosition={() => openStructureCreate("position")}
            onEditPosition={(id) => openStructureEdit("position", id)}
            onDeletePosition={(id) => void handleStructureDelete("position", id)}
          />

          {(canView || canCreate) && (
            <JoinApplicationsPanel orgId={orgId} canReview={canCreate} />
          )}
        </div>
      )}

      <MemberFormModal
        open={formOpen}
        mode={formMode}
        member={editingMember}
        permissions={permissions}
        canAssignRole={canAssignRole}
        departmentSuggestions={departmentNames}
        positionSuggestions={positionNames}
        onClose={() => setFormOpen(false)}
        onSubmit={handleFormSubmit}
      />

      {canAssignRole && (
        <MemberRoleModal
          open={roleModalOpen}
          member={roleMember}
          permissions={permissions}
          onClose={() => setRoleModalOpen(false)}
          onSubmit={handleRoleAssign}
        />
      )}

      {canCreate && (
        <ImportMembersModal
          open={importOpen}
          departmentOptions={orgDepartments.map((d) => d.name)}
          positionOptions={orgPositions.map((p) => p.name)}
          onClose={() => setImportOpen(false)}
          onImport={handleImport}
        />
      )}

      <MemberStructureModal
        open={structureModalOpen}
        kind={structureKind}
        mode={structureMode}
        item={
          structureMode === "edit" && editingStructureId
            ? structureKind === "department"
              ? orgDepartments.find((d) => d.id === editingStructureId) ?? null
              : orgPositions.find((p) => p.id === editingStructureId) ?? null
            : null
        }
        departments={orgDepartments}
        onClose={() => setStructureModalOpen(false)}
        onSubmit={handleStructureSubmit}
      />
    </>
  );
}
