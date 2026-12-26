"use client";

import { Fragment, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { GiftSetsBanner } from "@/components/home/gift-sets-banner";
import { ShopSectionsGrid } from "@/components/home/shop-sections-grid";
import { AutoScroller } from "@/components/cms/auto-scroller";
import { BannerSlideshow, type BannerOverlaySettings } from "@/components/cms/banner-slideshow";
import { ResponsiveImg } from "@/components/cms/responsive-img";
import { BundlesGrid } from "@/components/shop/bundles-grid";
import type { Bundle } from "@/lib/bundles";
import { HowToOrder } from "@/components/home/how-to-order";
import { PageProducts } from "@/components/cms/page-products";
import { CartSuggestions } from "@/components/shop/cart-suggestions";
import { useEdit } from "@/lib/edit-context";
import { useI18n } from "@/lib/i18n";
import type { Product } from "@/lib/products";
import { darkenHex } from "@/lib/color";
import {
  isThemeInk,
  pick,
  sectionBodyAlign,
  sectionBodyTextStyle,
  sectionGallery,
  sectionSurface,
  sectionViewportClass,
  type ImagePlacement,
  type Localized,
  type SectionStyle,
  type SiteSection,
} from "@/lib/site";

const SectionInspector = dynamic(
  () => import("@/components/cms/section-inspector").then((mod) => mod.SectionInspector),
  { ssr: false },
);
const SectionTypeMenu = dynamic(
  () => import("@/components/cms/section-type-menu").then((mod) => mod.SectionTypeMenu),
  { ssr: false },
);

const CATALOG_CARDS = "catalog-cards";

function catalogCardsFrameStyle(style: SectionStyle | undefined) {
  const padTop = Math.max(0, style?.paddingTop ?? 0);
  const padBottom = Math.max(0, style?.paddingBottom ?? 0);
  const marginX = Math.max(0, style?.marginX ?? 0);
  const marginTop = Math.max(0, style?.marginTop ?? 0);
  const marginBottom = Math.max(0, style?.marginBottom ?? 0);
  return {
    ["--cms-mx" as string]: `${marginX}px`,
    ["--cms-mx-m" as string]: `${Math.max(0, style?.marginXMobile ?? marginX)}px`,
    ["--cms-my-t" as string]: `${marginTop}px`,
    ["--cms-my-b" as string]: `${marginBottom}px`,
    ["--cms-my-t-m" as string]: `${Math.max(0, style?.marginTopMobile ?? marginTop)}px`,
    ["--cms-my-b-m" as string]: `${Math.max(0, style?.marginBottomMobile ?? marginBottom)}px`,
    ["--cms-pad-t" as string]: `${padTop}px`,
    ["--cms-pad-b" as string]: `${padBottom}px`,
    ["--cms-pad-t-m" as string]: `${Math.max(0, style?.paddingTopMobile ?? padTop)}px`,
    ["--cms-pad-b-m" as string]: `${Math.max(0, style?.paddingBottomMobile ?? padBottom)}px`,
  };
}

export function SiteCanvas({
  products,
  bundles = [],
  categoryCounts = {},
}: {
  products: Product[];
  bundles?: Bundle[];
  categoryCounts?: Record<string, number>;
}) {
  const { editing, selectedId, setSelectedId, patchSection, moveSection, removeSection, addSection, pageSections, pageKey, site, setChrome } =
    useEdit();
  const cardsVisible = site.chrome.catalogCardsVisible !== false;
  const cardsFrameStyle = catalogCardsFrameStyle(site.chrome.catalogCardsStyle);
  const { locale } = useI18n();
  const [insertFor, setInsertFor] = useState<string | null>(null);
  const visible = editing ? pageSections : pageSections.filter((section) => section.visible);
  const firstBannerId =
    visible.find((section) => section.type === "slideshow")?.id ??
    visible.find((section) => section.type === "banner")?.id;
  const isHome = !pageKey || pageKey === "home";
  const hasProducts = visible.some((section) => section.type === "products");
  const hasCollections = visible.some((section) => section.type === "collections");

  useEffect(() => {
    if (!insertFor) return;
    const close = () => setInsertFor(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [insertFor]);

  function animateMove(id: string, dir: -1 | 1) {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-section-id]"));
    const before = new Map(nodes.map((node) => [node.dataset.sectionId ?? "", node.getBoundingClientRect()]));
    flushSync(() => moveSection(id, dir));
    requestAnimationFrame(() => {
      document.querySelectorAll<HTMLElement>("[data-section-id]").forEach((node) => {
        const prev = before.get(node.dataset.sectionId ?? "");
        if (!prev) return;
        const next = node.getBoundingClientRect();
        const dy = prev.top - next.top;
        if (Math.abs(dy) < 1) return;
        node.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], {
          duration: 480,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        });
      });
    });
  }

  return (
    <div className={editing && selectedId ? "sm:pe-[24.5rem]" : ""} data-cms-editing={editing ? "" : undefined}>
      {visible.map((section) => (
        <Fragment key={section.id}>
        {isHome && section.type === "products" && !hasCollections && (editing || cardsVisible) ? (
          <div
            className={`cms-block-frame relative ${editing && selectedId === CATALOG_CARDS ? "ring-2 ring-oxford/25" : ""} ${editing && !cardsVisible ? "opacity-50" : ""}`}
            style={cardsFrameStyle}
            onClick={(event) => {
              if (!editing) return;
              event.stopPropagation();
              setSelectedId(CATALOG_CARDS);
            }}
          >
            {editing ? (
              <div className="absolute start-3 top-3 z-30 flex items-center rounded-full bg-white/95 p-1 shadow-lg ring-1 ring-oxford/10">
                <button
                  type="button"
                  className="grid size-8 place-items-center rounded-full text-oxford hover:bg-cream"
                  onClick={(event) => {
                    event.stopPropagation();
                    setChrome({ catalogCardsVisible: !cardsVisible });
                  }}
                  aria-label={cardsVisible ? "Hide" : "Show"}
                >
                  {cardsVisible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                </button>
              </div>
            ) : null}
            <div
              className="cms-block"
              style={{
                ["--cms-w" as string]: "100%",
                ["--cms-w-m" as string]: "100%",
                ["--cms-pad-t" as string]: cardsFrameStyle["--cms-pad-t"],
                ["--cms-pad-b" as string]: cardsFrameStyle["--cms-pad-b"],
                ["--cms-pad-t-m" as string]: cardsFrameStyle["--cms-pad-t-m"],
                ["--cms-pad-b-m" as string]: cardsFrameStyle["--cms-pad-b-m"],
              }}
            >
              <ShopSectionsGrid categoryCounts={categoryCounts} />
            </div>
          </div>
        ) : null}
        <div
          data-section-id={section.id}
          className={`relative ${sectionViewportClass(section.style, editing)} ${editing && selectedId === section.id ? "ring-2 ring-oxford/25" : ""}`}
          onClickCapture={(event) => {
            if (!editing) return;
            const target = event.target as HTMLElement;
            if (target.closest("a")) event.preventDefault();
          }}
          onClick={() => {
            if (editing) setSelectedId(section.id);
          }}
        >
          {editing ? (
            <div className="absolute start-3 top-3 z-30 flex items-center rounded-full bg-white/95 p-1 shadow-lg ring-1 ring-oxford/10">
              <button
                type="button"
                className="grid size-8 place-items-center rounded-full text-oxford hover:bg-cream"
                onClick={(event) => {
                  event.stopPropagation();
                  animateMove(section.id, -1);
                }}
                aria-label="Move up"
              >
                <ArrowUp className="size-4" />
              </button>
              <button
                type="button"
                className="grid size-8 place-items-center rounded-full text-oxford hover:bg-cream"
                onClick={(event) => {
                  event.stopPropagation();
                  animateMove(section.id, 1);
                }}
                aria-label="Move down"
              >
                <ArrowDown className="size-4" />
              </button>
              <button
                type="button"
                className="grid size-8 place-items-center rounded-full text-oxford hover:bg-cream"
                onClick={(event) => {
                  event.stopPropagation();
                  patchSection(section.id, { visible: !section.visible });
                }}
                aria-label={section.visible ? "Hide" : "Show"}
              >
                {section.visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
              </button>
              <button
                type="button"
                className="grid size-8 place-items-center rounded-full text-red-700 hover:bg-red-50"
                onClick={(event) => {
                  event.stopPropagation();
                  removeSection(section.id);
                }}
                aria-label="Delete section"
              >
                <Trash2 className="size-4" />
              </button>
              <div className="relative">
                <button
                  type="button"
                  className="grid size-8 place-items-center rounded-full bg-oxford text-white"
                  onClick={(event) => {
                    event.stopPropagation();
                    setInsertFor((current) => (current === section.id ? null : section.id));
                  }}
                  aria-label="Add section above"
                >
                  <Plus className="size-4" />
                </button>
                {insertFor === section.id ? (
                  <div
                    className="absolute start-0 top-10 z-40"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <SectionTypeMenu
                      heading="Insert above"
                      onPick={(type) => {
                        addSection(type, section.id);
                        setInsertFor(null);
                      }}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
          <SectionView
            section={section}
            products={products}
            bundles={bundles}
            categoryCounts={categoryCounts}
            locale={locale}
            index={visible.indexOf(section)}
            priority={section.id === firstBannerId}
          />
        </div>
        </Fragment>
      ))}
      {isHome && !hasProducts && !hasCollections && (editing || cardsVisible) ? (
        <div
          className={`cms-block-frame relative ${editing && selectedId === CATALOG_CARDS ? "ring-2 ring-oxford/25" : ""} ${editing && !cardsVisible ? "opacity-50" : ""}`}
          style={cardsFrameStyle}
          onClick={(event) => {
            if (!editing) return;
            event.stopPropagation();
            setSelectedId(CATALOG_CARDS);
          }}
        >
          {editing ? (
            <div className="absolute start-3 top-3 z-30 flex items-center rounded-full bg-white/95 p-1 shadow-lg ring-1 ring-oxford/10">
              <button
                type="button"
                className="grid size-8 place-items-center rounded-full text-oxford hover:bg-cream"
                onClick={(event) => {
                  event.stopPropagation();
                  setChrome({ catalogCardsVisible: !cardsVisible });
                }}
                aria-label={cardsVisible ? "Hide" : "Show"}
              >
                {cardsVisible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
              </button>
            </div>
          ) : null}
          <div
            className="cms-block"
            style={{
              ["--cms-w" as string]: "100%",
              ["--cms-w-m" as string]: "100%",
              ["--cms-pad-t" as string]: cardsFrameStyle["--cms-pad-t"],
              ["--cms-pad-b" as string]: cardsFrameStyle["--cms-pad-b"],
              ["--cms-pad-t-m" as string]: cardsFrameStyle["--cms-pad-t-m"],
              ["--cms-pad-b-m" as string]: cardsFrameStyle["--cms-pad-b-m"],
            }}
          >
            <ShopSectionsGrid categoryCounts={categoryCounts} />
          </div>
        </div>
      ) : null}
        {visible.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-20 text-center">
            {editing ? (
              <>
                <p className="font-heading text-3xl text-oxford">This page is empty.</p>
                <p className="mt-2 max-w-md text-sm text-oxford/60">
                  Add a hero, product cards, banners, or any other section — then save.
                </p>
                <div className="mt-6">
                  <SectionTypeMenu heading="Add a section" onPick={(type) => addSection(type)} />
                </div>
              </>
            ) : null}
          </div>
        ) : null}
        {editing && selectedId ? (
        <SectionInspector
          section={selectedId === CATALOG_CARDS ? null : pageSections.find((item) => item.id === selectedId) ?? null}
          catalogCards={selectedId === CATALOG_CARDS}
          products={products}
        />
      ) : null}
    </div>
  );
}

function bannerOverlay(section: SiteSection, locale: string): BannerOverlaySettings | undefined {
  if (!section.style.overlayEnabled) return undefined;
  return {
    color: section.style.overlayColor || "#0a2540",
    opacity: section.style.overlayOpacity ?? 70,
    intensity: section.style.overlayIntensity ?? 42,
    direction: section.style.overlayDirection || "left",
    text: pick(section.content.overlayText, locale),
    textColor: section.style.overlayTextColor || "#ffffff",
    textSize: section.style.overlayTextSize ?? 32,
    textX: section.style.overlayTextX ?? 8,
    textY: section.style.overlayTextY ?? 50,
    textAlign: section.style.overlayTextAlign || "start",
  };
}

function imageAspect(section: SiteSection) {
  if (section.style.aspect && section.style.aspect !== "auto") return section.style.aspect;
  if (section.type === "banner" || section.type === "slideshow") return "5 / 2";
  return "";
}

function SectionMedia({
  src,
  srcMobile,
  height,
  widthPct,
  bleed,
  rounded,
  href,
  aspect,
  priority = false,
}: {
  src?: string;
  srcMobile?: string;
  height: number;
  widthPct: number;
  bleed?: boolean;
  rounded?: boolean;
  href?: string;
  aspect?: string;
  priority?: boolean;
}) {
  const inset = bleed && rounded;
  const imgW = bleed ? 100 : Math.min(100, Math.max(20, widthPct));
  const ratio = aspect && aspect !== "auto";
  const image = (
    <div
      className={`cms-media mx-auto ${ratio ? "is-ratio" : ""} ${inset ? "px-3 sm:px-6" : ""}`}
      style={{
        ["--cms-img-w" as string]: `${imgW}%`,
        ["--cms-img-h" as string]: `${Math.max(48, height)}px`,
        ["--cms-img-aspect" as string]: aspect || "5 / 2",
      }}
    >
      <ResponsiveImg
        src={src}
        srcMobile={srcMobile}
        priority={priority}
        className={`cms-media-img ${rounded ? "rounded-[20px] sm:rounded-[28px]" : ""}`}
      />
    </div>
  );
  if (!href) return image;
  return (
    <Link href={href} className="block">
      {image}
    </Link>
  );
}

function CmsButton({
  href,
  children,
  outline,
  background,
  color,
}: {
  href: string;
  children: React.ReactNode;
  outline?: boolean;
  background?: string;
  color?: string;
}) {
  const themed = !background || isThemeInk(background);
  const lip = background && !themed ? darkenHex(background) : undefined;
  return (
    <Link
      href={href}
      className={`btn-press w-full sm:w-auto ${outline ? "btn-press-outline" : ""}`}
      style={
        !themed || (color && !isThemeInk(color))
          ? {
              ["--btn-bg" as string]: outline || themed ? undefined : background,
              ["--btn-fg" as string]: color && !isThemeInk(color) ? color : undefined,
              ["--btn-lip" as string]: outline || themed ? undefined : lip,
              background: outline || themed ? undefined : background,
              color: color && !isThemeInk(color) ? color : undefined,
              borderColor: outline ? background || color : undefined,
            }
          : undefined
      }
    >
      {children}
    </Link>
  );
}

function SectionShell({
  section,
  index,
  children,
  className = "",
  cover,
}: {
  section: SiteSection;
  index: number;
  children: React.ReactNode;
  className?: string;
  cover?: { src?: string; srcMobile?: string; height: number; href?: string; priority?: boolean };
}) {
  const surface = sectionSurface(section.style);
  const padTop = Math.max(0, section.style.paddingTop ?? section.style.paddingY ?? 48);
  const padBottom = Math.max(0, section.style.paddingBottom ?? section.style.paddingY ?? 48);
  const padTopMobile = Math.max(0, section.style.paddingTopMobile ?? padTop);
  const padBottomMobile = Math.max(0, section.style.paddingBottomMobile ?? padBottom);
  const width = Math.min(100, Math.max(20, section.style.blockWidth ?? 100));
  const widthMobile = Math.min(100, Math.max(20, section.style.blockWidthMobile ?? width));
  const minHeight = Math.max(0, section.style.minHeight ?? 0);
  const marginX = Math.max(0, section.style.marginX ?? 0);
  const marginXMobile = Math.max(0, section.style.marginXMobile ?? marginX);
  const marginTop = Math.max(0, section.style.marginTop ?? section.style.marginY ?? 0);
  const marginBottom = Math.max(0, section.style.marginBottom ?? section.style.marginY ?? 0);
  const marginTopMobile = Math.max(0, section.style.marginTopMobile ?? marginTop);
  const marginBottomMobile = Math.max(0, section.style.marginBottomMobile ?? marginBottom);
  const rounded = Boolean(section.style.rounded);
  const resolvedMin = cover ? Math.max(minHeight, cover.height) : minHeight;
  return (
    <div
      className="cms-block-frame"
      style={{
        ["--cms-mx" as string]: `${marginX}px`,
        ["--cms-mx-m" as string]: `${marginXMobile}px`,
        ["--cms-my-t" as string]: `${marginTop}px`,
        ["--cms-my-b" as string]: `${marginBottom}px`,
        ["--cms-my-t-m" as string]: `${marginTopMobile}px`,
        ["--cms-my-b-m" as string]: `${marginBottomMobile}px`,
      }}
    >
      <section
        className={`cms-block reveal relative overflow-hidden ${cover ? "cms-block-cover" : ""} ${rounded ? "rounded-[22px] sm:rounded-[28px]" : ""} ${className}`}
        style={{
          background: cover || section.type === "banner" || section.type === "slideshow" ? undefined : surface.background,
          color: surface.color,
          ["--cms-w" as string]: `${width}%`,
          ["--cms-w-m" as string]: `${widthMobile}%`,
          ["--cms-pad-t" as string]: `${padTop}px`,
          ["--cms-pad-b" as string]: `${padBottom}px`,
          ["--cms-pad-t-m" as string]: `${padTopMobile}px`,
          ["--cms-pad-b-m" as string]: `${padBottomMobile}px`,
          ["--cms-min-h" as string]: `${resolvedMin}px`,
          animationDelay: `${index * 80}ms`,
        }}
      >
        {cover ? (
          <>
            <div className="absolute inset-0">
              {cover.href ? (
                <Link href={cover.href} className="absolute inset-0">
                  <ResponsiveImg src={cover.src} srcMobile={cover.srcMobile} priority={cover.priority} className="absolute inset-0 h-full w-full object-cover object-top" />
                </Link>
              ) : (
                <ResponsiveImg src={cover.src} srcMobile={cover.srcMobile} priority={cover.priority} className="absolute inset-0 h-full w-full object-cover object-top" />
              )}
            </div>
            <div className="pointer-events-none absolute inset-0 bg-oxford/35" />
          </>
        ) : null}
        {children}
      </section>
    </div>
  );
}

function SectionView({
  section,
  products,
  bundles,
  categoryCounts = {},
  locale,
  index = 0,
  priority = false,
}: {
  section: SiteSection;
  products: Product[];
  bundles: Bundle[];
  categoryCounts?: Record<string, number>;
  locale: string;
  index?: number;
  priority?: boolean;
}) {
  const { pageKey, site } = useEdit();
  const fontSize = section.style.fontSize ?? 36;
  const image = pick(section.content.image, locale);
  const imageMobile = pick(section.content.imageMobile, locale);
  const placement: ImagePlacement =
    section.style.imagePlacement ?? (image || imageMobile ? "below" : "hidden");
  const showImage = placement !== "hidden" && Boolean(image || imageMobile);
  const widthPct =
    section.style.imageWidth ??
    (placement === "bleed" || placement === "cover" || section.type === "banner" || section.type === "slideshow"
      ? 100
      : 70);
  const widthPctMobile = section.style.imageWidthMobile ?? widthPct;
  const height = section.style.imageHeight ?? 280;
  const rounded =
    section.style.imageRounded ?? (placement === "below" || placement === "start" || placement === "end");
  const showPrimary =
    section.style.showPrimaryCta !== false && Boolean(pick(section.content.ctaLabel, locale));
  const showSecondary =
    section.style.showSecondaryCta !== false && Boolean(pick(section.content.secondaryCtaLabel, locale));

  function text(key: "eyebrow" | "title" | "body", className: string, as: "h1" | "h2" | "p" = "p") {
    const Tag = as;
    const value = pick(section.content[key], locale);
    if (!value) return null;
    const min = Math.min(22, Math.round(fontSize * 0.42));
    const body = key === "body";
    return (
      <Tag
        className={className}
        style={
          as === "h1" || as === "h2"
            ? { fontSize: `clamp(${min}px, 6.2vw, ${fontSize}px)` }
            : body
              ? sectionBodyTextStyle(section.style)
              : undefined
        }
      >
        {value}
      </Tag>
    );
  }

  const centered = section.style.align === "center";
  const bodyAlign = sectionBodyAlign(section.style);
  const bodyJustified = bodyAlign === "justify";
  const copy = (
    <>
      {text("eyebrow", "text-xs font-medium tracking-[0.18em] opacity-70")}
      {text("title", "mt-2 font-heading leading-[1.15] text-pretty", "h1")}
      {text(
        "body",
        `mt-3 ${bodyJustified ? "max-w-3xl" : "max-w-xl"} text-pretty leading-relaxed opacity-80 sm:mt-4 ${
          section.style.bodyFontSize ? "" : "text-[15px] sm:text-base"
        } ${centered && !bodyJustified ? "mx-auto" : ""}`,
      )}
    </>
  );
  const imageHref = section.content.imageHref;
  const actions = showPrimary || showSecondary ? (
    <div className={`mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row sm:flex-wrap ${centered ? "sm:justify-center" : ""}`}>
      {showPrimary ? (
        <CmsButton
          href={section.content.ctaHref || "/catalog"}
          background={section.style.ctaBackground}
          color={section.style.ctaColor}
        >
          {pick(section.content.ctaLabel, locale)}
        </CmsButton>
      ) : null}
      {showSecondary ? (
        <CmsButton
          href={section.content.secondaryCtaHref || "/bundles"}
          outline
          background={section.style.secondaryCtaBackground}
          color={section.style.secondaryCtaColor}
        >
          {pick(section.content.secondaryCtaLabel, locale)}
        </CmsButton>
      ) : null}
    </div>
  ) : null;

  const aspect = imageAspect(section);

  if (section.type === "banner" && showImage && (placement === "bleed" || placement === "cover")) {
    return (
      <SectionShell section={section} index={index}>
        <BannerSlideshow
          items={[{ src: image, srcMobile: imageMobile, href: imageHref }]}
          height={height}
          widthPct={widthPct}
          widthPctMobile={widthPctMobile}
          aspect={aspect || "5 / 2"}
          rounded={Boolean(section.style.imageRounded)}
          intervalMs={8000}
          priority={priority}
          overlay={bannerOverlay(section, locale)}
        />
        {pick(section.content.title, locale) || pick(section.content.body, locale) || actions ? (
          <div className={`cms-copy pt-5 sm:pt-6 ${centered ? "text-center" : "text-start"}`}>
            {copy}
            {actions}
          </div>
        ) : null}
      </SectionShell>
    );
  }

  if (section.type === "slideshow") {
    return (
      <SectionShell section={section} index={index}>
        <BannerSlideshow
          items={sectionGallery(section, locale)}
          height={height}
          widthPct={widthPct}
          widthPctMobile={widthPctMobile}
          aspect={aspect || "5 / 2"}
          rounded={Boolean(section.style.imageRounded)}
          intervalMs={section.style.intervalMs ?? 2000}
          priority={priority}
        />
      </SectionShell>
    );
  }

  if (section.type === "marquee") {
    return (
      <SectionShell section={section} index={index}>
        <div className={`cms-copy mb-4 ${centered ? "text-center" : "text-start"}`}>
          {text("title", "font-heading", "h2")}
        </div>
        <AutoScroller
          items={section.content.gallery ?? []}
          height={height}
          rounded={section.style.imageRounded !== false}
        />
      </SectionShell>
    );
  }

  if (section.type === "suggestions") {
    const extras = section.content.gallery ?? [];
    const grid = (
      <CartSuggestions
        products={products}
        bundles={bundles}
        freeShippingMin={site.commerce.freeShippingMin}
        section={section}
      />
    );
    const inner = (
      <div className={centered ? "text-center" : "text-start"}>
        {pick(section.content.eyebrow, locale) ? (
          <p className="text-[10px] font-medium tracking-[0.16em] text-foreground/45 uppercase">
            {pick(section.content.eyebrow, locale)}
          </p>
        ) : null}
        {pick(section.content.title, locale) ? (
          <h2 className="mt-1 text-[13px] font-medium tracking-wide text-foreground/55 sm:text-sm">
            {pick(section.content.title, locale)}
          </h2>
        ) : null}
        {grid}
        {extras.length ? (
          <div className={`mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-4 ${centered ? "justify-items-center" : ""}`}>
            {extras.map((item, extraIndex) => (
              <SectionMedia
                key={`${item.src}-${extraIndex}`}
                src={item.src}
                srcMobile={item.srcMobile}
                height={Math.min(height, 180)}
                widthPct={100}
                rounded={rounded}
                href={item.href}
                aspect={aspect}
              />
            ))}
          </div>
        ) : null}
        {actions}
      </div>
    );
    if (placement === "cover" && showImage) {
      return (
        <SectionShell section={section} index={index} cover={{ src: image, srcMobile: imageMobile, height, href: imageHref, priority }}>
          <div className="cms-copy relative z-10">{inner}</div>
        </SectionShell>
      );
    }
    if ((placement === "start" || placement === "end") && showImage) {
      const imageCol = (
        <SectionMedia src={image} srcMobile={imageMobile} height={height} widthPct={100} rounded={rounded} href={imageHref} aspect={aspect} priority={priority} />
      );
      return (
        <SectionShell section={section} index={index}>
          <div className="cms-copy grid items-start gap-5 lg:grid-cols-2 lg:gap-8">
            {placement === "start" ? imageCol : null}
            {inner}
            {placement === "end" ? imageCol : null}
          </div>
        </SectionShell>
      );
    }
    return (
      <SectionShell section={section} index={index} className="border-y border-oxford/8">
        {placement === "bleed" && showImage ? (
          <SectionMedia src={image} srcMobile={imageMobile} height={height} widthPct={100} bleed rounded={rounded} href={imageHref} aspect={aspect} priority={priority} />
        ) : null}
        <div className={`cms-copy ${placement === "bleed" && showImage ? "pt-5 sm:pt-6" : ""}`}>
          {inner}
          {placement === "below" && showImage ? (
            <div className={`mt-5 ${centered ? "flex justify-center" : ""} sm:mt-6`}>
              <SectionMedia src={image} srcMobile={imageMobile} height={height} widthPct={widthPct} rounded={rounded} href={imageHref} aspect={aspect} priority={priority} />
            </div>
          ) : null}
        </div>
      </SectionShell>
    );
  }

  if (section.type === "giftsets") {
    return (
      <SectionShell section={section} index={index}>
        <div className="cms-copy">
          <GiftSetsBanner products={products} bundles={bundles} section={section} />
        </div>
      </SectionShell>
    );
  }

  if (section.type === "bundles") {
    return (
      <SectionShell section={section} index={index}>
        <div className={`cms-copy ${centered ? "text-center" : "text-start"}`}>
          {copy}
        </div>
        <div className="mt-8">
          <BundlesGrid bundles={bundles} products={products} hideIntro />
        </div>
      </SectionShell>
    );
  }

  if (section.type === "howto") {
    return (
      <SectionShell section={section} index={index}>
        <HowToOrder section={section} />
      </SectionShell>
    );
  }

  if (section.type === "collections") {
    const eyebrow = pick(section.content.eyebrow, locale);
    const title = pick(section.content.title, locale);
    const body = pick(section.content.body, locale);
    return (
      <SectionShell section={section} index={index}>
        <div className="cms-copy">
          {eyebrow || title || body ? (
            <div className="mb-8 flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 flex-1">
                {eyebrow ? (
                  <span className="mb-1 block text-[11px] font-bold tracking-[0.16em] text-[#C59B27] uppercase">{eyebrow}</span>
                ) : null}
                {title ? (
                  <h2 className="block min-w-0 text-balance font-heading text-2xl font-bold leading-tight text-oxford sm:text-[32px]">{title}</h2>
                ) : null}
              </div>
              {body ? (
                <p
                  className={`min-w-0 text-pretty text-muted-foreground ${
                    sectionBodyAlign(section.style) === "justify" ? "max-w-xl lg:max-w-2xl" : "max-w-md sm:max-w-xs lg:max-w-md"
                  } ${section.style.bodyFontSize ? "" : "text-sm"}`}
                  style={sectionBodyTextStyle(section.style)}
                >
                  {body}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
        <ShopSectionsGrid embedded categoryCounts={categoryCounts} />
      </SectionShell>
    );
  }

  if (section.type === "products") {
    const side = Math.max(0, Math.round(section.style.cardsInset ?? 32));
    const align = section.style.align ?? "start";
    const titleShift = Math.min(80, Math.max(0, Math.round(section.style.titleX ?? 0)));
    return (
      <SectionShell section={section} index={index}>
        <div id="creations" style={{ ["--product-cards-pad" as string]: `${side}px` }}>
          <div
            className={`product-section-copy ${align === "center" ? "text-center" : align === "end" ? "text-end" : "text-start"}`}
            style={
              align === "center"
                ? undefined
                : align === "end"
                  ? { paddingInlineEnd: `${titleShift}%` }
                  : { paddingInlineStart: `${titleShift}%` }
            }
          >
            {text("title", "font-heading", "h2")}
            {text(
              "body",
              `mt-2 text-muted-foreground ${sectionBodyAlign(section.style) === "justify" ? "max-w-3xl" : ""}`,
            )}
          </div>
          <div className="mt-6 sm:mt-8">
            <PageProducts section={section} products={products} />
          </div>
        </div>
      </SectionShell>
    );
  }

  if (placement === "cover" && showImage) {
    return (
      <SectionShell section={section} index={index} cover={{ src: image, srcMobile: imageMobile, height, href: imageHref, priority }}>
        <div className={`cms-copy relative z-10 ${centered ? "text-center" : "text-start"}`}>
          {copy}
          {actions}
        </div>
      </SectionShell>
    );
  }

  if ((placement === "start" || placement === "end") && showImage) {
    const imageCol = (
      <SectionMedia src={image} srcMobile={imageMobile} height={height} widthPct={100} rounded={rounded} href={imageHref} aspect={aspect} priority={priority} />
    );
    return (
      <SectionShell section={section} index={index}>
        <div className="cms-copy grid items-center gap-5 lg:grid-cols-2 lg:gap-8">
          {placement === "start" ? imageCol : null}
          <div className={centered ? "text-center" : "text-start"}>
            {copy}
            {actions}
          </div>
          {placement === "end" ? imageCol : null}
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section} index={index}>
      {placement === "bleed" && showImage ? (
        <SectionMedia src={image} srcMobile={imageMobile} height={height} widthPct={100} bleed rounded={rounded} href={imageHref} aspect={aspect} priority={priority} />
      ) : null}
      <div className={`cms-copy ${placement === "bleed" && showImage ? "pt-5 sm:pt-6" : ""} ${centered ? "text-center" : "text-start"}`}>
        {copy}
        {placement === "below" && showImage ? (
          <div className={`mt-5 ${centered ? "flex justify-center" : ""} sm:mt-6`}>
            <SectionMedia src={image} srcMobile={imageMobile} height={height} widthPct={widthPct} rounded={rounded} href={imageHref} aspect={aspect} priority={priority} />
          </div>
        ) : null}
        {actions}
      </div>
    </SectionShell>
  );
}
