import { promoDay, type Commerce, type PromoCode } from "@/lib/site";

function calendarDay(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function promoWindowOpen(item: Pick<PromoCode, "startsAt" | "endsAt">, now = new Date()) {
  const day = calendarDay(now);
  const start = promoDay(item.startsAt);
  const end = promoDay(item.endsAt);
  if (start && day < start) return false;
  if (end && day > end) return false;
  return true;
}

export function matchPromo(code: string | undefined, codes: PromoCode[]) {
  const needle = (code || "").trim().toUpperCase();
  if (!needle) return null;
  return (
    codes.find((item) => item.active && promoWindowOpen(item) && item.code.toUpperCase() === needle) ?? null
  );
}

export function cartBreakdown(
  subtotal: number,
  commerce: Commerce,
  promo?: PromoCode | null,
  options?: { express?: boolean; giftCount?: number },
) {
  const discount = promo ? Math.min(subtotal, Math.round((subtotal * promo.percent) / 100)) : 0;
  const afterPromo = Math.max(0, subtotal - discount);
  const shipping = commerce.shippingPrice || 0;
  const free = commerce.freeShippingMin > 0 && afterPromo >= commerce.freeShippingMin;
  const shippingCharged = free ? 0 : shipping;
  const expressOn = Boolean(options?.express && commerce.expressEnabled !== false);
  const expressCharged = expressOn ? Math.max(0, Number(commerce.expressPrice) || 0) : 0;
  const giftPrice = Math.max(0, Number(commerce.giftPrice) || 0);
  const giftCount =
    commerce.giftEnabled === false ? 0 : Math.max(0, Math.floor(Number(options?.giftCount) || 0));
  const giftCharged = giftCount * giftPrice;
  return {
    subtotal,
    discount,
    promoPercent: promo?.percent ?? 0,
    promoCode: promo?.code ?? "",
    shipping,
    shippingFree: free,
    shippingCharged,
    express: expressOn,
    expressCharged,
    gift: giftCount > 0,
    giftCount,
    giftCharged,
    total: afterPromo + shippingCharged + expressCharged + giftCharged,
  };
}
