import Link from "next/link";
import { getOrgSiteContext, getPublicNews, formatNewsDate } from "@/lib/org-site";

interface NewsDetailPageProps {
  params: Promise<{ schoolCode: string; orgSlug: string; id: string }>;
}

export default async function NewsDetailPage({ params }: NewsDetailPageProps) {
  const { schoolCode, orgSlug, id } = await params;
  const ctx = await getOrgSiteContext(schoolCode, orgSlug);

  if (!ctx) {
    return <div className="portal-container py-20 text-center text-slate-500">页面未找到</div>;
  }

  const news = await getPublicNews(id);

  if (!news) {
    return (
      <div className="portal-container py-20 text-center">
        <p className="text-slate-500">新闻不存在或未发布</p>
        <Link href={`${ctx.basePath}/news`} className="mt-4 inline-block text-sm text-blue-600 hover:underline">
          返回新闻中心
        </Link>
      </div>
    );
  }

  const date = formatNewsDate(news.publishedAt ?? news.createdAt);
  const { basePath, primary } = ctx;

  return (
    <div className="portal-container py-8 sm:py-12">
      <nav className="mb-6 text-sm text-slate-500">
        <Link href={basePath} className="hover:text-blue-600">首页</Link>
        <span className="mx-2">/</span>
        <Link href={`${basePath}/news`} className="hover:text-blue-600">新闻中心</Link>
        <span className="mx-2">/</span>
        <span className="text-slate-800">正文</span>
      </nav>

      <article className="mx-auto max-w-4xl rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-8 sm:px-10 sm:py-10">
          {news.category && (
            <span
              className="inline-block rounded px-2.5 py-1 text-xs font-medium text-white"
              style={{ backgroundColor: primary }}
            >
              {news.category}
            </span>
          )}
          <h1 className="mt-4 text-2xl font-bold leading-snug text-slate-900 sm:text-3xl">
            {news.title}
          </h1>
          <p className="mt-4 text-sm text-slate-500">
            发布时间：{date.full}
          </p>
        </div>
        <div
          className="rich-text-content px-6 py-8 sm:px-10 sm:py-10"
          dangerouslySetInnerHTML={{ __html: news.content }}
        />
        <div className="border-t border-slate-100 px-6 py-5 sm:px-10">
          <Link
            href={`${basePath}/news`}
            className="text-sm font-medium hover:underline"
            style={{ color: primary }}
          >
            ← 返回新闻列表
          </Link>
        </div>
      </article>
    </div>
  );
}
