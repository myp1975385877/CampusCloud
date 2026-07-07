import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const defaultCategories = [
  { name: '招新资料', description: '招新宣传、报名表等', isArchive: false, sortOrder: 1 },
  { name: '会议纪要', description: '例会、部门会议记录', isArchive: false, sortOrder: 2 },
  { name: '活动策划', description: '活动策划案、流程文档', isArchive: false, sortOrder: 3 },
  { name: '财务公示', description: '经费使用、报销公示', isArchive: false, sortOrder: 4 },
  { name: '制度规范', description: '章程、管理办法', isArchive: false, sortOrder: 5 },
  { name: '历史档案', description: '往届资料沉淀归档', isArchive: true, sortOrder: 10 },
];

async function main() {
  const org = await prisma.organization.findFirst({
    where: { slug: 'student-union', school: { code: 'DEMO' } },
  });

  if (!org) {
    throw new Error('Organization not found. Run seed first.');
  }

  let created = 0;
  for (const cat of defaultCategories) {
    await prisma.fileCategory.upsert({
      where: {
        organizationId_name: { organizationId: org.id, name: cat.name },
      },
      update: {},
      create: { organizationId: org.id, ...cat },
    });
    created++;
  }

  console.log(`Done! ${created} file categories ready for ${org.name}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
