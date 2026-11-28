"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveBundleList } from "@/actions/bundles";
import type { Bundle } from "@/lib/bundles";
import type { Product } from "@/lib/products";

function emptyBundle(): Bundle {
  return {
    slug: "",
    name: "",
    nameAr: "",
    tagline: "",
    taglineAr: "",
    productSlugs: [],
    priceEgp: 0,
    image: "",
  };
}

export function BundlesForm({ bundles, products }: { bundles: Bundle[]; products: Product[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Bundle[]>(bundles);
  const [saving, setSaving] = useState(false);

  function patch(index: number, next: Partial<Bundle>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...next } : row)));
  }

  return (
    <form
      className="mt-8 space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
          await saveBundleList(rows);
          router.refresh();
          toast.success("Saved");
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not save bundles");
        } finally {
          setSaving(false);
        }
      }}
    >
      {rows.map((bundle, index) => (
        <fieldset key={`${bundle.slug}-${index}`} className="space-y-3 rounded-[1.4rem] bg-white p-5 ring-1 ring-oxford/8">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              Name
              <input
                value={bundle.name}
                onChange={(event) => patch(index, { name: event.target.value })}
                className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm"
              />
            </label>
            <label className="text-sm">
              Arabic name
              <input
                value={bundle.nameAr}
                dir="rtl"
                onChange={(event) => patch(index, { nameAr: event.target.value })}
                className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm"
              />
            </label>
            <label className="text-sm">
              Tagline
              <input
                value={bundle.tagline}
                onChange={(event) => patch(index, { tagline: event.target.value })}
                className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm"
              />
            </label>
            <label className="text-sm">
              Arabic tagline
              <input
                value={bundle.taglineAr}
                dir="rtl"
                onChange={(event) => patch(index, { taglineAr: event.target.value })}
                className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm"
              />
            </label>
            <label className="text-sm">
              Price (EGP)
              <input
                type="number"
                min={0}
                value={bundle.priceEgp}
                onChange={(event) => patch(index, { priceEgp: Number(event.target.value) || 0 })}
                className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm"
              />
            </label>
            <label className="text-sm">
              Slug
              <input
                value={bundle.slug}
                onChange={(event) => patch(index, { slug: event.target.value })}
                className="mt-1 h-11 w-full rounded-full border border-input px-4 font-mono text-sm"
              />
            </label>
          </div>
          <label className="block text-sm">
            Products in this pack
            <select
              multiple
              value={bundle.productSlugs}
              onChange={(event) =>
                patch(index, {
                  productSlugs: Array.from(event.target.selectedOptions).map((option) => option.value),
                })
              }
              className="mt-1 min-h-28 w-full rounded-2xl border border-input px-3 py-2 text-sm"
            >
              {products.map((product) => (
                <option key={product.slug} value={product.slug}>
                  {product.name}
                </option>
              ))}
            </select>
          </label>
          <div className="text-sm">
            <p className="mb-1">Image</p>
            {bundle.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={bundle.image} alt="" className="mb-2 h-28 w-40 rounded-2xl object-cover" />
            ) : null}
            <input
              type="file"
              accept="image/*"
              className="block w-full text-xs"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                const data = new FormData();
                data.set("file", file);
                const response = await fetch("/api/site/upload", { method: "POST", body: data });
                const payload = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
                if (!response.ok || !payload.url) {
                  toast.error(payload.error || "Upload failed");
                  return;
                }
                patch(index, { image: payload.url });
              }}
            />
          </div>
          <button
            type="button"
            className="text-sm text-red-700"
            onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
          >
            Remove pack
          </button>
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="h-11 rounded-full border border-oxford/15 px-5 text-sm font-semibold"
          onClick={() => setRows((current) => [...current, emptyBundle()])}
        >
          Add pack
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-11 rounded-full bg-oxford px-6 font-heading text-white disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save bundles"}
        </button>
      </div>
    </form>
  );
}
