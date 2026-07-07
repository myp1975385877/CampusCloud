"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ExcelJS from "exceljs";
import { api, AssessmentCycle, AssessmentSubmission } from "@/lib/api";
import { useSchool } from "@/components/school/SchoolShell";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardLoading,
  DashboardEmpty,
  FilterSelect,
  FilterToolbar,
} from "@/components/dashboard/DashboardUI";
import { AssessmentDetailModal } from "@/components/school/AssessmentDetailModal";
import {
  ASSESSMENT_GRADE_LABEL,
  ASSESSMENT_GRADE_STYLE,
  ASSESSMENT_STATUS_LABEL,
  ASSESSMENT_STATUS_STYLE,
  CYCLE_STATUS_LABEL,
} from "@/lib/assessmentLabels";
import { formatOrgType } from "@/lib/orgLabels";

function defaultCycleDates() {
  const now = new Date();
  const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return {
    academicYear: `${year}-${year + 1}`,
    name: `${year}-${year + 1}学年度社团考核`,
    startDate: `${year}-09-01`,
    endDate: `${year + 1}-08-31`,
  };
}

async function exportRankingExcel(
  cycle: AssessmentCycle,
  submissions: AssessmentSubmission[],
) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("考核排名");
  ws.columns = [
    { header: "排名", key: "rank", width: 8 },
    { header: "组织名称", key: "name", width: 24 },
    { header: "类型", key: "type", width: 12 },
    { header: "综合得分", key: "score", width: 12 },
    { header: "评级", key: "grade", width: 10 },
    { header: "状态", key: "status", width: 14 },
    { header: "成员数", key: "members", width: 10 },
    { header: "活动数", key: "activities", width: 10 },
    { header: "新闻数", key: "news", width: 10 },
  ];
  const sorted = [...submissions].sort(
    (a, b) => (a.rank ?? 999) - (b.rank ?? 999) || (b.finalScore ?? 0) - (a.finalScore ?? 0),
  );
  for (const s of sorted) {
    const m = s.metricsSnapshot as Record<string, number> | undefined;
    ws.addRow({
      rank: s.rank ?? "",
      name: s.organization.name,
      type: formatOrgType(s.organization.type),
      score: s.finalScore?.toFixed(1) ?? "",
      grade: s.grade ? ASSESSMENT_GRADE_LABEL[s.grade] : "",
      status: ASSESSMENT_STATUS_LABEL[s.status] ?? s.status,
      members: m?.activeMemberCount ?? "",
      activities: m?.completedActivityCount ?? "",
      news: m?.publishedNewsCount ?? "",
    });
  }
  ws.getRow(1).font = { bold: true };
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${cycle.name}-考核排名.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function SchoolAssessmentPage() {
  const { schoolId } = useSchool();
  const [cycles, setCycles] = useState<AssessmentCycle[]>([]);
  const [activeCycleId, setActiveCycleId] = useState("");
  const [submissions, setSubmissions] = useState<AssessmentSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [viewing, setViewing] = useState<AssessmentSubmission | null>(null);
  const [creating, setCreating] = useState(false);

  const loadCycles = useCallback(async () => {
    if (!schoolId) return [];
    return api.getAssessmentCycles(schoolId);
  }, [schoolId]);

  const loadSubmissions = useCallback(
    async (cycleId: string) => {
      if (!schoolId || !cycleId) return [];
      return api.getAssessmentSubmissions(schoolId, cycleId);
    },
    [schoolId],
  );

  const load = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await loadCycles();
      setCycles(list);
      const preferred =
        list.find((c) => c.status === "ACTIVE")?.id ??
        list.find((c) => c.status === "PUBLISHED")?.id ??
        list[0]?.id ??
        "";
      const cycleId = activeCycleId || preferred;
      if (cycleId) {
        setActiveCycleId(cycleId);
        const subs = await loadSubmissions(cycleId);
        setSubmissions(subs);
      } else {
        setSubmissions([]);
      }
    } catch {
      setCycles([]);
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  }, [schoolId, activeCycleId, loadCycles, loadSubmissions]);

  useEffect(() => {
    load();
  }, [load]);

  const activeCycle = cycles.find((c) => c.id === activeCycleId);

  const filtered = useMemo(() => {
    if (statusFilter === "ALL") return submissions;
    return submissions.filter((s) => s.status === statusFilter);
  }, [submissions, statusFilter]);

  const stats = useMemo(() => {
    const gradeCount = { EXCELLENT: 0, GOOD: 0, QUALIFIED: 0, UNQUALIFIED: 0 };
    for (const s of submissions) {
      if (s.grade && s.grade in gradeCount) {
        gradeCount[s.grade as keyof typeof gradeCount] += 1;
      }
    }
    return gradeCount;
  }, [submissions]);

  async function handleCreateCycle() {
    if (!schoolId) return;
    const d = defaultCycleDates();
    setCreating(true);
    try {
      const cycle = await api.createAssessmentCycle(schoolId, d);
      await api.activateAssessmentCycle(schoolId, cycle.id);
      setActiveCycleId(cycle.id);
      await load();
    } finally {
      setCreating(false);
    }
  }

  async function handleRefresh() {
    if (!schoolId || !activeCycleId) return;
    setLoading(true);
    try {
      const subs = await api.refreshAssessmentScores(schoolId, activeCycleId);
      setSubmissions(subs);
    } finally {
      setLoading(false);
    }
  }

  async function handlePublish() {
    if (!schoolId || !activeCycleId) return;
    if (!confirm("确定公示本周期考核结果吗？公示后将生成排名并对外可见。")) return;
    await api.publishAssessmentCycle(schoolId, activeCycleId);
    await load();
  }

  async function handleReview(action: "college" | "school") {
    if (!schoolId || !viewing) return;
    const comment = prompt("审核意见（可选）") ?? undefined;
    const adjustStr = prompt("分数调整（-10 到 +10，可选）", "0");
    const reviewAdjustScore = adjustStr ? Number(adjustStr) : 0;
    if (action === "college") {
      await api.collegeReviewAssessment(schoolId, viewing.id, {
        comment,
        reviewAdjustScore,
      });
    } else {
      await api.schoolConfirmAssessment(schoolId, viewing.id, {
        comment,
        reviewAdjustScore,
      });
    }
    setViewing(null);
    const subs = await loadSubmissions(activeCycleId);
    setSubmissions(subs);
  }

  return (
    <>
      <DashboardPageHeader
        title="年度考核系统"
        description="量化考核 · 自动评分 · 评审留痕 · 排名公示"
        actions={
          <div className="flex flex-wrap gap-2">
            {cycles.length === 0 && (
              <button
                type="button"
                disabled={creating}
                onClick={() => void handleCreateCycle()}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {creating ? "创建中…" : "创建本学年考核"}
              </button>
            )}
            {activeCycleId && (
              <>
                <button
                  type="button"
                  onClick={() => void handleRefresh()}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  刷新自动评分
                </button>
                {activeCycle?.status !== "PUBLISHED" && (
                  <button
                    type="button"
                    onClick={() => void handlePublish()}
                    className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
                  >
                    公示结果
                  </button>
                )}
                {activeCycle && submissions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void exportRankingExcel(activeCycle, submissions)}
                    className="rounded-lg border border-indigo-200 px-4 py-2 text-sm text-indigo-700 hover:bg-indigo-50"
                  >
                    导出 Excel
                  </button>
                )}
              </>
            )}
          </div>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        {[
          { label: "优秀", key: "EXCELLENT", color: "text-emerald-600" },
          { label: "良好", key: "GOOD", color: "text-green-600" },
          { label: "合格", key: "QUALIFIED", color: "text-amber-600" },
          { label: "不合格", key: "UNQUALIFIED", color: "text-red-600" },
        ].map((g) => (
          <DashboardCard key={g.key} className="text-center">
            <p className={`text-2xl font-bold ${g.color}`}>
              {stats[g.key as keyof typeof stats]}
            </p>
            <p className="text-sm text-slate-500">{g.label}社团</p>
          </DashboardCard>
        ))}
      </div>

      <DashboardCard className="mb-6">
        <FilterToolbar>
          <FilterSelect
            value={activeCycleId}
            onChange={(v) => {
              setActiveCycleId(v);
              if (schoolId && v) {
                setLoading(true);
                loadSubmissions(v)
                  .then(setSubmissions)
                  .finally(() => setLoading(false));
              }
            }}
            options={[
              { value: "", label: "选择考核周期" },
              ...cycles.map((c) => ({
                value: c.id,
                label: `${c.name}（${CYCLE_STATUS_LABEL[c.status] ?? c.status}）`,
              })),
            ]}
          />
          <FilterSelect
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "ALL", label: "全部状态" },
              { value: "DRAFT", label: "草稿" },
              { value: "SELF_SUBMITTED", label: "待学院审核" },
              { value: "COLLEGE_REVIEWED", label: "待校团委确认" },
              { value: "SCHOOL_CONFIRMED", label: "待公示" },
              { value: "PUBLISHED", label: "已公示" },
            ]}
          />
        </FilterToolbar>
        <p className="mt-3 text-xs text-slate-500">
          考核流程：社团自评 → 学院审核 → 校团委确认 → 公示排名。系统自动统计成员、活动、新闻、获奖等指标并计算得分（满分100分）。
        </p>
      </DashboardCard>

      {loading ? (
        <DashboardLoading />
      ) : !activeCycleId ? (
        <DashboardEmpty message="请先创建考核周期" />
      ) : filtered.length === 0 ? (
        <DashboardEmpty message="暂无考核记录" />
      ) : (
        <DashboardCard padding={false}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-sm">
              <thead>
                <tr className="border-b bg-slate-50 text-left text-slate-600">
                  <th className="px-4 py-3 font-medium">排名</th>
                  <th className="px-4 py-3 font-medium">组织</th>
                  <th className="px-4 py-3 font-medium">得分</th>
                  <th className="px-4 py-3 font-medium">评级</th>
                  <th className="px-4 py-3 font-medium">状态</th>
                  <th className="px-4 py-3 font-medium">活动/新闻</th>
                  <th className="px-4 py-3 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {[...filtered]
                  .sort(
                    (a, b) =>
                      (a.rank ?? 999) - (b.rank ?? 999) ||
                      (b.finalScore ?? 0) - (a.finalScore ?? 0),
                  )
                  .map((s) => {
                    const m = s.metricsSnapshot as Record<string, number> | undefined;
                    return (
                      <tr key={s.id} className="border-b last:border-0 hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-semibold text-slate-800">
                          {s.rank ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{s.organization.name}</p>
                          <p className="text-xs text-slate-400">
                            {formatOrgType(s.organization.type)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-indigo-600">
                            {s.finalScore?.toFixed(1) ?? "—"}
                          </span>
                          <span className="ml-1 text-xs text-slate-400">
                            自动 {s.autoScore?.toFixed(1) ?? "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {s.grade ? (
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-medium ${ASSESSMENT_GRADE_STYLE[s.grade]}`}
                            >
                              {ASSESSMENT_GRADE_LABEL[s.grade]}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs ${ASSESSMENT_STATUS_STYLE[s.status]}`}
                          >
                            {ASSESSMENT_STATUS_LABEL[s.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {m?.completedActivityCount ?? 0} / {m?.publishedNewsCount ?? 0}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setViewing(s)}
                            className="text-indigo-600 hover:underline"
                          >
                            详情
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </DashboardCard>
      )}

      <AssessmentDetailModal
        open={!!viewing}
        submission={viewing}
        onClose={() => setViewing(null)}
        onReview={
          viewing &&
          (viewing.status === "SELF_SUBMITTED" ||
            viewing.status === "COLLEGE_REVIEWED")
            ? (action) => void handleReview(action)
            : undefined
        }
      />
    </>
  );
}
