"use client";

import { FormEvent, useEffect, useState } from "react";
import { OrgDepartment, OrgPosition } from "@/lib/api";

export type StructureFormData = {
  name: string;
  description: string;
  sortOrder: number;
  departmentId: string;
};

const emptyForm: StructureFormData = {
  name: "",
  description: "",
  sortOrder: 0,
  departmentId: "",
};

interface StructureModalProps {
  open: boolean;
  kind: "department" | "position";
  mode: "create" | "edit";
  item?: OrgDepartment | OrgPosition | null;
  departments?: OrgDepartment[];
  onClose: () => void;
  onSubmit: (data: StructureFormData) => Promise<void>;
}

export function MemberStructureModal({
  open,
  kind,
  mode,
  item,
  departments = [],
  onClose,
  onSubmit,
}: StructureModalProps) {
  const [form, setForm] = useState<StructureFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (mode === "edit" && item) {
      setForm({
        name: item.name,
        description: item.description ?? "",
        sortOrder: item.sortOrder,
        departmentId:
          kind === "position" && "departmentId" in item
            ? item.departmentId ?? ""
            : "",
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, mode, item, kind]);

  if (!open) return null;

  const title =
    kind === "department"
      ? mode === "create"
        ? "新建部门"
        : "编辑部门"
      : mode === "create"
        ? "新建职务"
        : "编辑职务";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      const apiErr = err as { message?: string | string[] };
      const msg = apiErr.message;
      setError(Array.isArray(msg) ? msg.join(", ") : msg ?? "操作失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">{title}</h2>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">名称 *</span>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              placeholder={kind === "department" ? "如：宣传部" : "如：部长"}
            />
          </label>

          {kind === "position" && (
            <label className="block text-sm">
              <span className="font-medium text-slate-700">所属部门</span>
              <select
                value={form.departmentId}
                onChange={(e) =>
                  setForm({ ...form, departmentId: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="">不限 / 组织级职务</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-sm">
            <span className="font-medium text-slate-700">描述</span>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">排序</span>
            <input
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(e) =>
                setForm({ ...form, sortOrder: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? "保存中..." : "保存"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface StructureListProps {
  title: string;
  items: Array<{ id: string; name: string; description?: string; memberCount?: number; extra?: string }>;
  canManage: boolean;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

function StructureList({
  title,
  items,
  canManage,
  onAdd,
  onEdit,
  onDelete,
}: StructureListProps) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
        {canManage && (
          <button
            type="button"
            onClick={onAdd}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            + 新建
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="mt-4 text-center text-sm text-slate-400">暂无数据</p>
      ) : (
        <ul className="mt-3 space-y-1">
          {items.map((item) => (
            <li
              key={item.id}
              className="group flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-slate-50"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-800">{item.name}</p>
                {(item.extra || item.description) && (
                  <p className="truncate text-xs text-slate-400">
                    {[item.extra, item.description].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-xs text-slate-400">
                {item.memberCount ?? 0} 人
              </span>
              {canManage && (
                <div className="flex shrink-0 gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => onEdit(item.id)}
                    className="rounded px-2 py-0.5 text-xs text-blue-600 hover:bg-blue-50"
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="rounded px-2 py-0.5 text-xs text-red-600 hover:bg-red-50"
                  >
                    删除
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface MemberStructurePanelProps {
  departments: OrgDepartment[];
  positions: OrgPosition[];
  canManage: boolean;
  onAddDepartment: () => void;
  onEditDepartment: (id: string) => void;
  onDeleteDepartment: (id: string) => void;
  onAddPosition: () => void;
  onEditPosition: (id: string) => void;
  onDeletePosition: (id: string) => void;
}

export function MemberStructurePanel({
  departments,
  positions,
  canManage,
  onAddDepartment,
  onEditDepartment,
  onDeleteDepartment,
  onAddPosition,
  onEditPosition,
  onDeletePosition,
}: MemberStructurePanelProps) {
  return (
    <div className="dash-card overflow-hidden">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">部门与职务</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          维护组织字典，成员分配与 Excel 导入时从此选择
        </p>
      </div>
      <div className="grid gap-4 p-5 lg:grid-cols-2">
        <StructureList
          title="部门"
          canManage={canManage}
          onAdd={onAddDepartment}
          onEdit={onEditDepartment}
          onDelete={onDeleteDepartment}
          items={departments.map((d) => ({
            id: d.id,
            name: d.name,
            description: d.description,
            memberCount: d.memberCount,
            extra:
              d._count?.positions !== undefined
                ? `${d._count.positions} 个职务`
                : undefined,
          }))}
        />
        <StructureList
          title="职务"
          canManage={canManage}
          onAdd={onAddPosition}
          onEdit={onEditPosition}
          onDelete={onDeletePosition}
          items={positions.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            memberCount: p.memberCount,
            extra: p.department?.name ? `所属：${p.department.name}` : "组织级",
          }))}
        />
      </div>
    </div>
  );
}
