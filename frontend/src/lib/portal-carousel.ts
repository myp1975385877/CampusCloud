import { getRichTextPlainText } from "@/lib/rich-text";

export type PortalCarouselSlide = {
  id: string;
  tag?: string;
  title: string;
  description?: string;
  href?: string;
  cta?: string;
  imageUrl?: string | null;
};

export type ManagedCarouselSlide = {
  id: string;
  title?: string | null;
  subtitle?: string | null;
  linkUrl?: string | null;
  imageUrl?: string | null;
};

export function buildManagedCarouselSlides(
  slides: ManagedCarouselSlide[],
  resolveImageUrl: (url?: string | null) => string | null,
): PortalCarouselSlide[] {
  return slides
    .filter((s) => s.imageUrl)
    .map((s) => ({
      id: s.id,
      title: s.title?.trim() || "",
      description: s.subtitle?.trim() || undefined,
      href: s.linkUrl?.trim() || undefined,
      cta: s.linkUrl?.trim() ? "了解更多" : undefined,
      imageUrl: resolveImageUrl(s.imageUrl),
    }));
}

export function buildPortalCarouselSlides(input: {
  siteName: string;
  schoolName: string;
  description: string;
  basePath: string;
  announcements: Array<{ id: string; title: string; content?: string }>;
  news: Array<{ id: string; title: string; content?: string }>;
  activities: Array<{ id: string; title: string; description?: string; startTime: string }>;
}): PortalCarouselSlide[] {
  const slides: PortalCarouselSlide[] = [
    {
      id: "welcome",
      tag: input.schoolName,
      title: input.siteName,
      description: input.description,
      href: `${input.basePath}/join`,
      cta: "加入我们",
    },
  ];

  for (const a of input.announcements.slice(0, 2)) {
    slides.push({
      id: `ann-${a.id}`,
      tag: "全校公告",
      title: a.title,
      description: getRichTextPlainText(a.content ?? "").slice(0, 120) || undefined,
      href: `${input.basePath}/announcements/${a.id}`,
      cta: "阅读公告",
    });
  }

  for (const n of input.news.slice(0, 3)) {
    slides.push({
      id: `news-${n.id}`,
      tag: "组织新闻",
      title: n.title,
      description: getRichTextPlainText(n.content ?? "").slice(0, 120) || undefined,
      href: `${input.basePath}/news/${n.id}`,
      cta: "阅读全文",
    });
  }

  for (const act of input.activities.slice(0, 2)) {
    const date = new Date(act.startTime).toLocaleString("zh-CN", {
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    slides.push({
      id: `act-${act.id}`,
      tag: "近期活动",
      title: act.title,
      description: act.description?.slice(0, 120) || `开始时间：${date}`,
      href: `${input.basePath}/activities`,
      cta: "查看活动",
    });
  }

  return slides.slice(0, 8);
}
