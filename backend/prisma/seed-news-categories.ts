import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const defaultCategories = [
  { name: '通知公告', description: '组织通知与重要公告', sortOrder: 1 },
  { name: '招新动态', description: '招新相关新闻', sortOrder: 2 },
  { name: '活动报道', description: '活动回顾与报道', sortOrder: 3 },
  { name: '公示', description: '评选、财务等公示', sortOrder: 4 },
  { name: '喜报', description: '荣誉与成绩', sortOrder: 5 },
];

async function main() {
  const org = await prisma.organization.findFirst({
    where: { slug: 'student-union', school: { code: 'DEMO' } },
  });

  if (!org) {
    throw new Error('Organization not found. Run seed first.');
  }

  for (const cat of defaultCategories) {
    await prisma.newsCategory.upsert({
      where: {
        organizationId_name: { organizationId: org.id, name: cat.name },
      },
      update: {},
      create: { organizationId: org.id, ...cat },
    });
  }

  console.log(`Done! ${defaultCategories.length} news categories ready.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
