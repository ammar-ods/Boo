"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Upload } from "lucide-react";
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
  const { locale, t } = useI18n();
  const { site } = useEdit();
  const addItem = useCart((s) => s.addItem);
  const options = productOptions(product);
  const colors = options.choices;
  const [material, setMaterial] = useState(colors[0] || "");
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
    const next = productOptions(product).choices;
    setMaterial(next[0] || "");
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
      const images = gallery.length ? gallery : [choiceImage || productThumbnail(product)].filter(Boolean);
      addItem({
        slug: product.slug,
        name: product.name,
        nameAr: product.nameAr,
        image: images[0] || productThumbnail(product),
        color: material || colors[0],
        quantity,
        priceEgp: sellingPrice(product) || 100,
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

  const categoryLabel =
    pick(site.chrome.catalogSections?.find((item) => item.id === normalizeCategoryId(product.category))?.label, locale) ||
    localizedChoice(product.category, locale);

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl px-5 py-6 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
      <Link href="/catalog" className="inline-flex min-h-11 items-center gap-1 text-sm text-oxford">
        <BackChevron />
        <EditableCopy k="catalogTitle" />
      </Link>
      <div className="mt-4 flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-x-16 lg:gap-y-8">
      <div className={`order-1 min-w-0 lg:col-start-1 ${step === "checkout" ? "lg:hidden" : ""}`}>
        <p className="text-xs font-medium tracking-[0.14em] text-oxford/55 uppercase lg:text-sm">{categoryLabel}</p>
        <h1 className="mt-1 font-heading text-3xl leading-tight text-oxford sm:text-4xl lg:text-5xl xl:text-6xl">{localizedName(product, locale)}</h1>
        <div className="mt-5 hidden lg:block">
          <PriceTag product={product} size="lg" className="text-3xl" />
        </div>
        {customizable && story ? (
          <p className="mt-6 hidden whitespace-pre-wrap text-lg leading-8 text-oxford/75 lg:block">{story}</p>
        ) : null}
      </div>
      <div className={`order-2 min-w-0 lg:col-start-2 lg:row-span-2 ${step === "checkout" ? "hidden" : ""}`}>
        <ProductPhotoGallery
          key={material || colors[0]}
          images={photos}
          name={localizedName(product, locale)}
          product={product}
        />
        {story ? (
          <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground lg:hidden">{story}</p>
        ) : null}
        {specs.length ? (
          <ul className="mt-3 list-disc space-y-1 ps-5 text-sm text-muted-foreground lg:hidden">
            {specs.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        ) : null}
      </div>

      <aside
        ref={detailsRef}
        className={`order-3 scroll-mt-28 surface-card p-4 sm:p-6 lg:col-start-1 lg:p-8 ${step === "checkout" ? "lg:col-span-2" : ""}`}
      >
        {step === "checkout" ? (
          <div key="checkout" className="panel-swap-in">
            <CheckoutForm embedded onBack={() => setStep("product")} />
          </div>
        ) : (
          <div key="product" className="panel-swap-in">
            {customizable ? (
            <div>
              <p className="mb-3 text-sm font-medium lg:text-base">{locale === "ar" ? options.label.ar : options.label.en}</p>
              <div className="flex flex-wrap gap-2">
                {colors.map((color) => {
                  const photo = optionPreview(product, color);
                  const active = (material || colors[0]) === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setMaterial(color)}
                      className={`inline-flex items-center gap-2 rounded-full border-2 py-1.5 ps-1.5 pe-4 text-sm lg:py-2 lg:text-base ${
                        active ? "border-oxford bg-oxford text-white" : "border-oxford/15 bg-white"
                      }`}
                    >
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photo} alt="" className="size-8 rounded-full object-cover" />
                      ) : null}
                      {localizedChoice(color, locale)}
                    </button>
                  );
                })}
              </div>
            </div>
            ) : story || specs.length ? (
              <div className="hidden lg:block">
                <p className="font-heading text-2xl text-oxford">{locale === "ar" ? "التفاصيل" : "Details"}</p>
                {story ? <p className="mt-4 whitespace-pre-wrap text-lg leading-8 text-oxford/80">{story}</p> : null}
                {specs.length ? (
                  <ul className="mt-6 overflow-hidden rounded-[20px] bg-cream">
                    {specs.map((point) => (
                      <li key={point} className="border-b border-oxford/8 px-5 py-4 text-base leading-7 text-oxford last:border-b-0">
                        {point}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}

            <div className="mt-5 lg:mt-8">
              <p className="mb-2 text-sm font-medium lg:text-base">{t("quantity")}</p>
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

            <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-oxford/10 bg-background/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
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
                className="btn-press mt-0 w-full sm:mt-8"
              >
                {cartBusy ? "…" : t("checkoutNow")}
              </button>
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
  );
}

const PHOTO_SLIDE_MS = 520;

function ProductPhotoGallery({ images, name, product }: { images: string[]; name: string; product: Product }) {
  const [active, setActive] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);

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
  }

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

  const thumbs = images.length > 1 ? (
    <div className="hidden max-h-[640px] w-[4.75rem] shrink-0 flex-col gap-3 overflow-y-auto lg:flex">
      {images.map((src, index) => (
        <button
          key={`rail-${src}-${index}`}
          type="button"
          onClick={() => goTo(index, index >= active ? 1 : -1)}
          className={`relative aspect-square w-full overflow-hidden rounded-2xl bg-chip ring-2 transition ${
            active === index ? "ring-oxford" : "ring-transparent hover:ring-oxford/30"
          }`}
          aria-label={`${name} ${index + 1}`}
        >
          <Image src={src} alt="" fill className="object-cover" sizes="76px" />
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div className="space-y-3">
      <div className="lg:flex lg:items-start lg:gap-4">
      {thumbs}
      <div
        className="relative aspect-square min-w-0 flex-1 touch-pan-y overflow-hidden rounded-[1.8rem] bg-chip lg:aspect-[4/5] lg:min-h-[520px] lg:rounded-[28px]"
        onPointerDown={(event) => {
          if (event.pointerType === "mouse" && event.button !== 0) return;
          pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          const start = pointer.current;
          pointer.current = null;
          if (!start || start.id !== event.pointerId || images.length < 2) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy)) return;
          goTo(active + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          pointer.current = null;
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
              sizes="(min-width: 1024px) 36rem, 100vw"
            />
          );
        })}
        {images.length > 1 ? (
          <>
            <button type="button" aria-label="Previous photo" className={`${arrowClass} start-2`} onClick={() => goTo(active - 1, -1)}>
              <ChevronLeft className="size-5 stroke-[1.75] rtl:rotate-180" />
            </button>
            <button type="button" aria-label="Next photo" className={`${arrowClass} end-2`} onClick={() => goTo(active + 1, 1)}>
              <ChevronRight className="size-5 stroke-[1.75] rtl:rotate-180" />
            </button>
          </>
        ) : null}
      </div>
      </div>
      <div dir="ltr" className="flex items-center justify-between gap-3 lg:hidden">
        <div className="shrink-0 rounded-2xl bg-[#FBF5E6] px-3 py-2">
          <PriceTag product={product} size="lg" />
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
    </div>
  );
}
