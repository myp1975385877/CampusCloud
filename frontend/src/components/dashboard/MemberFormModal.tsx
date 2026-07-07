"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { OrgMember, RolePermissionsResponse } from "@/lib/api";
import { resolveUserAvatarUrl } from "@/lib/org-site";
import {
  RichTextEditor,
} from "@/components/dashboard/RichTextEditor";
import {
  ImportMemberRow,
  downloadMemberTemplate,
  readExcelFile,
} from "@/lib/memberExcel";

export type MemberFormData = {
  email: string;
  name: string;
  studentId: string;
  phone: string;
  idCard: string;
  faculty: string;
  grade: string;
  department: string;
  position: string;
  bio: string;
  role: string;
  status: string;
};

const emptyForm: MemberFormData = {
  email: "",
  name: "",
  studentId: "",
  phone: "",
  idCard: "",
  faculty: "",
  grade: "",
  department: "",
  position: "",
  bio: "",
  role: "MEMBER",
  status: "ACTIVE",
};

const roleOptions = [
  { value: "MEMBER", label: "普通成员" },
  { value: "ORG_ADMIN", label: "社团管理员" },
  { value: "ADVISOR", label: "指导老师" },
];

const statusOptions = [
  { value: "ACTIVE", label: "活跃" },
  { value: "INACTIVE", label: "已退出" },
  { value: "GRADUATED", label: "已毕业" },
];

interface MemberFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  member?: OrgMember | null;
  permissions?: RolePermissionsResponse | null;
  canAssignRole?: boolean;
  departmentSuggestions?: string[];
  positionSuggestions?: string[];
  onClose: () => void;
  onSubmit: (
    data: MemberFormData,
    extras?: { avatarFile?: File | null; removeAvatar?: boolean },
  ) => Promise<void>;
}

export function MemberFormModal({
  open,
  mode,
  member,
  permissions,
  canAssignRole = true,
  departmentSuggestions = [],
  positionSuggestions = [],
  onClose,
  onSubmit,
}: MemberFormModalProps) {
  const [form, setForm] = useState<MemberFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    setAvatarFile(null);
    setRemoveAvatar(false);
    if (mode === "edit" && member) {
      setForm({
        email: member.user.email,
        name: member.user.name,
        studentId: member.user.studentId ?? "",
        phone: member.user.phone ?? "",
        idCard: member.user.idCard ?? "",
        faculty: member.user.faculty ?? "",
        grade: member.user.grade ?? "",
        department: member.department ?? "",
        position: member.position ?? "",
        bio: member.bio ?? "",
        role: member.role,
        status: member.status,
      });
      setAvatarPreview(resolveUserAvatarUrl(member.user.avatar));
    } else {
      setForm(emptyForm);
      setAvatarPreview(null);
    }
  }, [open, mode, member]);

  if (!open) return null;

  const bioEditorKey = open ? (member?.id ?? "create") : "closed";

  const roleOptionsFromApi = permissions?.roles ?? roleOptions.map((o) => ({
    role: o.value,
    label: o.label,
    description: "",
    permissions: [] as string[],
  }));

  const selectedRoleInfo = roleOptionsFromApi.find((r) => r.role === form.role);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onSubmit(form, {
        avatarFile: avatarFile ?? undefined,
        removeAvatar,
      });
      onClose();
    } catch (err) {
      const apiErr = err as { message?: string | string[] };
      const msg = apiErr.message;
      setError(Array.isArray(msg) ? msg.join(", ") : msg ?? "操作失败");
    } finally {
      setSaving(false);
    }
  }

  function handleAvatarSelect(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("请选择图片文件");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("图片大小不能超过 2MB");
      return;
    }
    setError("");
    setAvatarFile(file);
    setRemoveAvatar(false);
    setAvatarPreview(URL.createObjectURL(file));
  }

  function handleRemoveAvatar() {
    setAvatarFile(null);
    setRemoveAvatar(true);
    setAvatarPreview(null);
    if (avatarInputRef.current) avatarInputRef.current.value = "";
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-semibold">
          {mode === "create" ? "添加成员" : "编辑成员"}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "create"
            ? "若邮箱未注册，将自动创建账号（默认密码 123456）"
            : "修改成员的组织内信息"}
        </p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-slate-100 ring-2 ring-slate-200">
              {avatarPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarPreview}
                  alt="个人照片"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-2xl text-slate-400">
                  {form.name?.[0]?.toUpperCase() || "?"}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-700">个人照片</p>
              <p className="mt-0.5 text-xs text-slate-500">JPG/PNG，不超过 2MB</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  {avatarPreview ? "更换照片" : "上传照片"}
                </button>
                {(avatarPreview || member?.user.avatar) && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                  >
                    移除
                  </button>
                )}
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleAvatarSelect(e.target.files?.[0] ?? null)}
              />
            </div>
          </div>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">邮箱 *</span>
            <input
              type="email"
              required
              disabled={mode === "edit"}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-50"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">姓名 *</span>
            <input
              type="text"
              required
              disabled={mode === "edit"}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-50"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">学号</span>
              <input
                type="text"
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="如：2024001001"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">联系方式</span>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="手机号"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">身份证号</span>
            <input
              type="text"
              value={form.idCard}
              onChange={(e) => setForm({ ...form, idCard: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              placeholder="18 位身份证号码"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">院系</span>
              <input
                type="text"
                value={form.faculty}
                onChange={(e) => setForm({ ...form, faculty: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="如：计算机学院"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">年级</span>
              <input
                type="text"
                value={form.grade}
                onChange={(e) => setForm({ ...form, grade: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="如：2024级"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">部门</span>
              {departmentSuggestions.length > 0 ? (
                <select
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="">请选择部门</option>
                  {departmentSuggestions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  placeholder="如：宣传部"
                />
              )}
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">职务</span>
              {positionSuggestions.length > 0 ? (
                <select
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="">请选择职务</option>
                  {positionSuggestions.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  placeholder="如：部长"
                />
              )}
            </label>
          </div>

          <div className="block text-sm">
            <span className="font-medium text-slate-700">成员简介</span>
            <p className="mt-0.5 text-xs text-slate-500">
              支持加粗、列表、对齐等格式，将展示在组织官网团队风采页
            </p>
            <div className="mt-1">
              <RichTextEditor
                editorKey={bioEditorKey}
                value={form.bio}
                onChange={(bio) => setForm({ ...form, bio })}
                placeholder="在此输入成员简介，可使用与 Word 类似的排版格式…"
                editorClassName="min-h-[140px]"
              />
            </div>
          </div>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">组织角色</span>
            {canAssignRole ? (
              <>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  {roleOptionsFromApi.map((o) => (
                    <option key={o.role} value={o.role}>
                      {o.label}
                    </option>
                  ))}
                </select>
                {selectedRoleInfo && selectedRoleInfo.description && (
                  <p className="mt-1.5 text-xs text-slate-500">{selectedRoleInfo.description}</p>
                )}
              </>
            ) : (
              <p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-600">
                {roleOptionsFromApi.find((o) => o.role === form.role)?.label ?? form.role}
                <span className="ml-2 text-xs text-slate-400">（无分配角色权限）</span>
              </p>
            )}
          </label>

          {mode === "edit" && (
            <label className="block text-sm">
              <span className="font-medium text-slate-700">状态</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {statusOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          )}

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

interface ImportModalProps {
  open: boolean;
  departmentOptions?: string[];
  positionOptions?: string[];
  onClose: () => void;
  onImport: (
    rows: ImportMemberRow[],
  ) => Promise<{
    created: number;
    skipped: number;
    errors: string[];
    departmentsSynced?: number;
    positionsSynced?: number;
  }>;
}

export function ImportMembersModal({
  open,
  departmentOptions = [],
  positionOptions = [],
  onClose,
  onImport,
}: ImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportMemberRow[]>([]);
  const [parseError, setParseError] = useState("");
  const [importing, setImporting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [result, setResult] = useState<{
    created: number;
    skipped: number;
    errors: string[];
    departmentsSynced?: number;
    positionsSynced?: number;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setFile(null);
      setPreview([]);
      setParseError("");
      setResult(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [open]);

  if (!open) return null;

  async function handleFileSelect(selected: File | null) {
    setFile(selected);
    setPreview([]);
    setParseError("");
    setResult(null);

    if (!selected) return;

    const ext = selected.name.split(".").pop()?.toLowerCase();
    if (!ext || !["xlsx", "xls"].includes(ext)) {
      setParseError("请上传 .xlsx 或 .xls 格式的 Excel 文件");
      return;
    }

    setParsing(true);
    try {
      const rows = await readExcelFile(selected);
      if (rows.length === 0) {
        setParseError("未解析到有效数据，请检查表格内容");
        return;
      }
      setPreview(rows);
    } catch {
      setParseError("文件解析失败，请确认 Excel 格式正确");
    } finally {
      setParsing(false);
    }
  }

  async function handleImport() {
    if (preview.length === 0) return;
    setImporting(true);
    try {
      const res = await onImport(preview);
      setResult(res);
    } finally {
      setImporting(false);
    }
  }

  async function handleDownloadTemplate() {
    setDownloading(true);
    try {
      await downloadMemberTemplate({
        departments: departmentOptions,
        positions: positionOptions,
      });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">批量导入成员</h2>
        <p className="mt-1 text-sm text-slate-500">
          上传 Excel（.xlsx），表头：邮箱、姓名、部门、职务。下载模板时「部门」「职务」列已关联系统字典，可直接下拉选择。
          {departmentOptions.length === 0 && positionOptions.length === 0 && (
            <span className="mt-1 block text-amber-600">
              当前组织尚未维护部门/职务，请先在下方「部门与职务」中添加后再下载模板。
            </span>
          )}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleDownloadTemplate()}
            disabled={downloading}
            className="text-sm text-blue-600 hover:underline disabled:opacity-50"
          >
            {downloading ? "生成模板中…" : "下载导入模板（含部门/职务下拉）"}
          </button>
          {(departmentOptions.length > 0 || positionOptions.length > 0) && (
            <span className="text-xs text-slate-400">
              已关联 {departmentOptions.length} 个部门、{positionOptions.length} 个职务
            </span>
          )}
        </div>

        <div
          className={`mt-4 rounded-xl border-2 border-dashed p-8 text-center transition ${
            file ? "border-blue-200 bg-blue-50/50" : "border-slate-200 hover:border-blue-300"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
          />
          {file ? (
            <div>
              <p className="font-medium text-slate-700">{file.name}</p>
              <p className="mt-1 text-sm text-slate-500">
                {parsing
                  ? "解析中..."
                  : preview.length > 0
                    ? `已解析 ${preview.length} 条记录`
                    : "等待解析"}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 text-sm text-blue-600 hover:underline"
              >
                重新选择文件
              </button>
            </div>
          ) : (
            <div>
              <p className="text-slate-600">点击或拖拽上传 Excel 文件</p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                选择文件
              </button>
            </div>
          )}
        </div>

        {parseError && (
          <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {parseError}
          </div>
        )}

        {preview.length > 0 && !result && (
          <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
            <div className="bg-slate-50 px-3 py-2 text-xs text-slate-500">
              预览前 5 条
            </div>
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-slate-500">
                <tr>
                  <th className="px-3 py-2">邮箱</th>
                  <th className="px-3 py-2">姓名</th>
                  <th className="px-3 py-2">学号</th>
                  <th className="px-3 py-2">院系</th>
                  <th className="px-3 py-2">年级</th>
                  <th className="px-3 py-2">部门</th>
                  <th className="px-3 py-2">职务</th>
                </tr>
              </thead>
              <tbody>
                {preview.slice(0, 5).map((row, i) => (
                  <tr key={`${row.email}-${i}`} className="border-t border-slate-100">
                    <td className="px-3 py-2">{row.email}</td>
                    <td className="px-3 py-2">{row.name}</td>
                    <td className="px-3 py-2">{row.studentId ?? "-"}</td>
                    <td className="px-3 py-2">{row.faculty ?? "-"}</td>
                    <td className="px-3 py-2">{row.grade ?? "-"}</td>
                    <td className="px-3 py-2">{row.department ?? "-"}</td>
                    <td className="px-3 py-2">{row.position ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.length > 5 && (
              <p className="border-t border-slate-100 px-3 py-2 text-xs text-slate-400">
                还有 {preview.length - 5} 条未显示...
              </p>
            )}
          </div>
        )}

        {result && (
          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
            <p className="text-green-700">成功导入 {result.created} 人</p>
            {result.skipped > 0 && (
              <p className="text-yellow-700">跳过 {result.skipped} 人（已存在）</p>
            )}
            {(result.departmentsSynced ?? 0) > 0 && (
              <p className="text-blue-700">
                新增 {result.departmentsSynced} 个部门至字典
              </p>
            )}
            {(result.positionsSynced ?? 0) > 0 && (
              <p className="text-blue-700">
                新增 {result.positionsSynced} 个职务至字典
              </p>
            )}
            {result.errors.length > 0 && (
              <ul className="mt-1 max-h-32 overflow-y-auto text-red-600">
                {result.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
          >
            {result ? "关闭" : "取消"}
          </button>
          {!result && (
            <button
              type="button"
              disabled={importing || parsing || preview.length === 0}
              onClick={handleImport}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {importing ? "导入中..." : `导入 ${preview.length} 人`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
