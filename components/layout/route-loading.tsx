"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { internalShopPath } from "@/lib/shop-href";

const MIN_VISIBLE_MS = 700;

let start: (() => void) | null = null;
let stop: (() => void) | null = null;
let release: (() => void) | null = null;
let holds = 0;

export function startRouteLoading() {
  start?.();
}

export function hideRouteLoading() {
  stop?.();
}

/** Keep the loading screen up past the safety timer. Call the returned function when the work finishes. */
export function holdRouteLoading() {
  holds += 1;
  start?.();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    holds = Math.max(0, holds - 1);
    if (holds === 0) release?.();
  };
}

export function routeLoadingHeld() {
  return holds > 0;
}

function isInternalHref(anchor: HTMLAnchorElement) {
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;
  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) {
    return false;
  }
  const path = internalShopPath(href, window.location.hostname);
  if (!path) return false;
  const url = new URL(path, window.location.href);
  return `${url.pathname}${url.search}` !== `${window.location.pathname}${window.location.search}`;
}

export function RouteLoading() {
  return (
    <Suspense fallback={null}>
      <RouteLoadingInner />
    </Suspense>
  );
}

function RouteLoadingInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);
  const generation = useRef(0);
  const hideTimer = useRef<number | null>(null);

  function clearHideTimer() {
    if (hideTimer.current == null) return;
    window.clearTimeout(hideTimer.current);
    hideTimer.current = null;
  }

  function show() {
    clearHideTimer();
    generation.current += 1;
    shownAt.current = performance.now();
    setVisible(true);
  }

  function hideNow() {
    generation.current += 1;
    clearHideTimer();
    shownAt.current = 0;
    setVisible(false);
  }

  function hideSoon() {
    const token = generation.current;
    const elapsed = shownAt.current ? performance.now() - shownAt.current : MIN_VISIBLE_MS;
    const wait = Math.max(0, MIN_VISIBLE_MS - elapsed);
    clearHideTimer();
    hideTimer.current = window.setTimeout(() => {
      hideTimer.current = null;
      if (generation.current !== token) return;
      setVisible(false);
    }, wait);
  }

  const showRef = useRef(show);
  const hideNowRef = useRef(hideNow);
  const hideSoonRef = useRef(hideSoon);
  showRef.current = show;
  hideNowRef.current = hideNow;
  hideSoonRef.current = hideSoon;

  useEffect(() => {
    start = () => showRef.current();
    stop = () => hideNowRef.current();
    release = () => hideSoonRef.current();
    return () => {
      start = null;
      stop = null;
      release = null;
    };
  }, []);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor || !isInternalHref(anchor)) return;
      showRef.current();
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    hideSoonRef.current();
  }, [pathname, search]);

  useEffect(() => {
    if (!visible) return;
    let timer = 0;
    const tick = () => {
      timer = window.setTimeout(() => {
        if (routeLoadingHeld()) {
          tick();
          return;
        }
        hideNowRef.current();
      }, 8000);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[300] grid place-items-center bg-[color:var(--background)]/88 backdrop-blur-[2px]" aria-live="polite" aria-busy="true">
      <div className="relative size-24 sm:size-28">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/boo-mark.png" alt="" className="h-full w-full object-contain opacity-20" />
        <div className="boo-load-fill absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/boo-mark.png" alt="Loading" className="h-full w-full object-contain" />
        </div>
      </div>
    </div>
  );
}
