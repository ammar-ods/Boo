"use client";

import { useI18n } from "@/lib/i18n";
import { pick, sectionBodyAlign, sectionBodyTextStyle, type SiteSection } from "@/lib/site";

export function HowToOrder({ section }: { section: SiteSection }) {
  const { locale } = useI18n();
  const tiles = (section.content.tiles ?? []).slice(0, 3);
  const eyebrow = pick(section.content.eyebrow, locale);
  const title = pick(section.content.title, locale);
  const body = pick(section.content.body, locale);

  return (
    <div className="text-center">
      {eyebrow ? (
        <span className="mb-2 block text-[11px] font-bold tracking-[0.16em] text-[#C59B27] uppercase">{eyebrow}</span>
      ) : null}
      {title ? <h2 className="mb-4 font-heading text-2xl font-bold text-oxford sm:text-[32px] sm:leading-[46px]">{title}</h2> : null}
      {body ? (
        <p
          className={`mx-auto mb-12 text-muted-foreground ${
            sectionBodyAlign(section.style) === "justify" ? "max-w-3xl" : "max-w-xl"
          } ${section.style.bodyFontSize ? "" : "text-sm sm:text-base"}`}
          style={sectionBodyTextStyle(section.style)}
        >
          {body}
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
        {tiles.map((step, index) => (
          <div
            key={`${pick(step.title, locale)}-${index}`}
            className="flex flex-col items-center rounded-[16px] bg-white p-5 shadow-sm sm:p-8"
          >
            <div
              className={`mb-5 grid size-16 place-items-center rounded-[16px] font-heading text-[32px] font-bold ${
                index === 1 ? "bg-[#FBF5E6] text-[#C59B27] dark:bg-[#C59B27]/15" : index === 2 ? "bg-cream text-[#25D366]" : "bg-cream text-foreground"
              }`}
            >
              {pick(step.label, locale) || String(index + 1)}
            </div>
            <h3 className="mb-2 font-heading text-lg font-bold text-oxford">{pick(step.title, locale)}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{pick(step.body, locale)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
