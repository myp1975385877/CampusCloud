import Link from "next/link";

/* ── 页面标题区 ── */
export function DashboardPageHeader({
  title,
  description,
  badge,
  actions,
}: {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="dash-page-header">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="dash-page-title">{title}</h1>
          {badge}
        </div>
        {description && <p className="dash-page-desc">{description}</p>}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

/* ── 卡片容器 ── */
export function DashboardCard({
  children,
  className = "",
  padding = true,
}: {
  children: React.ReactNode;
  className?: string;
  padding?: boolean;
}) {
  return (
    <div className={`dash-card ${padding ? "dash-card-padded" : ""} ${className}`}>
      {children}
    </div>
  );
}

export function DashboardCardHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description && (
          <p className="mt-0.5 text-sm text-slate-500">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

/* ── 统计卡片 ── */
const statStyles = [
  { bg: "from-blue-500/10 to-blue-600/5", text: "text-blue-600" },
  { bg: "from-violet-500/10 to-violet-600/5", text: "text-violet-600" },
  { bg: "from-emerald-500/10 to-emerald-600/5", text: "text-emerald-600" },
  { bg: "from-amber-500/10 to-amber-600/5", text: "text-amber-600" },
  { bg: "from-rose-500/10 to-rose-600/5", text: "text-rose-600" },
  { bg: "from-cyan-500/10 to-cyan-600/5", text: "text-cyan-600" },
];

export function StatCard({
  label,
  value,
  href,
  icon,
  index = 0,
}: {
  label: string;
  value: string | number;
  href?: string;
  icon?: React.ReactNode;
  index?: number;
}) {
  const style = statStyles[index % statStyles.length];
  const inner = (
    <div className={`dash-stat-card bg-gradient-to-br ${style.bg}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className={`mt-2 text-3xl font-bold tracking-tight ${style.text}`}>{value}</p>
          {href && (
            <span className="mt-3 inline-flex items-center text-xs font-medium text-slate-500 group-hover:text-blue-600">
              去管理
              <svg className="ml-1 h-3.5 w-3.5 transition group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </span>
          )}
        </div>
        {icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 shadow-sm ${style.text}`}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="group block transition hover:-translate-y-0.5 hover:shadow-md">
        {inner}
      </Link>
    );
  }
  return inner;
}

/* ── 按钮 ── */
export function BtnPrimary({
  children,
  onClick,
  type = "button",
  disabled,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`dash-btn-primary ${className}`}
    >
      {children}
    </button>
  );
}

export function BtnSecondary({
  children,
  onClick,
  type = "button",
  disabled,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`dash-btn-secondary ${className}`}
    >
      {children}
    </button>
  );
}

/* ── 筛选工具栏 ── */
export function FilterToolbar({ children }: { children: React.ReactNode }) {
  return <div className="dash-filter-bar">{children}</div>;
}

export function FilterSearch({
  value,
  onChange,
  placeholder = "搜索…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative min-w-[200px] flex-1">
      <svg
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="dash-input pl-9"
      />
    </div>
  );
}

export function FilterSelect({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="dash-select"
    >
      {children}
    </select>
  );
}

/* ── 状态 ── */
export function DashboardLoading({ label = "加载中…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-slate-400">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
      <p className="mt-3 text-sm">{label}</p>
    </div>
  );
}

export function DashboardEmpty({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="dash-empty">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl text-slate-400">
        ◌
      </div>
      <p className="mt-4 font-medium text-slate-700">{title}</p>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function InfoBanner({
  children,
  variant = "info",
}: {
  children: React.ReactNode;
  variant?: "info" | "warning" | "success";
}) {
  const cls =
    variant === "warning"
      ? "dash-banner-warning"
      : variant === "success"
        ? "dash-banner-success"
        : "dash-banner-info";
  return <div className={cls}>{children}</div>;
}

export function CountBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700 ring-1 ring-blue-100">
      {children}
    </span>
  );
}
