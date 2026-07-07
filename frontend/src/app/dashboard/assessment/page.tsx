"use client";

import { useCallback, useEffect, useState } from "react";
import { api, AssessmentSubmission } from "@/lib/api";
import { useDashboard } from "@/components/dashboard/DashboardShell";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardLoading,
  DashboardEmpty,
} from "@/components/dashboard/DashboardUI";
import {
  ASSESSMENT_GRADE_LABEL,
  ASSESSMENT_GRADE_STYLE,
  ASSESSMENT_STATUS_LABEL,
  ASSESSMENT_STATUS_STYLE,
  AWARD_LEVEL_LABEL,
  CYCLE_STATUS_LABEL,
} from "@/lib/assessmentLabels";

export default function OrgAssessmentPage() {
  const { orgId } = useDashboard();
  const [cycles, setCycles] = useState<
    Array<{ id: string; name: string; status: string; submissions: AssessmentSubmission[] }>
  >([]);
  const [submission, setSubmission] = useState<AssessmentSubmission | null>(null);
  const [cycleId, setCycleId] = useState("");
  const [summary, setSummary] = useState("");
  const [financeScore, setFinanceScore] = useState(0);
  const [awardTitle, setAwardTitle] = useState("");
  const [awardLevel, setAwardLevel] = useState("SCHOOL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await api.getOrgAssessmentCycles(orgId);
      setCycles(list);
      const active =
        list.find((c) => c.status === "ACTIVE") ?? list[0];
      if (active) {
        setCycleId(active.id);
        const sub =
          active.submissions[0] ??
          (await api.getOrgAssessmentSubmission(orgId, active.id));
        setSubmission(sub);
        setSummary(sub.summary ?? "");
        setFinanceScore(sub.manualFinanceScore ?? 0);
      }
    } catch {
      setCycles([]);
      setSubmission(null);
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    load();
  }, [load]);

  async function selectCycle(id: string) {
    if (!orgId) return;
    setCycleId(id);
    setLoading(true);
    try {
      const sub = await api.getOrgAssessmentSubmission(orgId, id);
      setSubmission(sub);
      setSummary(sub.summary ?? "");
      setFinanceScore(sub.manualFinanceScore ?? 0);
    } finally {
      setLoading(false);
    }
  }

  async function saveDraft() {
    if (!orgId || !submission) return;
    setSaving(true);
    try {
      const updated = await api.updateOrgAssessmentSubmission(orgId, submission.id, {
        summary,
        manualFinanceScore: financeScore,
      });
      setSubmission(updated);
    } finally {
      setSaving(false);
    }
  }

  async function submitSelf() {
    if (!orgId || !submission) return;
    await saveDraft();
    if (!confirm("确定提交自评吗？提交后将进入学院审核流程。")) return;
    const updated = await api.submitOrgAssessment(orgId, submission.id);
    setSubmission(updated);
  }

  async function addAward() {
    if (!orgId || !submission || !awardTitle.trim()) return;
    const updated = await api.addAssessmentAward(orgId, submission.id, {
      title: awardTitle.trim(),
      level: awardLevel,
    });
    setSubmission(updated);
    setAwardTitle("");
  }

  const canEdit =
    submission?.status === "DRAFT" || submission?.status === "SELF_SUBMITTED";

  return (
    <>
      <DashboardPageHeader
        title="年度考核自评"
        description="填写年度总结、上传获奖信息，系统自动统计活动与新闻数据"
      />

      {loading ? (
        <DashboardLoading />
      ) : !orgId || cycles.length === 0 ? (
        <DashboardEmpty message="当前暂无进行中的考核周期，请等待学校管理员开启" />
      ) : (
        <div className="space-y-6">
          <DashboardCard>
            <label className="text-sm font-medium text-slate-700">考核周期</label>
            <select
              value={cycleId}
              onChange={(e) => void selectCycle(e.target.value)}
              className="mt-2 w-full max-w-md rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}（{CYCLE_STATUS_LABEL[c.status] ?? c.status}）
                </option>
              ))}
            </select>
          </DashboardCard>

          {submission && (
            <>
              <DashboardCard>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ASSESSMENT_STATUS_STYLE[submission.status]}`}
                  >
                    {ASSESSMENT_STATUS_LABEL[submission.status]}
                  </span>
                  {submission.grade && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ASSESSMENT_GRADE_STYLE[submission.grade]}`}
                    >
                      {ASSESSMENT_GRADE_LABEL[submission.grade]}
                    </span>
                  )}
                  <span className="text-sm text-slate-600">
                    预估得分{" "}
                    <strong className="text-indigo-600">
                      {submission.finalScore?.toFixed(1) ?? "—"}
                    </strong>
                    （系统自动 {submission.autoScore?.toFixed(1) ?? "—"} 分）
                  </span>
                  {submission.rank != null && (
                    <span className="text-sm text-slate-500">排名 #{submission.rank}</span>
                  )}
                </div>

                {submission.scoreBreakdown && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {submission.scoreBreakdown.map((cat) => (
                      <div key={cat.key} className="rounded-lg bg-slate-50 px-3 py-2">
                        <p className="text-xs text-slate-500">{cat.name}</p>
                        <p className="text-lg font-bold text-slate-800">
                          {cat.score}
                          <span className="text-sm font-normal text-slate-400">
                            /{cat.maxScore}
                          </span>
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </DashboardCard>

              <DashboardCard>
                <h3 className="font-medium text-slate-800">年度总结</h3>
                <textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  disabled={!canEdit}
                  rows={6}
                  placeholder="请填写本组织年度工作总结、亮点与改进计划…"
                  className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </DashboardCard>

              <DashboardCard>
                <h3 className="font-medium text-slate-800">财务管理自评（0-5分）</h3>
                <p className="mt-1 text-xs text-slate-500">
                  经费报销规范、账目完整等情况（学校复核时可调整）
                </p>
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.5}
                  value={financeScore}
                  onChange={(e) => setFinanceScore(Number(e.target.value))}
                  disabled={!canEdit}
                  className="mt-3 w-32 rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </DashboardCard>

              <DashboardCard>
                <h3 className="font-medium text-slate-800">获奖情况</h3>
                {canEdit && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={awardTitle}
                      onChange={(e) => setAwardTitle(e.target.value)}
                      placeholder="奖项名称"
                      className="min-w-[200px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                    <select
                      value={awardLevel}
                      onChange={(e) => setAwardLevel(e.target.value)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    >
                      {Object.entries(AWARD_LEVEL_LABEL).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void addAward()}
                      className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800"
                    >
                      添加
                    </button>
                  </div>
                )}
                <ul className="mt-3 space-y-2">
                  {(submission.awards ?? []).map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"
                    >
                      <span>
                        [{AWARD_LEVEL_LABEL[a.level] ?? a.level}] {a.title}
                      </span>
                      {canEdit && orgId && (
                        <button
                          type="button"
                          onClick={() =>
                            void api
                              .removeAssessmentAward(orgId, submission.id, a.id)
                              .then(setSubmission)
                          }
                          className="text-red-600 hover:underline"
                        >
                          删除
                        </button>
                      )}
                    </li>
                  ))}
                  {(submission.awards ?? []).length === 0 && (
                    <li className="text-sm text-slate-500">暂无获奖记录</li>
                  )}
                </ul>
              </DashboardCard>

              {canEdit && (
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveDraft()}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    保存草稿
                  </button>
                  {submission.status === "DRAFT" && (
                    <button
                      type="button"
                      onClick={() => void submitSelf()}
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                    >
                      提交自评
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
