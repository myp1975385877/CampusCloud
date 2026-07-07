"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api, School, UserProfile } from "@/lib/api";
import { isSchoolPortalRole } from "@/lib/authRouting";
import { formatMemberRole } from "@/lib/memberRoles";
import {
  resolveSchoolPageMeta,
  schoolNavItems,
  type SchoolNavItem,
} from "./nav";

interface SchoolContextValue {
  profile: UserProfile | null;
  schoolId: string | undefined;
  school: School | null;
  refreshSchool: () => Promise<void>;
}

const SchoolContext = createContext<SchoolContextValue | null>(null);

export function useSchool() {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error("useSchool must be used within SchoolShell");
  return ctx;
}

function isNavActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavIcon({ name }: { name: SchoolNavItem["icon"] }) {
  const cls = "h-5 w-5 shrink-0";
  const stroke = { strokeLinecap: "round" as const, strokeLinejoin: "round" as const, strokeWidth: 1.75 };
  switch (name) {
    case "organizations":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      );
    case "approvals":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case "activities":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      );
    case "calendar":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
        </svg>
      );
    case "members":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      );
    case "advisors":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
        </svg>
      );
    case "news":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
        </svg>
      );
    case "announcements":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
        </svg>
      );
    case "assessment":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      );
    case "handovers":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      );
    case "stats":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path {...stroke} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      );
  }
}

function SidebarLink({
  item,
  active,
}: {
  item: SchoolNavItem;
  active: boolean;
}) {
  return (
    <Link
      href={item.href}
      scroll
      className={`dash-nav-link text-[13px] ${active ? "dash-nav-link-active" : ""}`}
    >
      <NavIcon name={item.icon} />
      <span>{item.label}</span>
      {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-400" />}
    </Link>
  );
}

const SCHOOL_STORAGE_KEY = "schoolAdminSchoolId";

export function SchoolShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  async function loadContext() {
    try {
      const p = await api.getProfile();
      if (!isSchoolPortalRole(p.role)) {
        router.replace("/dashboard");
        return;
      }
      setProfile(p);

      const schools = await api.getSchools();
      const preferredId =
        p.schoolId ??
        p.school?.id ??
        (typeof window !== "undefined"
          ? localStorage.getItem(SCHOOL_STORAGE_KEY)
          : null);

      let selected =
        schools.find((s) => s.id === preferredId) ?? schools[0] ?? null;

      if (selected && typeof window !== "undefined") {
        localStorage.setItem(SCHOOL_STORAGE_KEY, selected.id);
      }
      setSchool(selected);
    } catch {
      router.push("/login");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadContext();
  }, [router]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem(SCHOOL_STORAGE_KEY);
    router.push("/login");
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
          <p className="mt-4 text-sm text-slate-500">正在进入学校管理后台…</p>
        </div>
      </div>
    );
  }

  const pageMeta = resolveSchoolPageMeta(pathname);

  return (
    <SchoolContext.Provider
      value={{
        profile,
        schoolId: school?.id,
        school,
        refreshSchool: loadContext,
      }}
    >
      <div className="dash-shell min-h-screen">
        <aside className="dash-sidebar hidden lg:flex !from-slate-900 !to-slate-950">
          <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-700 text-sm font-bold text-white shadow-lg shadow-indigo-900/30">
              校
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">CampusCloud</p>
              <p className="truncate text-xs text-slate-400">学校管理后台</p>
            </div>
          </div>

          {school && (
            <div className="mx-4 mt-5 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <p className="truncate text-sm font-medium text-white">{school.name}</p>
              <p className="mt-0.5 truncate text-xs text-slate-400">全校学生组织管理</p>
            </div>
          )}

          <nav className="mt-4 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
            {schoolNavItems.map((item) => (
              <SidebarLink
                key={item.href}
                item={item}
                active={isNavActive(pathname, item.href)}
              />
            ))}
          </nav>

          <div className="border-t border-white/10 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-700 text-sm font-medium text-white">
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

        <div className="dash-main flex min-w-0 flex-1 flex-col">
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
                  {school?.name ?? "学校管理"}
                  <span className="mx-1.5 text-slate-300">/</span>
                  <span className="text-slate-700">{pageMeta.title}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <Link href="/" className="dash-topbar-link hidden md:inline-flex">
                校园云首页
              </Link>
              <button type="button" onClick={logout} className="dash-topbar-link lg:hidden">
                退出
              </button>
            </div>
          </header>

          {mobileNavOpen && (
            <>
              <div
                className="fixed inset-0 z-40 bg-black/40 lg:hidden"
                onClick={() => setMobileNavOpen(false)}
              />
              <div className="fixed inset-y-0 left-0 z-50 w-72 overflow-y-auto bg-slate-900 p-4 shadow-xl lg:hidden">
                <p className="mb-4 px-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  学校管理
                </p>
                <div className="space-y-1">
                  {schoolNavItems.map((item) => (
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
    </SchoolContext.Provider>
  );
}
