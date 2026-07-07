import { PrismaClient, FileVisibility } from '@prisma/client';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();

const defaultCategories = [
  { name: '招新资料', description: '招新宣传、报名表等', isArchive: false, sortOrder: 1 },
  { name: '会议纪要', description: '例会、部门会议记录', isArchive: false, sortOrder: 2 },
  { name: '活动策划', description: '活动策划案、流程文档', isArchive: false, sortOrder: 3 },
  { name: '财务公示', description: '经费使用、报销公示', isArchive: false, sortOrder: 4 },
  { name: '制度规范', description: '章程、管理办法', isArchive: false, sortOrder: 5 },
  { name: '历史档案', description: '往届资料沉淀归档', isArchive: true, sortOrder: 10 },
];

const sampleFiles: Array<{
  name: string;
  category: string;
  description: string;
  mimeType: string;
  visibility: FileVisibility;
  archived?: boolean;
  term?: string;
  sizeKb: number;
}> = [
  { name: '2026春季招新宣传册.pdf', category: '招新资料', description: '面向新生的招新介绍与部门简介', mimeType: 'application/pdf', visibility: 'PUBLIC', sizeKb: 2450 },
  { name: '部门招新报名表.docx', category: '招新资料', description: '各部门统一报名表模板', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', visibility: 'MEMBERS', sizeKb: 128 },
  { name: '招新面试评分表.xlsx', category: '招新资料', description: '结构化面试打分参考', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', visibility: 'ADMIN_ONLY', sizeKb: 86 },
  { name: '第1届第3次例会纪要.docx', category: '会议纪要', description: '2026年3月全体例会记录', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', visibility: 'MEMBERS', sizeKb: 52 },
  { name: '宣传部周例会纪要.pdf', category: '会议纪要', description: '宣传部第12周工作汇报', mimeType: 'application/pdf', visibility: 'MEMBERS', sizeKb: 340 },
  { name: '主席团月度会议纪要.docx', category: '会议纪要', description: '主席团3月工作总结与计划', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', visibility: 'ADMIN_ONLY', sizeKb: 78 },
  { name: '校园歌手大赛策划案.docx', category: '活动策划', description: '2026校园歌手大赛完整方案', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', visibility: 'MEMBERS', sizeKb: 512 },
  { name: '志愿活动执行手册.pdf', category: '活动策划', description: '社区志愿服务流程与注意事项', mimeType: 'application/pdf', visibility: 'MEMBERS', sizeKb: 890 },
  { name: '读书分享会流程表.xlsx', category: '活动策划', description: '活动当天时间节点与分工', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', visibility: 'MEMBERS', sizeKb: 45 },
  { name: '春季运动会赞助方案.pptx', category: '活动策划', description: '对外招商赞助推介材料', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', visibility: 'ADMIN_ONLY', sizeKb: 3200 },
  { name: '2026年1月财务公示.xlsx', category: '财务公示', description: '1月收支明细与余额说明', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', visibility: 'PUBLIC', sizeKb: 156 },
  { name: '2026年2月财务公示.xlsx', category: '财务公示', description: '2月收支明细与余额说明', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', visibility: 'PUBLIC', sizeKb: 162 },
  { name: '活动经费报销指南.pdf', category: '财务公示', description: '报销流程、票据要求与审批节点', mimeType: 'application/pdf', visibility: 'MEMBERS', sizeKb: 420 },
  { name: '学生会章程（2026版）.pdf', category: '制度规范', description: '最新修订版组织章程', mimeType: 'application/pdf', visibility: 'PUBLIC', sizeKb: 680 },
  { name: '干部考核管理办法.docx', category: '制度规范', description: '干部履职考核标准与流程', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', visibility: 'MEMBERS', sizeKb: 95 },
  { name: '资料库使用规范.pdf', category: '制度规范', description: '资料上传、分类与权限说明', mimeType: 'application/pdf', visibility: 'MEMBERS', sizeKb: 210 },
  { name: '新媒体运营手册.docx', category: '制度规范', description: '公众号、视频号内容规范', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', visibility: 'ADMIN_ONLY', sizeKb: 380 },
  { name: '部门工作交接清单.xlsx', category: '制度规范', description: '换届前后事项交接模板', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', visibility: 'ADMIN_ONLY', sizeKb: 64 },
  { name: '招新宣传素材包.zip', category: '招新资料', description: '海报、横幅、短视频脚本合集', mimeType: 'application/zip', visibility: 'MEMBERS', sizeKb: 15600 },
  { name: '校园地图与活动场地指引.pdf', category: '活动策划', description: '常用活动场地位置与容量说明', mimeType: 'application/pdf', visibility: 'PUBLIC', sizeKb: 1850 },
];

async function main() {
  const org = await prisma.organization.findFirst({
    where: { slug: 'student-union', school: { code: 'DEMO' } },
  });
  if (!org) {
    throw new Error('未找到示范大学学生会，请先运行 npm run prisma:seed');
  }

  const uploader =
    (await prisma.user.findUnique({ where: { email: 'org@demo.edu' } })) ??
    (await prisma.user.findFirst({ where: { role: 'ORG_ADMIN', schoolId: org.schoolId } }));
  if (!uploader) {
    throw new Error('未找到上传用户 org@demo.edu');
  }

  for (const cat of defaultCategories) {
    await prisma.fileCategory.upsert({
      where: { organizationId_name: { organizationId: org.id, name: cat.name } },
      update: {},
      create: { organizationId: org.id, ...cat },
    });
  }

  const categories = await prisma.fileCategory.findMany({
    where: { organizationId: org.id },
  });
  const catMap = Object.fromEntries(categories.map((c) => [c.name, c.id]));

  const uploadDir = join(process.cwd(), 'uploads', org.id);
  mkdirSync(uploadDir, { recursive: true });

  let created = 0;
  let skipped = 0;

  for (const item of sampleFiles) {
    const existing = await prisma.file.findFirst({
      where: { organizationId: org.id, name: item.name },
    });
    if (existing) {
      skipped++;
      continue;
    }

    const id = randomUUID();
    const ext = item.name.split('.').pop() ?? 'txt';
    const storagePath = join(uploadDir, `${id}.${ext}`);
    const content = [
      `CampusCloud 演示资料`,
      `文件名：${item.name}`,
      `分类：${item.category}`,
      `说明：${item.description}`,
      `生成时间：${new Date().toISOString()}`,
    ].join('\n');
    writeFileSync(storagePath, content, 'utf-8');

    await prisma.file.create({
      data: {
        id,
        organizationId: org.id,
        schoolId: org.schoolId,
        name: item.name,
        url: `/api/files/${id}/download`,
        mimeType: item.mimeType,
        category: item.category,
        categoryId: catMap[item.category],
        description: item.description,
        archived: item.archived ?? false,
        term: item.term,
        storagePath,
        size: item.sizeKb * 1024,
        uploadedById: uploader.id,
        visibility: item.visibility,
      },
    });
    created++;
  }

  const total = await prisma.file.count({ where: { organizationId: org.id } });
  console.log(`资料库种子完成：新增 ${created} 条，跳过 ${skipped} 条（已存在）`);
  console.log(`当前 ${org.name} 资料总数：${total}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
