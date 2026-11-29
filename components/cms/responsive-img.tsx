export function ResponsiveImg({
  src,
  srcMobile,
  className,
  alt = "",
  priority = false,
  eager = false,
  decoding = "async",
  onLoad,
}: {
  src?: string;
  srcMobile?: string;
  className?: string;
  alt?: string;
  priority?: boolean;
  eager?: boolean;
  decoding?: "async" | "auto" | "sync";
  onLoad?: () => void;
}) {
  const desktop = src?.trim() || "";
  const mobile = srcMobile?.trim() || "";
  const fallback = desktop || mobile;
  if (!fallback) return null;
  const shared = {
    alt,
    className,
    draggable: false as const,
    loading: priority || eager ? ("eager" as const) : ("lazy" as const),
    fetchPriority: priority ? ("high" as const) : ("low" as const),
    decoding,
    onLoad,
  };
  if (!mobile || !desktop || mobile === desktop) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={fallback} {...shared} />
    );
  }
  return (
    <picture>
      <source media="(max-width: 767px)" srcSet={mobile} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={desktop} {...shared} />
    </picture>
  );
}
