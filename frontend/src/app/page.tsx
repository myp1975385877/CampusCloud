import Link from "next/link";

const features = [
  {
    title: "社团官网",
    desc: "自动生成组织官网，支持自定义主题与域名，招新、新闻、成员一站展示。",
  },
  {
    title: "成员管理",
    desc: "成员信息维护、Excel 导入导出、角色分配与 RBAC 权限控制。",
  },
  {
    title: "活动管理",
    desc: "活动发布、在线报名、二维码签到、请假审批与数据统计。",
  },
  {
    title: "换届交接",
    desc: "干部交接、一键换届、历史资料与数据完整保留。",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
              云
            </div>
            <span className="text-lg font-semibold">校园云 CampusCloud</span>
          </div>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/login" className="text-slate-600 hover:text-blue-600">
              登录
            </Link>
            <Link
              href="/login"
              className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
            >
              开始使用
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 py-20 text-center">
          <p className="mb-4 text-sm font-medium uppercase tracking-wider text-blue-600">
            高校学生组织 SaaS 平台
          </p>
          <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight tracking-tight md:text-5xl">
            让学生组织管理
            <span className="text-blue-600"> 更简单、更传承</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600">
            面向学生会、团委、协会与社团，提供成员管理、活动组织、官网展示、资料沉淀与换届交接的一体化解决方案。
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link
              href="/login"
              className="rounded-xl bg-blue-600 px-6 py-3 font-medium text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700"
            >
              进入管理后台
            </Link>
            <Link
              href="/site/demo/student-union"
              className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-medium text-slate-700 hover:bg-slate-50"
            >
              查看示例官网
            </Link>
          </div>
        </section>

        <section className="border-t border-slate-200 bg-white py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-center text-2xl font-bold">核心功能</h2>
            <p className="mt-2 text-center text-slate-600">
              多租户架构：平台 → 学校 → 组织，数据安全隔离
            </p>
            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {features.map((f) => (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200 p-6 transition hover:border-blue-200 hover:shadow-md"
                >
                  <h3 className="text-lg font-semibold text-blue-700">{f.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="mx-auto max-w-6xl px-6">
            <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-blue-800 p-10 text-white">
              <h2 className="text-2xl font-bold">技术架构</h2>
              <div className="mt-6 grid gap-4 text-sm md:grid-cols-3">
                <div className="rounded-xl bg-white/10 p-4">
                  <p className="font-medium">前端</p>
                  <p className="mt-1 text-blue-100">Next.js + React + TypeScript + Tailwind</p>
                </div>
                <div className="rounded-xl bg-white/10 p-4">
                  <p className="font-medium">后端</p>
                  <p className="mt-1 text-blue-100">NestJS + Prisma + MySQL + JWT/RBAC</p>
                </div>
                <div className="rounded-xl bg-white/10 p-4">
                  <p className="font-medium">部署</p>
                  <p className="mt-1 text-blue-100">Docker + 阿里云 ECS + OSS</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
        © 2026 校园云 CampusCloud · 高校学生组织数字化管理平台
      </footer>
    </div>
  );
}
