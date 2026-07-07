"use client";

import { useEffect, useState } from "react";
import { OrgMember, RolePermissionsResponse } from "@/lib/api";
import { formatMemberRole, memberRoleStyle } from "@/lib/memberRoles";

interface MemberRoleModalProps {
  open: boolean;
  member: OrgMember | null;
  permissions: RolePermissionsResponse | null;
  onClose: () => void;
  onSubmit: (role: string) => Promise<void>;
}

export function MemberRoleModal({
  open,
  member,
  permissions,
  onClose,
  onSubmit,
}: MemberRoleModalProps) {
  const [role, setRole] = useState("MEMBER");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !member) return;
    setRole(member.role);
    setError("");
  }, [open, member]);

  if (!open || !member) return null;

  const selectedRole = permissions?.roles.find((r) => r.role === role);

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      await onSubmit(role);
      onClose();
    } catch (err) {
      const apiErr = err as { message?: string | string[] };
      const msg = apiErr.message;
      setError(Array.isArray(msg) ? msg.join(", ") : msg ?? "分配失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">分配角色</h2>
        <p className="mt-1 text-sm text-slate-500">
          为 <strong>{member.user.name}</strong> 设置组织内角色与权限
        </p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>
        )}

        <div className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">组织角色</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {permissions?.roles.map((r) => (
                <option key={r.role} value={r.role}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>

          {selectedRole && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-800">{selectedRole.label}</p>
              <p className="mt-1 text-xs text-slate-500">{selectedRole.description}</p>
              <p className="mt-3 text-xs font-medium text-slate-600">拥有权限：</p>
              <ul className="mt-2 grid grid-cols-2 gap-1.5">
                {selectedRole.permissions.map((p) => (
                  <li key={p} className="flex items-center gap-1.5 text-xs text-slate-600">
                    <span className="text-green-500">✓</span>
                    {permissions?.permissions[p] ?? p}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {member.role !== role && (
            <p className="text-xs text-amber-600">
              当前角色：
              <span className={`ml-1 rounded px-1.5 py-0.5 ${memberRoleStyle[member.role] ?? ""}`}>
                {formatMemberRole(member.role)}
              </span>
              → 将变更为 {formatMemberRole(role)}
            </p>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
          >
            取消
          </button>
          <button
            type="button"
            disabled={saving || member.role === role}
            onClick={handleSave}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "保存中..." : "确认分配"}
          </button>
        </div>
      </div>
    </div>
  );
}

interface RolePermissionPanelProps {
  permissions: RolePermissionsResponse | null;
  selectedRole: string;
  roleCounts?: Record<string, number>;
  onSelectRole: (role: string) => void;
}

const FALLBACK_ROLES: Array<{ role: string; label: string }> = [
  { role: "MEMBER", label: "普通成员" },
  { role: "ORG_ADMIN", label: "社团管理员" },
  { role: "ADVISOR", label: "指导老师" },
];

export function RolePermissionPanel({
  permissions,
  selectedRole,
  roleCounts = {},
  onSelectRole,
}: RolePermissionPanelProps) {
  const roles = permissions?.roles ?? FALLBACK_ROLES;
  const activeFromApi = permissions?.roles.find((r) => r.role === selectedRole);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-bold text-slate-800">按角色筛选</h3>
      <p className="mt-1 text-xs text-slate-500">点击角色按钮，右侧列表即时筛选</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onSelectRole("ALL")}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
            selectedRole === "ALL"
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          全部
        </button>
        {roles.map((r) => {
          const count = roleCounts[r.role];
          return (
            <button
              key={r.role}
              type="button"
              onClick={() => onSelectRole(r.role)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                selectedRole === r.role
                  ? "bg-blue-600 text-white"
                  : `${memberRoleStyle[r.role] ?? "bg-slate-100"} hover:opacity-80`
              }`}
            >
              {r.label}
              {count != null ? ` (${count})` : ""}
            </button>
          );
        })}
      </div>

      {activeFromApi && selectedRole !== "ALL" && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">{activeFromApi.description}</p>
          <ul className="mt-3 space-y-1">
            {activeFromApi.permissions.map((p) => (
              <li key={p} className="text-xs text-slate-600">
                · {permissions!.permissions[p] ?? p}
              </li>
            ))}
          </ul>
        </div>
      )}

      {selectedRole !== "ALL" && (
        <p className="mt-4 border-t border-slate-100 pt-4 text-xs font-medium text-blue-600">
          当前筛选：{roles.find((r) => r.role === selectedRole)?.label ?? selectedRole}
          {roleCounts[selectedRole] != null ? ` · ${roleCounts[selectedRole]} 人` : ""}
        </p>
      )}
    </div>
  );
}
