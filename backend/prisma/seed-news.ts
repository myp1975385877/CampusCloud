import { PrismaClient, NewsStatus } from '@prisma/client';

const prisma = new PrismaClient();

const categories = ['招新', '通知', '活动', '公示', '喜报', '学术', '文化', '志愿'];

const templates = [
  {
    title: '关于举办校园文化节的通知',
    content:
      '<p>为丰富校园文化生活，学生会将于本月中旬举办<strong>校园文化节</strong>系列活动，欢迎全校同学积极参与。</p><ul><li>文艺汇演</li><li>社团展示</li><li>创意市集</li></ul>',
  },
  {
    title: '2026 春季招新面试安排',
    content:
      '<p>各部门招新面试时间与地点已确定，请报名同学准时参加，并携带<strong>学生证</strong>与<strong>报名表</strong>。</p>',
  },
  {
    title: '学生会干部培训营开营',
    content:
      '<p>为提升干部综合能力，学生会组织<strong>干部培训营</strong>，涵盖公文写作、活动策划、团队协作等模块。</p>',
  },
  {
    title: '校园志愿活动招募志愿者',
    content:
      '<p>本周六将开展校园环境美化志愿活动，现面向全校招募志愿者 <em>30</em> 名，报名请联系各部门负责人。</p>',
  },
  {
    title: '优秀干事评选结果公示',
    content:
      '<p>经各部门推荐与综合评议，现将<strong>优秀干事</strong>拟入选名单予以公示，公示期为三个工作日。</p>',
  },
  {
    title: '读书分享会征稿启事',
    content:
      '<p>学生会读书社面向全校征集读书心得，主题不限，字数 800–1500 字，优秀稿件将在校内平台展示。</p>',
  },
  {
    title: '就业指导讲座预告',
    content:
      '<p>邀请知名企业 HR 与优秀校友分享<strong>简历制作</strong>与<strong>面试技巧</strong>，讲座免费向全校开放。</p>',
  },
  {
    title: '元旦联欢晚会节目征集',
    content:
      '<p>晚会面向全校征集歌舞、小品、乐器等节目，报名截止至本月底，欢迎有才艺的同学踊跃报名。</p>',
  },
  {
    title: '关于调整会议室使用规定的通知',
    content:
      '<p>为进一步规范学生活动场地管理，自下周起会议室预约需提前 <strong>3</strong> 个工作日申请，详见附件说明。</p>',
  },
  {
    title: '社会实践成果展示活动',
    content:
      '<p>各实践团队可将暑期社会实践成果整理成展板或 PPT，于指定日期到学生活动中心参加集中展示。</p>',
  },
];

const statuses: NewsStatus[] = [
  'DRAFT',
  'PUBLISHED',
  'PUBLISHED',
  'PUBLISHED',
  'ARCHIVED',
];

async function main() {
  const org = await prisma.organization.findFirst({
    where: { slug: 'student-union', school: { code: 'DEMO' } },
  });

  if (!org) {
    throw new Error('Organization student-union not found. Run seed first.');
  }

  let created = 0;

  for (let i = 1; i <= 100; i++) {
    const tpl = templates[(i - 1) % templates.length];
    const status = statuses[(i - 1) % statuses.length];
    const category = categories[(i - 1) % categories.length];
    const month = ((i - 1) % 12) + 1;
    const day = ((i - 1) % 28) + 1;
    const publishedAt =
      status === 'PUBLISHED'
        ? new Date(`2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T10:00:00`)
        : undefined;

    await prisma.news.create({
      data: {
        organizationId: org.id,
        schoolId: org.schoolId,
        title: `${tpl.title}（第 ${i} 期）`,
        content: tpl.content.replace(
          '</p>',
          `<br/><em>发布序号：${i}</em></p>`,
        ),
        category,
        status,
        publishedAt,
      },
    });
    created++;
  }

  const total = await prisma.news.count({
    where: { organizationId: org.id },
  });

  const published = await prisma.news.count({
    where: { organizationId: org.id, status: 'PUBLISHED' },
  });

  console.log(`Done! Created ${created} news items. Total: ${total}, published: ${published}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
