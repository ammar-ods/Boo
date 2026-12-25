"use client";

import { useFormStatus } from "react-dom";
import { applyCategoryDiscount, clearCategoryDiscount } from "@/actions/category-discount";
import type { CategoryDiscount } from "@/lib/site";

function ApplyButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="h-11 rounded-full bg-oxford px-5 font-heading text-white disabled:opacity-40">
      {pending ? "Applying…" : "Apply to category"}
    </button>
  );
}

function ClearButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="text-sm font-semibold text-red-700 disabled:opacity-40">
      {pending ? "Removing…" : "Remove discount"}
    </button>
  );
}

export function CategoryDiscountForm({
  categories,
  discounts,
}: {
  categories: { id: string; label: string; count: number }[];
  discounts: (CategoryDiscount & { label: string })[];
}) {
  return (
    <section className="mt-8 space-y-5 rounded-[1.6rem] bg-white p-6 ring-1 ring-oxford/8">
      <div>
        <h2 className="font-heading text-2xl text-oxford">Category discount</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Choose a category and a percentage. Every product in that category is reduced from its current selling price.
          Applying again replaces the earlier category discount instead of stacking it.
        </p>
      </div>
      <form action={applyCategoryDiscount} className="grid gap-3 sm:grid-cols-[1fr_7rem_auto] sm:items-end">
        <label className="text-sm">
          Category
          <select name="categoryId" required className="mt-1 h-11 w-full rounded-full border border-input bg-white px-4 text-sm">
            <option value="">Choose a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.label} · {category.count}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Percent
          <input
            name="percent"
            type="number"
            min={1}
            max={99}
            defaultValue={10}
            required
            className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm"
          />
        </label>
        <ApplyButton />
      </form>
      {discounts.length ? (
        <ul className="space-y-2">
          {discounts.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl bg-cream px-4 py-3 text-sm">
              <span>
                {item.label}: {item.percent}% off the price before this category discount
                {item.appliedAt ? ` · ${new Date(item.appliedAt).toLocaleString()}` : ""}
              </span>
              <form action={clearCategoryDiscount}>
                <input type="hidden" name="id" value={item.id} />
                <ClearButton />
              </form>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
