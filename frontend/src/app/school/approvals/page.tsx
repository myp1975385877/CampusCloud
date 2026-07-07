"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, Organization } from "@/lib/api";
import { useSchool } from "@/components/school/SchoolShell";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardLoading,
  DashboardEmpty,
  InfoBanner,
} from "@/components/dashboard/DashboardUI";
import { formatOrgType } from "@/lib/orgLabels";

export default function SchoolApprovalsPage() {
  const { schoolId } = useSchool();
  const [pending, setPending] = useState<Organization[]>([]);
  const [inactive, setInactive] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [pendingList, all] = await Promise.all([
        api.getPendingOrganizations(schoolId),
        api.getOrganizations(schoolId),
      ]);
      setPending(pendingList);
      setInactive(all.filter((o) => o.status === "INACTIVE"));
    } catch {
      setPending([]);
      setInactive([]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    load();
  }, [load]);

  async function review(org: Organization, approve: boolean) {
    const action = approve ? "通过" : "驳回";
    if (!confirm(`确定${action}组织「${org.name}」的申请吗？`)) return;
    await api.updateOrganization(org.id, {
      status: approve ? "ACTIVE" : "INACTIVE",
    });
    await load();
  }

  return (
    <>
      <DashboardPageHeader
        title="组织审批"
        description="新社团成立审批与注销/禁用组织管理"
      />

      {loading ? (
        <DashboardLoading />
      ) : !schoolId ? (
        <DashboardEmpty title="未绑定学校" />
      ) : (
        <div className="space-y-6">
          <DashboardCard padding={false}>
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">待审批组织</h2>
              <p className="text-sm text-slate-500">状态为「待审批」的新建组织申请</p>
            </div>
            {pending.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-400">
                暂无待审批组织。可在
                <Link href="/school/organizations" className="mx-1 text-indigo-600 hover:underline">
                  组织管理
                </Link>
                中将组织设为「待审批」状态进行测试。
              </div>
            ) : (
              <div className="dash-table-wrap">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className="text-left">组织名称</th>
                      <th className="text-left">类型</th>
                      <th className="text-left">标识</th>
                      <th className="text-left">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map((org) => (
                      <tr key={org.id}>
                        <td className="font-medium">{org.name}</td>
                        <td>{formatOrgType(org.type)}</td>
                        <td className="text-slate-500">{org.slug}</td>
                        <td>
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => void review(org, true)}
                              className="text-green-600 hover:underline"
                            >
                              通过
                            </button>
                            <button
                              type="button"
                              onClick={() => void review(org, false)}
                              className="text-red-600 hover:underline"
                            >
                              驳回
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DashboardCard>

          {inactive.length > 0 && (
            <DashboardCard padding={false}>
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-semibold text-slate-900">已禁用组织</h2>
              </div>
              <div className="dash-table-wrap">
                <table className="w-full text-sm">
                  <tbody>
                    {inactive.map((org) => (
                      <tr key={org.id}>
                        <td className="font-medium">{org.name}</td>
                        <td>
                          <button
                            type="button"
                            onClick={() => void review(org, true)}
                            className="text-indigo-600 hover:underline"
                          >
                            恢复启用
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </DashboardCard>
          )}

          <InfoBanner>
            社团注销审批：在组织管理中将组织设为「已禁用」或删除组织即可完成注销处理。
          </InfoBanner>
        </div>
      )}
    </>
  );
}
