export const ASSESSMENT_STATUS_LABEL: Record<string, string> = {
  DRAFT: "草稿",
  SELF_SUBMITTED: "待学院审核",
  COLLEGE_REVIEWED: "待校团委确认",
  SCHOOL_CONFIRMED: "已确认待公示",
  PUBLISHED: "已公示",
};

export const ASSESSMENT_STATUS_STYLE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  SELF_SUBMITTED: "bg-amber-50 text-amber-700",
  COLLEGE_REVIEWED: "bg-blue-50 text-blue-700",
  SCHOOL_CONFIRMED: "bg-indigo-50 text-indigo-700",
  PUBLISHED: "bg-green-50 text-green-700",
};

export const ASSESSMENT_GRADE_LABEL: Record<string, string> = {
  EXCELLENT: "优秀",
  GOOD: "良好",
  QUALIFIED: "合格",
  UNQUALIFIED: "不合格",
};

export const ASSESSMENT_GRADE_STYLE: Record<string, string> = {
  EXCELLENT: "bg-emerald-50 text-emerald-700",
  GOOD: "bg-green-50 text-green-700",
  QUALIFIED: "bg-amber-50 text-amber-700",
  UNQUALIFIED: "bg-red-50 text-red-700",
};

export const CYCLE_STATUS_LABEL: Record<string, string> = {
  DRAFT: "草稿",
  ACTIVE: "进行中",
  CLOSED: "已截止",
  PUBLISHED: "已公示",
};

export const AWARD_LEVEL_LABEL: Record<string, string> = {
  SCHOOL: "校级",
  PROVINCIAL: "省级",
  NATIONAL: "国家级",
};

export interface ScoreItem {
  key: string;
  name: string;
  maxScore: number;
  score: number;
  detail?: string;
}

export interface ScoreCategory {
  key: string;
  name: string;
  maxScore: number;
  score: number;
  items: ScoreItem[];
}
