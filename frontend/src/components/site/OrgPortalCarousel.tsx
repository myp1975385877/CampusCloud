"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { hexToRgba, lightenHex, darkenHex } from "@/lib/color";
import type { PortalCarouselSlide } from "@/lib/portal-carousel";

export type { PortalCarouselSlide } from "@/lib/portal-carousel";

interface OrgPortalCarouselProps {
  slides: PortalCarouselSlide[];
  primary: string;
  primaryDark: string;
  intervalMs?: number;
}

function slideLayerStyle(
  slide: PortalCarouselSlide,
  primary: string,
  primaryDark: string,
  index: number,
) {
  if (slide.imageUrl) {
    return {
      backgroundImage: `linear-gradient(to right, rgba(15, 23, 42, 0.78) 0%, rgba(15, 23, 42, 0.45) 50%, rgba(15, 23, 42, 0.25) 100%), url("${slide.imageUrl}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    } as const;
  }
  return { background: slideBackground(primary, primaryDark, index) };
}

function slideBackground(primary: string, primaryDark: string, index: number) {
  const variants = [
    `linear-gradient(120deg, ${primaryDark} 0%, ${primary} 55%, ${lightenHex(primary, 0.15)} 100%)`,
    `linear-gradient(135deg, ${darkenHex(primary, 0.15)} 0%, ${primary} 45%, ${lightenHex(primary, 0.2)} 100%)`,
    `linear-gradient(100deg, ${primaryDark} 10%, ${lightenHex(primaryDark, 0.12)} 50%, ${primary} 100%)`,
    `linear-gradient(160deg, ${primary} 0%, ${darkenHex(primary, 0.08)} 60%, ${primaryDark} 100%)`,
  ];
  return variants[index % variants.length];
}

export function OrgPortalCarousel({
  slides,
  primary,
  primaryDark,
  intervalMs = 5500,
}: OrgPortalCarouselProps) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;

  const go = useCallback(
    (index: number) => {
      if (count === 0) return;
      setActive(((index % count) + count) % count);
    },
    [count],
  );

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActive((i) => (i + 1) % count);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [count, intervalMs, paused]);

  if (count === 0) return null;

  const slide = slides[active]!;

  return (
    <section
      className="relative overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="首页轮播"
    >
      {/* 背景层：交叉淡入 */}
      {slides.map((s, i) => (
        <div
          key={s.id}
          className="absolute inset-0 transition-opacity duration-700 ease-in-out"
          style={{
            ...slideLayerStyle(s, primary, primaryDark, i),
            opacity: i === active ? 1 : 0,
          }}
          aria-hidden={i !== active}
        />
      ))}

      {!slides.some((s) => s.imageUrl) && (
        <div
          className="pointer-events-none absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              "repeating-linear-gradient(45deg, #fff 0, #fff 1px, transparent 0, transparent 50%)",
            backgroundSize: "12px 12px",
          }}
        />
      )}

      <div className="portal-container relative flex min-h-[280px] items-center py-12 sm:min-h-[340px] sm:py-16 lg:min-h-[400px]">
        <div className="max-w-3xl">
          {slide.tag && (
            <p className="text-xs font-semibold uppercase tracking-widest text-white/70 sm:text-sm">
              {slide.tag}
            </p>
          )}
          {slide.title.trim() ? (
            <h2
              key={slide.id}
              className="mt-2 text-2xl font-bold leading-tight text-white transition-opacity duration-500 sm:text-4xl lg:text-5xl"
            >
              {slide.title}
            </h2>
          ) : null}
          {slide.description && (
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/90 sm:text-base lg:text-lg">
              {slide.description}
            </p>
          )}
          {slide.href && (
            <Link
              href={slide.href}
              className="mt-6 inline-flex items-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold shadow-md transition hover:bg-white/95"
              style={{ color: primaryDark }}
            >
              {slide.cta ?? "查看详情"}
              <span className="ml-1.5" aria-hidden>
                →
              </span>
            </Link>
          )}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(active - 1)}
              className="absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/20 text-xl text-white backdrop-blur-sm transition hover:bg-black/35 sm:left-4"
              aria-label="上一张"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => go(active + 1)}
              className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/20 text-xl text-white backdrop-blur-sm transition hover:bg-black/35 sm:right-4"
              aria-label="下一张"
            >
              ›
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="portal-container relative pb-5">
          <div className="flex items-center justify-center gap-2">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                className="rounded-full transition-all"
                style={{
                  width: i === active ? 28 : 8,
                  height: 8,
                  backgroundColor:
                    i === active ? "#ffffff" : hexToRgba("#ffffff", 0.45),
                }}
                aria-label={`第 ${i + 1} 张：${s.title}`}
                aria-current={i === active ? "true" : undefined}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
