"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { createManualOrder } from "@/actions/orders";

type CatalogChoice = {
  slug: string;
  name: string;
  priceEgp: number;
  image: string;
  options: string[];
  optionPrices?: Record<string, number>;
  askDimensions: boolean;
  kind: "product" | "bundle";
};

type Line = {
  id: string;
  slug: string;
  quantity: number;
  color: string;
  priceEgp: number;
  printText: string;
  length: string;
  width: string;
};

const SOURCES = [
  ["whatsapp", "WhatsApp"],
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
  ["tiktok", "TikTok"],
  ["phone", "Phone"],
  ["in-person", "In person"],
  ["website", "Website"],
  ["other", "Other"],
] as const;

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="h-11 w-full rounded-full bg-oxford font-heading text-white disabled:opacity-40">
      {pending ? "Saving order…" : "Save order"}
    </button>
  );
}

function emptyLine(catalog: CatalogChoice[]): Line {
  const first = catalog[0];
  return {
    id: crypto.randomUUID(),
    slug: first?.slug || "",
    quantity: 1,
    color: first?.options[0] || "",
    priceEgp: first?.optionPrices?.[first.options[0] || ""] || first?.priceEgp || 0,
    printText: "",
    length: "",
    width: "",
  };
}

export function ManualOrderForm({
  catalog,
  shippingPrice,
  expressPrice,
  giftPrice,
  expressEnabled,
  giftEnabled,
  error,
}: {
  catalog: CatalogChoice[];
  shippingPrice: number;
  expressPrice: number;
  giftPrice: number;
  expressEnabled: boolean;
  giftEnabled: boolean;
  error?: string;
}) {
  const [lines, setLines] = useState<Line[]>(() => [emptyLine(catalog)]);
  const [express, setExpress] = useState(false);
  const [gift, setGift] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [shipping, setShipping] = useState(String(shippingPrice || 0));
  const bySlug = useMemo(() => new Map(catalog.map((item) => [item.slug, item])), [catalog]);
  const subtotal = lines.reduce((sum, line) => sum + line.priceEgp * line.quantity, 0);
  const shippingCharged = Math.max(0, Math.round(Number(shipping) || 0));
  const total = Math.max(
    0,
    subtotal - Math.min(subtotal, discount) + shippingCharged + (express ? expressPrice : 0) + (gift ? giftPrice : 0),
  );

  function patch(id: string, next: Partial<Line>) {
    setLines((rows) => rows.map((row) => (row.id === id ? { ...row, ...next } : row)));
  }

  function choose(id: string, slug: string) {
    const item = bySlug.get(slug);
    patch(id, {
      slug,
      color: item?.options[0] || "",
      priceEgp: item?.optionPrices?.[item.options[0] || ""] || item?.priceEgp || 0,
    });
  }

  return (
    <form action={createManualOrder} className="space-y-5">
      <input type="hidden" name="items" value={JSON.stringify(lines)} />
      {error ? <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

      <section className="space-y-4 rounded-[1.6rem] bg-white p-5 ring-1 ring-oxford/8">
        <h2 className="font-heading text-xl text-oxford">Order</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Order date
            <input
              type="datetime-local"
              name="orderDate"
              defaultValue={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
              className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm"
            />
          </label>
          <label className="text-sm">
            Status
            <select name="status" defaultValue="pending" className="mt-1 h-11 w-full rounded-full border border-input bg-white px-4 text-sm">
              <option value="pending">Pending</option>
              <option value="quoted">Quoted</option>
              <option value="fulfilled">Fulfilled</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          <label className="text-sm">
            Source
            <select name="source" defaultValue="whatsapp" className="mt-1 h-11 w-full rounded-full border border-input bg-white px-4 text-sm">
              {SOURCES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Source note
            <input name="sourceNote" placeholder="Account, chat, or who referred them" className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm" />
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-[1.6rem] bg-white p-5 ring-1 ring-oxford/8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-heading text-xl text-oxford">Products</h2>
          <button
            type="button"
            className="rounded-full border border-oxford/15 px-3 py-1.5 text-sm font-semibold"
            onClick={() => setLines((rows) => [...rows, emptyLine(catalog)])}
          >
            Add product
          </button>
        </div>
        {lines.map((line) => {
          const item = bySlug.get(line.slug);
          return (
            <div key={line.id} className="space-y-3 rounded-2xl bg-cream/70 p-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_5rem_7rem]">
                <label className="text-sm">
                  Product
                  <select
                    value={line.slug}
                    onChange={(event) => choose(line.id, event.target.value)}
                    className="mt-1 h-11 w-full rounded-full border border-input bg-white px-4 text-sm"
                  >
                    {catalog.map((choice) => (
                      <option key={`${choice.kind}-${choice.slug}`} value={choice.slug}>
                        {choice.name} · {choice.priceEgp} EGP
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  Qty
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={line.quantity}
                    onChange={(event) => patch(line.id, { quantity: Math.max(1, Number(event.target.value) || 1) })}
                    className="mt-1 h-11 w-full rounded-full border border-input bg-white px-3 text-sm"
                  />
                </label>
                <label className="text-sm">
                  Price
                  <input
                    type="number"
                    min={0}
                    value={line.priceEgp}
                    onChange={(event) => patch(line.id, { priceEgp: Math.max(0, Number(event.target.value) || 0) })}
                    className="mt-1 h-11 w-full rounded-full border border-input bg-white px-3 text-sm"
                  />
                </label>
              </div>
              {item?.options.length ? (
                <label className="block text-sm">
                  Option
                  <select
                    value={line.color}
                    onChange={(event) => {
                      const color = event.target.value;
                      patch(line.id, {
                        color,
                        priceEgp: item?.optionPrices?.[color] || item?.priceEgp || line.priceEgp,
                      });
                    }}
                    className="mt-1 h-11 w-full rounded-full border border-input bg-white px-4 text-sm"
                  >
                    {item.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="block text-sm">
                Print text or details
                <input
                  value={line.printText}
                  onChange={(event) => patch(line.id, { printText: event.target.value })}
                  className="mt-1 h-11 w-full rounded-full border border-input bg-white px-4 text-sm"
                />
              </label>
              {item?.askDimensions ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm">
                    Length
                    <input value={line.length} onChange={(event) => patch(line.id, { length: event.target.value })} className="mt-1 h-11 w-full rounded-full border border-input bg-white px-4 text-sm" />
                  </label>
                  <label className="text-sm">
                    Width
                    <input value={line.width} onChange={(event) => patch(line.id, { width: event.target.value })} className="mt-1 h-11 w-full rounded-full border border-input bg-white px-4 text-sm" />
                  </label>
                </div>
              ) : null}
              {lines.length > 1 ? (
                <button type="button" className="text-sm text-red-700" onClick={() => setLines((rows) => rows.filter((row) => row.id !== line.id))}>
                  Remove product
                </button>
              ) : null}
            </div>
          );
        })}
      </section>

      <section className="space-y-4 rounded-[1.6rem] bg-white p-5 ring-1 ring-oxford/8">
        <h2 className="font-heading text-xl text-oxford">Customer</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Name
            <input name="name" required minLength={2} className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm" />
          </label>
          <label className="text-sm">
            WhatsApp
            <input name="phone" required minLength={8} className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm" />
          </label>
          <label className="text-sm">
            Email
            <input name="email" type="email" className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm" />
          </label>
          <label className="text-sm">
            Address
            <input name="address" className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm" />
          </label>
        </div>
        <label className="block text-sm">
          Notes
          <textarea name="notes" rows={3} className="mt-1 w-full rounded-2xl border border-input px-3 py-2 text-sm" />
        </label>
      </section>

      <section className="space-y-4 rounded-[1.6rem] bg-white p-5 ring-1 ring-oxford/8">
        <h2 className="font-heading text-xl text-oxford">Payment and extras</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Payment
            <select name="payment" defaultValue="cod" className="mt-1 h-11 w-full rounded-full border border-input bg-white px-4 text-sm">
              <option value="cod">Cash on delivery</option>
              <option value="online">Online transfer</option>
              <option value="paid">Already paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </label>
          <label className="text-sm">
            Transfer number
            <input name="transferPhone" className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm" />
          </label>
          <label className="text-sm">
            Shipping EGP
            <input
              name="shipping"
              type="number"
              min={0}
              value={shipping}
              onChange={(event) => setShipping(event.target.value)}
              className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm"
            />
          </label>
          <label className="text-sm">
            Discount EGP
            <input
              name="discount"
              type="number"
              min={0}
              value={discount}
              onChange={(event) => setDiscount(Math.max(0, Number(event.target.value) || 0))}
              className="mt-1 h-11 w-full rounded-full border border-input px-4 text-sm"
            />
          </label>
        </div>
        {expressEnabled ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="express" checked={express} onChange={(event) => setExpress(event.target.checked)} className="size-4 accent-oxford" />
            Express · {expressPrice} EGP
          </label>
        ) : null}
        {giftEnabled ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="gift" checked={gift} onChange={(event) => setGift(event.target.checked)} className="size-4 accent-oxford" />
            Gift wrap · {giftPrice} EGP
          </label>
        ) : null}
        <p className="font-heading text-lg text-oxford">Total {total} EGP</p>
      </section>
      <Submit />
    </form>
  );
}
