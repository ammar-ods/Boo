"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Upload, X } from "lucide-react";
import { EditableCopy } from "@/components/cms/editable-copy";
import { BackChevron } from "@/components/ui/back-chevron";
import { toast } from "sonner";
import { flashStatus, hideFlash } from "@/components/status-flash";
import { startRouteLoading } from "@/components/layout/route-loading";
import {
  productGallery,
  productThumbnail,
  localizedName,
  localizedChoice,
  normalizeCategoryId,
  defaultOption,
  optionListPrice,
  optionPreview,
  productOptions,
  productAllowsImage,
  productAllowsText,
  productAsksDimensions,
  productSpecPoints,
  productStory,
  sellingPrice,
  type Product,
} from "@/lib/products";
import { useEdit } from "@/lib/edit-context";
import { pick } from "@/lib/site";
import { useCart } from "@/lib/cart";
import { revealCartAfterPause } from "@/lib/storefront-ui";
import { useI18n } from "@/lib/i18n";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { PriceTag } from "@/components/catalog/price-tag";
import { CUSTOMER_FILE_ACCEPT, customerFileProblem } from "@/lib/customer-file";
import { FORM_LIMITS } from "@/lib/form-limits";
import { storeOrderAsset } from "@/lib/order-assets";

export function ProductWorkspace({ product }: { product: Product }) {
  const router = useRouter();
  const { locale, t, formatPrice } = useI18n();
  const { site } = useEdit();
  const addItem = useCart((s) => s.addItem);
  const options = productOptions(product);
  const colors = options.choices;
  const [material, setMaterial] = useState(defaultOption(product));
  const [quantity, setQuantity] = useState(1);
  const [printText, setPrintText] = useState("");
  const [printFile, setPrintFile] = useState<File | null>(null);
  const [cartBusy, setCartBusy] = useState(false);
  const [step, setStep] = useState<"product" | "checkout">("product");
  const [dimLength, setDimLength] = useState("");
  const [dimWidth, setDimWidth] = useState("");
  const detailsRef = useRef<HTMLDivElement>(null);
  const choiceImage = optionPreview(product, material || colors[0]);
  const gallery = (() => {
    const photos = productGallery(product);
    if (choiceImage) return [choiceImage, ...photos.filter((src) => src !== choiceImage)];
    return photos;
  })();
  const allowImage = productAllowsImage(product);
  const allowText = productAllowsText(product);
  const askDimensions = productAsksDimensions(product);
  const customizable = product.customizable !== false;
  const story = productStory(product, locale);
  const specs = productSpecPoints(product, locale);

  useEffect(() => {
    setMaterial(defaultOption(product));
    setQuantity(1);
    setPrintText("");
    setPrintFile(null);
    setStep("product");
  }, [product]);

  async function addToCart(options?: { quiet?: boolean }) {
    if (cartBusy) return;
    setCartBusy(true);
    if (printFile) flashStatus(t("addingToCart"), true);
    try {
      const dimensions = askDimensions ? { length: dimLength.trim(), width: dimWidth.trim() } : undefined;
      const text = printText.trim();
      const uploads = printFile
        ? [{ name: printFile.name, url: await storeOrderAsset(printFile) }]
        : [];
      const selected = material || defaultOption(product);
      const images = gallery.length ? gallery : [choiceImage || productThumbnail(product)].filter(Boolean);
      addItem({
        slug: product.slug,
        name: product.name,
        nameAr: product.nameAr,
        image: images[0] || productThumbnail(product),
        color: selected,
        quantity,
        priceEgp: sellingPrice(product, selected) || optionListPrice(product, selected) || 100,
        kind: "product",
        custom: Boolean(askDimensions || text || uploads.length),
        dimensions,
        printText: text,
        viewMockups: images.map((url, index) => ({
          id: `gallery-${index}`,
          label: `${index + 1}`,
          url,
        })),
        uploads,
      });
      hideFlash();
      if (!options?.quiet) revealCartAfterPause(t("addedSuccess"));
      return true;
    } catch (error) {
      hideFlash();
      const code = error instanceof Error ? error.message : "";
      toast.error(code === "file_large" ? t("fileTooBig") : code === "file_type" ? t("fileType") : t("couldNotSave"));
      return false;
    } finally {
      setCartBusy(false);
    }
  }

  const photos = gallery.length ? gallery : [choiceImage || productThumbnail(product)].filter(Boolean);

  const category = site.chrome.catalogSections?.find((item) => item.id === normalizeCategoryId(product.category));
  const categoryLabel = pick(category?.label, locale) || localizedChoice(product.category, locale);
  const selected = material || defaultOption(product);
  const sale = sellingPrice(product, selected) || optionListPrice(product, selected) || 100;
  const listPrice = optionListPrice(product, selected);
  const saved = product.discounted && listPrice > sale ? listPrice - sale : 0;
  const optionPricesDiffer = new Set(colors.map((color) => sellingPrice(product, color))).size > 1;

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <Link href="/catalog" className="inline-flex min-h-10 items-center gap-1 text-sm text-oxford lg:hidden">
        <BackChevron />
        <EditableCopy k="catalogTitle" />
      </Link>
      <nav className="mb-6 hidden flex-wrap items-center gap-2 text-sm text-oxford/45 lg:flex">
        <Link href="/" className="hover:text-oxford">{t("home")}</Link>
        <span aria-hidden>‹</span>
        <Link href={category?.href || "/catalog"} className="hover:text-oxford">{categoryLabel}</Link>
        <span aria-hidden>‹</span>
        <span className="text-oxford/80">{localizedName(product, locale)}</span>
      </nav>
      <div className="mt-3 flex flex-col gap-4 lg:mt-0 lg:grid lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-start lg:gap-x-12 lg:gap-y-6">
      <div className={`order-1 min-w-0 lg:col-start-1 ${step === "checkout" ? "lg:hidden" : ""}`}>
        <p className="text-xs font-medium text-oxford/55 lg:hidden">{categoryLabel}</p>
        <p className="hidden w-fit rounded-full bg-[#F3EFE4] px-3 py-1 text-xs font-medium text-oxford/70 lg:inline-flex">{categoryLabel}</p>
        <h1 className="mt-2 font-heading text-[1.65rem] font-bold leading-[1.25] text-oxford sm:text-3xl lg:text-[2.15rem]">{localizedName(product, locale)}</h1>
        <div className="mt-4 hidden items-center gap-3 lg:flex">
          <span className="font-heading text-[2rem] font-bold leading-none text-oxford">{formatPrice(sale)}</span>
          {saved > 0 ? (
            <>
              <span className="text-lg text-oxford/35 line-through">{formatPrice(listPrice)}</span>
              <span className="rounded-full bg-[#F6E3A1] px-2.5 py-1 text-xs font-bold text-oxford">
                {locale === "ar" ? `وفر ${formatPrice(saved)}` : `Save ${formatPrice(saved)}`}
              </span>
            </>
          ) : null}
        </div>
      </div>
      <div className={`order-2 min-w-0 lg:col-start-2 lg:row-span-2 ${step === "checkout" ? "hidden" : ""}`}>
        <ProductPhotoGallery
          key={selected}
          images={photos}
          name={localizedName(product, locale)}
          product={product}
          choice={selected}
        />
      </div>

      <div className={`order-3 min-w-0 lg:col-start-1 ${step === "checkout" ? "lg:col-span-2" : ""}`}>
      {specs.length && step === "product" ? (
        <ul className="mb-4 list-disc space-y-1.5 ps-5 text-[15px] leading-7 text-oxford">
          {specs.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      ) : null}
      <aside
        ref={detailsRef}
        className="scroll-mt-28 surface-card p-4 sm:p-6 lg:p-8"
      >
        {step === "checkout" ? (
          <div key="checkout" className="panel-swap-in">
            <CheckoutForm embedded onBack={() => setStep("product")} />
          </div>
        ) : (
          <div key="product" className="panel-swap-in">
            {colors.length ? (
              <div className="mb-5">
                <p className="mb-3 text-sm font-medium lg:text-[15px]">
                  {locale === "ar" ? options.label.ar : options.label.en}
                </p>
                <div className="flex flex-wrap gap-2">
                  {colors.map((color) => {
                    const photo = optionPreview(product, color);
                    const active = selected === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setMaterial(color)}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-full border-2 py-1.5 text-sm lg:py-2 lg:text-base ${
                          photo ? "ps-1.5 pe-4" : "px-4"
                        } ${active ? "border-oxford bg-oxford text-white" : "border-oxford/15 bg-white text-oxford"}`}
                      >
                        {photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={photo} alt="" className="size-8 rounded-full object-cover" />
                        ) : null}
                        <span>{localizedChoice(color, locale)}</span>
                        {optionPricesDiffer ? (
                          <span className={active ? "text-white/80" : "text-oxford/55"}>{formatPrice(sellingPrice(product, color))}</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
            {customizable ? (
              <div>
                {story ? <p className="mb-5 whitespace-pre-wrap text-[15px] leading-7 text-oxford/80">{story}</p> : null}
                <p className="mb-4 hidden items-center gap-2 font-heading text-lg text-oxford lg:flex">
                  {locale === "ar" ? "تخصيص هديتك" : "Personalize your gift"}
                </p>
              </div>
            ) : story ? (
              <p className="mb-5 whitespace-pre-wrap text-[15px] leading-7 text-oxford/80">{story}</p>
            ) : null}

            <div className="mt-5 lg:hidden">
              <p className="mb-2 text-sm font-medium">{t("quantity")}</p>
              <div dir="ltr" className="flex items-center gap-3">
                <button type="button" className="icon-circle size-10" onClick={() => setQuantity(Math.max(1, quantity - 1))}>
                  −
                </button>
                <span className="w-8 text-center text-lg">{quantity}</span>
                <button type="button" className="icon-circle size-10" onClick={() => setQuantity(quantity + 1)}>
                  +
                </button>
              </div>
            </div>

            {askDimensions ? (
              <div className="mt-5">
                <p className="mb-2 text-sm font-medium lg:text-base">{t("dimensions")}</p>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-muted-foreground">
                    {t("length")}
                    <input
                      value={dimLength}
                      maxLength={FORM_LIMITS.dimension}
                      onChange={(event) => setDimLength(event.target.value)}
                      inputMode="decimal"
                      placeholder="L"
                      className="mt-1 h-11 w-full rounded-full border border-oxford/12 bg-white px-4 text-sm text-oxford"
                    />
                  </label>
                  <label className="text-xs text-muted-foreground">
                    {t("width")}
                    <input
                      value={dimWidth}
                      maxLength={FORM_LIMITS.dimension}
                      onChange={(event) => setDimWidth(event.target.value)}
                      inputMode="decimal"
                      placeholder="W"
                      className="mt-1 h-11 w-full rounded-full border border-oxford/12 bg-white px-4 text-sm text-oxford"
                    />
                  </label>
                </div>
              </div>
            ) : null}

            {allowText ? (
              <label className="mt-5 block">
                <span className="text-sm font-medium lg:text-base">{t("printName")}</span>
                <textarea
                  value={printText}
                  maxLength={FORM_LIMITS.print}
                  rows={5}
                  onChange={(event) => setPrintText(event.target.value)}
                  placeholder={t("printNameHint")}
                  className="mt-2 min-h-32 w-full resize-y rounded-2xl border border-oxford/12 bg-white px-4 py-3 text-sm leading-relaxed text-oxford lg:min-h-40 lg:text-base"
                />
              </label>
            ) : null}

            {allowImage ? (
              <div className="mt-5">
                <p className="mb-2 text-sm font-medium lg:text-base">{t("uploadPrint")}</p>
                <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-boo-teal bg-teal-50/70 px-3 py-3 text-sm font-semibold text-oxford">
                  <Upload className="size-4 shrink-0" />
                  <span className="min-w-0 truncate">{printFile ? printFile.name : t("uploadPrintChoose")}</span>
                  <input
                    type="file"
                    accept={CUSTOMER_FILE_ACCEPT}
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      event.target.value = "";
                      if (file && customerFileProblem(file)) {
                        toast.error(t(customerFileProblem(file) === "large" ? "fileTooBig" : "fileType"));
                        setPrintFile(null);
                        return;
                      }
                      setPrintFile(file);
                    }}
                  />
                </label>
                {printFile ? (
                  <button type="button" className="mt-2 text-sm font-semibold text-boo-pink" onClick={() => setPrintFile(null)}>
                    {t("remove")}
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-oxford/10 bg-background/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none lg:mt-8">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <button
                type="button"
                disabled={cartBusy}
                onClick={() => {
                  void addToCart({ quiet: true }).then((ok) => {
                    if (!ok) return;
                    setStep("checkout");
                    window.requestAnimationFrame(() => {
                      detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                    });
                  });
                }}
                className="btn-press mt-0 w-full lg:flex-1"
              >
                {cartBusy ? "…" : `${t("checkoutNow")} — ${formatPrice(sale * quantity)}`}
              </button>
              <div dir="ltr" className="hidden h-12 shrink-0 items-center gap-1 rounded-full bg-cream px-2 lg:flex">
                <button type="button" className="grid size-9 place-items-center text-lg text-oxford" onClick={() => setQuantity(Math.max(1, quantity - 1))} aria-label={t("quantity")}>
                  −
                </button>
                <span className="w-6 text-center text-base font-semibold">{quantity}</span>
                <button type="button" className="grid size-9 place-items-center text-lg text-oxford" onClick={() => setQuantity(quantity + 1)} aria-label={t("quantity")}>
                  +
                </button>
              </div>
              </div>
              <button
                type="button"
                disabled={cartBusy}
                onClick={() => {
                  void addToCart().then((ok) => {
                    if (ok) {
                      startRouteLoading();
                      router.push("/catalog");
                    }
                  });
                }}
                className="btn-press-outline mt-3 w-full rounded-full px-4 py-2.5 text-sm font-semibold"
              >
                {cartBusy ? "…" : t("addAndShop")}
              </button>
            </div>
          </div>
        )}
      </aside>
      </div>
      </div>
    </div>
  );
}

const PHOTO_SLIDE_MS = 520;

function ProductPhotoGallery({
  images,
  name,
  product,
  choice,
}: {
  images: string[];
  name: string;
  product: Product;
  choice?: string;
}) {
  const [active, setActive] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const [ratio, setRatio] = useState(1);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const swiped = useRef(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (leaving == null) return;
    const timer = window.setTimeout(() => setLeaving(null), PHOTO_SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  function goTo(index: number, direction: 1 | -1) {
    if (images.length < 2 || leaving != null) return;
    const next = (index + images.length) % images.length;
    if (next === active) return;
    setDir(direction);
    setLeaving(active);
    setActive(next);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowRight") goTo(active + 1, 1);
      if (event.key === "ArrowLeft") goTo(active - 1, -1);
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, active, images.length]);

  if (!images.length) {
    return (
      <div className="grid aspect-square place-items-center rounded-[1.8rem] bg-chip text-sm text-muted-foreground">
        Photos coming soon
      </div>
    );
  }

  const nextIndex = (active + 1) % images.length;
  const prevIndex = (active - 1 + images.length) % images.length;
  const enterClass = dir === 1 ? "cms-banner-slide-in" : "cms-banner-slide-in-prev";
  const exitClass = dir === 1 ? "cms-banner-slide-out" : "cms-banner-slide-out-prev";
  const arrowClass =
    "absolute top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/15 text-white/85 opacity-75 transition hover:bg-black/25 hover:opacity-100";

  return (
    <div className="space-y-3">
      <div
        className="relative cursor-zoom-in touch-pan-y overflow-hidden rounded-[1.4rem] bg-chip lg:rounded-[24px]"
        style={{ aspectRatio: ratio }}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse" && event.button !== 0) return;
          swiped.current = false;
          pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          const start = pointer.current;
          pointer.current = null;
          if (!start || start.id !== event.pointerId || images.length < 2) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy)) return;
          swiped.current = true;
          goTo(active + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          pointer.current = null;
        }}
        onClick={() => {
          if (swiped.current) return;
          setOpen(true);
          setZoom(1);
          setOffset({ x: 0, y: 0 });
        }}
      >
        {images.map((src, index) => {
          const isActive = index === active;
          const isLeaving = leaving === index;
          const isNext = images.length > 1 && index === nextIndex && !isActive && !isLeaving;
          const isPrev = images.length > 1 && index === prevIndex && !isActive && !isLeaving && !isNext;
          if (!isActive && !isLeaving && !isNext && !isPrev) return null;
          const motion = isLeaving ? exitClass : isActive && leaving != null ? enterClass : "";
          const parked = isNext ? "cms-banner-slide-parked-next" : isPrev ? "cms-banner-slide-parked-prev" : "";
          return (
            <Image
              key={`${src}-${index}`}
              src={src}
              alt={isActive ? name : ""}
              fill
              priority={index === 0}
              className={`object-contain ${isActive ? "z-[1]" : "z-0"} ${motion} ${parked}`}
              onLoad={(event) => {
                if (!isActive) return;
                const node = event.currentTarget;
                if (node.naturalWidth && node.naturalHeight) setRatio(node.naturalWidth / node.naturalHeight);
              }}
              sizes="(min-width: 1024px) 36rem, 100vw"
            />
          );
        })}
        {images.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              className={`${arrowClass} start-2`}
              onClick={(event) => {
                event.stopPropagation();
                goTo(active - 1, -1);
              }}
            >
              <ChevronLeft className="size-5 stroke-[1.75] rtl:rotate-180" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              className={`${arrowClass} end-2`}
              onClick={(event) => {
                event.stopPropagation();
                goTo(active + 1, 1);
              }}
            >
              <ChevronRight className="size-5 stroke-[1.75] rtl:rotate-180" />
            </button>
          </>
        ) : null}
      </div>
      {images.length > 1 ? (
        <div className="hidden gap-3 lg:flex">
          {images.map((src, index) => (
            <button
              key={`desk-${src}-${index}`}
              type="button"
              onClick={() => goTo(index, index >= active ? 1 : -1)}
              className={`relative h-24 w-28 shrink-0 overflow-hidden rounded-2xl bg-chip ring-2 transition ${
                active === index ? "ring-oxford" : "ring-transparent hover:ring-oxford/25"
              }`}
              aria-label={`${name} ${index + 1}`}
            >
              <Image src={src} alt="" fill className="object-cover" sizes="180px" />
            </button>
          ))}
        </div>
      ) : null}
      <div dir="ltr" className="flex items-center justify-between gap-3 lg:hidden">
        <div className="shrink-0 rounded-2xl bg-[#FBF5E6] px-3 py-2">
          <PriceTag product={product} choice={choice} size="lg" />
        </div>
        {images.length > 1 ? (
          <div className="flex min-w-0 flex-1 justify-end gap-2 overflow-x-auto pb-1">
            {images.map((src, index) => (
              <button
                key={`${src}-${index}`}
                type="button"
                onClick={() => goTo(index, index >= active ? 1 : -1)}
                className={`relative size-12 shrink-0 overflow-hidden rounded-full bg-chip ring-2 transition ${
                  active === index ? "ring-oxford" : "ring-transparent hover:ring-oxford/30"
                }`}
                aria-label={`${name} ${index + 1}`}
              >
                <Image src={src} alt="" fill className="object-cover" sizes="48px" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {open ? (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={name}
        >
          <button
            type="button"
            className="absolute end-4 top-4 z-10 grid size-10 place-items-center rounded-full bg-white text-oxford"
            aria-label="Close"
            onClick={() => setOpen(false)}
          >
            <X className="size-5" />
          </button>
          {images.length > 1 ? (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                className="absolute start-3 top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-oxford"
                onClick={(event) => {
                  event.stopPropagation();
                  goTo(active - 1, -1);
                }}
              >
                <ChevronLeft className="size-5 rtl:rotate-180" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                className="absolute end-3 top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-oxford"
                onClick={(event) => {
                  event.stopPropagation();
                  goTo(active + 1, 1);
                }}
              >
                <ChevronRight className="size-5 rtl:rotate-180" />
              </button>
            </>
          ) : null}
          <div
            className="relative flex h-full w-full items-center justify-center overflow-hidden"
            onClick={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
            onWheel={(event) => {
              event.preventDefault();
              setZoom((current) => Math.min(4, Math.max(1, current + (event.deltaY < 0 ? 0.25 : -0.25))));
            }}
            onPointerDown={(event) => {
              if (zoom <= 1) return;
              pan.current = { x: event.clientX, y: event.clientY, left: offset.x, top: offset.y };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!pan.current) return;
              setOffset({
                x: pan.current.left + (event.clientX - pan.current.x),
                y: pan.current.top + (event.clientY - pan.current.y),
              });
            }}
            onPointerUp={() => {
              pan.current = null;
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[active]}
              alt={name}
              className="max-h-full max-w-full cursor-zoom-in object-contain"
              style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
              onClick={(event) => {
                event.stopPropagation();
                setZoom((current) => (current > 1 ? 1 : 2));
                setOffset({ x: 0, y: 0 });
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
