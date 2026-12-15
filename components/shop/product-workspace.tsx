"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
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

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-5 px-5 py-6 sm:px-8 sm:py-10 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-10">
      <Link href="/catalog" className="inline-flex min-h-11 items-center gap-1 text-sm text-oxford lg:col-span-2">
        <BackChevron />
        <EditableCopy k="catalogTitle" />
      </Link>
      <div className={`order-1 min-w-0 lg:col-start-2 lg:row-start-2 ${step === "checkout" ? "lg:hidden" : ""}`}>
        <p className="text-xs font-medium text-oxford/60">
          {pick(site.chrome.catalogSections?.find((item) => item.id === normalizeCategoryId(product.category))?.label, locale) ||
            localizedChoice(product.category, locale)}
        </p>
        <h1 className="mt-1 font-heading text-3xl leading-tight text-oxford sm:text-4xl">{localizedName(product, locale)}</h1>
        <PriceTag product={product} size="lg" className="mt-2" />
        {productStory(product, locale) ? (
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{productStory(product, locale)}</p>
        ) : null}
        {productSpecPoints(product, locale).length ? (
          <ul className="mt-3 list-disc space-y-1 ps-5 text-sm text-muted-foreground">
            {productSpecPoints(product, locale).map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="order-2 min-w-0 lg:col-start-1 lg:row-start-2 lg:row-span-2">
        <ProductPhotoGallery
          key={material || colors[0]}
          images={gallery.length ? gallery : [choiceImage || productThumbnail(product)].filter(Boolean)}
          name={localizedName(product, locale)}
        />
      </div>

      <aside
        ref={detailsRef}
        className={`order-3 scroll-mt-28 surface-card p-4 sm:p-6 lg:col-start-2 ${
          step === "checkout" ? "lg:row-start-2 lg:row-span-2" : "lg:row-start-3"
        }`}
      >
        {step === "checkout" ? (
          <div key="checkout" className="panel-swap-in">
            <CheckoutForm embedded onBack={() => setStep("product")} />
          </div>
        ) : (
          <div key="product" className="panel-swap-in">
            <div>
              <p className="mb-2 text-sm font-medium">{locale === "ar" ? options.label.ar : options.label.en}</p>
              <div className="flex flex-wrap gap-2">
                {colors.map((color) => {
                  const photo = optionPreview(product, color);
                  const active = (material || colors[0]) === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setMaterial(color)}
                      className={`inline-flex items-center gap-2 rounded-full border-2 py-1.5 ps-1.5 pe-4 text-sm ${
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

            <div className="mt-5">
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
                <p className="mb-2 text-sm font-medium">{t("dimensions")}</p>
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
                <span className="text-sm font-medium">{t("printName")}</span>
                <textarea
                  value={printText}
                  maxLength={FORM_LIMITS.print}
                  rows={5}
                  onChange={(event) => setPrintText(event.target.value)}
                  placeholder={t("printNameHint")}
                  className="mt-2 min-h-32 w-full resize-y rounded-2xl border border-oxford/12 bg-white px-4 py-3 text-sm leading-relaxed text-oxford"
                />
              </label>
            ) : null}

            {allowImage ? (
              <div className="mt-5">
                <p className="mb-2 text-sm font-medium">{t("uploadPrint")}</p>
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
  );
}

function ProductPhotoGallery({ images, name }: { images: string[]; name: string }) {
  const [active, setActive] = useState(0);
  const current = images[active] || images[0];

  if (!current) {
    return (
      <div className="grid aspect-square place-items-center rounded-[1.8rem] bg-chip text-sm text-muted-foreground">
        Photos coming soon
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-square overflow-hidden rounded-[1.8rem] bg-chip">
        <Image src={current} alt={name} fill className="object-contain" sizes="(min-width: 1024px) 32rem, 100vw" priority />
      </div>
      {images.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              onClick={() => setActive(index)}
              className={`relative size-16 shrink-0 overflow-hidden rounded-2xl bg-chip ring-2 transition ${
                active === index ? "ring-oxford" : "ring-transparent hover:ring-oxford/30"
              }`}
              aria-label={`${name} ${index + 1}`}
            >
              <Image src={src} alt="" fill className="object-cover" sizes="64px" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
