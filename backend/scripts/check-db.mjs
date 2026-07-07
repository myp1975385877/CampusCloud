import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const [schools, orgs, users, members, activities, news] = await Promise.all([
  prisma.school.count(),
  prisma.organization.count(),
  prisma.user.count(),
  prisma.organizationMember.count(),
  prisma.activity.count(),
  prisma.news.count(),
]);

const sampleSchools = await prisma.school.findMany({
  select: { code: true, name: true },
});
const sampleOrgs = await prisma.organization.findMany({
  select: { name: true, slug: true, status: true },
  take: 10,
});

console.log(
  JSON.stringify(
    {
      counts: { schools, orgs, users, members, activities, news },
      schools: sampleSchools,
      orgs: sampleOrgs,
    },
    null,
    2,
  ),
);

await prisma.$disconnect();
