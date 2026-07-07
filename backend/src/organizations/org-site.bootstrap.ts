import { Prisma } from '@prisma/client';

export const DEFAULT_ORG_THEME = {
  primaryColor: '#2563eb',
  secondaryColor: '#1e40af',
} as const;

export const DEFAULT_NEWS_CATEGORIES = [
  { name: '通知公告', description: '组织通知与重要公告', sortOrder: 1 },
  { name: '招新动态', description: '招新相关新闻', sortOrder: 2 },
  { name: '活动报道', description: '活动回顾与报道', sortOrder: 3 },
  { name: '公示', description: '评选、财务等公示', sortOrder: 4 },
  { name: '喜报', description: '荣誉与成绩', sortOrder: 5 },
];

export const DEFAULT_FILE_CATEGORIES = [
  { name: '招新资料', description: '招新宣传、报名表等', isArchive: false, sortOrder: 1 },
  { name: '会议纪要', description: '例会、部门会议记录', isArchive: false, sortOrder: 2 },
  { name: '活动策划', description: '活动策划案、流程文档', isArchive: false, sortOrder: 3 },
  { name: '制度规范', description: '章程、管理办法', isArchive: false, sortOrder: 4 },
  { name: '历史档案', description: '往届资料沉淀归档', isArchive: true, sortOrder: 10 },
];

export function buildOrgSitePath(schoolCode: string, orgSlug: string) {
  return `/site/${schoolCode}/${orgSlug}`;
}

/** 为新组织初始化官网所需的基础数据（分类、欢迎新闻等） */
export async function bootstrapOrganizationSite(
  tx: Prisma.TransactionClient,
  org: {
    id: string;
    name: string;
    slug: string;
    schoolId: string;
    description?: string | null;
  },
  schoolCode: string,
) {
  for (const cat of DEFAULT_NEWS_CATEGORIES) {
    await tx.newsCategory.create({
      data: { organizationId: org.id, ...cat },
    });
  }

  for (const cat of DEFAULT_FILE_CATEGORIES) {
    await tx.fileCategory.create({
      data: { organizationId: org.id, ...cat },
    });
  }

  await tx.news.create({
    data: {
      organizationId: org.id,
      schoolId: org.schoolId,
      title: `${org.name}官网正式上线`,
      content: [
        `<p>欢迎访问 <strong>${org.name}</strong> 官方网站！</p>`,
        `<p>${org.description ?? '这里是我们的官方信息发布平台，将及时更新组织动态、活动通知与招新信息。'}</p>`,
        `<p>您可通过本网站了解最新动态、参与活动报名并下载相关资料。</p>`,
      ].join(''),
      category: '通知公告',
      status: 'PUBLISHED',
      publishedAt: new Date(),
    },
  });

  return buildOrgSitePath(schoolCode, org.slug);
}
