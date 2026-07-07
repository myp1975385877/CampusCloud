"use client";

import {
  DashboardPageHeader,
  DashboardEmpty,
  InfoBanner,
} from "@/components/dashboard/DashboardUI";

export function SchoolComingSoon({
  title,
  description,
  hint,
}: {
  title: string;
  description?: string;
  hint?: string;
}) {
  return (
    <>
      <DashboardPageHeader title={title} description={description} />
      <InfoBanner>
        {hint ?? "该模块正在建设中，后续版本将提供完整功能。"}
      </InfoBanner>
      <DashboardEmpty title="功能开发中" description="敬请期待" />
    </>
  );
}
