"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Home, LayoutGrid, Search, ShoppingBag, X } from "lucide-react";
import { cartCount, useCart, useCartHydrated } from "@/lib/cart";
import { useEdit } from "@/lib/edit-context";
import { useI18n } from "@/lib/i18n";
import { useStorefrontUi } from "@/lib/storefront-ui";
import { NavAnchor, isNavClickable } from "@/components/layout/nav-anchor";
import { EditableCopy } from "@/components/cms/editable-copy";
import { pick, type NavLink } from "@/lib/site";
import { cn } from "@/lib/utils";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { site } = useEdit();
  const items = useCart((s) => s.items);
  const hydrated = useCartHydrated();
  const count = hydrated ? cartCount(items) : 0;
  const setSearchOpen = useStorefrontUi((s) => s.setSearchOpen);
  const cartOpen = useStorefrontUi((s) => s.cartOpen);
  const toggleCart = useStorefrontUi((s) => s.toggleCart);
  const sectionsOpen = useStorefrontUi((s) => s.sectionsOpen);
  const setSectionsOpen = useStorefrontUi((s) => s.setSectionsOpen);
  const closeOverlays = useStorefrontUi((s) => s.closeOverlays);
  const links = site.chrome.navLinks.filter((link) => link.visible);

  if (pathname.startsWith("/manage-shop") || pathname.startsWith("/customize")) return null;

  return (
    <>
      <div
        className={`fixed inset-0 z-[65] md:hidden ${sectionsOpen ? "pointer-events-auto" : "pointer-events-none"}`}
      >
        <button
          type="button"
          className={`absolute inset-0 bg-oxford/35 transition-opacity duration-500 ${sectionsOpen ? "opacity-100" : "opacity-0"}`}
          onClick={closeOverlays}
          aria-label="Close"
        />
        <div
          className={`absolute inset-x-0 bottom-[4.75rem] mx-3 overflow-hidden rounded-[1.5rem] bg-background shadow-[0_-18px_50px_-24px_rgba(10,37,64,0.4)] ring-1 ring-oxford/10 transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sectionsOpen ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
          }`}
        >
          <div className="flex items-center justify-between px-4 py-3">
            <p className="font-heading text-lg text-oxford">
              <EditableCopy k="sections" />
            </p>
            <button type="button" className="grid size-9 place-items-center rounded-full bg-cream" onClick={closeOverlays}>
              <X className="size-4" />
            </button>
          </div>
          <div className="max-h-[46vh] overflow-y-auto px-2 pb-3">
            {links.map((link) => (
              <MobileSectionItem key={link.id} link={link} onNavigate={closeOverlays} />
            ))}
          </div>
        </div>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-[66] border-t border-oxford/10 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid grid-cols-4">
          <Link href="/" className={tabClass(pathname === "/")} onClick={closeOverlays}>
            <Home className="size-5" />
            <EditableCopy k="home" />
          </Link>
          <button type="button" className={tabClass(sectionsOpen)} onClick={() => setSectionsOpen(!sectionsOpen)}>
            <LayoutGrid className="size-5" />
            <EditableCopy k="sections" />
          </button>
          <button type="button" className={tabClass(cartOpen)} onClick={toggleCart}>
            <span className="relative">
              <ShoppingBag className="size-5" />
              {count > 0 ? (
                <span className="absolute -end-2 -top-1 grid size-4 place-items-center rounded-full bg-oxford text-[9px] text-white">
                  {count}
                </span>
              ) : null}
            </span>
            <EditableCopy k="cart" />
          </button>
          <button type="button" className={tabClass(false)} onClick={() => setSearchOpen(true)}>
            <Search className="size-5" />
            <EditableCopy k="search" />
          </button>
        </div>
      </nav>
    </>
  );
}

function MobileSectionItem({ link, onNavigate }: { link: NavLink; onNavigate: () => void }) {
  const { locale } = useI18n();
  const children = (link.children ?? []).filter((item) => item.visible);
  const [open, setOpen] = useState(false);

  if (!children.length) {
    return (
      <NavAnchor
        link={link}
        onClick={onNavigate}
        className="flex min-h-12 items-center rounded-xl px-3 text-sm font-medium text-oxford hover:bg-cream"
      >
        {pick(link.label, locale)}
      </NavAnchor>
    );
  }

  return (
    <div className="rounded-xl">
      <div className="flex min-h-12 items-center gap-1">
        {isNavClickable(link) ? (
          <NavAnchor
            link={link}
            onClick={onNavigate}
            className="flex-1 rounded-xl px-3 text-sm font-medium text-oxford hover:bg-cream"
          >
            {pick(link.label, locale)}
          </NavAnchor>
        ) : (
          <button
            type="button"
            className="flex-1 rounded-xl px-3 text-start text-sm font-medium text-oxford hover:bg-cream"
            onClick={() => setOpen((value) => !value)}
          >
            {pick(link.label, locale)}
          </button>
        )}
        <button
          type="button"
          className="grid size-10 place-items-center rounded-full text-oxford"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      <div
        className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          {children.map((child) => (
            <MobileSectionItem key={child.id} link={child} onNavigate={onNavigate} />
          ))}
        </div>
      </div>
    </div>
  );
}

function tabClass(active: boolean) {
  return cn(
    "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
    active ? "text-oxford" : "text-oxford/55",
  );
}
