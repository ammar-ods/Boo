"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, PencilLine, Plus } from "lucide-react";
import {
  localizedChoice,
  localizedName,
  localizedTagline,
  normalizeCategoryId,
  defaultOption,
  optionSwatch,
  productOptions,
  optionListPrice,
  productThumbnail,
  sellingPrice,
  type Product,
} from "@/lib/products";
import { EditableCopy } from "@/components/cms/editable-copy";
import { PriceTag } from "@/components/catalog/price-tag";
import { useI18n } from "@/lib/i18n";
import { useCart } from "@/lib/cart";
import { useEdit } from "@/lib/edit-context";
import { pick } from "@/lib/site";
import { startRouteLoading } from "@/components/layout/route-loading";
import { revealCartAfterPause } from "@/lib/storefront-ui";

function cardPhotos(product: Product) {
  const thumb = productThumbnail(product);
  const extras = (product.gallery ?? []).filter((src) => src && src !== thumb);
  return [thumb, ...extras].filter(Boolean);
}

const CARD_SLIDE_MS = 520;

function CardPhotos({
  images,
  alt,
  frameClass,
}: {
  images: string[];
  alt: string;
  frameClass: string;
}) {
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);

  useEffect(() => {
    if (leaving == null) return;
    const timer = window.setTimeout(() => setLeaving(null), CARD_SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  function step(event: React.MouseEvent, delta: 1 | -1) {
    event.preventDefault();
    event.stopPropagation();
    if (images.length < 2 || leaving != null) return;
    setDir(delta);
    setLeaving(index);
    setIndex((current) => (current + delta + images.length) % images.length);
  }

  const enterClass = dir === 1 ? "cms-banner-slide-in" : "cms-banner-slide-in-prev";
  const exitClass = dir === 1 ? "cms-banner-slide-out" : "cms-banner-slide-out-prev";
  const nextIndex = images.length ? (index + 1) % images.length : 0;
  const prevIndex = images.length ? (index - 1 + images.length) % images.length : 0;
  const arrowClass =
    "pointer-events-auto absolute top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-black/15 text-white/80 opacity-70 transition hover:bg-black/25 hover:opacity-100";

  return (
    <div className={`pointer-events-none relative z-[2] overflow-hidden ${frameClass}`}>
      {images.map((photo, photoIndex) => {
        const isActive = photoIndex === index;
        const isLeaving = leaving === photoIndex;
        const isNext = images.length > 1 && photoIndex === nextIndex && !isActive && !isLeaving;
        const isPrev = images.length > 1 && photoIndex === prevIndex && !isActive && !isLeaving && !isNext;
        if (!photo || (!isActive && !isLeaving && !isNext && !isPrev)) return null;
        const motion = isLeaving ? exitClass : isActive && leaving != null ? enterClass : "";
        const parked = isNext ? "cms-banner-slide-parked-next" : isPrev ? "cms-banner-slide-parked-prev" : "";
        return (
          <Image
            key={`${photo}-${photoIndex}`}
            src={photo}
            alt={isActive ? alt : ""}
            fill
            className={`object-cover ${isActive ? "z-[1]" : "z-0"} ${motion} ${parked} ${
              isActive && leaving == null ? "transition duration-500 group-hover:scale-105" : ""
            }`}
          />
        );
      })}
      {images.length > 1 ? (
        <>
          <button type="button" aria-label="Previous photo" className={`${arrowClass} start-1`} onClick={(event) => step(event, -1)}>
            <ChevronLeft className="size-4 stroke-[1.75] rtl:rotate-180" />
          </button>
          <button type="button" aria-label="Next photo" className={`${arrowClass} end-1`} onClick={(event) => step(event, 1)}>
            <ChevronRight className="size-4 stroke-[1.75] rtl:rotate-180" />
          </button>
        </>
      ) : null}
    </div>
  );
}

export function ProductCard({
  product,
  layout = "grid",
  cardRounded = false,
  thumbRounded = false,
  compact = false,
  denseMobile = false,
  cardBackground,
  cardText,
  buttonBackground,
  buttonText,
}: {
  product: Product;
  layout?: "grid" | "list";
  cardRounded?: boolean;
  thumbRounded?: boolean;
  compact?: boolean;
  denseMobile?: boolean;
  cardBackground?: string;
  cardText?: string;
  buttonBackground?: string;
  buttonText?: string;
}) {
  const cardRadius = cardRounded ? "rounded-[16px]" : "rounded-[12px]";
  const thumbRadius = thumbRounded ? "overflow-hidden rounded-[18px]" : "overflow-hidden";
  const router = useRouter();
  const { locale, t } = useI18n();
  const { site } = useEdit();
  const categoryId = normalizeCategoryId(product.category);
  const categoryLabel =
    pick(site.chrome.catalogSections?.find((item) => item.id === categoryId)?.label, locale) ||
    localizedChoice(product.category, locale);
  const addItem = useCart((s) => s.addItem);
  const [pressed, setPressed] = useState(false);
  const name = localizedName(product, locale);
  const tagline = localizedTagline(product, locale);
  const image = productThumbnail(product);
  const photos = cardPhotos(product);
  const customizable = product.customizable !== false;
  const options = productOptions(product);
  const swatches = options.choices.slice(0, 4);

  function pulse() {
    setPressed(true);
    window.setTimeout(() => setPressed(false), 220);
  }

  function onPlus(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    pulse();
    if (customizable || options.choices.length > 1) {
      startRouteLoading();
      router.push(`/product/${product.slug}`);
      return;
    }
    const choice = defaultOption(product);
    addItem({
      slug: product.slug,
      name: product.name,
      nameAr: product.nameAr,
      image,
      color: choice,
      quantity: 1,
      priceEgp: sellingPrice(product, choice) || optionListPrice(product, choice) || 100,
      kind: "product",
    });
    revealCartAfterPause(t("addedSuccess"));
  }

  if (layout === "list") {
    return (
      <article
        className={`relative flex gap-4 bg-white p-4 shadow-sm transition duration-300 hover:shadow-xl ${cardRadius} ${
          pressed ? "scale-[0.97]" : ""
        }`}
      >
        <div className={`relative size-24 shrink-0 bg-chip sm:size-28 ${thumbRadius}`}>
          <Link href={`/product/${product.slug}`} onClick={pulse} className="absolute inset-0">
            <span className="sr-only">{name}</span>
          </Link>
          <CardPhotos images={photos} alt={name} frameClass="absolute inset-0" />
        </div>
        <Link href={`/product/${product.slug}`} onClick={pulse} className="min-w-0 flex-1 py-1 pe-12">
          <p className="text-[10px] font-bold tracking-[0.16em] text-oxford/45 uppercase">
            {categoryLabel || product.category}
          </p>
          <h3 className="font-heading text-lg text-oxford sm:text-xl">{name}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{tagline}</p>
          <PriceTag product={product} size="sm" className="mt-2" />
        </Link>
        <button
          type="button"
          className="icon-circle absolute end-3 top-1/2 z-10 size-10 -translate-y-1/2 shadow-md"
          aria-label={customizable ? t("customize") : t("addToCart")}
          onClick={onPlus}
        >
          <Plus className="size-4 sm:size-5" />
        </button>
      </article>
    );
  }

  return (
    <article
      className={`group flex h-full flex-col shadow-sm transition duration-300 hover:shadow-xl ${
        cardBackground ? "" : compact ? "bg-cream ring-1 ring-oxford/8" : "bg-white"
      } ${compact ? "p-2 sm:p-2.5" : denseMobile ? "p-2 sm:p-4" : "p-3 sm:p-4"} ${cardRadius} ${pressed ? "scale-[0.97]" : ""}`}
      style={{ background: cardBackground || undefined, color: cardText || undefined }}
    >
      {categoryLabel || product.category ? (
        <p className="mb-2 font-heading text-[12px] font-medium leading-none text-current/60">
          {categoryLabel || product.category}
        </p>
      ) : null}
      <div className={`relative bg-chip ${thumbRadius} ${compact ? "mb-2" : denseMobile ? "mb-2 sm:mb-4" : "mb-4"}`}>
        <Link href={`/product/${product.slug}`} onClick={pulse} className="absolute inset-0 z-[1]" aria-label={name} />
        <CardPhotos
          images={photos}
          alt={name}
          frameClass={compact ? "aspect-square" : denseMobile ? "aspect-square sm:aspect-[4/5]" : "aspect-[4/5]"}
        />
      </div>
      <Link href={`/product/${product.slug}`} onClick={pulse} className="flex flex-1 flex-col justify-between">
        <div>
          <h3
            className={`font-heading leading-snug ${cardText ? "" : "text-oxford"} ${
              compact
                ? "line-clamp-2 min-h-[2.1em] text-[13px] sm:text-sm"
                : denseMobile
                  ? "line-clamp-1 text-[13px] sm:line-clamp-2 sm:min-h-[2.5em] sm:text-lg"
                  : "line-clamp-2 min-h-[2.5em] text-[15px] sm:text-lg"
            }`}
          >
            {name}
          </h3>
          {compact ? null : (
            <p className={`mt-1 line-clamp-1 text-[13px] ${cardText ? "text-current/70" : "text-muted-foreground"} ${denseMobile ? "hidden min-h-[1.25rem] sm:block" : "min-h-[1.25rem]"}`}>{tagline}</p>
          )}
        </div>
        <div
          className={`flex items-end justify-between gap-3 border-t border-oxford/6 ${
            compact ? "mt-2 min-h-6 pt-2" : denseMobile ? "mt-2 min-h-6 pt-2 sm:mt-4 sm:min-h-8 sm:pt-3" : "mt-4 min-h-8 pt-3"
          }`}
        >
          <PriceTag product={product} size="sm" />
          {compact ? null : (
            <div className={`h-3.5 min-w-[4.5rem] items-center justify-end gap-1.5 ${denseMobile ? "hidden sm:flex" : "flex"}`}>
              {swatches.length > 1
                ? swatches.map((choice) => (
                    <span
                      key={choice}
                      title={choice}
                      className="size-3.5 rounded-full shadow-inner ring-1 ring-oxford/10"
                      style={{ background: optionSwatch(choice) }}
                    />
                  ))
                : null}
            </div>
          )}
        </div>
      </Link>
      <button
        type="button"
        className={`mt-2 flex w-full flex-wrap items-center justify-center gap-1.5 px-2 py-2 text-center font-semibold leading-tight transition-all ${
          buttonBackground ? "" : "bg-cream text-foreground group-hover:bg-foreground group-hover:text-background"
        } ${
          compact ? "rounded-[10px] text-[11px] sm:text-xs" : denseMobile ? "rounded-[10px] py-1.5 text-[11px] sm:mt-3 sm:rounded-[12px] sm:px-3 sm:py-2.5 sm:text-sm" : "mt-3 rounded-[12px] px-3 py-2.5 text-xs sm:text-sm"
        }`}
        style={buttonBackground || buttonText ? { background: buttonBackground, color: buttonText } : undefined}
        onClick={onPlus}
      >
        {customizable ? <PencilLine className={compact ? "size-3.5" : "size-4"} /> : <Plus className={compact ? "size-3.5" : "size-4"} />}
        <span>{customizable ? <EditableCopy k="customizeName" /> : <EditableCopy k="addToCart" />}</span>
      </button>
    </article>
  );
}
