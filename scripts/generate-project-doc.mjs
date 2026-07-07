import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  ShadingType,
} from "docx";
import { writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = join(__dirname, "..", "项目说明文档.docx");

function h1(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)] });
}
function h2(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(text)] });
}
function h3(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(text)] });
}
function p(text, opts = {}) {
  return new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text, ...opts })],
  });
}
function bullet(text) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 60 },
    children: [new TextRun(text)],
  });
}
function code(text) {
  return new Paragraph({
    spacing: { after: 80 },
    children: [new TextRun({ text, font: "Consolas", size: 20 })],
  });
}

function table(headers, rows) {
  const headerCells = headers.map(
    (h) =>
      new TableCell({
        shading: { type: ShadingType.CLEAR, fill: "E8EEF4" },
        children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })],
      }),
  );
  const dataRows = rows.map(
    (row) =>
      new TableRow({
        children: row.map(
          (cell) =>
            new TableCell({
              children: [new Paragraph({ children: [new TextRun(String(cell))] })],
            }),
        ),
      }),
  );
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: headerCells }), ...dataRows],
  });
}

const doc = new Document({
  creator: "CampusCloud",
  title: "校园云 CampusCloud 项目说明文档",
  description: "CampusCloud 项目技术说明与使用指南",
  sections: [
    {
      properties: {},
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 },
          children: [
            new TextRun({ text: "校园云 CampusCloud", bold: true, size: 48 }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 600 },
          children: [new TextRun({ text: "项目说明文档", size: 36 })],
        }),
        p("版本：1.0  |  更新日期：2026年6月"),
        p(""),

        h1("一、项目概述"),
        p(
          "校园云（CampusCloud）是面向高校学生组织的 SaaS 数字化管理平台，服务学生会、团委、协会与社团。系统采用前后端分离架构，支持多学校、多组织的多租户管理，涵盖成员管理、活动发布、新闻公告、资料库、换届交接、数据统计等核心功能。",
        ),

        h1("二、技术栈"),
        h2("2.1 整体架构"),
        table(
          ["层级", "技术"],
          [
            ["前端", "Next.js 16 + React 19 + TypeScript"],
            ["样式", "Tailwind CSS 4"],
            ["后端", "NestJS 11 + TypeScript"],
            ["数据库", "MySQL 8"],
            ["ORM", "Prisma 6"],
            ["认证", "JWT + Passport + RBAC 角色权限"],
            ["文件存储", "本地磁盘（预留阿里云 OSS 接口）"],
            ["部署", "Docker + 阿里云 ECS（可选）"],
          ],
        ),
        p(""),

        h2("2.2 前端技术（frontend/）"),
        bullet("框架：Next.js 16（App Router，开发模式使用 Turbopack）"),
        bullet("UI：React 19 + Tailwind CSS 4"),
        bullet("语言：TypeScript 5"),
        bullet("富文本编辑器：TipTap（新闻、公告等内容编辑）"),
        bullet("Excel 导出：exceljs / xlsx"),
        bullet("二维码：qrcode（活动签到）"),
        bullet("中文处理：pinyin-pro"),

        h2("2.3 后端技术（backend/）"),
        bullet("框架：NestJS 11（模块化 REST API）"),
        bullet("数据访问：Prisma ORM"),
        bullet("参数校验：class-validator + class-transformer"),
        bullet("安全：bcrypt 密码加密、JWT 鉴权"),
        bullet("文件上传：Multer（Logo、资料等本地存储）"),
        bullet("测试：Jest"),

        h1("三、项目结构"),
        code("CampusCloud/"),
        code("├── backend/          # NestJS API 服务"),
        code("├── frontend/         # Next.js 前端应用"),
        code("├── docker-compose.yml"),
        code("├── README.md"),
        code("└── 项目说明文档.docx"),
        p(""),

        h1("四、多租户架构"),
        p("系统采用三层多租户模型："),
        code("平台 (Platform)"),
        code("  └── 学校 (School)          ← school_id"),
        code("        └── 组织 (Organization)  ← organization_id"),
        code("              ├── 成员"),
        code("              ├── 活动"),
        code("              ├── 新闻"),
        code("              ├── 资料库"),
        code("              └── 换届记录"),
        p(""),

        h1("五、用户角色"),
        table(
          ["角色代码", "说明"],
          [
            ["PLATFORM_ADMIN", "平台管理员，管理所有学校"],
            ["SCHOOL_ADMIN", "学校管理员，管理本校组织与全校事务"],
            ["ADVISOR", "指导老师，审批与监督"],
            ["ORG_ADMIN", "社团/组织管理员，日常运营"],
            ["MEMBER", "普通成员，参与活动"],
          ],
        ),
        p(""),

        h1("六、核心功能模块"),
        h2("6.1 学校管理端（/school）"),
        bullet("组织管理：创建、编辑、停用本校组织"),
        bullet("组织审批：审批新组织入驻申请"),
        bullet("全校活动管理：查看全校活动，活动发布审批开关"),
        bullet("活动日历：月/周/日/范围视图，全校活动一览"),
        bullet("全校成员管理：按组织筛选、分页、Excel 导出"),
        bullet("指导老师管理：增删改查、绑定组织、重置密码"),
        bullet("新闻审核：审批组织新闻，可配置是否需审批"),
        bullet("公告发布：发布全校公告，同步至所有组织官网"),
        bullet("换届审批：查看各组织届别成员名册与交接历史"),
        bullet("数据统计中心：成员、活动、新闻等统计可视化"),

        h2("6.2 组织管理后台（/dashboard）"),
        bullet("成员管理：组织架构、部门职位、Excel 导入"),
        bullet("活动管理：发布、报名审批、签到、请假"),
        bullet("新闻管理：富文本编辑、分类、发布/提交审批"),
        bullet("资料库：文件分类、上传下载、归档"),
        bullet("换届管理：届别交接与数据快照"),
        bullet("加入申请：招新报名审批"),
        bullet("站点设置：Logo、主题色、官网名称"),

        h2("6.3 组织公开官网（/site/[schoolCode]/[orgSlug]）"),
        bullet("组织首页：Banner、快捷入口、全校公告、新闻、活动"),
        bullet("全校公告：学校发布的公告列表与详情"),
        bullet("新闻中心：已发布新闻列表与详情"),
        bullet("资料下载：公开文件浏览与下载"),
        bullet("加入我们：在线报名申请"),

        h1("七、核心 API 模块"),
        table(
          ["模块", "路径前缀", "功能"],
          [
            ["认证", "/api/auth", "注册、登录、个人信息"],
            ["学校", "/api/schools", "学校 CRUD、公开查询"],
            ["组织", "/api/organizations", "组织管理、公开官网数据"],
            ["成员", "/api/members", "成员管理、Excel 导入"],
            ["活动", "/api/activities", "发布、报名、签到、请假"],
            ["新闻", "/api/news", "富文本新闻发布与公开查询"],
            ["公告", "/api/announcements", "全校公告公开查询"],
            ["学校门户", "/api/school-portal", "学校端管理与审批"],
            ["文件", "/api/files", "资料库管理"],
            ["换届", "/api/handovers", "换届交接"],
            ["通知", "/api/notifications", "站内消息"],
            ["统计", "/api/stats", "数据可视化"],
          ],
        ),
        p(""),

        h1("八、前端主要页面"),
        table(
          ["路径", "说明"],
          [
            ["/", "平台首页"],
            ["/login", "登录页"],
            ["/school", "学校管理后台"],
            ["/dashboard", "组织管理后台"],
            ["/site/[schoolCode]/[orgSlug]", "组织公开官网"],
            ["/site/.../announcements", "全校公告列表"],
            ["/site/.../news", "新闻中心"],
          ],
        ),
        p(""),

        h1("九、快速开始"),
        h2("9.1 前置条件"),
        bullet("Node.js 20+"),
        bullet("MySQL 8（创建数据库 campuscloud）"),

        h2("9.2 配置数据库"),
        p("在后端 backend/.env 中配置："),
        code('DATABASE_URL="mysql://root:123456@localhost:3306/campuscloud"'),

        h2("9.3 启动后端"),
        code("cd backend"),
        code("npm install"),
        code("npx prisma migrate dev"),
        code("npm run prisma:seed"),
        code("npm run start:dev"),
        p("API 地址：http://localhost:3001/api"),

        h2("9.4 启动前端"),
        code("cd frontend"),
        code("npm install"),
        code("npm run dev"),
        p("前端地址：http://localhost:3000"),

        h2("9.5 Docker 部署（可选）"),
        code("docker-compose up -d"),

        h1("十、演示账号"),
        table(
          ["角色", "邮箱", "密码"],
          [
            ["平台管理员", "admin@campuscloud.com", "admin123456"],
            ["学校管理员", "school@demo.edu", "school123456"],
            ["社团管理员", "org@demo.edu", "org123456"],
          ],
        ),
        p(""),

        h1("十一、开发端口"),
        table(
          ["服务", "地址"],
          [
            ["前端", "http://localhost:3000"],
            ["后端 API", "http://localhost:3001/api"],
          ],
        ),
        p(""),

        h1("十二、后续开发计划"),
        bullet("阿里云 OSS 文件上传集成"),
        bullet("Excel 导入导出界面增强"),
        bullet("活动二维码签到移动端优化"),
        bullet("邮件 / 企业微信 / 公众号通知"),
        bullet("自定义域名与主题配置 UI"),
        bullet("平台管理后台（学校审批）完善"),
        bullet("年度考核系统完整实现"),

        p(""),
        p("—— 文档完 ——", { italics: true }),
      ],
    },
  ],
});

const buffer = await Packer.toBuffer(doc);
writeFileSync(outPath, buffer);
console.log("Generated:", outPath);
