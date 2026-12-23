"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { useEdit } from "@/lib/edit-context";
import { useI18n } from "@/lib/i18n";
import { linkablePages, normalizeNavHref, pick, type CatalogSection } from "@/lib/site";

function pageForCard(section: CatalogSection, pages: ReturnType<typeof linkablePages>) {
  return pages.find(
    (page) => page.slug === section.id || normalizeNavHref(section.href) === normalizeNavHref(page.href),
  );
}

export function ShopSectionsGrid({
  embedded = false,
}: {
  embedded?: boolean;
  categoryCounts?: Record<string, number>;
}) {
  const { site, editing, setChrome } = useEdit();
  const { locale } = useI18n();
  const [pageSlug, setPageSlug] = useState("");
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

  void embedded;
  const grid = (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-2.5 px-3 sm:gap-5 sm:px-8 lg:grid-cols-3 lg:px-12">
      {sections.map((section) => {
        const page = pageForCard(section, pages);
        const title = section.label;
        const cardClass = `group block min-w-0 ${section.visible === false ? "opacity-50" : ""}`;
        const body = (
          <>
            <div className="overflow-hidden rounded-2xl bg-chip ring-1 ring-oxford/8 sm:rounded-[1.8rem]">
              {section.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={section.image}
                  alt=""
                  className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105 sm:aspect-[4/5]"
                />
              ) : (
                <div className="aspect-[4/3] w-full bg-transparent sm:aspect-[4/5]" />
              )}
            </div>
            <h2 className="mt-1.5 line-clamp-2 font-heading text-[13px] leading-tight text-oxford sm:mt-3 sm:text-2xl sm:leading-snug">
              {pick(title, locale)}
            </h2>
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
