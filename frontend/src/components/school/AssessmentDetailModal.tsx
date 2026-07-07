"use client";

import { AssessmentSubmission } from "@/lib/api";
import {
  ASSESSMENT_GRADE_LABEL,
  ASSESSMENT_GRADE_STYLE,
  ASSESSMENT_STATUS_LABEL,
  ASSESSMENT_STATUS_STYLE,
} from "@/lib/assessmentLabels";

interface AssessmentDetailModalProps {
  open: boolean;
  submission: AssessmentSubmission | null;
  onClose: () => void;
  onReview?: (action: "college" | "school") => void;
}

export function AssessmentDetailModal({
  open,
  submission,
  onClose,
  onReview,
}: AssessmentDetailModalProps) {
  if (!open || !submission) return null;

  const metrics = submission.metricsSnapshot as Record<string, number> | undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="sticky top-0 flex items-start justify-between border-b bg-white px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ASSESSMENT_STATUS_STYLE[submission.status] ?? ""}`}
              >
                {ASSESSMENT_STATUS_LABEL[submission.status] ?? submission.status}
              </span>
              {submission.grade && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ASSESSMENT_GRADE_STYLE[submission.grade] ?? ""}`}
                >
                  {ASSESSMENT_GRADE_LABEL[submission.grade]}
                </span>
              )}
              {submission.rank != null && (
                <span className="text-xs text-slate-500">排名第 {submission.rank}</span>
              )}
            </div>
            <h2 className="mt-2 text-xl font-bold text-slate-900">
              {submission.organization.name}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              综合得分{" "}
              <span className="font-semibold text-slate-800">
                {submission.finalScore?.toFixed(1) ?? "—"}
              </span>
              （系统自动 {submission.autoScore?.toFixed(1) ?? "—"} 分）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <div className="space-y-6 p-6">
          {metrics && (
            <section>
              <h3 className="text-sm font-semibold text-slate-800">系统自动读取数据</h3>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "成员", value: metrics.activeMemberCount },
                  { label: "活动", value: metrics.completedActivityCount },
                  { label: "新闻", value: metrics.publishedNewsCount },
                  { label: "获奖", value: (metrics.awardCounts as { school?: number })?.school ?? submission.awards?.length ?? 0 },
                ].map((m) => (
                  <div key={m.label} className="rounded-lg bg-slate-50 px-3 py-2 text-center">
                    <p className="text-lg font-bold text-slate-900">{m.value ?? 0}</p>
                    <p className="text-xs text-slate-500">{m.label}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {submission.scoreBreakdown && submission.scoreBreakdown.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-slate-800">评分明细（量化考核）</h3>
              <div className="mt-3 space-y-4">
                {submission.scoreBreakdown.map((cat) => (
                  <div key={cat.key} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-800">{cat.name}</span>
                      <span className="text-sm font-semibold text-indigo-600">
                        {cat.score}/{cat.maxScore}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {cat.items.map((item) => (
                        <li
                          key={item.key}
                          className="flex justify-between text-sm text-slate-600"
                        >
                          <span>
                            {item.name}
                            {item.detail && (
                              <span className="ml-1 text-xs text-slate-400">
                                ({item.detail})
                              </span>
                            )}
                          </span>
                          <span>
                            {item.score}/{item.maxScore}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {submission.summary && (
            <section>
              <h3 className="text-sm font-semibold text-slate-800">年度总结</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                {submission.summary}
              </p>
            </section>
          )}

          {submission.awards && submission.awards.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-slate-800">获奖情况</h3>
              <ul className="mt-2 space-y-1 text-sm text-slate-600">
                {submission.awards.map((a) => (
                  <li key={a.id}>
                    [{a.level}] {a.title}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {submission.reviewLogs && submission.reviewLogs.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-slate-800">评审留痕</h3>
              <ul className="mt-2 space-y-2">
                {submission.reviewLogs.map((log) => (
                  <li key={log.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <span className="font-medium">{log.action}</span>
                    {log.reviewer?.name && (
                      <span className="text-slate-500"> · {log.reviewer.name}</span>
                    )}
                    {log.comment && (
                      <p className="mt-1 text-slate-600">{log.comment}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            关闭
          </button>
          {onReview && submission.status === "SELF_SUBMITTED" && (
            <button
              type="button"
              onClick={() => onReview("college")}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              学院审核
            </button>
          )}
          {onReview && submission.status === "COLLEGE_REVIEWED" && (
            <button
              type="button"
              onClick={() => onReview("school")}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              校团委确认
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
