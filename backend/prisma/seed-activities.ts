import { PrismaClient, ActivityStatus } from '@prisma/client';

const prisma = new PrismaClient();

const locations = [
  '学生活动中心 201',
  '图书馆报告厅',
  '体育馆',
  '教学楼 A101',
  '食堂三楼多功能厅',
  '操场主席台',
  '艺术楼排练室',
  '创新创业园',
];

const templates = [
  { title: '新生见面会', desc: '欢迎新同学加入组织，介绍各部门职能与招新安排。' },
  { title: '部门技能培训', desc: '提升成员办公技能与团队协作能力。' },
  { title: '校园志愿活动', desc: '组织成员参与校园公益志愿服务。' },
  { title: '文体比赛', desc: '丰富校园文化生活，增进成员友谊。' },
  { title: '读书分享会', desc: '分享读书心得，营造学习氛围。' },
  { title: '就业经验分享', desc: '邀请优秀学长学姐分享求职与升学经验。' },
  { title: '团建拓展活动', desc: '增强团队凝聚力，促进成员交流。' },
  { title: '节日联欢晚会', desc: '庆祝传统节日，展示成员才艺。' },
  { title: '社会实践调研', desc: '深入社区开展调研与实践活动。' },
  { title: '创新创业沙龙', desc: '探讨创新项目，激发创业思维。' },
];

const statuses: ActivityStatus[] = [
  'DRAFT',
  'PUBLISHED',
  'PUBLISHED',
  'ONGOING',
  'COMPLETED',
  'COMPLETED',
  'CANCELLED',
];

async function main() {
  const org = await prisma.organization.findFirst({
    where: { slug: 'student-union', school: { code: 'DEMO' } },
  });

  if (!org) {
    throw new Error('Organization student-union not found. Run seed first.');
  }

  let created = 0;

  for (let i = 1; i <= 50; i++) {
    const tpl = templates[(i - 1) % templates.length];
    const status = statuses[(i - 1) % statuses.length];
    const month = ((i - 1) % 12) + 1;
    const day = ((i - 1) % 28) + 1;

    const startTime = new Date(`2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T14:00:00`);
    const endTime = new Date(startTime);
    endTime.setHours(endTime.getHours() + 2);

    await prisma.activity.create({
      data: {
        organizationId: org.id,
        schoolId: org.schoolId,
        title: `${tpl.title} #${i}`,
        description: tpl.desc,
        location: locations[(i - 1) % locations.length],
        startTime,
        endTime,
        maxParticipants: 50 + (i % 5) * 20,
        status,
      },
    });
    created++;
  }

  const total = await prisma.activity.count({
    where: { organizationId: org.id },
  });

  console.log(`Done! Created ${created} activities. Total: ${total}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
