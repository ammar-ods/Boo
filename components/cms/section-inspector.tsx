"use client";

import { useEffect, useState } from "react";
import { ImagePlus, LayoutGrid, Type, X } from "lucide-react";
import { toast } from "sonner";
import { useEdit } from "@/lib/edit-context";
import { ProductShelfEditor } from "@/components/cms/page-products";
import type { Product } from "@/lib/products";
import {
  loc,
  SECTION_TYPES,
  type GalleryItem,
  type ImagePlacement,
  type Localized,
  type SiteSection,
} from "@/lib/site";

type Tab = "copy" | "layout" | "media";

export function SectionInspector({
  section,
  products = [],
  catalogCards = false,
}: {
  section: SiteSection | null;
  products?: Product[];
  catalogCards?: boolean;
}) {
  const { patchSection, setSelectedId, save, saving, dirty } = useEdit();
  const [tab, setTab] = useState<Tab>("copy");

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedId(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSelectedId]);

  if (catalogCards) {
    return (
      <aside
        className="fixed inset-x-0 bottom-0 z-[80] flex max-h-[min(72vh,620px)] flex-col rounded-t-[24px] bg-background shadow-[0_-18px_50px_-24px_rgba(10,37,64,0.45)] ring-1 ring-oxford/10 sm:inset-x-auto sm:bottom-3 sm:end-3 sm:top-[9rem] sm:max-h-none sm:w-[23.5rem] sm:rounded-[24px] sm:shadow-[0_24px_80px_-28px_rgba(10,37,64,0.4)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-oxford/10 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-oxford/45 uppercase">Section cards</p>
            <p className="truncate font-heading text-xl text-oxford">Edit cards</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              className="h-9 rounded-full bg-oxford px-3.5 text-sm font-semibold text-white disabled:opacity-40"
              onClick={() => void save()}
              disabled={saving || !dirty}
            >
              {saving ? "…" : "Save"}
            </button>
            <button
              type="button"
              className="grid size-9 place-items-center rounded-full bg-cream text-oxford"
              onClick={() => setSelectedId(null)}
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <SectionCardsFields />
        </div>
      </aside>
    );
  }

  if (!section) return null;
  const meta = SECTION_TYPES.find((item) => item.type === section.type);

  return (
    <aside
      className="fixed inset-x-0 bottom-0 z-[80] flex max-h-[min(72vh,620px)] flex-col rounded-t-[24px] bg-background shadow-[0_-18px_50px_-24px_rgba(10,37,64,0.45)] ring-1 ring-oxford/10 sm:inset-x-auto sm:bottom-3 sm:end-3 sm:top-[9rem] sm:max-h-none sm:w-[23.5rem] sm:rounded-[24px] sm:shadow-[0_24px_80px_-28px_rgba(10,37,64,0.4)]"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-3 border-b border-oxford/10 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-oxford/45 uppercase">
            {meta?.label} · {meta?.labelAr}
          </p>
          <p className="truncate font-heading text-xl text-oxford">Edit section</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            className="h-9 rounded-full bg-oxford px-3.5 text-sm font-semibold text-white disabled:opacity-40"
            onClick={() => void save()}
            disabled={saving || !dirty}
          >
            {saving ? "…" : "Save"}
          </button>
          <button
            type="button"
            className="grid size-9 place-items-center rounded-full bg-cream text-oxford"
            onClick={() => setSelectedId(null)}
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 border-b border-oxford/10 p-1.5">
        {(
          [
            ["copy", "Copy", Type],
            ["layout", "Layout", LayoutGrid],
            ["media", "Media", ImagePlus],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-sm font-medium ${
              tab === id ? "bg-oxford text-white" : "text-oxford/60 hover:bg-cream"
            }`}
          >
            <Icon className="size-3.5" />
            {label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {tab === "copy" ? <CopyTab section={section} patch={patchSection} /> : null}
        {tab === "layout" ? <LayoutTab section={section} patch={patchSection} /> : null}
        {tab === "media" ? <MediaTab section={section} patch={patchSection} products={products} /> : null}
      </div>
    </aside>
  );
}

function CopyTab({
  section,
  patch,
}: {
  section: SiteSection;
  patch: ReturnType<typeof useEdit>["patchSection"];
}) {
  return (
    <div className="space-y-4">
      <BilingualField
        label="Eyebrow"
        value={section.content.eyebrow}
        onChange={(eyebrow) => patch(section.id, { content: { eyebrow } })}
      />
      <BilingualField
        label="Title"
        value={section.content.title}
        onChange={(title) => patch(section.id, { content: { title } })}
      />
      <BilingualField
        label="Body"
        value={section.content.body}
        multiline
        onChange={(body) => patch(section.id, { content: { body } })}
      />
      <div className="rounded-2xl bg-cream/80 p-3">
        <p className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-oxford/45 uppercase">Buttons</p>
        <BilingualField
          label="Primary button"
          value={section.content.ctaLabel}
          onChange={(ctaLabel) => patch(section.id, { content: { ctaLabel } })}
        />
        <TextField
          label="Primary link"
          value={section.content.ctaHref ?? ""}
          onChange={(ctaHref) => patch(section.id, { content: { ctaHref } })}
        />
        <BilingualField
          label="Second button"
          value={section.content.secondaryCtaLabel}
          onChange={(secondaryCtaLabel) => patch(section.id, { content: { secondaryCtaLabel } })}
        />
        <TextField
          label="Second link"
          value={section.content.secondaryCtaHref ?? ""}
          onChange={(secondaryCtaHref) => patch(section.id, { content: { secondaryCtaHref } })}
        />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <ColorField
            label="Primary color"
            value={section.style.ctaBackground ?? "#0a2540"}
            onChange={(ctaBackground) => patch(section.id, { style: { ctaBackground } })}
          />
          <ColorField
            label="Primary text"
            value={section.style.ctaColor ?? "#ffffff"}
            onChange={(ctaColor) => patch(section.id, { style: { ctaColor } })}
          />
          <ColorField
            label="Second color"
            value={section.style.secondaryCtaBackground ?? "#0a2540"}
            onChange={(secondaryCtaBackground) => patch(section.id, { style: { secondaryCtaBackground } })}
          />
          <ColorField
            label="Second text"
            value={section.style.secondaryCtaColor ?? "#0a2540"}
            onChange={(secondaryCtaColor) => patch(section.id, { style: { secondaryCtaColor } })}
          />
        </div>
      </div>
      {section.type === "howto" ? <HowToCopyFields section={section} patch={patch} /> : null}
      {section.type === "giftsets" ? <GiftSetsCopyFields section={section} patch={patch} /> : null}
    </div>
  );
}

function HowToCopyFields({
  section,
  patch,
}: {
  section: SiteSection;
  patch: ReturnType<typeof useEdit>["patchSection"];
}) {
  const tiles = section.content.tiles?.length
    ? section.content.tiles
    : [0, 1, 2].map(() => ({ label: loc("", ""), title: loc("", ""), body: loc("", "") }));

  function setTile(index: number, next: Partial<(typeof tiles)[number]>) {
    const current = tiles.map((tile, tileIndex) => (tileIndex === index ? { ...tile, ...next } : tile));
    patch(section.id, { content: { tiles: current } });
  }

  return (
    <div className="rounded-2xl bg-cream/80 p-3">
      <p className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-oxford/45 uppercase">Steps</p>
      {tiles.slice(0, 3).map((tile, index) => (
        <div key={index} className="mb-3 last:mb-0">
          <BilingualField label={`Step ${index + 1} number`} value={tile.label} onChange={(label) => setTile(index, { label })} />
          <BilingualField label={`Step ${index + 1} title`} value={tile.title} onChange={(title) => setTile(index, { title })} />
          <BilingualField label={`Step ${index + 1} text`} value={tile.body} multiline onChange={(body) => setTile(index, { body })} />
        </div>
      ))}
    </div>
  );
}

function GiftSetsCopyFields({
  section,
  patch,
}: {
  section: SiteSection;
  patch: ReturnType<typeof useEdit>["patchSection"];
}) {
  const tiles = section.content.tiles?.length
    ? section.content.tiles
    : [
        { title: loc("", ""), body: loc("", "") },
        { title: loc("", ""), body: loc("", "") },
        { title: loc("", ""), body: loc("", "") },
      ];

  function setTile(index: number, next: Partial<(typeof tiles)[number]>) {
    const current = tiles.map((tile, tileIndex) =>
      tileIndex === index ? { ...tile, ...next } : tile,
    );
    patch(section.id, { content: { tiles: current } });
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-cream/80 p-3">
        <p className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-oxford/45 uppercase">Feature tiles</p>
        {tiles.slice(0, 3).map((tile, index) => (
          <div key={index} className="mb-3 last:mb-0">
            <BilingualField
              label={`Tile ${index + 1} title`}
              value={tile.title}
              onChange={(title) => setTile(index, { title })}
            />
            <BilingualField
              label={`Tile ${index + 1} body`}
              value={tile.body}
              onChange={(body) => setTile(index, { body })}
            />
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-cream/80 p-3">
        <p className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-oxford/45 uppercase">Gift box card</p>
        <BilingualField
          label="Badge"
          value={section.content.boxBadge}
          onChange={(boxBadge) => patch(section.id, { content: { boxBadge } })}
        />
        <BilingualField
          label="Box title"
          value={section.content.boxTitle}
          onChange={(boxTitle) => patch(section.id, { content: { boxTitle } })}
        />
        <BilingualField
          label="Price / offer"
          value={section.content.boxPrice}
          onChange={(boxPrice) => patch(section.id, { content: { boxPrice } })}
        />
        <BilingualField
          label="Box body"
          value={section.content.boxBody}
          multiline
          onChange={(boxBody) => patch(section.id, { content: { boxBody } })}
        />
      </div>
    </div>
  );
}

function LayoutTab({
  section,
  patch,
}: {
  section: SiteSection;
  patch: ReturnType<typeof useEdit>["patchSection"];
}) {
  return (
    <div className="space-y-5">
      <Group title="Type">
        <div className="grid grid-cols-2 gap-2">
          <SelectField
            label="Align"
            value={section.style.align ?? "center"}
            onChange={(align) => patch(section.id, { style: { align: align as "start" | "center" | "end" } })}
            options={[
              ["start", "Start"],
              ["center", "Center"],
              ["end", "End"],
            ]}
          />
          <NumberField
            label="Title position %"
            value={section.style.titleX ?? 0}
            onChange={(titleX) => patch(section.id, { style: { titleX: Math.min(80, Math.max(0, titleX)) } })}
          />
          <NumberField
            label="Title size"
            value={section.style.fontSize ?? 36}
            onChange={(fontSize) => patch(section.id, { style: { fontSize } })}
          />
          <NumberField
            label="Body size"
            value={section.style.bodyFontSize ?? 16}
            onChange={(bodyFontSize) =>
              patch(section.id, { style: { bodyFontSize: Math.min(32, Math.max(12, Math.round(bodyFontSize))) } })
            }
          />
        </div>
        <div className="mt-3">
          <p className="mb-1 text-xs text-oxford/60">Body align</p>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ["start", "Start"],
                ["center", "Center"],
                ["end", "End"],
                ["justify", "Justify"],
              ] as const
            ).map(([id, label]) => {
              const current =
                section.style.bodyAlign ??
                (section.style.align === "center" ? "center" : section.style.align === "end" ? "end" : "start");
              return (
                <button
                  key={id}
                  type="button"
                  className={`h-9 rounded-xl text-xs font-medium ${
                    current === id ? "bg-oxford text-white" : "bg-cream text-oxford"
                  }`}
                  onClick={() => patch(section.id, { style: { bodyAlign: id } })}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </Group>
      <Group title="Size">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={section.type === "banner" || section.type === "slideshow" ? "Width % · desktop" : "Width %"}
            value={section.style.blockWidth ?? 100}
            onChange={(blockWidth) =>
              patch(section.id, { style: { blockWidth: Math.min(100, Math.max(20, blockWidth)) } })
            }
          />
          {section.type === "banner" || section.type === "slideshow" ? (
            <NumberField
              label="Width % · phone"
              value={section.style.blockWidthMobile ?? section.style.blockWidth ?? 100}
              onChange={(blockWidthMobile) =>
                patch(section.id, { style: { blockWidthMobile: Math.min(100, Math.max(20, blockWidthMobile)) } })
              }
            />
          ) : null}
          <NumberField
            label="Min height"
            value={section.style.minHeight ?? 0}
            onChange={(minHeight) => patch(section.id, { style: { minHeight: Math.max(0, minHeight) } })}
          />
        </div>
      </Group>
      <Group title="Spacing · phone">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Padding top"
            value={section.style.paddingTopMobile ?? section.style.paddingTop ?? section.style.paddingY ?? 48}
            onChange={(paddingTopMobile) => patch(section.id, { style: { paddingTopMobile: Math.max(0, paddingTopMobile) } })}
          />
          <NumberField
            label="Padding bottom"
            value={section.style.paddingBottomMobile ?? section.style.paddingBottom ?? section.style.paddingY ?? 48}
            onChange={(paddingBottomMobile) =>
              patch(section.id, { style: { paddingBottomMobile: Math.max(0, paddingBottomMobile) } })
            }
          />
          <NumberField
            label="Margin top"
            value={section.style.marginTopMobile ?? section.style.marginTop ?? section.style.marginY ?? 0}
            onChange={(marginTopMobile) => patch(section.id, { style: { marginTopMobile: Math.max(0, marginTopMobile) } })}
          />
          <NumberField
            label="Margin bottom"
            value={section.style.marginBottomMobile ?? section.style.marginBottom ?? section.style.marginY ?? 0}
            onChange={(marginBottomMobile) =>
              patch(section.id, { style: { marginBottomMobile: Math.max(0, marginBottomMobile) } })
            }
          />
          <NumberField
            label="Margin X"
            value={section.style.marginXMobile ?? section.style.marginX ?? 0}
            onChange={(marginXMobile) => patch(section.id, { style: { marginXMobile: Math.max(0, marginXMobile) } })}
          />
        </div>
      </Group>
      <Group title="Spacing · desktop">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Padding top"
            value={section.style.paddingTop ?? section.style.paddingY ?? 48}
            onChange={(paddingTop) => patch(section.id, { style: { paddingTop: Math.max(0, paddingTop) } })}
          />
          <NumberField
            label="Padding bottom"
            value={section.style.paddingBottom ?? section.style.paddingY ?? 48}
            onChange={(paddingBottom) =>
              patch(section.id, { style: { paddingBottom: Math.max(0, paddingBottom) } })
            }
          />
          <NumberField
            label="Margin top"
            value={section.style.marginTop ?? section.style.marginY ?? 0}
            onChange={(marginTop) => patch(section.id, { style: { marginTop: Math.max(0, marginTop) } })}
          />
          <NumberField
            label="Margin bottom"
            value={section.style.marginBottom ?? section.style.marginY ?? 0}
            onChange={(marginBottom) =>
              patch(section.id, { style: { marginBottom: Math.max(0, marginBottom) } })
            }
          />
          <NumberField
            label="Margin X"
            value={section.style.marginX ?? 0}
            onChange={(marginX) => patch(section.id, { style: { marginX: Math.max(0, marginX) } })}
          />
        </div>
      </Group>
      {section.type === "collections" ? <SectionCardsFields /> : null}
      {section.type === "products" ? <ProductCardsLayout section={section} patch={patch} /> : null}
      <Group title="Color">
        <div className="grid grid-cols-2 gap-2">
          <ColorField
            label="Background"
            value={section.style.background ?? "#f6f3ea"}
            onChange={(background) => patch(section.id, { style: { background } })}
          />
          <ColorField
            label="Text"
            value={section.style.color ?? "#0a2540"}
            onChange={(color) => patch(section.id, { style: { color } })}
          />
        </div>
      </Group>
      <Group title="Options">
        <SwitchRow
          label="Mobile version visibility"
          checked={section.style.showOnMobile !== false}
          onChange={(showOnMobile) => patch(section.id, { style: { showOnMobile } })}
        />
        <SwitchRow
          label="Desktop visibility"
          checked={section.style.showOnDesktop !== false}
          onChange={(showOnDesktop) => patch(section.id, { style: { showOnDesktop } })}
        />
        <SwitchRow
          label="Rounded corners"
          checked={Boolean(section.style.rounded)}
          onChange={(rounded) => patch(section.id, { style: { rounded } })}
        />
        {section.type === "products" || section.type === "suggestions" ? (
          <>
            <SwitchRow
              label="Card rounded corners"
              checked={Boolean(section.style.cardRounded)}
              onChange={(cardRounded) => patch(section.id, { style: { cardRounded } })}
            />
            <SwitchRow
              label="Thumbnail rounded corners"
              checked={Boolean(section.style.imageRounded)}
              onChange={(imageRounded) => patch(section.id, { style: { imageRounded } })}
            />
          </>
        ) : null}
        <SwitchRow
          label="Show primary button"
          checked={section.style.showPrimaryCta !== false}
          onChange={(showPrimaryCta) => patch(section.id, { style: { showPrimaryCta } })}
        />
        <SwitchRow
          label="Show second button"
          checked={section.style.showSecondaryCta !== false}
          onChange={(showSecondaryCta) => patch(section.id, { style: { showSecondaryCta } })}
        />
        {section.type === "slideshow" ? (
          <NumberField
            label="Seconds per image"
            value={Math.round((section.style.intervalMs ?? 2000) / 1000)}
            onChange={(seconds) =>
              patch(section.id, { style: { intervalMs: Math.max(1, seconds) * 1000 } })
            }
          />
        ) : null}
        {section.type === "banner" || section.type === "slideshow" ? (
          <SelectField
            label="Image ratio"
            value={section.style.aspect ?? "5 / 2"}
            onChange={(aspect) => patch(section.id, { style: { aspect } })}
            options={[
              ["5 / 2", "Auto banner"],
              ["3 / 1", "In-between"],
              ["16 / 9", "16:9"],
              ["2 / 1", "2:1"],
              ["1 / 1", "1:1"],
              ["auto", "Free / max height"],
            ]}
          />
        ) : null}
      </Group>
    </div>
  );
}

function MediaTab({
  section,
  patch,
  products = [],
}: {
  section: SiteSection;
  patch: ReturnType<typeof useEdit>["patchSection"];
  products?: Product[];
}) {
  if (section.type === "products") {
    return <ProductShelfEditor section={section} products={products} patch={patch} automaticCategory />;
  }
  if (section.type === "suggestions") {
    return (
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-oxford/55">
          Leave the product list empty to auto-suggest from the cart. Pinned cards still skip items already in the bag.
        </p>
        <ProductShelfEditor section={section} products={products} patch={patch} />
        <DefaultMediaFields section={section} patch={patch} />
      </div>
    );
  }
  if (section.type === "banner") {
    return (
      <div className="space-y-4">
        <DefaultMediaFields section={section} patch={patch} />
        <BannerOverlayFields section={section} patch={patch} />
      </div>
    );
  }
  if (section.type === "slideshow") {
    return (
      <div className="space-y-4">
        <NumberField
          label="Width % · desktop"
          value={section.style.imageWidth ?? 100}
          onChange={(imageWidth) => patch(section.id, { style: { imageWidth } })}
        />
        <NumberField
          label="Width % · phone"
          value={section.style.imageWidthMobile ?? section.style.imageWidth ?? 100}
          onChange={(imageWidthMobile) => patch(section.id, { style: { imageWidthMobile } })}
        />
        <SwitchRow
          label="Rounded images"
          checked={Boolean(section.style.imageRounded)}
          onChange={(imageRounded) => patch(section.id, { style: { imageRounded } })}
        />
        <GalleryEditor
          items={section.content.galleryAr ?? []}
          onChange={(galleryAr) => patch(section.id, { content: { galleryAr } })}
          heading="Arabic slides"
        />
        <GalleryEditor
          items={section.content.galleryEn ?? []}
          onChange={(galleryEn) => patch(section.id, { content: { galleryEn } })}
          heading="English slides"
        />
      </div>
    );
  }

  return <DefaultMediaFields section={section} patch={patch} />;
}

function ProductCardsLayout({
  section,
  patch,
}: {
  section: SiteSection;
  patch: ReturnType<typeof useEdit>["patchSection"];
}) {
  return (
    <Group title="Product cards">
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Cards per row"
          value={section.style.cardsPerRow ?? 4}
          onChange={(cardsPerRow) => patch(section.id, { style: { cardsPerRow: Math.min(8, Math.max(1, cardsPerRow)) } })}
        />
        <NumberField
          label="Cards per row · phone"
          value={section.style.cardsPerRowMobile ?? 2}
          onChange={(cardsPerRowMobile) =>
            patch(section.id, { style: { cardsPerRowMobile: Math.min(4, Math.max(1, cardsPerRowMobile)) } })
          }
        />
      </div>
      <NumberField
        label="Side margin"
        value={section.style.cardsInset ?? 32}
        onChange={(cardsInset) => patch(section.id, { style: { cardsInset: Math.max(0, cardsInset) } })}
      />
      <p className="text-[11px] leading-relaxed text-oxford/50">
        Space from the screen edge. Lower it to give the row more room when you add more cards.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <ColorField
          label="Card"
          value={section.style.cardBackground || "#ffffff"}
          onChange={(cardBackground) => patch(section.id, { style: { cardBackground } })}
        />
        <ColorField
          label="Card text"
          value={section.style.cardText || "#0a2540"}
          onChange={(cardText) => patch(section.id, { style: { cardText } })}
        />
        <ColorField
          label="Button"
          value={section.style.cardButtonBackground || "#f6f3ea"}
          onChange={(cardButtonBackground) => patch(section.id, { style: { cardButtonBackground } })}
        />
        <ColorField
          label="Button text"
          value={section.style.cardButtonText || "#121214"}
          onChange={(cardButtonText) => patch(section.id, { style: { cardButtonText } })}
        />
      </div>
    </Group>
  );
}

function SectionCardsFields() {
  const { site, setChrome } = useEdit();
  const style = site.chrome.catalogCardsStyle ?? {};
  function patchStyle(next: Partial<typeof style>) {
    setChrome({ catalogCardsStyle: { ...style, ...next } });
  }
  return (
    <>
      <Group title="Section cards">
        <p className="text-[11px] leading-relaxed text-oxford/50">
          These cards match the catalog page: two across on a phone, three across on a larger screen.
        </p>
      </Group>
      <Group title="Spacing · phone">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Padding top"
            value={style.paddingTopMobile ?? style.paddingTop ?? 0}
            onChange={(paddingTopMobile) => patchStyle({ paddingTopMobile: Math.max(0, paddingTopMobile) })}
          />
          <NumberField
            label="Padding bottom"
            value={style.paddingBottomMobile ?? style.paddingBottom ?? 0}
            onChange={(paddingBottomMobile) => patchStyle({ paddingBottomMobile: Math.max(0, paddingBottomMobile) })}
          />
          <NumberField
            label="Margin top"
            value={style.marginTopMobile ?? style.marginTop ?? 0}
            onChange={(marginTopMobile) => patchStyle({ marginTopMobile: Math.max(0, marginTopMobile) })}
          />
          <NumberField
            label="Margin bottom"
            value={style.marginBottomMobile ?? style.marginBottom ?? 0}
            onChange={(marginBottomMobile) => patchStyle({ marginBottomMobile: Math.max(0, marginBottomMobile) })}
          />
          <NumberField
            label="Margin X"
            value={style.marginXMobile ?? style.marginX ?? 0}
            onChange={(marginXMobile) => patchStyle({ marginXMobile: Math.max(0, marginXMobile) })}
          />
        </div>
      </Group>
      <Group title="Spacing · desktop">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Padding top"
            value={style.paddingTop ?? 0}
            onChange={(paddingTop) => patchStyle({ paddingTop: Math.max(0, paddingTop) })}
          />
          <NumberField
            label="Padding bottom"
            value={style.paddingBottom ?? 0}
            onChange={(paddingBottom) => patchStyle({ paddingBottom: Math.max(0, paddingBottom) })}
          />
          <NumberField
            label="Margin top"
            value={style.marginTop ?? 0}
            onChange={(marginTop) => patchStyle({ marginTop: Math.max(0, marginTop) })}
          />
          <NumberField
            label="Margin bottom"
            value={style.marginBottom ?? 0}
            onChange={(marginBottom) => patchStyle({ marginBottom: Math.max(0, marginBottom) })}
          />
          <NumberField
            label="Margin X"
            value={style.marginX ?? 0}
            onChange={(marginX) => patchStyle({ marginX: Math.max(0, marginX) })}
          />
        </div>
      </Group>
    </>
  );
}

function BannerOverlayFields({
  section,
  patch,
}: {
  section: SiteSection;
  patch: ReturnType<typeof useEdit>["patchSection"];
}) {
  const text = section.content.overlayText;
  return (
    <Group title="Gradient overlay">
      <SwitchRow
        label="Fade overlay"
        checked={Boolean(section.style.overlayEnabled)}
        onChange={(overlayEnabled) => patch(section.id, { style: { overlayEnabled } })}
      />
      <p className="text-[11px] leading-relaxed text-oxford/50">
        A color that fades out across the banner photo. Auto banners are unchanged. Horizontal 0 is the left edge, so 12 sits on the left third.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <ColorField
          label="Color"
          value={section.style.overlayColor ?? "#0a2540"}
          onChange={(overlayColor) => patch(section.id, { style: { overlayColor } })}
        />
        <NumberField
          label="Strength %"
          value={section.style.overlayOpacity ?? 70}
          onChange={(overlayOpacity) =>
            patch(section.id, { style: { overlayOpacity: Math.min(100, Math.max(0, overlayOpacity)) } })
          }
        />
        <NumberField
          label="Fade reach %"
          value={section.style.overlayIntensity ?? 42}
          onChange={(overlayIntensity) =>
            patch(section.id, { style: { overlayIntensity: Math.min(100, Math.max(0, overlayIntensity)) } })
          }
        />
        <SelectField
          label="Fades from"
          value={section.style.overlayDirection ?? "left"}
          onChange={(overlayDirection) =>
            patch(section.id, {
              style: { overlayDirection: overlayDirection as "left" | "right" | "top" | "bottom" },
            })
          }
          options={[
            ["left", "Left"],
            ["right", "Right"],
            ["top", "Top"],
            ["bottom", "Bottom"],
          ]}
        />
      </div>
      <TextField
        label="Text · عربي"
        value={text?.ar ?? ""}
        onChange={(ar) => patch(section.id, { content: { overlayText: { ar, en: text?.en ?? "" } } })}
      />
      <TextField
        label="Text · English"
        value={text?.en ?? ""}
        onChange={(en) => patch(section.id, { content: { overlayText: { ar: text?.ar ?? "", en } } })}
      />
      <div className="grid grid-cols-2 gap-2">
        <ColorField
          label="Text color"
          value={section.style.overlayTextColor ?? "#ffffff"}
          onChange={(overlayTextColor) => patch(section.id, { style: { overlayTextColor } })}
        />
        <NumberField
          label="Text size"
          value={section.style.overlayTextSize ?? 32}
          onChange={(overlayTextSize) =>
            patch(section.id, { style: { overlayTextSize: Math.min(96, Math.max(12, overlayTextSize)) } })
          }
        />
        <NumberField
          label="Horizontal %"
          value={section.style.overlayTextX ?? 8}
          onChange={(overlayTextX) =>
            patch(section.id, { style: { overlayTextX: Math.min(100, Math.max(0, overlayTextX)) } })
          }
        />
        <NumberField
          label="Vertical %"
          value={section.style.overlayTextY ?? 50}
          onChange={(overlayTextY) =>
            patch(section.id, { style: { overlayTextY: Math.min(100, Math.max(0, overlayTextY)) } })
          }
        />
      </div>
      <SelectField
        label="Text align"
        value={section.style.overlayTextAlign ?? "start"}
        onChange={(overlayTextAlign) =>
          patch(section.id, { style: { overlayTextAlign: overlayTextAlign as "start" | "center" | "end" } })
        }
        options={[
          ["start", "Start"],
          ["center", "Center"],
          ["end", "End"],
        ]}
      />
    </Group>
  );
}

function DefaultMediaFields({
  section,
  patch,
}: {
  section: SiteSection;
  patch: ReturnType<typeof useEdit>["patchSection"];
}) {
  return (
    <div className="space-y-4">
      <SelectField
        label="Image layout"
        value={section.style.imagePlacement ?? (section.content.image ? "below" : "hidden")}
        onChange={(imagePlacement) =>
          patch(section.id, { style: { imagePlacement: imagePlacement as ImagePlacement } })
        }
        options={[
          ["hidden", "No image"],
          ["below", "Below text, inset"],
          ["bleed", "Full-width strip"],
          ["cover", "Fill the section"],
          ["start", "Half, image first"],
          ["end", "Half, image last"],
        ]}
      />
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Image width %"
          value={section.style.imageWidth ?? 70}
          onChange={(imageWidth) => patch(section.id, { style: { imageWidth } })}
        />
        <NumberField
          label="Max height"
          value={section.style.imageHeight ?? 280}
          onChange={(imageHeight) => patch(section.id, { style: { imageHeight } })}
        />
      </div>
      <TextField
        label="Image link"
        value={section.content.imageHref ?? ""}
        onChange={(imageHref) => patch(section.id, { content: { imageHref } })}
      />
      <SwitchRow
        label="Rounded images"
        checked={
          section.style.imageRounded ??
          (section.style.imagePlacement === "below" ||
            section.style.imagePlacement === "start" ||
            section.style.imagePlacement === "end")
        }
        onChange={(imageRounded) => patch(section.id, { style: { imageRounded } })}
      />
      <ImageUpload
        label="Arabic image"
        value={section.content.image?.ar}
        onChange={(url) =>
          patch(section.id, {
            content: { image: { ar: url, en: section.content.image?.en || url } },
            style: {
              imagePlacement:
                section.style.imagePlacement === "hidden" ? "below" : section.style.imagePlacement,
            },
          })
        }
        onClear={() =>
          patch(section.id, {
            content: { image: { ar: "", en: section.content.image?.en || "" } },
          })
        }
      />
      <ImageUpload
        label="English image"
        value={section.content.image?.en}
        onChange={(url) =>
          patch(section.id, {
            content: { image: { ar: section.content.image?.ar || url, en: url } },
            style: {
              imagePlacement:
                section.style.imagePlacement === "hidden" ? "below" : section.style.imagePlacement,
            },
          })
        }
        onClear={() =>
          patch(section.id, {
            content: { image: { ar: section.content.image?.ar || "", en: "" } },
          })
        }
      />
      <ImageUpload
        label="Arabic mobile image"
        value={section.content.imageMobile?.ar}
        onChange={(url) =>
          patch(section.id, {
            content: { imageMobile: { ar: url, en: section.content.imageMobile?.en || url } },
          })
        }
        onClear={() =>
          patch(section.id, {
            content: { imageMobile: { ar: "", en: section.content.imageMobile?.en || "" } },
          })
        }
      />
      <ImageUpload
        label="English mobile image"
        value={section.content.imageMobile?.en}
        onChange={(url) =>
          patch(section.id, {
            content: { imageMobile: { ar: section.content.imageMobile?.ar || url, en: url } },
          })
        }
        onClear={() =>
          patch(section.id, {
            content: { imageMobile: { ar: section.content.imageMobile?.ar || "", en: "" } },
          })
        }
      />
      <button
        type="button"
        className="h-10 w-full rounded-full bg-red-50 text-sm font-semibold text-red-700"
        onClick={() =>
          patch(section.id, {
            content: { image: { ar: "", en: "" } },
            style: { imagePlacement: "hidden" },
          })
        }
      >
        Remove all images
      </button>
      {section.type === "marquee" || section.type === "suggestions" || section.type === "giftsets" ? (
        <GalleryEditor
          items={section.content.gallery ?? []}
          onChange={(gallery) => patch(section.id, { content: { gallery } })}
          heading={
            section.type === "marquee"
              ? "Scrolling images"
              : section.type === "giftsets"
                ? "Gift box images"
                : "Extra images"
          }
        />
      ) : null}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold tracking-[0.12em] text-oxford/45 uppercase">{title}</p>
      {children}
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block text-xs text-oxford/60">
      <span className="mb-1 block">{label}</span>
      <input
        type="number"
        className="h-9 w-full rounded-xl border border-oxford/12 bg-cream px-2.5 text-sm text-oxford"
        value={Number.isFinite(value) ? value : 0}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function toColorPickerValue(value: string) {
  const hex = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return "#f6f3ea";
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-xs text-oxford/60">
      <span className="mb-1 block">{label}</span>
      <div className="flex h-9 items-center gap-2 rounded-xl border border-oxford/12 bg-cream px-2">
        <input
          type="color"
          className="size-6 cursor-pointer rounded"
          value={toColorPickerValue(value)}
          onChange={(event) => onChange(event.target.value)}
        />
        <input
          className="w-full bg-transparent text-sm text-oxford outline-none"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </label>
  );
}

function TextField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="mt-2 block text-xs text-oxford/60">
      <span className="mb-1 block">{label}</span>
      <input
        className="h-9 w-full rounded-xl border border-oxford/12 bg-white px-2.5 text-sm text-oxford"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="block text-xs text-oxford/60">
      <span className="mb-1 block">{label}</span>
      <select
        className="h-9 w-full rounded-xl border border-oxford/12 bg-cream px-2.5 text-sm text-oxford"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map(([id, labelText]) => (
          <option key={id} value={id}>
            {labelText}
          </option>
        ))}
      </select>
    </label>
  );
}

function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex h-10 items-center justify-between gap-3 border-b border-oxford/6 text-sm last:border-0">
      <span className="text-oxford">{label}</span>
      <input
        type="checkbox"
        className="size-4 accent-oxford"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

function BilingualField({
  label,
  value,
  multiline,
  onChange,
}: {
  label: string;
  value?: Localized;
  multiline?: boolean;
  onChange: (value: Localized) => void;
}) {
  const current = value ?? { ar: "", en: "" };
  const Field = multiline ? "textarea" : "input";
  return (
    <div>
      <p className="mb-1 text-xs text-oxford/60">{label}</p>
      <div className="grid gap-2">
        <Field
          className="w-full rounded-xl border border-oxford/12 bg-cream px-2.5 py-2 text-sm text-oxford"
          placeholder="عربي"
          dir="rtl"
          value={current.ar}
          rows={multiline ? 3 : undefined}
          onChange={(event) => onChange({ ...current, ar: event.currentTarget.value })}
        />
        <Field
          className="w-full rounded-xl border border-oxford/12 bg-cream px-2.5 py-2 text-sm text-oxford"
          placeholder="English"
          dir="ltr"
          value={current.en}
          rows={multiline ? 3 : undefined}
          onChange={(event) => onChange({ ...current, en: event.currentTarget.value })}
        />
      </div>
    </div>
  );
}

function moveItem<T>(items: T[], index: number, dir: -1 | 1) {
  const next = index + dir;
  if (next < 0 || next >= items.length) return items;
  const copy = [...items];
  const [row] = copy.splice(index, 1);
  copy.splice(next, 0, row);
  return copy;
}

function GalleryEditor({
  items,
  onChange,
  heading = "Scrolling images",
}: {
  items: GalleryItem[];
  onChange: (items: GalleryItem[]) => void;
  heading?: string;
}) {
  return (
    <div className="rounded-2xl bg-cream/80 p-3">
      <p className="mb-2 text-[11px] font-semibold tracking-[0.12em] text-oxford/45 uppercase">
        {heading}
      </p>
      {items.map((item, index) => (
        <div key={`${item.src}-${index}`} className="mb-3 rounded-xl bg-white p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {item.src || item.srcMobile ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.src || item.srcMobile} alt="" className="mb-2 max-h-20 w-full object-contain" />
          ) : null}
          <input
            className="mb-2 h-9 w-full rounded-xl border border-oxford/12 px-2.5 text-sm"
            placeholder="Link (optional)"
            value={item.href ?? ""}
            onChange={(event) =>
              onChange(items.map((row, i) => (i === index ? { ...row, href: event.target.value } : row)))
            }
          />
          <div className="mb-2">
            <ImageUpload
              label="Mobile image (optional)"
              value={item.srcMobile}
              onChange={(srcMobile) =>
                onChange(items.map((row, i) => (i === index ? { ...row, srcMobile } : row)))
              }
              onClear={() =>
                onChange(items.map((row, i) => (i === index ? { ...row, srcMobile: undefined } : row)))
              }
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1">
              <button
                type="button"
                className="h-7 rounded-full bg-cream px-2 text-xs font-semibold text-oxford disabled:opacity-30"
                disabled={index === 0}
                onClick={() => onChange(moveItem(items, index, -1))}
              >
                Up
              </button>
              <button
                type="button"
                className="h-7 rounded-full bg-cream px-2 text-xs font-semibold text-oxford disabled:opacity-30"
                disabled={index === items.length - 1}
                onClick={() => onChange(moveItem(items, index, 1))}
              >
                Down
              </button>
            </div>
            <button
              type="button"
              className="text-xs font-semibold text-red-700"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <ImageUpload label="Add image" onChange={(url) => onChange([...items, { src: url }])} />
    </div>
  );
}

function ImageUpload({
  label,
  value,
  onChange,
  onClear,
}: {
  label: string;
  value?: string;
  onChange: (url: string) => void;
  onClear?: () => void;
}) {
  return (
    <div className="text-xs text-oxford/60">
      <p className="mb-1">{label}</p>
      {value ? (
        <div className="mb-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="max-h-24 w-full rounded-xl object-contain object-top" />
          {onClear ? (
            <button type="button" className="mt-1 text-xs font-semibold text-red-700" onClick={onClear}>
              Remove this image
            </button>
          ) : null}
        </div>
      ) : null}
      <input
        type="file"
        accept="image/*"
        className="block w-full text-xs"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const data = new FormData();
          data.set("file", file);
          const response = await fetch("/api/site/upload", { method: "POST", body: data });
          const payload = (await response.json()) as { url?: string; error?: string };
          if (!response.ok || !payload.url) {
            toast.error(payload.error || "Upload failed");
            return;
          }
          onChange(payload.url);
        }}
      />
    </div>
  );
}
