"use client";

import { useEffect } from "react";
import { useEdit } from "@/lib/edit-context";
import { useI18n } from "@/lib/i18n";
import { fontStack, googleFontsHref, resolveSiteFont } from "@/lib/fonts";

export function SiteFonts() {
  const { locale } = useI18n();
  const { site } = useEdit();
  const latin = resolveSiteFont(site.chrome.fontEn, "latin");
  const arabic = resolveSiteFont(site.chrome.fontAr, "arabic");
  const primary = locale === "ar" ? arabic : latin;
  const secondary = locale === "ar" ? latin : arabic;
  const stack = fontStack(primary, secondary);
  const href = googleFontsHref([latin, arabic]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--font-site", stack);
    root.style.setProperty("--font-site-heading", stack);
    root.style.setProperty("--nav-font-size", `${site.chrome.navFontSize ?? 13}px`);
    root.style.setProperty("--announce-font-size", `${site.chrome.announcementFontSize ?? 11}px`);
    root.style.setProperty("--footer-font-size", `${site.chrome.footerFontSize ?? 14}px`);
  }, [site.chrome.announcementFontSize, site.chrome.footerFontSize, site.chrome.navFontSize, stack]);

  useEffect(() => {
    const existing = document.getElementById("site-fonts");
    const link = existing instanceof HTMLLinkElement ? existing : document.createElement("link");
    if (!(existing instanceof HTMLLinkElement)) {
      link.id = "site-fonts";
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
    if (link.href !== href) link.href = href;
  }, [href]);

  return null;
}
