"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Gift, Heart, Sparkles } from "lucide-react";
import { useEdit } from "@/lib/edit-context";
import { useI18n } from "@/lib/i18n";
import { pick, sectionBodyAlign, sectionBodyTextStyle, type SiteSection } from "@/lib/site";
import { whatsappChatUrl } from "@/lib/whatsapp";
import type { Bundle } from "@/lib/bundles";
import { productThumbnail, type Product } from "@/lib/products";

const TILE_ICONS = [Sparkles, Heart, Gift] as const;

export function GiftSetsBanner({
  products,
  bundles = [],
  section,
}: {
  products: Product[];
  bundles?: Bundle[];
  section: SiteSection;
}) {
  const { locale } = useI18n();
  const { site, editing } = useEdit();
  const wa = whatsappChatUrl(site.chrome.whatsappPhone || site.chrome.payPhone);
  const gallery = (section.content.gallery ?? []).map((item) => item.src).filter(Boolean);
  const mainImage = pick(section.content.image, locale);
  const thumbs = [
    ...gallery,
    mainImage,
    pick(section.content.imageMobile, locale),
    ...bundles.flatMap((bundle) => (bundle.image ? [bundle.image] : [])),
    ...products.map((product) => productThumbnail(product)).filter(Boolean),
  ]
    .filter(Boolean)
    .filter((src, index, all) => all.indexOf(src) === index)
    .slice(0, 2);
  const Arrow = locale === "ar" ? ArrowLeft : ArrowRight;
  const tiles = section.content.tiles?.length
    ? section.content.tiles
    : [
        { title: { ar: "", en: "" }, body: { ar: "", en: "" } },
        { title: { ar: "", en: "" }, body: { ar: "", en: "" } },
        { title: { ar: "", en: "" }, body: { ar: "", en: "" } },
      ];
  const showPrimary =
    section.style.showPrimaryCta !== false && Boolean(pick(section.content.ctaLabel, locale));
  const showSecondary =
    section.style.showSecondaryCta !== false && Boolean(pick(section.content.secondaryCtaLabel, locale));
  const primaryHref = section.content.ctaHref || "/bundles";
  const secondaryHref = section.content.secondaryCtaHref || wa;
  const eyebrow = pick(section.content.eyebrow, locale);
  const title = pick(section.content.title, locale);
  const body = pick(section.content.body, locale);
  const rounded = Boolean(section.style.imageRounded);
  const fontSize = Math.max(16, section.style.fontSize ?? 44);
  const padTop = section.style.paddingTop ?? section.style.paddingY ?? 48;
  const padBottom = section.style.paddingBottom ?? section.style.paddingY ?? 48;
  const padInline = Math.max(16, Math.round(((padTop + padBottom) / 2) * 0.65));

  return (
    <div
      className="gift-set relative w-full min-w-0 max-w-full overflow-hidden rounded-[24px] bg-oxford text-white shadow-2xl dark:bg-card dark:text-foreground dark:ring-1 dark:ring-white/10"
      style={{
        paddingTop: Math.max(12, Math.round(padTop * 0.65)),
        paddingBottom: Math.max(12, Math.round(padBottom * 0.65)),
        paddingInline: `clamp(16px, 4vw, ${padInline}px)`,
      }}
    >
      <div className="pointer-events-none absolute -top-24 -start-24 size-80 rounded-full bg-[#C59B27]/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -end-24 size-80 rounded-full bg-[#eec14b]/10 blur-3xl" />
      <div className="gift-set-grid relative z-10 items-start">
        <div className="gift-set-copy min-w-0">
          {eyebrow ? (
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#C59B27]/20 px-3.5 py-1.5 text-[11px] font-bold text-[#eec14b]">
              <Gift className="size-4" />
              {eyebrow}
            </div>
          ) : null}
          {title ? (
            <h2
              className="mb-4 font-heading font-bold tracking-tight"
              style={{ fontSize: `clamp(22px, 6vw, ${fontSize}px)`, lineHeight: 1.25 }}
            >
              {title}
            </h2>
          ) : null}
          {body ? (
            <p
              className={`mb-8 leading-7 text-white/70 dark:text-foreground/70 ${
                sectionBodyAlign(section.style) === "justify" ? "max-w-3xl" : "max-w-xl"
              }`}
              style={sectionBodyTextStyle(section.style, Math.max(14, Math.round(fontSize * 0.36)))}
            >
              {body}
            </p>
          ) : null}
          <div className="gift-set-tiles mb-8">
            {tiles.slice(0, 3).map((tile, index) => {
              const Icon = TILE_ICONS[index] ?? Gift;
              const tileTitle = pick(tile.title, locale);
              const tileBody = pick(tile.body, locale);
              if (!tileTitle && !tileBody) return null;
              return (
                <div key={index} className="rounded-[12px] bg-black/25 p-3.5 backdrop-blur-sm dark:bg-white/8">
                  <Icon className="mb-1 size-5 text-[#eec14b]" />
                  {tileTitle ? <h3 className="text-sm font-bold">{tileTitle}</h3> : null}
                  {tileBody ? <p className="text-xs text-white/65 dark:text-foreground/65">{tileBody}</p> : null}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {showPrimary ? (
              editing ? (
                <span
                  className="inline-flex items-center gap-2 rounded-[12px] px-8 py-3.5 text-sm font-bold shadow-lg"
                  style={{
                    background: section.style.ctaBackground ?? "#C59B27",
                    color: section.style.ctaColor ?? "#0a2540",
                  }}
                >
                  {pick(section.content.ctaLabel, locale)}
                  <Arrow className="size-4" />
                </span>
              ) : (
                <Link
                  href={primaryHref}
                  className="inline-flex items-center gap-2 rounded-[12px] px-8 py-3.5 text-sm font-bold shadow-lg transition hover:brightness-110"
                  style={{
                    background: section.style.ctaBackground ?? "#C59B27",
                    color: section.style.ctaColor ?? "#0a2540",
                  }}
                >
                  {pick(section.content.ctaLabel, locale)}
                  <Arrow className="size-4" />
                </Link>
              )
            ) : null}
            {showSecondary && secondaryHref ? (
              <a
                href={editing ? undefined : secondaryHref}
                target={editing || secondaryHref.startsWith("/") ? undefined : "_blank"}
                rel="noopener noreferrer"
                className="text-sm text-white/70 underline-offset-4 hover:text-white hover:underline dark:text-foreground/70 dark:hover:text-foreground"
                onClick={(event) => {
                  if (editing) event.preventDefault();
                }}
              >
                {pick(section.content.secondaryCtaLabel, locale)}
              </a>
            ) : null}
          </div>
        </div>
        <div className="gift-set-box min-w-0">
          <div className="rounded-[16px] bg-white p-6 text-center text-oxford shadow-xl dark:bg-background dark:text-foreground">
            {pick(section.content.boxBadge, locale) ? (
              <span className="mb-4 inline-block rounded-full bg-[#FBF5E6] px-3 py-1 text-[11px] font-bold text-[#C59B27] dark:bg-[#C59B27]/15">
                {pick(section.content.boxBadge, locale)}
              </span>
            ) : null}
            <div className="mb-4 grid grid-cols-2 gap-3">
              {thumbs.length
                ? thumbs.map((src) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <div
                      key={src}
                      className={`aspect-square overflow-hidden bg-cream ${rounded ? "rounded-[12px]" : ""}`}
                    >
                      <img src={src} alt="" className="size-full object-cover" />
                    </div>
                  ))
                : [0, 1].map((n) => (
                    <div key={n} className={`aspect-square bg-cream ${rounded ? "rounded-[12px]" : ""}`} />
                  ))}
            </div>
            <div className="flex items-center justify-between text-start">
              {pick(section.content.boxTitle, locale) ? (
                <h4 className="font-heading text-lg font-bold">{pick(section.content.boxTitle, locale)}</h4>
              ) : null}
              {pick(section.content.boxPrice, locale) ? (
                <span className="text-sm font-bold text-[#C59B27]">{pick(section.content.boxPrice, locale)}</span>
              ) : null}
            </div>
            {pick(section.content.boxBody, locale) ? (
              <p className="mt-1 text-start text-xs text-muted-foreground">{pick(section.content.boxBody, locale)}</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
