"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Search, ShoppingBag } from "lucide-react";
import { cartCount, useCart, useCartHydrated } from "@/lib/cart";
import { useStorefrontUi } from "@/lib/storefront-ui";
import { EditableCopy } from "@/components/cms/editable-copy";
import { cn } from "@/lib/utils";

export function MobileBottomNav() {
  const pathname = usePathname();
  const items = useCart((s) => s.items);
  const hydrated = useCartHydrated();
  const count = hydrated ? cartCount(items) : 0;
  const setSearchOpen = useStorefrontUi((s) => s.setSearchOpen);
  const cartOpen = useStorefrontUi((s) => s.cartOpen);
  const toggleCart = useStorefrontUi((s) => s.toggleCart);
  const closeOverlays = useStorefrontUi((s) => s.closeOverlays);

  if (pathname.startsWith("/manage-shop") || pathname.startsWith("/customize")) return null;

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-[66] border-t border-oxford/10 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid grid-cols-4">
          <Link href="/" className={tabClass(pathname === "/")} onClick={closeOverlays}>
            <Home className="size-5" />
            <EditableCopy k="home" />
          </Link>
          <Link href="/catalog" className={tabClass(pathname === "/catalog" || pathname.startsWith("/catalog/"))} onClick={closeOverlays}>
            <LayoutGrid className="size-5" />
            <EditableCopy k="sections" />
          </Link>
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

function tabClass(active: boolean) {
  return cn(
    "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
    active ? "text-oxford" : "text-oxford/55",
  );
}
