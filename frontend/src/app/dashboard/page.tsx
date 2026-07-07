"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, OrgStats, SitePreview } from "@/lib/api";
import { useDashboard } from "@/components/dashboard/DashboardShell";
import { isSchoolPortalRole } from "@/lib/authRouting";
import { getOrgSiteUrl } from "@/lib/site";
import {
  DashboardPageHeader,
  DashboardCard,
  StatCard,
  DashboardLoading,
  DashboardEmpty,
} from "@/components/dashboard/DashboardUI";

export default function DashboardPage() {
  const { orgId, sitePath, schoolCode, orgSlug, profile } = useDashboard();
  const [stats, setStats] = useState<OrgStats | null>(null);
  const [preview, setPreview] = useState<SitePreview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    Promise.all([api.getOrgStats(orgId), api.getSitePreview(orgId)])
      .then(([s, p]) => {
        setStats(s);
        setPreview(p);
      })
      .finally(() => setLoading(false));
  }, [orgId]);

  const siteUrl =
    schoolCode && orgSlug ? getOrgSiteUrl(schoolCode, orgSlug) : "";

  return (
    <>
      <DashboardPageHeader
        title="数据概览"
        description="组织运营核心指标与官网同步状态"
      />

      {loading ? (
        <DashboardLoading />
      ) : !orgId || !stats ? (
        <DashboardEmpty
          title="暂无组织数据"
          description={
            isSchoolPortalRole(profile?.role)
              ? "请从学校管理后台选择组织后进入"
              : "请先加入或创建组织后再查看统计"
          }
          action={
            isSchoolPortalRole(profile?.role) ? (
              <Link
                href="/school/organizations"
                className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                前往组织管理
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-6">
          {preview && sitePath && (
            <DashboardCard className="overflow-hidden !p-0">
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-5 text-white">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-blue-200">
                      官网同步
                    </p>
                    <h2 className="mt-1 text-lg font-semibold">公开站点运行正常</h2>
                    <p className="mt-1 max-w-xl truncate text-sm text-blue-100/90">{siteUrl}</p>
                  </div>
                  <div className="flex gap-2">
                    <Link href="/dashboard/website" className="dash-btn-secondary !border-white/20 !bg-white/10 !text-white hover:!bg-white/20">
                      官网管理
                    </Link>
                    <Link href={sitePath} target="_blank" className="dash-btn-primary !bg-white !text-blue-700 !shadow-none hover:!bg-blue-50">
                      查看官网 ↗
                    </Link>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 bg-white">
                {[
                  { label: "官网成员", value: preview._count.members },
                  { label: "公开活动", value: preview.publishedActivities },
                  { label: "已发新闻", value: preview.publishedNews },
                ].map((item) => (
                  <div key={item.label} className="px-5 py-4 text-center sm:text-left">
                    <p className="text-xs text-slate-500">{item.label}</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">{item.value}</p>
                  </div>
                ))}
              </div>
            </DashboardCard>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              { label: "活跃成员", value: stats.overview.activeMembers, href: "/dashboard/members", index: 0 },
              { label: "活动总数", value: stats.overview.activityCount, href: "/dashboard/activities", index: 1 },
              { label: "新闻公告", value: stats.overview.newsCount, href: "/dashboard/news", index: 2 },
              { label: "资料文件", value: stats.overview.fileCount, href: "/dashboard/files", index: 3 },
              { label: "活动参与率", value: `${stats.overview.participationRate}%`, index: 4 },
              { label: "成员总数", value: stats.overview.memberCount, href: "/dashboard/members", index: 5 },
            ].map((item) => (
              <StatCard
                key={item.label}
                label={item.label}
                value={item.value}
                href={item.href}
                index={item.index}
              />
            ))}
          </div>

          {stats.recentActivities.length > 0 && (
            <DashboardCard padding={false}>
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-semibold text-slate-900">近期活动</h2>
                <p className="text-sm text-slate-500">最近活动的报名与签到情况</p>
              </div>
              <div className="dash-table-wrap">
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className="text-left">活动名称</th>
                      <th className="text-left">报名</th>
                      <th className="text-left">签到</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recentActivities.map((a) => (
                      <tr key={a.id}>
                        <td className="font-medium text-slate-800">{a.title}</td>
                        <td className="text-slate-600">{a.registrations}</td>
                        <td className="text-slate-600">{a.checkIns}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </DashboardCard>
          )}
        </div>
      )}
    </>
  );
}
