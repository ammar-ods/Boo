"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ResponsiveImg } from "@/components/cms/responsive-img";
import { startRouteLoading } from "@/components/layout/route-loading";
import { internalShopPath } from "@/lib/shop-href";
import type { GalleryItem } from "@/lib/site";

export type BannerOverlaySettings = {
  color: string;
  opacity: number;
  intensity: number;
  direction: "left" | "right" | "top" | "bottom";
  text?: string;
  textColor?: string;
  textSize?: number;
  textX?: number;
  textY?: number;
  textAlign?: "start" | "center" | "end";
};

function hexChannels(hex: string) {
  const raw = hex.trim().replace("#", "");
  const full = raw.length === 3 ? raw.split("").map((char) => char + char).join("") : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return "10, 37, 64";
  const value = Number.parseInt(full, 16);
  return `${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}`;
}

function BannerFade({ overlay }: { overlay: BannerOverlaySettings }) {
  const alpha = Math.min(100, Math.max(0, overlay.opacity)) / 100;
  const reach = Math.min(100, Math.max(0, overlay.intensity));
  const toward =
    overlay.direction === "right"
      ? "to left"
      : overlay.direction === "top"
        ? "to bottom"
        : overlay.direction === "bottom"
          ? "to top"
          : "to right";
  const channels = hexChannels(overlay.color);
  const align = overlay.textAlign || "start";
  const shiftX = align === "center" ? "-50%" : align === "end" ? "-100%" : "0";
  return (
    <>
      <div
        className="pointer-events-none absolute inset-0 z-[3]"
        style={{
          background: `linear-gradient(${toward}, rgba(${channels}, ${alpha}) 0%, rgba(${channels}, 0) ${reach}%)`,
        }}
      />
      {overlay.text ? (
        <p
          className="pointer-events-none absolute z-[4] cms-banner-overlay-text max-w-[88%] font-heading leading-tight sm:max-w-[68%]"
          style={{
            left: `${Math.min(100, Math.max(0, overlay.textX ?? 8))}%`,
            top: `${Math.min(100, Math.max(0, overlay.textY ?? 50))}%`,
            transform: `translate(${shiftX}, -50%)`,
            color: overlay.textColor || "#ffffff",
            fontSize: `${Math.min(96, Math.max(12, overlay.textSize ?? 32))}px`,
            textAlign: align === "end" ? "end" : align === "center" ? "center" : "start",
          }}
        >
          {overlay.text}
        </p>
      ) : null}
    </>
  );
}

const SLIDE_MS = 520;
const SWIPE_PX = 48;

function SlideImage({
  item,
  priority,
  eager,
}: {
  item: GalleryItem;
  priority?: boolean;
  eager?: boolean;
}) {
  return (
    <div className="absolute inset-0">
      <ResponsiveImg
        src={item.src}
        srcMobile={item.srcMobile}
        className="absolute inset-0 h-full w-full object-cover"
        priority={priority}
        eager={eager}
        decoding="sync"
      />
    </div>
  );
}

function openHref(router: ReturnType<typeof useRouter>, href?: string) {
  if (!href) return;
  const path = internalShopPath(href, window.location.hostname);
  if (path) {
    startRouteLoading();
    router.push(path);
    return;
  }
  if (/^(https?:|mailto:|tel:)/i.test(href)) {
    window.location.assign(href);
  }
}

export function BannerSlideshow({
  items,
  height,
  widthPct,
  widthPctMobile,
  aspect,
  rounded,
  intervalMs,
  priority = false,
  overlay,
}: {
  items: GalleryItem[];
  height: number;
  widthPct: number;
  widthPctMobile?: number;
  aspect: string;
  rounded: boolean;
  intervalMs: number;
  priority?: boolean;
  overlay?: BannerOverlaySettings;
}) {
  const router = useRouter();
  const slides = items.filter((item) => item.src || item.srcMobile);
  const [active, setActive] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const [tick, setTick] = useState(0);
  const activeRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const useRatio = aspect && aspect !== "auto";
  activeRef.current = active;

  useEffect(() => {
    setActive(0);
    setLeaving(null);
    activeRef.current = 0;
  }, [slides.length]);

  useEffect(() => {
    if (slides.length < 2) return;
    const wait = Math.max(1200, intervalMs || 2000);
    const timer = window.setInterval(() => {
      goTo(activeRef.current + 1, 1);
    }, wait);
    return () => window.clearInterval(timer);
  }, [intervalMs, slides.length, tick]);

  useEffect(() => {
    if (leaving === null) return;
    const timer = window.setTimeout(() => setLeaving(null), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || slides.length < 2) return;
    const decodeMounted = () => {
      root.querySelectorAll("img").forEach((node) => {
        if (node instanceof HTMLImageElement && node.decode) node.decode().catch(() => undefined);
      });
    };
    decodeMounted();
    root.addEventListener("load", decodeMounted, true);
    return () => root.removeEventListener("load", decodeMounted, true);
  }, [active, slides.length]);

  function goTo(index: number, direction: 1 | -1) {
    const next = (index + slides.length) % slides.length;
    if (next === activeRef.current) return;
    setDir(direction);
    setLeaving(activeRef.current);
    setActive(next);
    setTick((value) => value + 1);
  }

  function onPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event: React.PointerEvent<HTMLButtonElement>) {
    const start = pointer.current;
    pointer.current = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (slides.length > 1 && Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goTo(activeRef.current + 1, 1);
      else goTo(activeRef.current - 1, -1);
      return;
    }
    openHref(router, slides[activeRef.current]?.href);
  }

  if (!slides.length) return null;
  const current = slides[Math.min(active, slides.length - 1)];
  const incomingClass = dir === 1 ? "cms-banner-slide-in" : "cms-banner-slide-in-prev";
  const outgoingClass = dir === 1 ? "cms-banner-slide-out" : "cms-banner-slide-out-prev";
  const nextIndex = (active + 1) % slides.length;
  const prevIndex = (active - 1 + slides.length) % slides.length;

  return (
    <div
      ref={rootRef}
      className={`cms-banner-slideshow relative mx-auto overflow-hidden ${useRatio ? "is-ratio" : ""} ${rounded ? "rounded-[20px] sm:rounded-[28px]" : ""}`}
      style={{
        ["--banner-w" as string]: `${Math.min(100, Math.max(20, widthPct || 100))}%`,
        ["--banner-w-m" as string]: `${Math.min(100, Math.max(20, widthPctMobile ?? widthPct ?? 100))}%`,
        ["--cms-banner-aspect" as string]: aspect || "5 / 2",
        height: useRatio ? undefined : `${Math.max(160, height || 360)}px`,
      }}
    >
      {slides.map((item, index) => {
        const isActive = index === active;
        const isLeaving = leaving !== null && index === leaving;
        const isNext = slides.length > 1 && index === nextIndex && !isActive && !isLeaving;
        const isPrev = slides.length > 1 && index === prevIndex && !isActive && !isLeaving && !isNext;
        if (!isActive && !isLeaving && !isNext && !isPrev) return null;
        const motion = isLeaving ? outgoingClass : isActive && leaving !== null ? incomingClass : "";
        const parked = isNext ? "cms-banner-slide-parked-next" : isPrev ? "cms-banner-slide-parked-prev" : "";
        return (
          <div
            key={`${index}-${item.src || item.srcMobile || ""}`}
            data-slide={index}
            aria-hidden={isActive ? undefined : true}
            className={`pointer-events-none absolute inset-0 ${isActive ? "z-[1] cms-banner-slide-current" : "z-0"} ${motion} ${parked}`}
          >
            <SlideImage item={item} priority={priority && isActive && active === 0 && leaving === null} eager />
          </div>
        );
      })}
      {overlay ? <BannerFade overlay={overlay} /> : null}
      <button
        type="button"
        aria-label={current.href ? "Open banner" : "Banner"}
        className="absolute inset-0 z-[2] touch-pan-y cursor-pointer"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          pointer.current = null;
        }}
      />
      {slides.length > 1 ? (
        <>
          <button
            type="button"
            aria-label="Previous banner"
            className="absolute left-1.5 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/20 p-1 text-white/80 sm:left-2"
            onClick={(event) => {
              event.preventDefault();
              goTo(active - 1, -1);
            }}
          >
            <ChevronLeft className="size-4 stroke-[1.4] sm:size-5" />
          </button>
          <button
            type="button"
            aria-label="Next banner"
            className="absolute right-1.5 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/20 p-1 text-white/80 sm:right-2"
            onClick={(event) => {
              event.preventDefault();
              goTo(active + 1, 1);
            }}
          >
            <ChevronRight className="size-4 stroke-[1.4] sm:size-5" />
          </button>
          <div className="absolute inset-x-0 bottom-3 z-10 flex justify-center gap-1.5">
            {slides.map((item, index) => (
              <button
                key={`${item.src}-${index}`}
                type="button"
                aria-label={`Banner ${index + 1}`}
                aria-current={active === index ? true : undefined}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                  active === index ? "w-6 bg-white" : "w-1.5 bg-white/50"
                }`}
                onClick={() => {
                  const forward = (index - active + slides.length) % slides.length;
                  const backward = (active - index + slides.length) % slides.length;
                  goTo(index, forward <= backward ? 1 : -1);
                }}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
