"use client";

import { NewsItem } from "@/lib/api";
import { formatDate } from "@/components/dashboard/utils";
import {
  newsStatusLabel,
  newsStatusStyle,
} from "@/components/dashboard/NewsFormModal";
import { newsCategoryName } from "@/components/dashboard/NewsCategoryModal";
import { SiteVisibleBadge, isNewsOnSite } from "@/components/dashboard/SiteBadge";

interface NewsDetailModalProps {
  open: boolean;
  news: NewsItem | null;
  onClose: () => void;
  onEdit?: (news: NewsItem) => void;
  organizationName?: string;
  onApprove?: () => void | Promise<void>;
  onReject?: () => void | Promise<void>;
}

export function NewsDetailModal({
  open,
  news,
  onClose,
  onEdit,
  organizationName,
  onApprove,
  onReject,
}: NewsDetailModalProps) {
  if (!open || !news) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {newsCategoryName(news) && (
                <span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-600">
                  {newsCategoryName(news)}
                </span>
              )}
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  newsStatusStyle[news.status] ?? "bg-slate-100 text-slate-600"
                }`}
              >
                {newsStatusLabel[news.status] ?? news.status}
              </span>
              {isNewsOnSite(news.status) && <SiteVisibleBadge />}
            </div>
            <h2 className="mt-3 text-xl font-bold text-slate-900">{news.title}</h2>
            {organizationName && (
              <p className="mt-1 text-sm text-slate-500">所属组织：{organizationName}</p>
            )}
            <p className="mt-2 text-xs text-slate-400">
              {news.publishedAt
                ? `发布于 ${formatDate(news.publishedAt)}`
                : `创建于 ${formatDate(news.createdAt)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="关闭"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div
          className="rich-text-content mt-6 max-w-none text-sm leading-relaxed text-slate-700"
          dangerouslySetInnerHTML={{ __html: news.content }}
        />

        <div className="mt-8 flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
          >
            关闭
          </button>
          {onReject && (
            <button
              type="button"
              onClick={() => void onReject()}
              className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              驳回
            </button>
          )}
          {onApprove && (
            <button
              type="button"
              onClick={() => void onApprove()}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
            >
              通过发布
            </button>
          )}
          {onEdit && !onApprove && !onReject && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(news);
              }}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              编辑
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
