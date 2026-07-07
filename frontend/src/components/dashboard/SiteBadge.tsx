export function SiteVisibleBadge() {
  return (
    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
      官网展示
    </span>
  );
}

export function isActivityOnSite(status: string) {
  return status === "PUBLISHED" || status === "ONGOING";
}

export function isNewsOnSite(status: string) {
  return status === "PUBLISHED";
}
