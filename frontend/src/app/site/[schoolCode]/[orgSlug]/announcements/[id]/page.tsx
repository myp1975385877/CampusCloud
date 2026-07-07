import Link from "next/link";
import {
  getOrgSiteContext,
  getPublicAnnouncement,
  formatNewsDate,
} from "@/lib/org-site";

interface AnnouncementDetailPageProps {
  params: Promise<{ schoolCode: string; orgSlug: string; id: string }>;
}

export default async function AnnouncementDetailPage({
  params,
}: AnnouncementDetailPageProps) {
  const { schoolCode, orgSlug, id } = await params;
  const ctx = await getOrgSiteContext(schoolCode, orgSlug);

  if (!ctx) {
    return (
      <div className="portal-container py-20 text-center text-slate-500">
        页面未找到
      </div>
    );
  }

  const announcement = await getPublicAnnouncement(id);

  if (!announcement || announcement.schoolId !== ctx.schoolId) {
    return (
      <div className="portal-container py-20 text-center">
        <p className="text-slate-500">公告不存在或未发布</p>
        <Link
          href={`${ctx.basePath}/announcements`}
          className="mt-4 inline-block text-sm text-blue-600 hover:underline"
        >
          返回公告列表
        </Link>
      </div>
    );
  }

  const date = formatNewsDate(
    announcement.publishedAt ?? announcement.createdAt,
  );
  const { basePath, primary, schoolName } = ctx;

  return (
    <div className="portal-container py-8 sm:py-12">
      <nav className="mb-6 text-sm text-slate-500">
        <Link href={basePath} className="hover:text-blue-600">
          首页
        </Link>
        <span className="mx-2">/</span>
        <Link href={`${basePath}/announcements`} className="hover:text-blue-600">
          全校公告
        </Link>
        <span className="mx-2">/</span>
        <span className="text-slate-800">正文</span>
      </nav>

      <article className="mx-auto max-w-4xl rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-8 sm:px-10 sm:py-10">
          <span
            className="inline-block rounded px-2.5 py-1 text-xs font-medium text-white"
            style={{ backgroundColor: primary }}
          >
            全校公告
          </span>
          <h1 className="mt-4 text-2xl font-bold leading-snug text-slate-900 sm:text-3xl">
            {announcement.title}
          </h1>
          <p className="mt-4 text-sm text-slate-500">
            {schoolName} · 发布时间：{date.full}
          </p>
        </div>
        <div
          className="rich-text-content px-6 py-8 sm:px-10 sm:py-10"
          dangerouslySetInnerHTML={{ __html: announcement.content }}
        />
        <div className="border-t border-slate-100 px-6 py-5 sm:px-10">
          <Link
            href={`${basePath}/announcements`}
            className="text-sm font-medium hover:underline"
            style={{ color: primary }}
          >
            ← 返回公告列表
          </Link>
        </div>
      </article>
    </div>
  );
}
