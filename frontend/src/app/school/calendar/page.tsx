"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, SchoolActivity } from "@/lib/api";
import { useSchool } from "@/components/school/SchoolShell";
import {
  DashboardPageHeader,
  DashboardCard,
  DashboardLoading,
  DashboardEmpty,
  FilterSelect,
  FilterToolbar,
  CountBadge,
} from "@/components/dashboard/DashboardUI";

function formatDay(date: string) {
  return new Date(date).toLocaleDateString("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "short",
  });
}

function formatTimeRange(start: string, end: string) {
  const s = new Date(start);
  const e = new Date(end);
  const fmt = (d: Date) =>
    d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  return `${fmt(s)} – ${fmt(e)}`;
}

function toMonthInput(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function toDateInput(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function monthRange(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0, 23, 59, 59, 999);
  return { start, end };
}

function dayRange(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const start = new Date(y, m - 1, d, 0, 0, 0, 0);
  const end = new Date(y, m - 1, d, 23, 59, 59, 999);
  return { start, end };
}

function parseDateInput(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function activityOverlapsRange(
  activity: SchoolActivity,
  start: Date,
  end: Date,
) {
  const s = new Date(activity.startTime);
  const e = new Date(activity.endTime);
  return s <= end && e >= start;
}

type TimeMode = "month" | "week" | "day" | "range" | "all";

export default function SchoolCalendarPage() {
  const { schoolId } = useSchool();
  const [activities, setActivities] = useState<SchoolActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [orgFilter, setOrgFilter] = useState("ALL");
  const [timeMode, setTimeMode] = useState<TimeMode>("month");
  const [viewMonth, setViewMonth] = useState(() => toMonthInput(new Date()));
  const [viewDate, setViewDate] = useState(() => toDateInput(new Date()));
  const [rangeStart, setRangeStart] = useState(() => {
    const now = new Date();
    return toDateInput(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [rangeEnd, setRangeEnd] = useState(() => {
    const now = new Date();
    return toDateInput(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  });
  const [scrollToToday, setScrollToToday] = useState(0);

  const load = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await api.getSchoolActivities(schoolId);
      setActivities(
        list.filter((a) => !["CANCELLED", "DRAFT"].includes(a.status)),
      );
    } catch {
      setActivities([]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    load();
  }, [load]);

  const todayKey = toDateInput(new Date());

  const orgOptions = useMemo(() => {
    const map = new Map<string, string>();
    activities.forEach((a) => map.set(a.organization.id, a.organization.name));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], "zh-CN"));
  }, [activities]);

  const timeRange = useMemo((): { start: Date; end: Date } | null => {
    const now = new Date();
    if (timeMode === "all") return null;
    if (timeMode === "month") return monthRange(viewMonth);
    if (timeMode === "day") return dayRange(viewDate);
    if (timeMode === "week") {
      const anchor = parseDateInput(viewDate);
      anchor.setHours(12, 0, 0, 0);
      const day = anchor.getDay();
      const diff = day === 0 ? -6 : 1 - day;
      const start = new Date(anchor);
      start.setDate(anchor.getDate() + diff);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      return { start, end };
    }
    const start = parseDateInput(rangeStart);
    start.setHours(0, 0, 0, 0);
    const end = parseDateInput(rangeEnd);
    end.setHours(23, 59, 59, 999);
    if (start > end) return { start: end, end: start };
    return { start, end };
  }, [timeMode, viewMonth, viewDate, rangeStart, rangeEnd]);

  const timeRangeLabel = useMemo(() => {
    if (!timeRange) return "全部时间";
    const fmt = (d: Date) =>
      d.toLocaleDateString("zh-CN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    if (timeMode === "month") {
      const [y, m] = viewMonth.split("-").map(Number);
      return `${y}年${m}月`;
    }
    if (timeMode === "day") {
      return fmt(parseDateInput(viewDate));
    }
    if (timeMode === "week") {
      return `${fmt(timeRange.start)} – ${fmt(timeRange.end)}`;
    }
    return `${fmt(timeRange.start)} – ${fmt(timeRange.end)}`;
  }, [timeMode, timeRange, viewMonth, viewDate]);

  const filtered = useMemo(() => {
    return activities.filter((a) => {
      if (orgFilter !== "ALL" && a.organization.id !== orgFilter) return false;
      if (timeRange && !activityOverlapsRange(a, timeRange.start, timeRange.end)) {
        return false;
      }
      return true;
    });
  }, [activities, orgFilter, timeRange]);

  const grouped = useMemo(() => {
    const map = new Map<string, SchoolActivity[]>();
    const sorted = [...filtered].sort(
      (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );
    for (const a of sorted) {
      const key = toDateInput(new Date(a.startTime));
      const list = map.get(key) ?? [];
      list.push(a);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [filtered]);

  useEffect(() => {
    if (!scrollToToday) return;
    const el = document.getElementById(`calendar-day-${todayKey}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [scrollToToday, todayKey, grouped]);

  const conflicts = useMemo(() => {
    const pairs: Array<[SchoolActivity, SchoolActivity]> = [];
    const sorted = [...filtered].sort(
      (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const a = sorted[i];
        const b = sorted[j];
        if (new Date(a.endTime) <= new Date(b.startTime)) break;
        if (a.location && b.location && a.location === b.location) {
          pairs.push([a, b]);
        }
      }
    }
    return pairs;
  }, [filtered]);

  function shiftMonth(delta: number) {
    const [y, m] = viewMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setViewMonth(toMonthInput(d));
  }

  function shiftWeek(delta: number) {
    const d = parseDateInput(viewDate);
    d.setDate(d.getDate() + delta * 7);
    setViewDate(toDateInput(d));
  }

  function shiftDay(delta: number) {
    const d = parseDateInput(viewDate);
    d.setDate(d.getDate() + delta);
    setViewDate(toDateInput(d));
  }

  function goToday() {
    const now = new Date();
    if (timeMode === "all") {
      setTimeMode("month");
    }
    setViewMonth(toMonthInput(now));
    setViewDate(toDateInput(now));
    setRangeStart(toDateInput(new Date(now.getFullYear(), now.getMonth(), 1)));
    setRangeEnd(toDateInput(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
    setScrollToToday((n) => n + 1);
  }

  return (
    <>
      <DashboardPageHeader
        title="活动日历"
        description="按时间查看全校活动安排，同地点时间重叠将提示冲突"
        badge={
          !loading && schoolId ? (
            <CountBadge>
              {timeRangeLabel} · {filtered.length} 个活动
            </CountBadge>
          ) : undefined
        }
      />

      {loading ? (
        <DashboardLoading />
      ) : !schoolId ? (
        <DashboardEmpty title="未绑定学校" />
      ) : (
        <div className="space-y-6">
          {conflicts.length > 0 && (
            <DashboardCard className="border-amber-200 bg-amber-50/50">
              <h3 className="text-sm font-semibold text-amber-800">
                检测到 {conflicts.length} 处地点冲突
              </h3>
              <ul className="mt-2 space-y-1 text-sm text-amber-700">
                {conflicts.slice(0, 5).map(([a, b]) => (
                  <li key={`${a.id}-${b.id}`}>
                    「{a.title}」与「{b.title}」在 {a.location} 时间重叠
                  </li>
                ))}
              </ul>
            </DashboardCard>
          )}

          <DashboardCard padding={false}>
            <FilterToolbar>
              <FilterSelect
                value={timeMode}
                onChange={(v) => setTimeMode(v as TimeMode)}
              >
                <option value="month">按月查看</option>
                <option value="week">按周查看</option>
                <option value="day">按日查看</option>
                <option value="range">自定义范围</option>
                <option value="all">全部时间</option>
              </FilterSelect>

              {timeMode === "month" && (
                <>
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    className="dash-select px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    上月
                  </button>
                  <input
                    type="month"
                    value={viewMonth}
                    onChange={(e) => setViewMonth(e.target.value)}
                    className="dash-select"
                  />
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    className="dash-select px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    下月
                  </button>
                </>
              )}

              {timeMode === "week" && (
                <>
                  <button
                    type="button"
                    onClick={() => shiftWeek(-1)}
                    className="dash-select px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    上周
                  </button>
                  <input
                    type="date"
                    value={viewDate}
                    onChange={(e) => setViewDate(e.target.value)}
                    className="dash-select"
                  />
                  <button
                    type="button"
                    onClick={() => shiftWeek(1)}
                    className="dash-select px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    下周
                  </button>
                </>
              )}

              {timeMode === "day" && (
                <>
                  <button
                    type="button"
                    onClick={() => shiftDay(-1)}
                    className="dash-select px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    前一天
                  </button>
                  <input
                    type="date"
                    value={viewDate}
                    onChange={(e) => setViewDate(e.target.value)}
                    className="dash-select"
                  />
                  <button
                    type="button"
                    onClick={() => shiftDay(1)}
                    className="dash-select px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    后一天
                  </button>
                </>
              )}

              {timeMode === "range" && (
                <>
                  <input
                    type="date"
                    value={rangeStart}
                    onChange={(e) => setRangeStart(e.target.value)}
                    className="dash-select"
                    aria-label="开始日期"
                  />
                  <span className="text-sm text-slate-400">至</span>
                  <input
                    type="date"
                    value={rangeEnd}
                    onChange={(e) => setRangeEnd(e.target.value)}
                    className="dash-select"
                    aria-label="结束日期"
                  />
                </>
              )}

              <button
                type="button"
                onClick={goToday}
                className="dash-select px-3 py-2 text-sm text-indigo-600 hover:bg-indigo-50"
              >
                今天
              </button>

              <FilterSelect value={orgFilter} onChange={setOrgFilter}>
                <option value="ALL">全部组织</option>
                {orgOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </FilterSelect>
            </FilterToolbar>

            <div className="divide-y divide-slate-100">
              {grouped.map(([day, items]) => (
                <div
                  key={day}
                  id={`calendar-day-${day}`}
                  className={`px-5 py-4 ${day === todayKey ? "bg-indigo-50/40" : ""}`}
                >
                  <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-800">
                    {formatDay(day)}
                    {day === todayKey && (
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-normal text-indigo-700">
                        今天
                      </span>
                    )}
                  </h3>
                  <div className="mt-3 space-y-2">
                    {items.map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-slate-100 bg-slate-50/50 px-4 py-3 text-sm"
                      >
                        <span className="font-medium text-slate-800">{a.title}</span>
                        <span className="text-slate-500">{a.organization.name}</span>
                        <span className="text-slate-400">
                          {formatTimeRange(a.startTime, a.endTime)}
                        </span>
                        {a.location && (
                          <span className="text-slate-500">📍 {a.location}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {grouped.length === 0 && (
                <p className="px-5 py-10 text-center text-slate-400">
                  {timeRange ? `${timeRangeLabel}暂无活动` : "暂无已发布活动"}
                </p>
              )}
            </div>
          </DashboardCard>
        </div>
      )}
    </>
  );
}
