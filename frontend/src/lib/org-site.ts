import { normalizeHex, darkenHex } from "@/lib/color";
import type { OrgSiteFooterConfig } from "@/lib/site-footer";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

export interface PublicNewsItem {
  id: string;
  title: string;
  content: string;
  category?: string;
  publishedAt?: string;
  createdAt: string;
}

export interface PublicAnnouncementItem {
  id: string;
  title: string;
  content: string;
  publishedAt?: string;
  createdAt: string;
}

export interface OrgSiteTheme {
  primaryColor?: string;
  siteName?: string;
  footer?: OrgSiteFooterConfig;
}

export interface PublicOrg {
  id: string;
  name: string;
  slug: string;
  description?: string;
  logo?: string;
  theme?: OrgSiteTheme;
  school?: { id: string; name: string; code: string };
  members?: Array<{
    id: string;
    role?: string;
    position?: string;
    department?: string;
    bio?: string;
    user: { name: string; avatar?: string };
  }>;
  news?: PublicNewsItem[];
  schoolAnnouncements?: PublicAnnouncementItem[];
  activities?: Array<{
    id: string;
    title: string;
    description?: string;
    location?: string;
    startTime: string;
  }>;
  carouselSlides?: Array<{
    id: string;
    title?: string | null;
    subtitle?: string | null;
    linkUrl?: string | null;
    imageUrl?: string | null;
    sortOrder?: number;
  }>;
  _count?: {
    members: number;
    news: number;
    activities: number;
  };
}

export interface OrgSiteContext {
  schoolCode: string;
  orgSlug: string;
  schoolId: string;
  schoolName: string;
  org: PublicOrg;
  basePath: string;
  primary: string;
  primaryDark: string;
  siteName: string;
  logoUrl: string | null;
}

export function getSiteDisplayName(org: { name: string; theme?: OrgSiteTheme }) {
  const siteName = org.theme?.siteName?.trim();
  return siteName || org.name;
}

export function resolveOrgLogoUrl(logo?: string | null) {
  if (!logo) return null;
  if (logo.startsWith("http://") || logo.startsWith("https://")) return logo;
  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";
  const origin = apiBase.replace(/\/api\/?$/, "");
  const path = logo.startsWith("/api/") ? logo : logo.startsWith("/") ? logo : `/api/${logo}`;
  return `${origin}${path}`;
}

export function resolveUserAvatarUrl(avatar?: string | null) {
  return resolveOrgLogoUrl(avatar);
}

export async function getOrgSiteContext(
  schoolCode: string,
  orgSlug: string,
): Promise<OrgSiteContext | null> {
  try {
    const school = await fetch(`${API_URL}/schools/public/${schoolCode}`, {
      next: { revalidate: 30 },
    }).then((r) => r.json());

    if (!school?.id) return null;

    const org = await fetch(
      `${API_URL}/organizations/public/${school.id}/${orgSlug}`,
      { next: { revalidate: 30 } },
    ).then((r) => r.json());

    if (!org || org.message) return null;

    const primary = normalizeHex(
      (org.theme as { primaryColor?: string })?.primaryColor,
    );

    return {
      schoolCode,
      orgSlug,
      schoolId: school.id,
      schoolName: school.name,
      org,
      basePath: `/site/${schoolCode}/${orgSlug}`,
      primary,
      primaryDark: darkenHex(primary, 0.3),
      siteName: getSiteDisplayName(org as PublicOrg),
      logoUrl: resolveOrgLogoUrl((org as PublicOrg).logo),
    };
  } catch {
    return null;
  }
}

export async function getPublicNewsPage(
  organizationId: string,
  page = 1,
  pageSize = 15,
  category?: string,
) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (category) params.set("category", category);

  return fetch(
    `${API_URL}/news/public/organization/${organizationId}?${params}`,
    { next: { revalidate: 30 } },
  ).then((r) => r.json()) as Promise<{
    items: PublicNewsItem[];
    total: number;
    totalAll: number;
    page: number;
    pageSize: number;
    totalPages: number;
    categories: Array<{ name: string; count: number }>;
  }>;
}

export async function getPublicNews(id: string) {
  const res = await fetch(`${API_URL}/news/public/${id}`, {
    next: { revalidate: 30 },
  });
  if (!res.ok) return null;
  return res.json() as Promise<PublicNewsItem & { organizationId: string }>;
}

export async function getPublicAnnouncementsPage(
  schoolId: string,
  page = 1,
  pageSize = 15,
) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  return fetch(
    `${API_URL}/announcements/public/school/${schoolId}?${params}`,
    { next: { revalidate: 30 } },
  ).then((r) => r.json()) as Promise<{
    items: PublicAnnouncementItem[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }>;
}

export async function getPublicAnnouncement(id: string) {
  const res = await fetch(`${API_URL}/announcements/public/${id}`, {
    next: { revalidate: 30 },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (data?.message) return null;
  return data as PublicAnnouncementItem & { schoolId: string };
}

export interface PublicFileItem {
  id: string;
  name: string;
  description?: string;
  category?: string;
  categoryRef?: { id: string; name: string; isArchive?: boolean };
  mimeType?: string;
  size: number;
  archived: boolean;
  term?: string;
  createdAt: string;
}

export function getPublicFileDownloadUrl(fileId: string) {
  return `${API_URL}/files/public/${fileId}/download`;
}

export async function getPublicFilesPage(
  organizationId: string,
  page = 1,
  pageSize = 20,
  options: { categoryId?: string; keyword?: string; term?: string } = {},
) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (options.categoryId) params.set("categoryId", options.categoryId);
  if (options.keyword) params.set("keyword", options.keyword);
  if (options.term) params.set("term", options.term);

  return fetch(
    `${API_URL}/files/public/organization/${organizationId}?${params}`,
    { next: { revalidate: 30 } },
  ).then((r) => r.json()) as Promise<{
    items: PublicFileItem[];
    total: number;
    totalAll: number;
    page: number;
    pageSize: number;
    totalPages: number;
    categories: Array<{ id: string; name: string; count: number }>;
  }>;
}

export function stripHtml(html: string) {
  return html.replace(/<[^>]+>/g, "").trim();
}

export function formatNewsDate(iso?: string) {
  if (!iso) return { full: "", short: "", day: "", month: "" };
  const d = new Date(iso);
  return {
    full: d.toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
    short: d.toLocaleDateString("zh-CN"),
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit" }),
  };
}
