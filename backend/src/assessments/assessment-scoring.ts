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

export interface OrgMetricsSnapshot {
  memberCount: number;
  activeMemberCount: number;
  memberProfileCompleteRate: number;
  departmentCount: number;
  positionCount: number;
  membersWithPosition: number;
  handoverInPeriod: boolean;
  hasCurrentTerm: boolean;
  activityCount: number;
  completedActivityCount: number;
  totalRegistrations: number;
  totalCheckIns: number;
  participationRate: number;
  publishedNewsCount: number;
  archivedFileCount: number;
  totalFileCount: number;
  awardCounts: { school: number; provincial: number; national: number };
}

export function clamp(n: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, n));
}

export function scoreGrade(finalScore: number): string {
  if (finalScore >= 90) return 'EXCELLENT';
  if (finalScore >= 80) return 'GOOD';
  if (finalScore >= 60) return 'QUALIFIED';
  return 'UNQUALIFIED';
}

export function gradeLabel(grade: string) {
  const map: Record<string, string> = {
    EXCELLENT: '优秀',
    GOOD: '良好',
    QUALIFIED: '合格',
    UNQUALIFIED: '不合格',
  };
  return map[grade] ?? grade;
}

export function computeOrgAutoScore(
  metrics: OrgMetricsSnapshot,
  manualFinanceScore = 0,
  reviewAdjustScore = 0,
) {
  const building: ScoreItem[] = [
    {
      key: 'handover',
      name: '按时换届',
      maxScore: 5,
      score: metrics.handoverInPeriod || metrics.hasCurrentTerm ? 5 : 0,
      detail: metrics.handoverInPeriod
        ? '考核期内已完成换届'
        : metrics.hasCurrentTerm
          ? '已设置当前届别'
          : '未检测到换届记录',
    },
    {
      key: 'structure',
      name: '组织架构完整',
      maxScore: 5,
      score:
        metrics.departmentCount >= 1 ||
        metrics.positionCount >= 3 ||
        metrics.membersWithPosition >= 3
          ? 5
          : metrics.membersWithPosition >= 1
            ? 3
            : 0,
      detail: `部门 ${metrics.departmentCount} 个，职位 ${metrics.positionCount} 个`,
    },
    {
      key: 'memberInfo',
      name: '成员信息完整',
      maxScore: 5,
      score: clamp(metrics.memberProfileCompleteRate * 5, 0, 5),
      detail: `信息完整率 ${Math.round(metrics.memberProfileCompleteRate * 100)}%`,
    },
  ];

  const activityCountScore = clamp(
    (metrics.completedActivityCount / 10) * 20,
    0,
    20,
  );
  const participantScore = clamp(
    (metrics.totalRegistrations / 100) * 10,
    0,
    10,
  );
  const qualityScore = clamp((metrics.participationRate / 100) * 10, 0, 10);

  const activities: ScoreItem[] = [
    {
      key: 'activityCount',
      name: '活动次数',
      maxScore: 20,
      score: Math.round(activityCountScore * 10) / 10,
      detail: `已完成活动 ${metrics.completedActivityCount} 次（≥10次满分）`,
    },
    {
      key: 'participants',
      name: '参与人数',
      maxScore: 10,
      score: Math.round(participantScore * 10) / 10,
      detail: `累计报名 ${metrics.totalRegistrations} 人次`,
    },
    {
      key: 'quality',
      name: '活动质量',
      maxScore: 10,
      score: Math.round(qualityScore * 10) / 10,
      detail: `签到参与率 ${metrics.participationRate}%`,
    },
  ];

  const news: ScoreItem[] = [
    {
      key: 'newsCount',
      name: '新闻数量',
      maxScore: 10,
      score: clamp((metrics.publishedNewsCount / 20) * 10, 0, 10),
      detail: `已发布新闻 ${metrics.publishedNewsCount} 篇（≥20篇满分）`,
    },
    {
      key: 'publicity',
      name: '宣传成效',
      maxScore: 5,
      score: clamp((metrics.publishedNewsCount / 10) * 5, 0, 5),
      detail: '按发布新闻数量估算宣传成效',
    },
  ];

  const awardLevelScore = (count: number) =>
    count >= 2 ? 5 : count >= 1 ? 3 : 0;

  const awards: ScoreItem[] = [
    {
      key: 'schoolAward',
      name: '校级奖项',
      maxScore: 5,
      score: awardLevelScore(metrics.awardCounts.school),
      detail: `${metrics.awardCounts.school} 项`,
    },
    {
      key: 'provincialAward',
      name: '省级奖项',
      maxScore: 5,
      score: awardLevelScore(metrics.awardCounts.provincial),
      detail: `${metrics.awardCounts.provincial} 项`,
    },
    {
      key: 'nationalAward',
      name: '国家级奖项',
      maxScore: 5,
      score: awardLevelScore(metrics.awardCounts.national),
      detail: `${metrics.awardCounts.national} 项`,
    },
  ];

  const archiveScore = metrics.archivedFileCount >= 1 ? 5 : metrics.totalFileCount >= 3 ? 3 : 0;
  const financeManual = clamp(manualFinanceScore, 0, 5);

  const finance: ScoreItem[] = [
    {
      key: 'archive',
      name: '资料归档完整',
      maxScore: 5,
      score: archiveScore,
      detail: `归档资料 ${metrics.archivedFileCount} 份`,
    },
    {
      key: 'financeManual',
      name: '经费与账目（自评）',
      maxScore: 5,
      score: financeManual,
      detail: '组织自评，学校复核可调',
    },
  ];

  const categories: ScoreCategory[] = [
    { key: 'building', name: '基础建设', maxScore: 20, score: 0, items: building },
    { key: 'activities', name: '活动开展', maxScore: 40, score: 0, items: activities },
    { key: 'news', name: '新闻宣传', maxScore: 15, score: 0, items: news },
    { key: 'awards', name: '获奖情况', maxScore: 15, score: 0, items: awards },
    { key: 'finance', name: '财务管理', maxScore: 10, score: 0, items: finance },
  ];

  for (const cat of categories) {
    cat.score =
      Math.round(cat.items.reduce((s, i) => s + i.score, 0) * 10) / 10;
  }

  const autoScore =
    Math.round(categories.reduce((s, c) => s + c.score, 0) * 10) / 10;
  const adjust = clamp(reviewAdjustScore, -10, 10);
  const finalScore = clamp(
    Math.round((autoScore + adjust) * 10) / 10,
    0,
    100,
  );

  return {
    categories,
    autoScore,
    finalScore,
    grade: scoreGrade(finalScore),
  };
}
