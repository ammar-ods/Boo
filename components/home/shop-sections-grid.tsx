"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Baby,
  CupSoda,
  Frame,
  Gift,
  Heart,
  MoonStar,
  Package,
  Plus,
  Shirt,
  Sparkles,
  Trash2,
  Trees,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useEdit } from "@/lib/edit-context";
import { useI18n } from "@/lib/i18n";
import { normalizeCategoryId } from "@/lib/products";
import { linkablePages, normalizeNavHref, pick, type CatalogSection } from "@/lib/site";
import { isCustomSectionIcon, SECTION_ICONS, SectionGlyph } from "@/components/home/section-icons";

const ICONS: LucideIcon[] = [MoonStar, Heart, Baby, Frame, Gift, Shirt, CupSoda, Trees, Package, Sparkles];

function iconFor(id: string, index: number): LucideIcon {
  const key = id.toLowerCase();
  if (key.includes("apparel") || key.includes("shirt")) return Shirt;
  if (key.includes("drink") || key.includes("mug") || key.includes("cup")) return CupSoda;
  if (key.includes("wood") || key.includes("laser")) return Trees;
  if (key.includes("ramadan") || key.includes("eid")) return MoonStar;
  if (key.includes("newborn") || key.includes("baby") || key.includes("sebou")) return Baby;
  if (key.includes("gift") || key.includes("bundle")) return Gift;
  if (key.includes("wall") || key.includes("decor")) return Frame;
  if (key.includes("book") || key.includes("katb") || key.includes("engage")) return Heart;
  return ICONS[index % ICONS.length];
}

function pageForCard(section: CatalogSection, pages: ReturnType<typeof linkablePages>) {
  return pages.find(
    (page) => page.slug === section.id || normalizeNavHref(section.href) === normalizeNavHref(page.href),
  );
}

export function ShopSectionsGrid({
  embedded = false,
  categoryCounts = {},
}: {
  embedded?: boolean;
  categoryCounts?: Record<string, number>;
}) {
  const { site, editing, setChrome } = useEdit();
  const { locale } = useI18n();
  const [pageSlug, setPageSlug] = useState("");
  const [iconForId, setIconForId] = useState<string | null>(null);
  const all = site.chrome.catalogSections ?? [];
  const pages = linkablePages(site.pages ?? []);
  const sections = editing ? all : all.filter((section) => section.visible !== false);
  const available = pages.filter((page) => !all.some((section) => pageForCard(section, [page])));
  if (!sections.length && !editing) return null;

  function patch(id: string, next: Partial<CatalogSection>) {
    setChrome({
      catalogSections: all.map((section) =>
        section.id === id ? { ...section, ...next, label: next.label ?? section.label } : section,
      ),
    });
  }

  function addPageCard() {
    const page = pages.find((item) => item.slug === pageSlug);
    if (!page || all.some((section) => pageForCard(section, [page]))) return;
    const section: CatalogSection = {
      id: page.slug,
      href: page.href,
      image: "",
      label: page.title,
      icon: "sparkles",
      visible: true,
    };
    setChrome({ catalogSections: [...all, section] });
    setPageSlug("");
  }

  function removeSection(id: string) {
    setChrome({ catalogSections: all.filter((section) => section.id !== id) });
  }

  function moveSection(id: string, delta: number) {
    const index = all.findIndex((section) => section.id === id);
    const nextIndex = index + delta;
    if (index < 0 || nextIndex < 0 || nextIndex >= all.length) return;
    const next = [...all];
    const [row] = next.splice(index, 1);
    next.splice(nextIndex, 0, row);
    setChrome({ catalogSections: next });
  }

  async function uploadIcon(id: string, file: File) {
    const data = new FormData();
    data.set("file", file);
    const response = await fetch("/api/site/upload", { method: "POST", body: data });
    const payload = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!response.ok || !payload.url) {
      toast.error(payload.error || "Upload failed");
      return;
    }
    patch(id, { icon: payload.url });
    setIconForId(null);
  }

  const columns = Math.min(8, Math.max(1, Math.round(site.chrome.catalogCardsPerRow ?? 4) || 4));
  const columnsMobile = Math.min(4, Math.max(1, Math.round(site.chrome.catalogCardsPerRowMobile ?? 2) || 2));
  const pad = Math.max(0, Math.round(site.chrome.catalogCardsInset ?? 12) || 0);
  void embedded;
  const grid = (
    <div
      className="shop-section-cards"
      style={{
        ["--shop-cards" as string]: String(columns),
        ["--shop-cards-mobile" as string]: String(columnsMobile),
        ["--shop-cards-pad" as string]: `${pad}px`,
      }}
    >
      {sections.map((section, index) => {
        const page = pageForCard(section, pages);
        const title = page?.title ?? section.label;
        const Icon = iconFor(section.id, index);
        const gold = index % 2 === 0;
        const cardClass = `group relative flex h-full w-full min-w-0 flex-col items-center rounded-[16px] bg-white px-2 py-3 text-center shadow-sm transition-all hover:shadow-md sm:p-5 ${
          section.visible === false ? "opacity-50" : ""
        }`;
        const body = (
          <>
            <div className="mb-3 flex flex-col items-center" onClick={(event) => event.stopPropagation()}>
              {editing ? (
                <button
                  type="button"
                  className={`grid size-16 place-items-center overflow-hidden rounded-full transition-colors sm:size-20 ${
                    gold ? "bg-[#FBF5E6] text-[#C59B27]" : "bg-cream text-foreground"
                  }`}
                  aria-label={locale === "ar" ? "اختر أيقونة" : "Choose icon"}
                  onClick={() => setIconForId((current) => (current === section.id ? null : section.id))}
                >
                  <SectionGlyph
                    icon={section.icon}
                    fallback={Icon}
                    className={isCustomSectionIcon(section.icon) ? "size-full object-cover" : "size-7 sm:size-8"}
                  />
                </button>
              ) : (
                <div
                  className={`grid size-16 place-items-center overflow-hidden rounded-full transition-colors sm:size-20 ${
                    gold
                      ? "bg-[#FBF5E6] text-[#C59B27] group-hover:bg-[#C59B27] group-hover:text-white dark:bg-[#C59B27]/15"
                      : "bg-cream text-foreground group-hover:bg-foreground group-hover:text-background"
                  }`}
                >
                  <SectionGlyph
                    icon={section.icon}
                    fallback={Icon}
                    className={isCustomSectionIcon(section.icon) ? "size-full object-cover" : "size-7 sm:size-8"}
                  />
                </div>
              )}
              {editing && iconForId === section.id ? (
                <div className="mt-2 w-full rounded-xl bg-white p-2 shadow-sm ring-1 ring-oxford/10">
                  <div className="grid grid-cols-5 gap-1">
                    {SECTION_ICONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`grid size-8 place-items-center rounded-lg text-oxford hover:bg-cream ${
                          section.icon === item.id ? "bg-cream ring-1 ring-oxford/20" : ""
                        }`}
                        aria-label={item.id}
                        onClick={() => {
                          patch(section.id, { icon: item.id });
                          setIconForId(null);
                        }}
                      >
                        <item.Icon className="size-4" strokeWidth={1.75} />
                      </button>
                    ))}
                  </div>
                  <label className="mt-2 flex h-8 cursor-pointer items-center justify-center rounded-lg border border-dashed border-oxford/20 text-[11px] text-oxford/70">
                    {locale === "ar" ? "أيقونة جديدة" : "Add icon"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void uploadIcon(section.id, file);
                      }}
                    />
                  </label>
                  {isCustomSectionIcon(section.icon) ? (
                    <button
                      type="button"
                      className="mt-1 w-full text-[11px] text-oxford/50"
                      onClick={() => patch(section.id, { icon: "" })}
                    >
                      {locale === "ar" ? "إزالة الصورة" : "Remove image"}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
            <span className="w-full px-1.5 font-heading text-balance break-words text-[13px] font-bold leading-tight text-oxford transition-colors group-hover:text-[#C59B27] sm:px-0 sm:text-[18px] sm:leading-7">
              {pick(title, locale)}
            </span>
            <span className="mt-auto pt-2 font-heading text-[11px] font-medium leading-none text-oxford/45 sm:text-[12px]">
              {(() => {
                const count =
                  categoryCounts[normalizeCategoryId(section.id)] ??
                  categoryCounts[normalizeCategoryId(page?.slug)] ??
                  0;
                if (!count) return "\u00a0";
                if (locale === "ar") {
                  if (count === 1) return "منتج واحد";
                  if (count === 2) return "منتجان";
                  if (count < 11) return `${count} منتجات`;
                  return `${count} منتج`;
                }
                return count === 1 ? "1 product" : `${count} products`;
              })()}
            </span>
            {editing ? (
              <div className="mt-2 flex items-center justify-between gap-2" onClick={(event) => event.stopPropagation()}>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="grid size-7 place-items-center rounded-full text-oxford hover:bg-cream"
                    aria-label="Move earlier"
                    onClick={() => moveSection(section.id, -1)}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    className="grid size-7 place-items-center rounded-full text-oxford hover:bg-cream"
                    aria-label="Move later"
                    onClick={() => moveSection(section.id, 1)}
                  >
                    ›
                  </button>
                </div>
                <label className="flex items-center gap-1 text-[11px] text-oxford/55">
                  <input
                    type="checkbox"
                    className="accent-oxford"
                    checked={section.visible !== false}
                    onChange={(event) => patch(section.id, { visible: event.target.checked })}
                  />
                  show
                </label>
                <button
                  type="button"
                  className="grid size-7 place-items-center rounded-full text-red-700 hover:bg-red-50"
                  aria-label="Remove section"
                  onClick={() => removeSection(section.id)}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ) : null}
          </>
        );
        if (editing) {
          return (
            <div key={section.id} className={cardClass}>
              {body}
            </div>
          );
        }
        return (
          <Link key={section.id} href={page ? page.href : section.href} className={cardClass}>
            {body}
          </Link>
        );
      })}
      {editing ? (
        <div
          className="flex w-full min-w-0 flex-col items-center justify-center rounded-[16px] border-2 border-dashed border-oxford/20 bg-white/60 p-4 text-center"
          onClick={(event) => event.stopPropagation()}
        >
          <Plus className="mb-2 size-6 text-oxford/40" />
          <select
            value={pageSlug}
            onChange={(event) => setPageSlug(event.target.value)}
            className="mb-2 h-8 w-full rounded-lg border border-oxford/10 bg-white px-2 text-center text-sm text-oxford"
          >
            <option value="">{locale === "ar" ? "اختر صفحة" : "Choose a page"}</option>
            {available.map((page) => (
              <option key={page.id} value={page.slug}>
                {pick(page.title, locale) || page.slug}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-press btn-press-sm h-8 rounded-full px-3 text-xs disabled:opacity-40"
            disabled={!pageSlug}
            onClick={addPageCard}
          >
            {locale === "ar" ? "إضافة" : "Add"}
          </button>
          {available.length === 0 ? (
            <p className="mt-2 text-[11px] leading-snug text-oxford/50">
              {locale === "ar"
                ? "كل الصفحات ظاهرة. أنشئ صفحة من إعدادات الموقع."
                : "Every page is already shown. Create pages in Website settings."}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return grid;
}
