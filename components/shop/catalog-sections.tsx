"use client";

import Link from "next/link";
import { EditableCopy } from "@/components/cms/editable-copy";
import { useEdit } from "@/lib/edit-context";
import { useI18n } from "@/lib/i18n";
import { pick } from "@/lib/site";

export function CatalogSections() {
  const { locale } = useI18n();
  const { site } = useEdit();
  const sections = (site.chrome.catalogSections ?? []).filter((section) => section.visible !== false);

  return (
    <div>
      <p className="inline-flex rounded-full bg-chip px-3 py-1 text-xs font-medium text-oxford">Boo</p>
      <EditableCopy k="catalogTitle" as="h1" className="mt-2 block font-heading text-2xl text-oxford sm:mt-4 sm:text-5xl" />
      <EditableCopy k="catalogBody" as="p" className="mb-3 mt-1 block max-w-2xl text-sm text-muted-foreground sm:mb-8 sm:mt-2 sm:text-base" />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3">
        {sections.map((section) => (
          <Link key={section.id} href={section.href} className="group block min-w-0">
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
            <h2 className="mt-1.5 line-clamp-2 font-heading text-[13px] leading-tight text-oxford sm:mt-3 sm:text-2xl sm:leading-snug">{pick(section.label, locale)}</h2>
          </Link>
        ))}
      </div>
    </div>
  );
}
