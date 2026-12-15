export const FORM_LIMITS = {
  name: 80,
  phone: 20,
  email: 120,
  address: 200,
  notes: 1000,
  promo: 40,
  print: 500,
  dimension: 16,
  text: 200,
} as const;

export function fieldLimit(field: { key: string; type?: string }) {
  const key = field.key;
  const type = field.type ?? "";
  if (type === "textarea" || key === "notes") return FORM_LIMITS.notes;
  if (key === "address") return FORM_LIMITS.address;
  if (type === "email" || key === "email") return FORM_LIMITS.email;
  if (type === "tel" || key === "phone" || key === "transferPhone") return FORM_LIMITS.phone;
  if (key === "name") return FORM_LIMITS.name;
  return FORM_LIMITS.text;
}

export function textTooLong(
  fields: Record<string, string>,
  defs?: { key: string; type?: string }[],
) {
  const keys = Object.keys(fields);
  if (keys.length > 30) return true;
  return keys.some((key) => {
    const def = defs?.find((item) => item.key === key);
    return fields[key].length > fieldLimit(def ?? { key });
  });
}
