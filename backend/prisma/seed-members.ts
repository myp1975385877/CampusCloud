import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const newMembers = [
  { email: 'member21@demo.edu', name: '马晨', department: '新媒体部', position: '部长' },
  { email: 'member22@demo.edu', name: '高雅', department: '新媒体部', position: '副部长' },
  { email: 'member23@demo.edu', name: '林峰', department: '新媒体部', position: '干事' },
  { email: 'member24@demo.edu', name: '黄瑶', department: '新媒体部', position: '干事' },
  { email: 'member25@demo.edu', name: '徐刚', department: '科创部', position: '部长' },
  { email: 'member26@demo.edu', name: '邓玲', department: '科创部', position: '干事' },
  { email: 'member27@demo.edu', name: '曹阳', department: '科创部', position: '干事' },
  { email: 'member28@demo.edu', name: '彭慧', department: '志愿部', position: '部长' },
  { email: 'member29@demo.edu', name: '董伟', department: '志愿部', position: '副部长' },
  { email: 'member30@demo.edu', name: '袁莉', department: '志愿部', position: '干事' },
  { email: 'member31@demo.edu', name: '于波', department: '志愿部', position: '干事' },
  { email: 'member32@demo.edu', name: '苏娜', department: '权益部', position: '部长' },
  { email: 'member33@demo.edu', name: '潘军', department: '权益部', position: '干事' },
  { email: 'member34@demo.edu', name: '范颖', department: '权益部', position: '干事' },
  { email: 'member35@demo.edu', name: '蔡明', department: '心理部', position: '部长' },
  { email: 'member36@demo.edu', name: '丁薇', department: '心理部', position: '副部长' },
  { email: 'member37@demo.edu', name: '魏强', department: '心理部', position: '干事' },
  { email: 'member38@demo.edu', name: '薛洁', department: '实践部', position: '部长' },
  { email: 'member39@demo.edu', name: '叶磊', department: '实践部', position: '干事' },
  { email: 'member40@demo.edu', name: '阎红', department: '实践部', position: '干事' },
  { email: 'member41@demo.edu', name: '余浩', department: '监察部', position: '部长' },
  { email: 'member42@demo.edu', name: '杜娟', department: '监察部', position: '干事' },
  { email: 'member43@demo.edu', name: '戴勇', department: '监察部', position: '干事' },
  { email: 'member44@demo.edu', name: '夏琳', department: '女生部', position: '部长' },
  { email: 'member45@demo.edu', name: '钟涛', department: '女生部', position: '副部长' },
  { email: 'member46@demo.edu', name: '汪敏', department: '女生部', position: '干事' },
  { email: 'member47@demo.edu', name: '田宇', department: '男生部', position: '部长' },
  { email: 'member48@demo.edu', name: '任佳', department: '男生部', position: '干事' },
  { email: 'member49@demo.edu', name: '姜鹏', department: '男生部', position: '干事' },
  { email: 'member50@demo.edu', name: '崔雪', department: '综合部', position: '干事' },
];

async function main() {
  const org = await prisma.organization.findFirst({
    where: { slug: 'student-union', school: { code: 'DEMO' } },
  });

  if (!org) {
    throw new Error('Organization student-union not found. Run seed first.');
  }

  const password = await bcrypt.hash('123456', 10);
  let created = 0;
  let skipped = 0;

  for (const row of newMembers) {
    let user = await prisma.user.findUnique({ where: { email: row.email } });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email: row.email,
          name: row.name,
          password,
          schoolId: org.schoolId,
        },
      });
    }

    const existing = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: org.id,
          userId: user.id,
        },
      },
    });

    if (existing) {
      skipped++;
      continue;
    }

    await prisma.organizationMember.create({
      data: {
        organizationId: org.id,
        userId: user.id,
        department: row.department,
        position: row.position,
        role: 'MEMBER',
      },
    });
    created++;
  }

  const total = await prisma.organizationMember.count({
    where: { organizationId: org.id },
  });

  console.log(`Done! Created ${created}, skipped ${skipped}. Total members: ${total}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
