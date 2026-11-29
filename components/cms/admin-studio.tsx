"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useEdit } from "@/lib/edit-context";

const StudioChromePanel = dynamic(
  () => import("@/components/cms/studio-bar").then((mod) => mod.StudioChromePanel),
  { ssr: false },
);

const StudioNavButtons = dynamic(
  () => import("@/components/cms/studio-bar").then((mod) => mod.StudioNavButtons),
  { ssr: false },
);

function useAfterPaint() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}

export function AdminStudioNav() {
  const { isAdmin } = useEdit();
  const ready = useAfterPaint();
  if (!ready || !isAdmin) return null;
  return <StudioNavButtons />;
}

export function AdminStudioChrome() {
  const { isAdmin } = useEdit();
  const ready = useAfterPaint();
  if (!ready || !isAdmin) return null;
  return <StudioChromePanel />;
}
