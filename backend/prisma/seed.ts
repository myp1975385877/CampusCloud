import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding CampusCloud database...');

  const adminPassword = await bcrypt.hash('admin123456', 10);

  const platformAdmin = await prisma.user.upsert({
    where: { email: 'admin@campuscloud.com' },
    update: {},
    create: {
      email: 'admin@campuscloud.com',
      password: adminPassword,
      name: '平台管理员',
      role: 'PLATFORM_ADMIN',
    },
  });

  const school = await prisma.school.upsert({
    where: { code: 'DEMO' },
    update: {},
    create: {
      name: '示范大学',
      code: 'DEMO',
      domain: 'demo.campuscloud.local',
    },
  });

  const schoolAdminPassword = await bcrypt.hash('school123456', 10);
  const schoolAdmin = await prisma.user.upsert({
    where: { email: 'school@demo.edu' },
    update: {},
    create: {
      email: 'school@demo.edu',
      password: schoolAdminPassword,
      name: '学校管理员',
      role: 'SCHOOL_ADMIN',
      schoolId: school.id,
    },
  });

  const org = await prisma.organization.upsert({
    where: {
      schoolId_slug: { schoolId: school.id, slug: 'student-union' },
    },
    update: { currentTerm: '第1届' },
    create: {
      schoolId: school.id,
      name: '示范大学学生会',
      slug: 'student-union',
      type: 'STUDENT_UNION',
      description: '服务同学，连接校园',
      currentTerm: '第1届',
      theme: {
        primaryColor: '#2563eb',
        secondaryColor: '#1e40af',
      },
    },
  });

  const orgAdminPassword = await bcrypt.hash('org123456', 10);
  const orgAdmin = await prisma.user.upsert({
    where: { email: 'org@demo.edu' },
    update: {},
    create: {
      email: 'org@demo.edu',
      password: orgAdminPassword,
      name: '社团管理员',
      role: 'ORG_ADMIN',
      schoolId: school.id,
    },
  });

  await prisma.organizationMember.upsert({
    where: {
      organizationId_userId: {
        organizationId: org.id,
        userId: orgAdmin.id,
      },
    },
    update: { department: '主席团', position: '主席' },
    create: {
      organizationId: org.id,
      userId: orgAdmin.id,
      role: 'ORG_ADMIN',
      position: '主席',
      department: '主席团',
    },
  });

  const deptData = [
    { name: '主席团', sortOrder: 0 },
    { name: '宣传部', sortOrder: 1 },
    { name: '外联部', sortOrder: 2 },
    { name: '文艺部', sortOrder: 3 },
  ];
  for (const d of deptData) {
    await prisma.orgDepartment.upsert({
      where: {
        organizationId_name: { organizationId: org.id, name: d.name },
      },
      update: {},
      create: { organizationId: org.id, ...d },
    });
  }

  const departments = await prisma.orgDepartment.findMany({
    where: { organizationId: org.id },
  });
  const deptMap = Object.fromEntries(departments.map((d) => [d.name, d.id]));

  const posData = [
    { name: '主席', departmentId: deptMap['主席团'], sortOrder: 0 },
    { name: '副主席', departmentId: deptMap['主席团'], sortOrder: 1 },
    { name: '部长', sortOrder: 2 },
    { name: '副部长', sortOrder: 3 },
    { name: '干事', sortOrder: 4 },
  ];
  for (const p of posData) {
    await prisma.orgPosition.upsert({
      where: {
        organizationId_name: { organizationId: org.id, name: p.name },
      },
      update: {},
      create: { organizationId: org.id, ...p },
    });
  }

  const activity = await prisma.activity.create({
    data: {
      organizationId: org.id,
      schoolId: school.id,
      title: '2026 春季招新说明会',
      description: '欢迎新同学加入学生会，了解各部门职能与招新流程。',
      location: '学生活动中心 201',
      startTime: new Date('2026-09-01T14:00:00'),
      endTime: new Date('2026-09-01T16:00:00'),
      maxParticipants: 200,
      status: 'PUBLISHED',
    },
  });

  await prisma.news.create({
    data: {
      organizationId: org.id,
      schoolId: school.id,
      title: '学生会 2026 招新启动',
      content: '<p>示范大学学生会 2026 秋季招新正式启动，欢迎全校同学踊跃报名！</p>',
      category: '招新',
      status: 'PUBLISHED',
      publishedAt: new Date(),
    },
  });

  console.log('Seed completed!');
  console.log({
    platformAdmin: platformAdmin.email,
    schoolAdmin: schoolAdmin.email,
    orgAdmin: orgAdmin.email,
    school: school.name,
    organization: org.name,
    sampleActivity: activity.title,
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
