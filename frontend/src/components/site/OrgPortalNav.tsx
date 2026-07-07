"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

interface OrgPortalNavProps {
  basePath: string;
  primary: string;
  orgName: string;
}

const NAV_ITEMS = [
  { href: "", label: "首页", match: "exact" as const },
  { href: "/news", label: "新闻中心", match: "prefix" as const },
  { href: "/files", label: "资料下载", match: "prefix" as const },
  { href: "#activities", label: "活动专栏", match: "hash" as const },
  { href: "#about", label: "组织概况", match: "hash" as const },
  { href: "#members", label: "团队风采", match: "hash" as const },
];

function isActive(pathname: string, basePath: string, item: (typeof NAV_ITEMS)[0]) {
  if (item.match === "exact") return pathname === basePath || pathname === `${basePath}/`;
  if (item.match === "prefix") {
    if (item.href === "/news") return pathname.startsWith(`${basePath}/news`);
    if (item.href === "/files") return pathname.startsWith(`${basePath}/files`);
  }
  return false;
}

export function OrgPortalNav({ basePath, primary, orgName }: OrgPortalNavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <nav className="hidden lg:flex">
        {NAV_ITEMS.map((item) => {
          const href = item.href.startsWith("#") ? `${basePath}${item.href}` : `${basePath}${item.href}`;
          const active = isActive(pathname, basePath, item);
          return (
            <Link
              key={item.label}
              href={href}
              className={`relative px-5 py-4 text-sm font-medium transition ${
                active
                  ? "bg-white/15 text-white"
                  : "text-white/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              {item.label}
              {active && (
                <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-white" />
              )}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        className="rounded p-2 text-white lg:hidden"
        onClick={() => setOpen(!open)}
        aria-label="菜单"
      >
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          {open ? (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          )}
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 border-t border-white/10 bg-slate-900/95 px-4 py-3 shadow-xl lg:hidden">
          <p className="mb-2 px-2 text-xs text-white/50">{orgName}</p>
          {NAV_ITEMS.map((item) => {
            const href = item.href.startsWith("#") ? `${basePath}${item.href}` : `${basePath}${item.href}`;
            return (
              <Link
                key={item.label}
                href={href}
                className="block rounded-lg px-3 py-2.5 text-sm text-white/90 hover:bg-white/10"
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href={`${basePath}/join`}
            className="mt-2 block rounded-lg px-3 py-2.5 text-center text-sm font-semibold text-white"
            style={{ backgroundColor: primary }}
            onClick={() => setOpen(false)}
          >
            加入我们
          </Link>
        </div>
      )}
    </>
  );
}
