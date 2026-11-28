export function OrdersDatabaseNotice({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p className="rounded-[1.4rem] bg-white px-5 py-4 text-sm leading-relaxed text-oxford ring-1 ring-boo-orange/40">
      Orders could not be loaded from the database ({error}). Nothing is shown until the database responds, so both
      admins see the same inbox.
    </p>
  );
}
