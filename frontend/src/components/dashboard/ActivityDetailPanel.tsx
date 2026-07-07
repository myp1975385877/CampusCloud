"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  api,
  ActivityDetail,
  ActivityRegistration,
  ActivityStats,
  ActivityQrData,
} from "@/lib/api";
import { useDashboard } from "@/components/dashboard/DashboardShell";
import { formatDate } from "@/components/dashboard/utils";
import {
  activityStatusLabel,
  activityStatusStyle,
} from "@/components/dashboard/ActivityFormModal";
import {
  formatRegistrationStatus,
  registrationStatusStyle,
  canRegisterActivity,
  canCheckInActivity,
} from "@/lib/activityLabels";

const MANAGE_ROLES = new Set(["PLATFORM_ADMIN", "SCHOOL_ADMIN", "ORG_ADMIN", "ADVISOR"]);

type Tab = "stats" | "registrations" | "qrcode" | "leave" | "checkin";

export function ActivityDetailPanel({ activityId }: { activityId: string }) {
  const { profile } = useDashboard();
  const canManage =
    !!profile &&
    (MANAGE_ROLES.has(profile.role) ||
      profile.orgMemberships?.some((m) => m.role === "ORG_ADMIN" || m.role === "ADVISOR"));

  const [activity, setActivity] = useState<ActivityDetail | null>(null);
  const [stats, setStats] = useState<ActivityStats | null>(null);
  const [registrations, setRegistrations] = useState<ActivityRegistration[]>([]);
  const [myReg, setMyReg] = useState<ActivityRegistration | null>(null);
  const [qrData, setQrData] = useState<ActivityQrData | null>(null);
  const [qrImage, setQrImage] = useState("");
  const [tab, setTab] = useState<Tab>("stats");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [leaveReason, setLeaveReason] = useState("");
  const [scanToken, setScanToken] = useState("");
  const [message, setMessage] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [act, st, regs, mine] = await Promise.all([
        api.getActivity(activityId),
        api.getActivityStats(activityId),
        api.getActivityRegistrations(activityId),
        api.getMyActivityRegistration(activityId).catch(() => null),
      ]);
      setActivity(act);
      setStats(st);
      setRegistrations(regs);
      setMyReg(mine);

      if (canManage) {
        try {
          const qr = await api.getActivityQrCode(activityId);
          setQrData(qr);
          const dataUrl = await QRCode.toDataURL(qr.payload, { width: 220, margin: 2 });
          setQrImage(dataUrl);
        } catch {
          setQrData(null);
          setQrImage("");
        }
      }
    } catch {
      setActivity(null);
    } finally {
      setLoading(false);
    }
  }, [activityId, canManage]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleRegister() {
    setActionLoading(true);
    setMessage("");
    try {
      const reg = await api.registerActivity(activityId);
      setMyReg(reg);
      setMessage("报名成功！");
      await loadAll();
    } catch (err) {
      const apiErr = err as { message?: string };
      setMessage(apiErr.message ?? "报名失败");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCheckIn() {
    setActionLoading(true);
    setMessage("");
    try {
      await api.checkInActivity(activityId);
      setMessage("签到成功！");
      await loadAll();
    } catch (err) {
      const apiErr = err as { message?: string };
      setMessage(apiErr.message ?? "签到失败");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleScanCheckIn() {
    if (!scanToken.trim()) return;
    setActionLoading(true);
    setMessage("");
    try {
      await api.checkInActivityByQr(scanToken.trim());
      setMessage("扫码签到成功！");
      setScanToken("");
      await loadAll();
    } catch (err) {
      const apiErr = err as { message?: string };
      setMessage(apiErr.message ?? "扫码签到失败");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleLeaveRequest() {
    if (!myReg || !leaveReason.trim()) return;
    setActionLoading(true);
    setMessage("");
    try {
      const reg = await api.requestActivityLeave(myReg.id, leaveReason.trim());
      setMyReg(reg);
      setLeaveReason("");
      setMessage("请假申请已提交，等待审批");
      await loadAll();
    } catch (err) {
      const apiErr = err as { message?: string };
      setMessage(apiErr.message ?? "提交失败");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancelReg() {
    if (!myReg || !confirm("确定取消报名吗？")) return;
    setActionLoading(true);
    try {
      await api.cancelActivityRegistration(myReg.id);
      setMyReg(null);
      setMessage("已取消报名");
      await loadAll();
    } catch (err) {
      const apiErr = err as { message?: string };
      setMessage(apiErr.message ?? "取消失败");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleApproveLeave(id: string) {
    await api.approveActivityLeave(id);
    await loadAll();
  }

  async function handleRejectLeave(id: string) {
    await api.rejectActivityLeave(id);
    await loadAll();
  }

  const leavePending = registrations.filter((r) => r.status === "LEAVE_REQUESTED");

  const tabs: { key: Tab; label: string; badge?: number }[] = [
    { key: "stats", label: "数据统计" },
    { key: "registrations", label: "报名名单", badge: stats?.approved },
    ...(canManage
      ? [
          { key: "qrcode" as Tab, label: "签到二维码" },
          { key: "leave" as Tab, label: "请假审批", badge: leavePending.length || undefined },
        ]
      : [{ key: "checkin" as Tab, label: "扫码签到" }]),
  ];

  if (loading) {
    return <p className="mt-8 text-slate-500">加载中...</p>;
  }

  if (!activity) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
        活动不存在或无权访问
        <Link href="/dashboard/activities" className="ml-2 text-blue-600 hover:underline">
          返回列表
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/dashboard/activities"
            className="text-sm text-slate-500 hover:text-blue-600"
          >
            ← 返回活动列表
          </Link>
          <h1 className="mt-2 text-2xl font-bold">{activity.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activityStatusStyle[activity.status] ?? "bg-slate-100"
              }`}
            >
              {activityStatusLabel[activity.status] ?? activity.status}
            </span>
            {activity.location && (
              <span className="text-sm text-slate-500">📍 {activity.location}</span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {formatDate(activity.startTime)} — {formatDate(activity.endTime)}
          </p>
        </div>
        {stats && (
          <div className="flex gap-3 text-center text-sm">
            <div className="rounded-lg bg-blue-50 px-4 py-2">
              <p className="font-bold text-blue-600">{stats.approved}</p>
              <p className="text-xs text-slate-500">报名</p>
            </div>
            <div className="rounded-lg bg-green-50 px-4 py-2">
              <p className="font-bold text-green-600">{stats.checkIns}</p>
              <p className="text-xs text-slate-500">签到</p>
            </div>
            <div className="rounded-lg bg-purple-50 px-4 py-2">
              <p className="font-bold text-purple-600">{stats.attendanceRate}%</p>
              <p className="text-xs text-slate-500">出勤率</p>
            </div>
          </div>
        )}
      </div>

      {message && (
        <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">{message}</div>
      )}

      {/* 成员操作区 */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-800">我的参与</h2>
        {!myReg ? (
          <div className="mt-3">
            {canRegisterActivity(activity.status) ? (
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleRegister}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {actionLoading ? "处理中..." : "立即报名"}
              </button>
            ) : (
              <p className="text-sm text-slate-500">活动当前未开放报名</p>
            )}
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <p className="text-sm">
              报名状态：
              <span
                className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                  registrationStatusStyle[myReg.status] ?? "bg-slate-100"
                }`}
              >
                {formatRegistrationStatus(myReg.status)}
              </span>
            </p>
            {myReg.status === "APPROVED" && canCheckInActivity(activity.status) && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleCheckIn}
                className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60"
              >
                一键签到
              </button>
            )}
            {myReg.status === "APPROVED" && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="block text-sm">
                  <span className="text-slate-600">请假原因</span>
                  <input
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="无法参加活动请说明原因"
                    className="mt-1 w-full min-w-[240px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <button
                  type="button"
                  disabled={actionLoading || !leaveReason.trim()}
                  onClick={handleLeaveRequest}
                  className="rounded-lg border border-orange-300 px-4 py-2 text-sm text-orange-700 hover:bg-orange-50 disabled:opacity-60"
                >
                  申请请假
                </button>
              </div>
            )}
            {["APPROVED", "PENDING"].includes(myReg.status) && (
              <button
                type="button"
                onClick={handleCancelReg}
                className="text-sm text-red-600 hover:underline"
              >
                取消报名
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === t.key
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {t.label}
            {t.badge != null && t.badge > 0 && (
              <span className="ml-1.5 rounded-full bg-white/30 px-1.5 text-xs">{t.badge}</span>
            )}
          </button>
        ))}
      </div>

      {tab === "stats" && stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "总报名", value: stats.totalRegistrations, color: "text-blue-600" },
            { label: "已通过", value: stats.approved, color: "text-green-600" },
            { label: "已签到", value: stats.checkIns, color: "text-emerald-600" },
            { label: "出勤率", value: `${stats.attendanceRate}%`, color: "text-purple-600" },
            { label: "待审核", value: stats.pending, color: "text-amber-600" },
            { label: "请假待批", value: stats.leaveRequested, color: "text-orange-600" },
            { label: "请假通过", value: stats.leaveApproved, color: "text-slate-600" },
            {
              label: "报名满额率",
              value: stats.fillRate != null ? `${stats.fillRate}%` : "不限",
              color: "text-indigo-600",
            },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className={`mt-1 text-2xl font-bold ${item.color}`}>{item.value}</p>
            </div>
          ))}
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:col-span-2 lg:col-span-4">
            <p className="text-sm font-medium text-slate-700">最近报名</p>
            <ul className="mt-2 space-y-1">
              {stats.recentRegistrations.length === 0 ? (
                <li className="text-sm text-slate-400">暂无报名</li>
              ) : (
                stats.recentRegistrations.map((r) => (
                  <li key={r.id} className="flex justify-between text-sm text-slate-600">
                    <span>{r.userName}</span>
                    <span>{formatRegistrationStatus(r.status)}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}

      {tab === "registrations" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-4 py-3">姓名</th>
                <th className="px-4 py-3">邮箱</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-4 py-3">报名时间</th>
                {canManage && <th className="px-4 py-3">操作</th>}
              </tr>
            </thead>
            <tbody>
              {registrations.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium">{r.user.name}</td>
                  <td className="px-4 py-3 text-slate-600">{r.user.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        registrationStatusStyle[r.status] ?? "bg-slate-100"
                      }`}
                    >
                      {formatRegistrationStatus(r.status)}
                    </span>
                    {r.leaveReason && (
                      <p className="mt-1 text-xs text-slate-400">原因：{r.leaveReason}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(r.createdAt)}</td>
                  {canManage && (
                    <td className="px-4 py-3">
                      {r.status === "PENDING" && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .updateActivityRegistration(r.id, "APPROVED")
                                .then(loadAll)
                            }
                            className="text-green-600 hover:underline"
                          >
                            通过
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .updateActivityRegistration(r.id, "REJECTED")
                                .then(loadAll)
                            }
                            className="text-red-600 hover:underline"
                          >
                            拒绝
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {registrations.length === 0 && (
                <tr>
                  <td colSpan={canManage ? 5 : 4} className="px-4 py-10 text-center text-slate-400">
                    暂无报名记录
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "qrcode" && canManage && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <h3 className="font-semibold">活动签到二维码</h3>
          <p className="mt-1 text-sm text-slate-500">
            成员扫描后登录即可签到，二维码 24 小时内有效
          </p>
          {qrImage ? (
            <div className="mt-4 inline-block rounded-xl border border-slate-200 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrImage} alt="签到二维码" width={220} height={220} />
            </div>
          ) : (
            <p className="mt-4 text-slate-400">二维码加载失败</p>
          )}
          {qrData && (
            <p className="mt-3 text-xs text-slate-400">
              有效期至 {formatDate(qrData.expiresAt)}
            </p>
          )}
        </div>
      )}

      {tab === "leave" && canManage && (
        <div className="space-y-3">
          {leavePending.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
              暂无待审批的请假申请
            </div>
          ) : (
            leavePending.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <p className="font-medium">{r.user.name}</p>
                  <p className="text-sm text-slate-500">{r.user.email}</p>
                  <p className="mt-2 text-sm text-slate-600">
                    请假原因：{r.leaveReason ?? "未填写"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleApproveLeave(r.id)}
                    className="rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700"
                  >
                    批准
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectLeave(r.id)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
                  >
                    驳回
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "checkin" && !canManage && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-semibold">扫码签到</h3>
          <p className="mt-1 text-sm text-slate-500">
            扫描活动现场二维码后，将签到码粘贴到下方（或先报名再使用「一键签到」）
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              value={scanToken}
              onChange={(e) => setScanToken(e.target.value)}
              placeholder="粘贴签到码..."
              className="min-w-[280px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={actionLoading || !scanToken.trim()}
              onClick={handleScanCheckIn}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60"
            >
              确认签到
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
