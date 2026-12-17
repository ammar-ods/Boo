"use client";

import { useI18n } from "@/lib/i18n";
import { fieldLimit } from "@/lib/form-limits";
import { pick, type ShopFormField } from "@/lib/site";

export function DynamicShopFields({
  fields,
  defaults,
  grouped = false,
}: {
  fields: ShopFormField[];
  defaults?: Record<string, string>;
  grouped?: boolean;
}) {
  const { locale } = useI18n();
  const enabled = fields.filter((field) => field.enabled);
  const body = enabled.map((field) => (
    <label key={field.id} className={grouped ? "block border-b border-oxford/8 py-3 text-sm last:border-b-0" : "block text-sm"}>
      {pick(field.label, locale) || field.key}
      {field.type === "textarea" ? (
        <textarea
          name={field.key}
          required={field.required}
          rows={3}
          maxLength={fieldLimit(field)}
          defaultValue={defaults?.[field.key] ?? ""}
          className={grouped ? "mt-1 w-full resize-y bg-transparent px-0 py-1 outline-none" : "mt-1 w-full rounded-2xl border border-border bg-white px-4 py-3"}
        />
      ) : (
        <input
          name={field.key}
          required={field.required}
          type={field.type === "email" ? "email" : "text"}
          inputMode={field.type === "tel" ? "tel" : undefined}
          maxLength={fieldLimit(field)}
          defaultValue={defaults?.[field.key] ?? ""}
          className={grouped ? "mt-1 h-10 w-full bg-transparent px-0 outline-none" : "mt-1 h-11 w-full rounded-full border border-border bg-white px-4"}
        />
      )}
    </label>
  ));
  if (!grouped) return <>{body}</>;
  return <div className="rounded-[20px] bg-white px-5 ring-1 ring-oxford/8 sm:px-6">{body}</div>;
}
