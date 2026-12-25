const SHOP_HOSTS = new Set(["boogifts.com", "localhost"]);

export function internalShopPath(href: string | undefined, currentHost = "") {
  const raw = (href || "").trim();
  if (!raw || raw.startsWith("#") || /^(mailto:|tel:|javascript:)/i.test(raw)) return "";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const url = new URL(raw, "https://boogifts.com");
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();
    const here = currentHost.replace(/^www\./i, "").toLowerCase();
    if (SHOP_HOSTS.has(host) || (here && host === here)) {
      return `${url.pathname}${url.search}${url.hash}` || "/";
    }
  } catch {
    return "";
  }
  return "";
}
