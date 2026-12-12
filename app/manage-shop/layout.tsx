"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAdmin } from "@/actions/admin";
import { BooLogo } from "@/components/brand/boo-logo";
import { SavedToast } from "@/components/admin/saved-toast";
import { holdRouteLoading } from "@/components/layout/route-loading";
import { cn } from "@/lib/utils";

function useStudioSaveLoading() {
  useEffect(() => {
    const original = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      const saving = headers.has("next-action");
      if (!saving) return original(input, init);
      const release = holdRouteLoading();
      return original(input, init).finally(() => {
        window.setTimeout(release, 400);
      });
    };
    return () => {
      window.fetch = original;
    };
  }, []);
}

const WEBSITE_LINKS = [
  { href: "/manage-shop/website", label: "Overview" },
  { href: "/", label: "Pages" },
  { href: "/manage-shop/products", label: "Products" },
  { href: "/manage-shop/categories", label: "Categories" },
  { href: "/manage-shop/promo", label: "Promo" },
  { href: "/manage-shop/bundles", label: "Bundles" },
  { href: "/manage-shop/forms", label: "Forms" },
  { href: "/manage-shop/settings", label: "Settings" },
];

function inWebsite(pathname: string) {
  return (
    pathname.startsWith("/manage-shop/website") ||
    pathname.startsWith("/manage-shop/products") ||
    pathname.startsWith("/manage-shop/categories") ||
    pathname.startsWith("/manage-shop/promo") ||
    pathname.startsWith("/manage-shop/bundles") ||
    pathname.startsWith("/manage-shop/forms") ||
    pathname.startsWith("/manage-shop/settings")
  );
}

function navClass(active: boolean) {
  return cn("rounded-full px-3 py-1.5 hover:bg-secondary", active && "bg-secondary font-semibold");
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  useStudioSaveLoading();
  if (pathname.startsWith("/manage-shop/login")) {
    return (
      <div dir="ltr" lang="en" className="admin-desk min-h-screen bg-background text-foreground">
        {children}
      </div>
    );
  }

  const website = inWebsite(pathname);

  return (
    <div dir="ltr" lang="en" className="admin-desk min-h-screen bg-background text-foreground">
      <div className="chrome-bar h-2.5 print:hidden" />
      <div className="border-b border-border bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/manage-shop" className="flex items-center gap-3">
            <BooLogo compact />
            <span className="font-heading text-lg">Studio desk</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-3 font-heading text-sm">
            <Link href="/manage-shop" className={navClass(pathname === "/manage-shop")}>
              Home
            </Link>
            <Link href="/manage-shop/inquiries" className={navClass(pathname.startsWith("/manage-shop/inquiries"))}>
              Orders
            </Link>
            <Link href="/manage-shop/website" className={navClass(website)}>
              Website
            </Link>
            <Link href="/manage-shop/accounting" className={navClass(pathname.startsWith("/manage-shop/accounting"))}>
              Accounting
            </Link>
            <Link href="/" className="rounded-full px-3 py-1.5 hover:bg-secondary">
              View site
            </Link>
            <form action={logoutAdmin}>
              <button className="rounded-full px-3 py-1.5 text-muted-foreground hover:text-boo-pink">
                Log out
              </button>
            </form>
          </nav>
        </div>
        {website ? (
          <div className="border-t border-oxford/6">
            <div className="mx-auto flex max-w-6xl flex-wrap gap-2 px-5 py-2.5 sm:px-8">
              {WEBSITE_LINKS.map((link) => {
                const active =
                  link.href === "/manage-shop/website"
                    ? pathname === "/manage-shop/website"
                    : link.href !== "/" && (pathname === link.href || pathname.startsWith(`${link.href}/`));
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn("rounded-full px-3 py-1 text-sm hover:bg-secondary", active && "bg-secondary font-semibold")}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
      {children}
      <SavedToast />
    </div>
  );
}
