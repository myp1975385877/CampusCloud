"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, SchoolStats } from "@/lib/api";
import { useSchool } from "@/components/school/SchoolShell";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardCardHeader,
  StatCard,
  DashboardLoading,
  DashboardEmpty,
} from "@/components/dashboard/DashboardUI";
import { formatOrgType, orgStatusStyle, formatOrgStatus } from "@/lib/orgLabels";

export default function SchoolStatsPage() {
  const { schoolId, school } = useSchool();
  const [stats, setStats] = useState<SchoolStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    api
      .getSchoolStats(schoolId)
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, [schoolId]);

  const topOrgs = stats?.organizations.slice(0, 8) ?? [];

  return (
    <>
      <DashboardPageHeader
        title="数据统计中心"
        description={`${school?.name ?? "本校"}学生组织运营总览`}
      />

      {loading ? (
        <DashboardLoading />
      ) : !schoolId || !stats ? (
        <DashboardEmpty
          title="暂无学校数据"
          description="请确认账号已绑定学校"
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              { label: "组织总数", value: stats.overview.orgCount, href: "/school/organizations", index: 0 },
              { label: "活跃组织", value: stats.overview.activeOrgCount, href: "/school/organizations", index: 1 },
              { label: "成员总数", value: stats.overview.memberCount, href: "/school/members", index: 2 },
              { label: "活动总数", value: stats.overview.activityCount, href: "/school/activities", index: 3 },
              { label: "新闻总数", value: stats.overview.newsCount, href: "/school/news", index: 4 },
              { label: "注册用户", value: stats.overview.userCount, index: 5 },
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

          <DashboardCard padding={false}>
            <DashboardCardHeader
              title="活跃社团排行"
              description="按成员人数排序"
              action={
                <Link
                  href="/school/organizations"
                  className="text-sm font-medium text-indigo-600 hover:underline"
                >
                  全部组织 →
                </Link>
              }
            />
            <div className="dash-table-wrap">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="text-left">排名</th>
                    <th className="text-left">组织名称</th>
                    <th className="text-left">类型</th>
                    <th className="text-left">状态</th>
                    <th className="text-left">成员</th>
                    <th className="text-left">活动</th>
                    <th className="text-left">新闻</th>
                    <th className="text-left">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {topOrgs.map((org, index) => (
                    <tr key={org.id}>
                      <td className="font-medium text-slate-500">{index + 1}</td>
                      <td className="font-medium text-slate-800">{org.name}</td>
                      <td className="text-slate-600">{formatOrgType(org.type)}</td>
                      <td>
                        <span className={`rounded-full px-2 py-0.5 text-xs ${orgStatusStyle(org.status)}`}>
                          {formatOrgStatus(org.status)}
                        </span>
                      </td>
                      <td className="text-slate-600">{org.memberCount}</td>
                      <td className="text-slate-600">{org.activityCount}</td>
                      <td className="text-slate-600">{org.newsCount}</td>
                      <td>
                        <Link
                          href={`/dashboard?orgId=${org.id}`}
                          className="text-indigo-600 hover:underline"
                        >
                          进入后台
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {topOrgs.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-400">
                        暂无组织，
                        <Link href="/school/organizations" className="text-indigo-600 hover:underline">
                          去创建
                        </Link>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </DashboardCard>
        </div>
      )}
    </>
  );
}
