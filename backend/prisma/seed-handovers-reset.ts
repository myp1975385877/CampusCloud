import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * 清空换届记录，重置为第1届初始状态
 */
async function main() {
  const org = await prisma.organization.findFirst({
    where: { slug: 'student-union', school: { code: 'DEMO' } },
    include: {
      members: {
        where: { status: 'ACTIVE' },
        include: { user: { select: { id: true, name: true, email: true } } },
      },
      activities: { orderBy: { startTime: 'desc' }, take: 100 },
      news: { orderBy: { createdAt: 'desc' }, take: 100 },
      files: true,
    },
  });

  if (!org) {
    throw new Error('未找到示范大学学生会，请先运行 npm run prisma:seed');
  }

  const deleted = await prisma.handover.deleteMany({
    where: { organizationId: org.id },
  });

  const filesReset = await prisma.file.updateMany({
    where: { organizationId: org.id, archived: true },
    data: { archived: false, term: null },
  });

  await prisma.organization.update({
    where: { id: org.id },
    data: { currentTerm: '第1届' },
  });

  const cadres = org.members.filter(
    (m) =>
      m.role === Role.ORG_ADMIN ||
      m.role === Role.ADVISOR ||
      (m.position && m.position.length > 0),
  );

  console.log('换届数据已重置为第1届');
  console.log({
    organization: org.name,
    currentTerm: '第1届',
    handoversDeleted: deleted.count,
    archivedFilesRestored: filesReset.count,
    activeMembers: org.members.length,
    cadres: cadres.map((c) => ({
      name: c.user.name,
      position: c.position,
      role: c.role,
    })),
    activities: org.activities.length,
    news: org.news.length,
    files: org.files.length,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
