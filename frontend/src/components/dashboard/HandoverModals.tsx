"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { api, HandoverPositionSlot, HandoverPreview } from "@/lib/api";
import { formatMemberRole } from "@/lib/memberRoles";

type SuccessionChoice = "" | "__vacate__" | string;

interface HandoverExecuteModalProps {
  open: boolean;
  orgId: string;
  onClose: () => void;
  onSuccess: () => void;
}

function deptKey(department?: string) {
  return department?.trim() || "未分部门";
}

function compareByDeptPosition<
  T extends { department?: string; position?: string; name: string },
>(a: T, b: T) {
  const deptA = deptKey(a.department);
  const deptB = deptKey(b.department);
  if (deptA !== deptB) return deptA.localeCompare(deptB, "zh-CN");
  const posA = a.position ?? "";
  const posB = b.position ?? "";
  if (posA !== posB) return posA.localeCompare(posB, "zh-CN");
  return a.name.localeCompare(b.name, "zh-CN");
}

function groupSlotsByDepartment(slots: HandoverPositionSlot[]) {
  const groups = new Map<string, HandoverPositionSlot[]>();
  for (const slot of slots) {
    const key = slot.department?.trim() || "未分部门";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(slot);
  }
  return Array.from(groups.entries());
}

function groupMembersByDepartment<
  T extends { department?: string; position?: string; name: string },
>(members: T[]) {
  const sorted = [...members].sort(compareByDeptPosition);
  const groups: Array<{ department: string; members: T[] }> = [];
  for (const member of sorted) {
    const key = deptKey(member.department);
    const last = groups[groups.length - 1];
    if (last?.department === key) {
      last.members.push(member);
    } else {
      groups.push({ department: key, members: [member] });
    }
  }
  return groups;
}

type ActiveMember = {
  memberId: string;
  name: string;
  role: string;
  position?: string;
  department?: string;
};

export function HandoverExecuteModal({
  open,
  orgId,
  onClose,
  onSuccess,
}: HandoverExecuteModalProps) {
  const [preview, setPreview] = useState<HandoverPreview | null>(null);
  const [fromTerm, setFromTerm] = useState("");
  const [toTerm, setToTerm] = useState("");
  const [summary, setSummary] = useState("");
  const [archiveFiles, setArchiveFiles] = useState(true);
  const [successors, setSuccessors] = useState<Record<string, SuccessionChoice>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !orgId) return;
    setError("");
    setLoading(true);
    api
      .getHandoverPreview(orgId)
      .then((p) => {
        setPreview(p);
        setFromTerm(p.currentTerm ?? "第1届");
        setToTerm("");
        setSuccessors({});
      })
      .catch(() => setPreview(null))
      .finally(() => setLoading(false));
  }, [open, orgId]);

  const groupedSlots = useMemo(
    () => groupSlotsByDepartment(preview?.positionSlots ?? []),
    [preview?.positionSlots],
  );

  const groupedMembers = useMemo(
    () => groupMembersByDepartment(preview?.activeMembers ?? []),
    [preview?.activeMembers],
  );

  const assignedIncoming = useMemo(() => {
    const used = new Set<string>();
    if (!preview) return used;
    for (const slot of preview.positionSlots) {
      const choice = successors[slot.slotKey];
      if (!choice || choice === "__vacate__") continue;
      const outgoingId = slot.outgoing?.memberId;
      if (choice !== outgoingId) {
        used.add(choice);
      }
    }
    return used;
  }, [successors, preview]);

  function effectiveSuccessor(
    slot: HandoverPositionSlot,
    choice: SuccessionChoice,
  ): string {
    if (choice === "__vacate__") return "";
    return choice || slot.outgoing?.memberId || "";
  }

  function buildExcludeIds(
    slot: HandoverPositionSlot,
    currentChoice: SuccessionChoice,
  ) {
    const excludeIds = new Set(assignedIncoming);
    const mine = effectiveSuccessor(slot, currentChoice);
    if (mine) excludeIds.delete(mine);
    return excludeIds;
  }

  if (!open) return null;

  function setSuccessor(slotKey: string, value: SuccessionChoice) {
    setSuccessors((prev) => ({ ...prev, [slotKey]: value }));
  }

  function memberOptionLabel(member: ActiveMember) {
    const extra = member.position ?? formatMemberRole(member.role);
    return extra ? `${member.name}（${extra}）` : member.name;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!toTerm.trim()) {
      setError("请填写新一届名称");
      return;
    }

    const slots = preview?.positionSlots ?? [];
    const successions: Array<{
      outgoingMemberId: string;
      incomingMemberId?: string;
      vacate?: boolean;
    }> = [];

    for (const slot of slots) {
      const outgoingId = slot.outgoing?.memberId;
      if (!outgoingId) continue;

      const choice = successors[slot.slotKey] ?? "";
      if (choice === "__vacate__") {
        successions.push({ outgoingMemberId: outgoingId, vacate: true });
        continue;
      }

      const incomingId = effectiveSuccessor(slot, choice);
      if (incomingId && incomingId !== outgoingId) {
        successions.push({
          outgoingMemberId: outgoingId,
          incomingMemberId: incomingId,
        });
      }
    }

    const duplicate = successions
      .map((s) => s.incomingMemberId)
      .filter(Boolean)
      .some((id, i, arr) => arr.indexOf(id) !== i);
    if (duplicate) {
      setError("同一人不能接任多个职务，请调整接任人选");
      return;
    }

    if (
      !confirm(
        `确认执行一键换届：${fromTerm} → ${toTerm}？将按职务完成人员交接并归档资料。`,
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");
    try {
      await api.executeHandover({
        organizationId: orgId,
        fromTerm: fromTerm.trim(),
        toTerm: toTerm.trim(),
        summary: summary.trim() || undefined,
        successions,
        archiveFiles,
      });
      onSuccess();
      onClose();
    } catch (err) {
      const apiErr = err as { message?: string };
      setError(apiErr.message ?? "换届失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">一键换届</h2>
        <p className="mt-1 text-sm text-slate-500">
          按部门与职务列出现任干部，从成员列表选择接任人选
        </p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </div>
        )}

        {loading ? (
          <p className="mt-6 text-slate-500">加载组织数据...</p>
        ) : !preview ? (
          <p className="mt-6 text-red-500">无法加载预览数据</p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-medium">离任届别</span>
                <input
                  value={fromTerm}
                  onChange={(e) => setFromTerm(e.target.value)}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  placeholder="如：第18届"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium">新一届 *</span>
                <input
                  value={toTerm}
                  onChange={(e) => setToTerm(e.target.value)}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  placeholder="如：第19届"
                />
              </label>
            </div>

            <label className="block text-sm">
              <span className="font-medium">交接说明</span>
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={2}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="换届工作总结（可选）"
              />
            </label>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={archiveFiles}
                onChange={(e) => setArchiveFiles(e.target.checked)}
              />
              归档当前届资料至历史档案（标记届别 {fromTerm || "…"}）
            </label>

            <div>
              <p className="text-sm font-medium text-slate-700">职务交接</p>
              <p className="mt-0.5 text-xs text-slate-500">
                接任人选默认选中现任，打开下拉后可直接上下键切换；选回原任即为留任
              </p>

              {groupedSlots.length === 0 ? (
                <p className="mt-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-400">
                  暂无部门职务或干部记录，请先在「成员管理」中维护部门职务与人员
                </p>
              ) : (
                <div className="mt-3 space-y-4">
                  {groupedSlots.map(([department, slots]) => (
                    <div
                      key={department}
                      className="rounded-lg border border-slate-200"
                    >
                      <div className="bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">
                        {department}
                      </div>
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                            <th className="px-3 py-2 font-medium">职务</th>
                            <th className="px-3 py-2 font-medium">现任</th>
                            <th className="px-3 py-2 font-medium">接任人选</th>
                          </tr>
                        </thead>
                        <tbody>
                          {slots.map((slot) => {
                            const outgoingId = slot.outgoing?.memberId;
                            const choice = successors[slot.slotKey] ?? "";
                            const isVacate = choice === "__vacate__";
                            const selectedMemberId = effectiveSuccessor(slot, choice);
                            const excludeIds = buildExcludeIds(slot, choice);

                            return (
                              <tr
                                key={slot.slotKey}
                                className="border-b border-slate-50 last:border-0"
                              >
                                <td className="px-3 py-2 align-middle">{slot.position}</td>
                                <td className="px-3 py-2 align-middle">
                                  {slot.outgoing ? (
                                    <span>
                                      {slot.outgoing.name}
                                      <span className="ml-1 text-xs text-slate-400">
                                        {formatMemberRole(slot.outgoing.role)}
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">空缺</span>
                                  )}
                                </td>
                                <td className="px-3 py-2 align-middle">
                                  {outgoingId ? (
                                    <div className="space-y-1.5">
                                      {!isVacate ? (
                                        <select
                                          value={selectedMemberId}
                                          onChange={(e) =>
                                            setSuccessor(slot.slotKey, e.target.value)
                                          }
                                          className="w-full min-w-[180px] rounded-lg border border-slate-300 px-2 py-1.5"
                                        >
                                          {groupedMembers.map(({ department, members }) => {
                                            const available = members.filter(
                                              (m) => !excludeIds.has(m.memberId),
                                            );
                                            if (available.length === 0) return null;
                                            return (
                                              <optgroup key={department} label={department}>
                                                {available.map((m) => (
                                                  <option key={m.memberId} value={m.memberId}>
                                                    {memberOptionLabel(m)}
                                                  </option>
                                                ))}
                                              </optgroup>
                                            );
                                          })}
                                        </select>
                                      ) : (
                                        <p className="text-sm text-slate-500">
                                          {slot.outgoing!.name}
                                          <span className="ml-1 text-xs text-amber-700">
                                            （离任不留任）
                                          </span>
                                        </p>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSuccessor(
                                            slot.slotKey,
                                            isVacate ? "" : "__vacate__",
                                          )
                                        }
                                        className="text-xs text-slate-500 underline hover:text-slate-700"
                                      >
                                        {isVacate ? "取消离任，恢复留任" : "标记为离任不留任"}
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-xs text-slate-400">
                                      暂无现任，换届后手动任命
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              将快照保留：{preview.snapshot.memberCount} 名成员、
              {preview.snapshot.activityCount} 个活动、
              {preview.snapshot.newsCount} 篇新闻、
              {preview.snapshot.fileCount} 份文件
            </div>

            <div className="flex justify-end gap-3">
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
                {saving ? "执行中..." : "确认一键换届"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface HandoverDetailModalProps {
  handoverId: string | null;
  onClose: () => void;
}

export function HandoverDetailModal({ handoverId, onClose }: HandoverDetailModalProps) {
  const [handover, setHandover] = useState<Awaited<ReturnType<typeof api.getHandover>> | null>(
    null,
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!handoverId) return;
    setLoading(true);
    api
      .getHandover(handoverId)
      .then(setHandover)
      .catch(() => setHandover(null))
      .finally(() => setLoading(false));
  }, [handoverId]);

  if (!handoverId) return null;

  const snap = handover?.dataSnapshot;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <h2 className="text-lg font-semibold">换届历史详情</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            ✕
          </button>
        </div>

        {loading ? (
          <p className="mt-6 text-slate-500">加载中...</p>
        ) : !handover ? (
          <p className="mt-6 text-red-500">加载失败</p>
        ) : (
          <div className="mt-4 space-y-4">
            <p className="text-xl font-bold">
              {handover.fromTerm} → {handover.toTerm}
            </p>
            {handover.summary && <p className="text-sm text-slate-600">{handover.summary}</p>}

            {snap && (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { label: "成员", value: snap.memberCount },
                    { label: "活动", value: snap.activityCount },
                    { label: "新闻", value: snap.newsCount },
                    { label: "文件", value: snap.fileCount },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg bg-slate-50 p-3 text-center">
                      <p className="font-bold text-blue-600">{item.value}</p>
                      <p className="text-xs text-slate-500">{item.label}</p>
                    </div>
                  ))}
                </div>

                {snap.cadres && snap.cadres.length > 0 && (
                  <div>
                    <p className="text-sm font-medium">干部 roster 快照</p>
                    <ul className="mt-2 space-y-1 rounded-lg border border-slate-200 p-3">
                      {snap.cadres.map((c) => (
                        <li key={c.memberId} className="flex justify-between text-sm">
                          <span>{c.name}</span>
                          <span className="text-slate-500">
                            {c.department ? `${c.department} · ` : ""}
                            {c.position ?? formatMemberRole(c.role)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {snap.members && snap.members.length > 0 && (
                  <div>
                    <p className="text-sm font-medium">
                      成员名册（{snap.members.length} 人）
                    </p>
                    <div className="mt-2 max-h-64 overflow-y-auto rounded-lg border border-slate-200">
                      <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-slate-50 text-left text-slate-500">
                          <tr>
                            <th className="px-3 py-2">姓名</th>
                            <th className="px-3 py-2">部门</th>
                            <th className="px-3 py-2">职务</th>
                            <th className="px-3 py-2">角色</th>
                          </tr>
                        </thead>
                        <tbody>
                          {snap.members.map((m) => (
                            <tr key={m.memberId} className="border-t border-slate-100">
                              <td className="px-3 py-2">{m.name}</td>
                              <td className="px-3 py-2 text-slate-600">
                                {m.department?.trim() || "—"}
                              </td>
                              <td className="px-3 py-2 text-slate-600">{m.position ?? "—"}</td>
                              <td className="px-3 py-2 text-slate-600">
                                {formatMemberRole(m.role)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {snap.actions && (
                  <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
                    {snap.actions.filesArchived && (
                      <p>· 已归档 {snap.archivedFileCount ?? 0} 份资料至 {snap.fromTerm}</p>
                    )}
                    {(snap.actions.successions?.length ?? 0) > 0 && (
                      <p>· 已完成 {snap.actions.successions!.length} 项职务交接</p>
                    )}
                    {snap.actions.retiredMemberIds.length > 0 && (
                      <p>· {snap.actions.retiredMemberIds.length} 名干部已标记离任</p>
                    )}
                    {(snap.actions.promotions?.length ?? 0) > 0 && (
                      <p>· 已任命 {snap.actions.promotions!.length} 名接任干部</p>
                    )}
                  </div>
                )}

                <p className="text-xs text-slate-400">
                  快照时间：{snap.snapshotAt ? new Date(snap.snapshotAt).toLocaleString("zh-CN") : "-"}
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
