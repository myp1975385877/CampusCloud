"use client";

import { createContext, useContext, useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api, OrganizationDetail, UserProfile } from "@/lib/api";
import { isSchoolPortalRole } from "@/lib/authRouting";
import { dashboardNavItems, resolvePageMeta, type DashboardNavItem } from "./nav";
import { getOrgSitePath } from "@/lib/site";
import { formatMemberRole } from "@/lib/memberRoles";

interface DashboardContextValue {
  profile: UserProfile | null;
  orgId: string | undefined;
  schoolId: string | undefined;
  schoolCode: string | undefined;
  orgSlug: string | undefined;
  orgName: string | undefined;
  sitePath: string | undefined;
  isSchoolOverride: boolean;
  refreshProfile: () => Promise<void>;
}

const DASHBOARD_ORG_KEY = "dashboardOrgId";

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error("useDashboard must be used within DashboardShell");
  return ctx;
}

function isNavActive(pathname: string, href: string) {
  return href === "/dashboard"
    ? pathname === "/dashboard"
    : pathname === href || pathname.startsWith(`${href}/`);
}

function NavIcon({ name }: { name: DashboardNavItem["icon"] }) {
  const cls = "h-5 w-5 shrink-0";
  switch (name) {
    case "overview":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v2a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zM14 12a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1v-7z" />
        </svg>
      );
    case "website":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
        </svg>
      );
    case "members":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      );
    case "activities":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      );
    case "news":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
        </svg>
      );
    case "files":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
        </svg>
      );
    case "handovers":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      );
    case "assessment":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
        </svg>
      );
  }
}

function SidebarLink({
  item,
  active,
}: {
  item: DashboardNavItem;
  active: boolean;
}) {
  return (
    <Link
      href={item.href}
      scroll
      className={`dash-nav-link ${active ? "dash-nav-link-active" : ""}`}
    >
      <NavIcon name={item.icon} />
      <span>{item.label}</span>
      {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-400" />}
    </Link>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
        </div>
      }
    >
      <DashboardShellInner>{children}</DashboardShellInner>
    </Suspense>
  );
}

function DashboardShellInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [overrideOrg, setOverrideOrg] = useState<OrganizationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const urlOrgId = searchParams.get("orgId");

  async function loadProfile() {
    try {
      const p = await api.getProfile();
      setProfile(p);
    } catch {
      router.push("/login");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProfile();
  }, [router]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!profile || !isSchoolPortalRole(profile.role)) {
      setOverrideOrg(null);
      return;
    }

    const targetOrgId =
      urlOrgId ??
      (typeof window !== "undefined"
        ? sessionStorage.getItem(DASHBOARD_ORG_KEY)
        : null);

    if (!targetOrgId) {
      setOverrideOrg(null);
      return;
    }

    if (typeof window !== "undefined") {
      sessionStorage.setItem(DASHBOARD_ORG_KEY, targetOrgId);
    }

    api
      .getOrganization(targetOrgId)
      .then(setOverrideOrg)
      .catch(() => setOverrideOrg(null));
  }, [profile, urlOrgId]);

  function logout() {
    localStorage.removeItem("token");
    router.push("/login");
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
          <p className="mt-4 text-sm text-slate-500">正在进入管理后台…</p>
        </div>
      </div>
    );
  }

  const membership = profile?.orgMemberships?.[0];
  const membershipOrg = membership?.organization;
  const org = overrideOrg ?? membershipOrg;
  const isSchoolOverride = Boolean(overrideOrg && isSchoolPortalRole(profile?.role));
  const schoolCode =
    profile?.school?.code ??
    overrideOrg?.school?.code ??
    membershipOrg?.school?.code ??
    undefined;
  const sitePath =
    schoolCode && org?.slug ? getOrgSitePath(schoolCode, org.slug) : undefined;
  const pageMeta = resolvePageMeta(pathname);
  const mainNav = dashboardNavItems.filter((i) => i.group === "main");
  const manageNav = dashboardNavItems.filter((i) => i.group === "manage");

  return (
    <DashboardContext.Provider
      value={{
        profile,
        orgId: org?.id,
        schoolId: profile?.schoolId ?? overrideOrg?.schoolId ?? org?.schoolId,
        schoolCode,
        orgSlug: org?.slug,
        orgName: org?.name,
        sitePath,
        isSchoolOverride,
        refreshProfile: loadProfile,
      }}
    >
      <div className="dash-shell min-h-screen">
        {/* 侧边栏 — 桌面 */}
        <aside className="dash-sidebar hidden lg:flex">
          <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-sm font-bold text-white shadow-lg shadow-blue-900/30">
              云
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">CampusCloud</p>
              <p className="truncate text-xs text-slate-400">组织管理后台</p>
            </div>
          </div>

          {org && (
            <div className="mx-4 mt-5 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <p className="truncate text-sm font-medium text-white">{org.name}</p>
              <p className="mt-0.5 truncate text-xs text-slate-400">
                {isSchoolOverride ? "学校管理员视角" : profile?.school?.name ?? "示范大学"}
              </p>
            </div>
          )}

          {isSchoolPortalRole(profile?.role) && (
            <div className="mx-4 mt-3">
              <Link
                href="/school"
                className="flex items-center gap-2 rounded-lg bg-indigo-500/10 px-3 py-2 text-xs text-indigo-200 ring-1 ring-indigo-400/20 hover:bg-indigo-500/20"
              >
                ← 返回学校管理后台
              </Link>
            </div>
          )}

          <nav className="mt-6 flex-1 space-y-6 overflow-y-auto px-3 pb-4">
            <div>
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                工作台
              </p>
              <div className="space-y-0.5">
                {mainNav.map((item) => (
                  <SidebarLink
                    key={item.href}
                    item={item}
                    active={isNavActive(pathname, item.href)}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                组织运营
              </p>
              <div className="space-y-0.5">
                {manageNav.map((item) => (
                  <SidebarLink
                    key={item.href}
                    item={item}
                    active={isNavActive(pathname, item.href)}
                  />
                ))}
              </div>
            </div>
          </nav>

          <div className="border-t border-white/10 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-600 to-slate-700 text-sm font-medium text-white">
                {profile?.name?.charAt(0) ?? "?"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">{profile?.name}</p>
                <p className="truncate text-xs text-slate-400">
                  {formatMemberRole(profile?.role ?? "MEMBER")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="mt-3 w-full rounded-lg px-3 py-2 text-left text-xs text-slate-400 transition hover:bg-white/5 hover:text-red-400"
            >
              退出登录
            </button>
          </div>
        </aside>

        {/* 主区域 */}
        <div className="dash-main flex min-w-0 flex-1 flex-col">
          {/* 顶栏 */}
          <header className="dash-topbar sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-label="菜单"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold text-slate-900 lg:hidden">
                  {pageMeta.title}
                </h2>
                <p className="hidden text-xs text-slate-500 lg:block">
                  {org?.name ?? "管理后台"}
                  <span className="mx-1.5 text-slate-300">/</span>
                  <span className="text-slate-700">{pageMeta.title}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              {isSchoolPortalRole(profile?.role) && (
                <Link href="/school" className="dash-topbar-link hidden sm:inline-flex">
                  学校后台
                </Link>
              )}
              {sitePath && (
                <Link
                  href={sitePath}
                  target="_blank"
                  className="dash-topbar-link hidden sm:inline-flex"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                  查看官网
                </Link>
              )}
              <Link href="/" className="dash-topbar-link hidden md:inline-flex">
                校园云首页
              </Link>
              <button type="button" onClick={logout} className="dash-topbar-link lg:hidden">
                退出
              </button>
            </div>
          </header>

          {/* 移动端导航抽屉 */}
          {mobileNavOpen && (
            <>
              <div
                className="fixed inset-0 z-40 bg-black/40 lg:hidden"
                onClick={() => setMobileNavOpen(false)}
              />
              <div className="fixed inset-y-0 left-0 z-50 w-72 overflow-y-auto bg-slate-900 p-4 shadow-xl lg:hidden">
                <p className="mb-4 px-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  导航菜单
                </p>
                <div className="space-y-1">
                  {dashboardNavItems.map((item) => (
                    <SidebarLink
                      key={item.href}
                      item={item}
                      active={isNavActive(pathname, item.href)}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          <main className="dash-content flex-1">{children}</main>
        </div>
      </div>
    </DashboardContext.Provider>
  );
}
