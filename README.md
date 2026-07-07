# 校园云 CampusCloud

面向高校学生组织的 SaaS 数字化管理平台，服务学生会、团委、协会与社团。

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Next.js 16 + React + TypeScript + Tailwind CSS |
| 后端 | NestJS + Prisma ORM |
| 数据库 | MySQL 8 |
| 认证 | JWT + RBAC 角色权限 |
| 文件存储 | 阿里云 OSS（预留接口） |
| 部署 | Docker + 阿里云 ECS |

## 项目结构

```
CampusCloud/
├── backend/          # NestJS API 服务
├── frontend/         # Next.js 前端
├── docker-compose.yml
└── README.md
```

## 多租户架构

```
平台 (Platform)
  └── 学校 (School)          ← school_id
        └── 组织 (Organization)  ← organization_id
              ├── 成员
              ├── 活动
              ├── 新闻
              ├── 资料库
              └── 换届记录
```

## 用户角色

- **PLATFORM_ADMIN** — 平台管理员，管理所有学校
- **SCHOOL_ADMIN** — 学校管理员，管理本校组织
- **ADVISOR** — 指导老师，审批与监督
- **ORG_ADMIN** — 社团管理员，日常运营
- **MEMBER** — 普通成员，参与活动

## 快速开始

### 前置条件

- Node.js 20+
- MySQL 8（已创建数据库 `campuscloud`）

### 1. 配置数据库

后端 `.env` 已配置：

```
DATABASE_URL="mysql://root:123456@localhost:3306/campuscloud"
```

### 2. 启动后端

```bash
cd backend
npm install
npx prisma migrate dev
npm run prisma:seed
npm run start:dev
```

API 地址：http://localhost:3001/api

### 3. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端地址：http://localhost:3000

### 4. Docker 部署（可选）

```bash
docker-compose up -d
```

## 演示账号

| 角色 | 邮箱 | 密码 |
|------|------|------|
| 平台管理员 | admin@campuscloud.com | admin123456 |
| 学校管理员 | school@demo.edu | school123456 |
| 社团管理员 | org@demo.edu | org123456 |

## 核心 API 模块

| 模块 | 路径前缀 | 功能 |
|------|----------|------|
| 认证 | `/api/auth` | 注册、登录、个人信息 |
| 学校 | `/api/schools` | 学校 CRUD、公开查询 |
| 组织 | `/api/organizations` | 组织管理、公开官网数据 |
| 成员 | `/api/members` | 成员管理、Excel 导入 |
| 活动 | `/api/activities` | 发布、报名、签到、请假 |
| 新闻 | `/api/news` | 富文本新闻发布 |
| 文件 | `/api/files` | 资料库管理 |
| 换届 | `/api/handovers` | 换届交接 |
| 通知 | `/api/notifications` | 站内消息 |
| 统计 | `/api/stats` | 数据可视化 |

## 前端页面

- `/` — 平台首页
- `/login` — 登录页
- `/dashboard` — 管理后台
- `/site/[schoolCode]/[orgSlug]` — 组织公开官网

示例官网：http://localhost:3000/site/demo/student-union

## 后续开发计划

- [ ] 阿里云 OSS 文件上传集成
- [ ] 富文本编辑器（新闻模块）
- [ ] Excel 导入导出前端界面
- [ ] 活动二维码签到移动端
- [ ] 邮件 / 企业微信 / 公众号通知
- [ ] 自定义域名与主题配置 UI
- [ ] 平台管理后台（学校审批）
