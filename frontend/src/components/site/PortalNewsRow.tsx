import Link from "next/link";
import { formatNewsDate, stripHtml } from "@/lib/org-site";

interface PortalNewsRowProps {
  title: string;
  content?: string;
  category?: string;
  publishedAt?: string;
  href: string;
  primary: string;
  featured?: boolean;
}

export function PortalNewsRow({
  title,
  content,
  category,
  publishedAt,
  href,
  primary,
  featured,
}: PortalNewsRowProps) {
  const date = formatNewsDate(publishedAt);

  if (featured) {
    return (
      <Link
        href={href}
        className="group block overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
      >
        <div className="flex flex-col sm:flex-row">
          <div
            className="flex shrink-0 flex-col items-center justify-center px-6 py-8 text-white sm:w-36"
            style={{ background: `linear-gradient(135deg, ${primary}, ${primary}cc)` }}
          >
            <span className="text-4xl font-bold leading-none">{date.day}</span>
            <span className="mt-1 text-sm opacity-90">{date.month}</span>
          </div>
          <div className="flex-1 p-6">
            {category && (
              <span
                className="inline-block rounded px-2 py-0.5 text-xs font-medium text-white"
                style={{ backgroundColor: primary }}
              >
                {category}
              </span>
            )}
            <h3 className="mt-2 text-xl font-bold text-slate-900 group-hover:underline">
              {title}
            </h3>
            {content && (
              <p className="mt-3 text-sm leading-relaxed text-slate-600 line-clamp-2">
                {stripHtml(content)}
              </p>
            )}
            <span
              className="mt-4 inline-flex items-center text-sm font-medium"
              style={{ color: primary }}
            >
              阅读全文 →
            </span>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className="group flex items-center gap-4 border-b border-dashed border-slate-200 py-3.5 transition last:border-0 hover:pl-1"
    >
      <time className="w-[4.5rem] shrink-0 text-center text-xs text-slate-500">
        <span className="block text-lg font-bold leading-none text-slate-700">{date.day}</span>
        {date.month}
      </time>
      <div className="h-8 w-px shrink-0 bg-slate-200" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {category && (
            <span
              className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium"
              style={{ backgroundColor: `${primary}15`, color: primary }}
            >
              {category}
            </span>
          )}
          <h4 className="truncate text-sm text-slate-800 group-hover:font-medium group-hover:text-blue-700 sm:text-base">
            {title}
          </h4>
        </div>
      </div>
      <span className="hidden shrink-0 text-slate-300 group-hover:text-blue-500 sm:block">›</span>
    </Link>
  );
}
