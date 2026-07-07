"use client";

import { use } from "react";
import { ActivityDetailPanel } from "@/components/dashboard/ActivityDetailPanel";

export default function ActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <ActivityDetailPanel activityId={id} />;
}
