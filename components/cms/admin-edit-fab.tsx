"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n";

export function AdminEditFab() {
  const pathname = usePathname();
  const { t } = useI18n();
  if (pathname.startsWith("/manage-shop")) return null;

  return (
    <div className="fixed end-4 top-24 z-[60] flex flex-col items-end gap-2">
      <Link href="/?edit=1" className="btn-press btn-press-sm">
        {t("editSite")}
      </Link>
    </div>
  );
}
