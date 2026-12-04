"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ElementType } from "react";
import { useEdit } from "@/lib/edit-context";
import { useI18n } from "@/lib/i18n";
import {
  COMMERCE_COPY_KEYS,
  DEFAULT_COMMERCE_COPY,
  DEFAULT_STOREFRONT_COPY,
  pick,
  type CommerceCopyKey,
  type CopyKey,
  type Localized,
  type StorefrontCopyKey,
} from "@/lib/site";
import { cn } from "@/lib/utils";

const COMMERCE_KEY_SET = new Set<string>(COMMERCE_COPY_KEYS);

export function formatCommerceCopy(template: string, vars?: Record<string, string | number>) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key) => (vars[key] == null ? `{${key}}` : String(vars[key])));
}

export function EditableText({
  value,
  onChange,
  as: Tag = "span",
  className,
  style,
}: {
  value: string;
  onChange?: (next: string) => void;
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
}) {
  const { editing, isAdmin } = useEdit();
  const nodeRef = useRef<HTMLElement | null>(null);
  const focusedRef = useRef(false);

  useLayoutEffect(() => {
    const node = nodeRef.current;
    if (!node || focusedRef.current) return;
    if (node.textContent !== value) node.textContent = value;
  }, [value]);

  if (!(editing && isAdmin && onChange)) {
    return (
      <Tag className={className} style={style}>
        {value}
      </Tag>
    );
  }
  return (
    <Tag
      ref={(node: HTMLElement | null) => {
        nodeRef.current = node;
        if (node && !focusedRef.current && node.textContent !== value) node.textContent = value;
      }}
      className={cn("rounded-sm outline-dashed outline-1 outline-oxford/25", className)}
      style={style}
      contentEditable
      suppressContentEditableWarning
      onClick={(event: { stopPropagation: () => void; preventDefault: () => void }) => {
        event.stopPropagation();
        event.preventDefault();
      }}
      onPointerDown={(event: { stopPropagation: () => void }) => event.stopPropagation()}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onInput={(event: { currentTarget: HTMLElement }) => {
        onChange(event.currentTarget.textContent ?? "");
      }}
      onBlur={(event: { currentTarget: HTMLElement }) => {
        focusedRef.current = false;
        onChange(event.currentTarget.textContent ?? "");
      }}
    />
  );
}

export function EditableCopy({
  k,
  vars,
  as,
  className,
}: {
  k: CopyKey;
  vars?: Record<string, string | number>;
  as?: ElementType;
  className?: string;
}) {
  const { site, setCommerce, setChrome, editing, isAdmin } = useEdit();
  const { locale, t } = useI18n();
  const commerceStored = site.commerce.copy?.[k as CommerceCopyKey];
  const chromeStored = site.chrome.copy?.[k as StorefrontCopyKey];
  const stored = COMMERCE_KEY_SET.has(k) ? commerceStored : chromeStored;
  const raw = pick(stored, locale)?.trim() || t(k);
  const show = editing && isAdmin ? raw : formatCommerceCopy(raw, vars);
  return (
    <EditableText
      as={as}
      className={className}
      value={show}
      onChange={(next) => {
        const fallback = COMMERCE_KEY_SET.has(k)
          ? DEFAULT_COMMERCE_COPY[k as CommerceCopyKey]
          : DEFAULT_STOREFRONT_COPY[k as StorefrontCopyKey];
        const loc = {
          ar: stored?.ar || fallback.ar,
          en: stored?.en || fallback.en,
          [locale]: next,
        };
        if (COMMERCE_KEY_SET.has(k)) {
          setCommerce({ copy: { [k]: loc } });
          return;
        }
        setChrome({ copy: { [k]: loc } });
      }}
    />
  );
}

export function EditableLoc({
  value,
  onChange,
  fallback,
  as,
  className,
  style,
}: {
  value?: Localized;
  onChange: (next: Localized) => void;
  fallback: string;
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
}) {
  const { locale } = useI18n();
  const raw = pick(value, locale)?.trim() || fallback;
  return (
    <EditableText
      as={as}
      className={className}
      style={style}
      value={raw}
      onChange={(next) => onChange({ ar: value?.ar || fallback, en: value?.en || fallback, [locale]: next })}
    />
  );
}
