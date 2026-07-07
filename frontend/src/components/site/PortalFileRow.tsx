import Link from "next/link";
import { formatFileSize } from "@/components/dashboard/utils";
import type { PublicFileItem } from "@/lib/org-site";
import { getPublicFileDownloadUrl } from "@/lib/org-site";

interface PortalFileRowProps extends PublicFileItem {
  primary: string;
}

function fileIcon(mimeType?: string) {
  if (!mimeType) return "📄";
  if (mimeType.includes("pdf")) return "📕";
  if (mimeType.includes("word") || mimeType.includes("document")) return "📘";
  if (mimeType.includes("sheet") || mimeType.includes("excel")) return "📗";
  if (mimeType.includes("image")) return "🖼️";
  if (mimeType.includes("zip") || mimeType.includes("compressed")) return "📦";
  return "📄";
}

export function PortalFileRow({
  id,
  name,
  description,
  category,
  categoryRef,
  mimeType,
  size,
  archived,
  term,
  createdAt,
  primary,
}: PortalFileRowProps) {
  const downloadUrl = getPublicFileDownloadUrl(id);
  const categoryName = categoryRef?.name ?? category ?? "未分类";
  const date = new Date(createdAt).toLocaleDateString("zh-CN");

  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xl"
          style={{ backgroundColor: `${primary}12` }}
        >
          {fileIcon(mimeType)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-medium text-slate-900">{name}</h3>
            {archived && (
              <span className="rounded bg-orange-50 px-1.5 py-0.5 text-[10px] text-orange-600">
                历史{term ? ` · ${term}` : ""}
              </span>
            )}
          </div>
          {description && (
            <p className="mt-1 line-clamp-2 text-sm text-slate-500">{description}</p>
          )}
          <p className="mt-1.5 text-xs text-slate-400">
            {categoryName} · {formatFileSize(size)} · {date}
          </p>
        </div>
      </div>
      <a
        href={downloadUrl}
        download={name}
        className="inline-flex shrink-0 items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
        style={{ backgroundColor: primary }}
      >
        下载
      </a>
    </div>
  );
}

interface PortalFilesSearchProps {
  basePath: string;
  keyword?: string;
  categoryId?: string;
}

export function PortalFilesSearch({ basePath, keyword, categoryId }: PortalFilesSearchProps) {
  const action = `${basePath}/files`;
  const params = new URLSearchParams();
  if (categoryId) params.set("categoryId", categoryId);
  const hiddenCategory = categoryId ? (
    <input type="hidden" name="categoryId" value={categoryId} />
  ) : null;

  return (
    <form action={action} method="get" className="mb-4 flex gap-2">
      {hiddenCategory}
      <input
        type="search"
        name="keyword"
        defaultValue={keyword ?? ""}
        placeholder="搜索文件名、描述..."
        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
      />
      <button
        type="submit"
        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
      >
        搜索
      </button>
      {(keyword || categoryId) && (
        <Link
          href={`${basePath}/files`}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
        >
          重置
        </Link>
      )}
    </form>
  );
}
