import Link from "next/link";
import { OrgQuickLinks } from "@/components/site/OrgQuickLinks";
import { PortalNewsRow } from "@/components/site/PortalNewsRow";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import { RichTextExcerpt } from "@/components/shared/RichTextContent";
import { OrgPortalCarousel } from "@/components/site/OrgPortalCarousel";
import {
  buildManagedCarouselSlides,
  buildPortalCarouselSlides,
} from "@/lib/portal-carousel";
import { getOrgSiteContext, resolveOrgLogoUrl } from "@/lib/org-site";
import { hexToRgba } from "@/lib/color";

interface SitePageProps {
  params: Promise<{ schoolCode: string; orgSlug: string }>;
}

function formatActivityDate(iso: string) {
  const d = new Date(iso);
  return {
    day: d.getDate(),
    month: d.toLocaleDateString("zh-CN", { month: "short" }),
    full: d.toLocaleString("zh-CN", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }),
  };
}

function PortalSectionTitle({
  title,
  moreHref,
  primary,
}: {
  title: string;
  moreHref?: string;
  primary: string;
}) {
  return (
    <div className="mb-5 flex items-end justify-between border-b-2 pb-2" style={{ borderColor: primary }}>
      <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      {moreHref && (
        <Link href={moreHref} className="text-sm hover:underline" style={{ color: primary }}>
          更多 →
        </Link>
      )}
    </div>
  );
}

export default async function OrgPortalHomePage({ params }: SitePageProps) {
  const { schoolCode, orgSlug } = await params;
  const ctx = await getOrgSiteContext(schoolCode, orgSlug);

  if (!ctx) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-6">
        <div className="max-w-sm rounded-xl border bg-white p-10 text-center shadow-sm">
          <h1 className="text-lg font-semibold">页面未找到</h1>
          <p className="mt-2 text-sm text-slate-500">该组织官网不存在或尚未开放</p>
          <Link href="/" className="mt-6 inline-block rounded-lg bg-slate-900 px-5 py-2.5 text-sm text-white">
            返回首页
          </Link>
        </div>
      </div>
    );
  }

  const { org, basePath, primary, primaryDark, schoolName, siteName } = ctx;
  const news = org.news ?? [];
  const announcements = org.schoolAnnouncements ?? [];
  const activities = org.activities ?? [];
  const members = org.members ?? [];
  const leaders = members.slice(0, 8);
  const memberCount = org._count?.members ?? members.length;
  const newsCount = org._count?.news ?? news.length;
  const description = org.description ?? "欢迎访问我们的官方网站";

  const managedCarousel = org.carouselSlides ?? [];
  const carouselSlides =
    managedCarousel.length > 0
      ? buildManagedCarouselSlides(managedCarousel, resolveOrgLogoUrl)
      : buildPortalCarouselSlides({
          siteName,
          schoolName,
          description,
          basePath,
          announcements,
          news,
          activities,
        });

  return (
    <>
      <OrgPortalCarousel
        slides={carouselSlides}
        primary={primary}
        primaryDark={primaryDark}
      />

      <OrgQuickLinks basePath={basePath} primary={primary} />

      {/* 主内容区：全校公告 + 新闻 + 侧栏 */}
      <section className="portal-container py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-10">
            {announcements.length > 0 && (
              <div>
                <PortalSectionTitle
                  title="全校公告"
                  moreHref={`${basePath}/announcements`}
                  primary={primary}
                />
                <div className="space-y-4">
                  <PortalNewsRow
                    {...announcements[0]}
                    category="全校公告"
                    href={`${basePath}/announcements/${announcements[0].id}`}
                    primary={primary}
                    featured
                  />
                  {announcements.length > 1 && (
                    <div className="rounded-lg border border-slate-200 bg-white px-4 sm:px-6">
                      {announcements.slice(1, 5).map((a) => (
                        <PortalNewsRow
                          key={a.id}
                          {...a}
                          category="全校公告"
                          href={`${basePath}/announcements/${a.id}`}
                          primary={primary}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
            <PortalSectionTitle title="新闻公告" moreHref={`${basePath}/news`} primary={primary} />
            {news.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">暂无已发布新闻</p>
            ) : (
              <div className="space-y-4">
                <PortalNewsRow
                  {...news[0]}
                  href={`${basePath}/news/${news[0].id}`}
                  primary={primary}
                  featured
                />
                <div className="rounded-lg border border-slate-200 bg-white px-4 sm:px-6">
                  {news.slice(1, 8).map((n) => (
                    <PortalNewsRow
                      key={n.id}
                      {...n}
                      href={`${basePath}/news/${n.id}`}
                      primary={primary}
                    />
                  ))}
                </div>
              </div>
            )}
            </div>
          </div>

          <aside className="space-y-6">
            {/* 数据概览 */}
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <PortalSectionTitle title="数据概览" primary={primary} />
              <div className="grid grid-cols-3 gap-3 text-center">
                {[
                  { label: "成员", value: memberCount },
                  { label: "新闻", value: newsCount },
                  { label: "活动", value: org._count?.activities ?? activities.length },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg bg-slate-50 py-3">
                    <p className="text-xl font-bold" style={{ color: primary }}>{s.value}</p>
                    <p className="text-xs text-slate-500">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 近期活动 */}
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <PortalSectionTitle title="近期活动" moreHref={`${basePath}#activities`} primary={primary} />
              {activities.length === 0 ? (
                <p className="text-sm text-slate-500">暂无活动</p>
              ) : (
                <ul className="space-y-3">
                  {activities.slice(0, 5).map((a) => {
                    const d = formatActivityDate(a.startTime);
                    return (
                      <li key={a.id} className="flex gap-3 text-sm">
                        <div
                          className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded text-white"
                          style={{ backgroundColor: primary }}
                        >
                          <span className="text-sm font-bold leading-none">{d.day}</span>
                          <span className="text-[9px] opacity-80">{d.month}</span>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">{a.title}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{a.location ?? d.full}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </section>

      {/* 组织概况 */}
      <section id="about" className="border-y border-slate-200 bg-white py-12 sm:py-16">
        <div className="portal-container">
          <PortalSectionTitle title="组织概况" primary={primary} />
          <div className="grid gap-8 lg:grid-cols-5">
            <div
              className="flex items-center justify-center rounded-xl p-10 text-white lg:col-span-2"
              style={{ background: `linear-gradient(145deg, ${primaryDark}, ${primary})` }}
            >
              <div className="text-center">
                <p className="text-5xl font-bold">{memberCount}+</p>
                <p className="mt-2 text-sm opacity-80">活跃成员</p>
                <p className="mt-6 text-2xl font-bold">{siteName}</p>
                <p className="mt-1 text-sm opacity-70">{schoolName}</p>
              </div>
            </div>
            <div className="lg:col-span-3">
              <p className="text-lg leading-relaxed text-slate-600">{description}</p>
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {["服务广大同学", "丰富校园文化", "培养骨干人才", "传承组织精神"].map((t) => (
                  <div
                    key={t}
                    className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 px-4 py-3"
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: primary }}
                    >
                      ✓
                    </span>
                    <span className="text-sm font-medium text-slate-700">{t}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 活动专栏 */}
      <section id="activities" className="portal-container py-12 sm:py-16">
        <PortalSectionTitle title="活动专栏" moreHref={`${basePath}/activities`} primary={primary} />
        {activities.length === 0 ? (
          <p className="text-center text-sm text-slate-500">暂无已发布活动</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activities.slice(0, 6).map((a) => {
              const d = formatActivityDate(a.startTime);
              return (
                <div
                  key={a.id}
                  className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                >
                  <div className="px-5 py-3 text-sm font-medium text-white" style={{ backgroundColor: primary }}>
                    {d.full}
                  </div>
                  <div className="p-5">
                    <h3 className="font-bold text-slate-900">{a.title}</h3>
                    {a.description && (
                      <p className="mt-2 text-sm text-slate-600 line-clamp-2">{a.description}</p>
                    )}
                    {a.location && (
                      <p className="mt-3 text-xs text-slate-500">📍 {a.location}</p>
                    )}
                    <Link
                      href="/login"
                      className="mt-4 inline-block rounded px-4 py-2 text-xs font-semibold text-white"
                      style={{ backgroundColor: primary }}
                    >
                      立即报名
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 团队风采 */}
      <section
        id="members"
        className="border-t border-slate-200 py-12 sm:py-16"
        style={{ backgroundColor: hexToRgba(primary, 0.04) }}
      >
        <div className="portal-container">
          <PortalSectionTitle title="团队风采" moreHref={`${basePath}/members`} primary={primary} />
          <div className="grid gap-4 grid-cols-2 sm:grid-cols-4 lg:grid-cols-8">
            {leaders.map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-slate-200 bg-white p-4 text-center shadow-sm"
              >
                <MemberAvatar
                  name={m.user.name}
                  avatar={m.user.avatar}
                  size={56}
                  primary={primary}
                  className="mx-auto"
                />
                <p className="mt-3 text-sm font-semibold text-slate-900">{m.user.name}</p>
                <p className="mt-0.5 text-xs" style={{ color: primary }}>
                  {m.position ?? "成员"}
                </p>
                {m.bio && (
                  <RichTextExcerpt
                    html={m.bio}
                    className="mt-2 line-clamp-2 text-left text-xs leading-relaxed text-slate-500"
                  />
                )}
              </div>
            ))}
          </div>
          {memberCount > leaders.length && (
            <p className="mt-6 text-center text-sm text-slate-500">
              共 {memberCount} 名成员 · 展示核心团队
            </p>
          )}
        </div>
      </section>
    </>
  );
}
