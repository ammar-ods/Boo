"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import type { Product, ProductView } from "@/lib/products";
import { MUG_WRAP_FLAT, productAllowsImage, productViews } from "@/lib/products";
import { useCustomizerStore } from "@/lib/store/customizer-store";
import { CUSTOMER_FILE_ACCEPT, customerFileProblem } from "@/lib/customer-file";
import { useI18n } from "@/lib/i18n";
import { rememberFile } from "@/lib/upload-registry";

type FabricMod = typeof import("fabric");

export type ViewMockup = {
  id: string;
  label: string;
  blob: Blob;
};

export type CanvasHandle = {
  addImageFromFile: (file: File, id: string) => Promise<void>;
  addText: () => void;
  applyTextDraft: () => void;
  applyLaser: (enabled: boolean) => void;
  setPreviewMode: (preview: boolean) => void;
  applyView: (view: ProductView, json?: string) => Promise<void>;
  deleteSelected: () => void;
  removeAsset: (id: string) => void;
  exportMockup: () => Promise<Blob>;
  exportOverlay: () => string | null;
  exportViewMockups: (designs: Record<string, string>) => Promise<ViewMockup[]>;
  exportJson: () => string;
  hasDesign: () => boolean;
};

export function FabricCanvas({
  product,
  view,
  onReady,
  onDesignChange,
}: {
  product: Product;
  view: ProductView;
  onReady: (handle: CanvasHandle) => void;
  onDesignChange?: (overlay: string | null) => void;
}) {
  const { t } = useI18n();
  const hostRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pickImageRef = useRef<() => void>(() => {});
  const addImageRef = useRef<(file: File, id: string) => Promise<void>>(async () => {});
  const canvasRef = useRef<InstanceType<FabricMod["Canvas"]> | null>(null);
  const fabricRef = useRef<FabricMod | null>(null);
  const viewRef = useRef(view);
  const productRef = useRef(product);
  viewRef.current = view;
  productRef.current = product;

  const setBleedWarning = useCustomizerStore((s) => s.setBleedWarning);
  const setSelectedKind = useCustomizerStore((s) => s.setSelectedKind);
  const setTextDraft = useCustomizerStore((s) => s.setTextDraft);
  const addAsset = useCustomizerStore((s) => s.addAsset);
  const laserPreview = useCustomizerStore((s) => s.laserPreview);
  const previewMode = useCustomizerStore((s) => s.previewMode);
  const textDraft = useCustomizerStore((s) => s.textDraft);

  const textDraftRef = useRef(textDraft);
  textDraftRef.current = textDraft;
  const laserRef = useRef(laserPreview);
  laserRef.current = laserPreview;
  const previewRef = useRef(previewMode);
  previewRef.current = previewMode;
  const onDesignChangeRef = useRef(onDesignChange);
  onDesignChangeRef.current = onDesignChange;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;
    let notifyTimer: number | undefined;

    async function boot() {
      const fabric = await import("fabric");
      if (disposed || !hostRef.current) return;
      fabricRef.current = fabric;

      fabric.FabricObject.customProperties = [
        ...(fabric.FabricObject.customProperties ?? []),
        "isDesignLayer",
        "designAssetId",
      ];
      fabric.FabricObject.ownDefaults.cornerColor = "#32B7B2";
      fabric.FabricObject.ownDefaults.cornerStyle = "circle";
      fabric.FabricObject.ownDefaults.transparentCorners = false;
      fabric.FabricObject.ownDefaults.borderColor = "#F96C9F";

      const canvas = new fabric.Canvas(hostRef.current, {
        width: productRef.current.canvasWidth,
        height: productRef.current.canvasHeight,
        preserveObjectStacking: true,
        backgroundColor: "transparent",
        selection: true,
      });
      canvasRef.current = canvas;

      const fit = () => {
        const current = productRef.current;
        const width = Math.max(
          280,
          Math.round(wrapRef.current?.clientWidth || current.canvasWidth),
        );
        const zoom = width / current.canvasWidth;
        canvas.setDimensions({ width, height: width });
        canvas.setZoom(zoom);
        if (canvas.wrapperEl) {
          canvas.wrapperEl.style.position = "absolute";
          canvas.wrapperEl.style.inset = "0";
          canvas.wrapperEl.style.width = "100%";
          canvas.wrapperEl.style.height = "100%";
          canvas.wrapperEl.style.maxWidth = "100%";
          canvas.wrapperEl.style.maxHeight = "100%";
          canvas.wrapperEl.style.overflow = "hidden";
        }
        for (const el of [canvas.lowerCanvasEl, canvas.upperCanvasEl]) {
          if (!el) continue;
          el.style.maxWidth = "100%";
          el.style.maxHeight = "100%";
        }
        applyMugMask();
        canvas.requestRenderAll();
      };
      const applyMugMask = () => {
        const el = canvas.wrapperEl;
        if (!el) return;
        el.style.maskImage = "";
        el.style.webkitMaskImage = "";
      };
      const applyWrapClip = () => {
        canvas.clipPath = undefined;
        applyMugMask();
        canvas.requestRenderAll();
      };

      applyWrapClip();
      fit();
      observer = new ResizeObserver(fit);
      if (wrapRef.current) observer.observe(wrapRef.current);

      const checkBleed = () => {
        const safe = viewRef.current.safe_zone_bounds;
        const designs = canvas.getObjects().filter(isDesign);
        const outside = designs.some((obj) => {
          obj.setCoords();
          const corners = obj.aCoords;
          if (!corners) return false;
          const xs = [corners.tl.x, corners.tr.x, corners.bl.x, corners.br.x];
          const ys = [corners.tl.y, corners.tr.y, corners.bl.y, corners.br.y];
          const left = Math.min(...xs);
          const top = Math.min(...ys);
          const right = Math.max(...xs);
          const bottom = Math.max(...ys);
          return (
            left < safe.left - 1 ||
            top < safe.top - 1 ||
            right > safe.left + safe.width + 1 ||
            bottom > safe.top + safe.height + 1
          );
        });
        setBleedWarning(outside);
      };

      const syncSelection = () => {
        const obj = canvas.getActiveObject();
        if (!obj || !isDesign(obj)) {
          setSelectedKind("none");
          return;
        }
        if (obj.type === "i-text" || obj.type === "textbox" || obj.type === "text") {
          setSelectedKind("text");
          setTextDraft({
            content: "text" in obj ? String((obj as { text?: string }).text ?? "") : "",
            fontFamily: String((obj as { fontFamily?: string }).fontFamily ?? "Nunito"),
            fill: String(obj.fill ?? "#333333"),
          });
        } else {
          setSelectedKind("image");
        }
      };

      const notifyDesign = () => {
        window.clearTimeout(notifyTimer);
        notifyTimer = window.setTimeout(() => {
          onDesignChangeRef.current?.(exportOverlay());
        }, 160);
      };

      canvas.on("object:modified", () => {
        checkBleed();
        notifyDesign();
      });
      canvas.on("object:added", notifyDesign);
      canvas.on("object:removed", notifyDesign);
      canvas.on("text:changed", notifyDesign);
      canvas.on("object:moving", checkBleed);
      canvas.on("object:scaling", checkBleed);
      canvas.on("object:rotating", checkBleed);
      canvas.on("selection:created", syncSelection);
      canvas.on("selection:updated", syncSelection);
      canvas.on("selection:cleared", () => setSelectedKind("none"));
      canvas.on("mouse:down", (opt) => {
        if (opt.target || previewRef.current || !productAllowsImage(productRef.current)) return;
        const pointer = (opt as { scenePoint?: { x: number; y: number } }).scenePoint;
        if (!pointer) {
          pickImageRef.current();
          return;
        }
        const safe = viewRef.current.safe_zone_bounds;
        const inside =
          pointer.x >= safe.left &&
          pointer.x <= safe.left + safe.width &&
          pointer.y >= safe.top &&
          pointer.y <= safe.top + safe.height;
        if (inside) pickImageRef.current();
      });

      const applyLaser = (enabled: boolean) => {
        canvas.getObjects().forEach((obj) => {
          if (isDesign(obj) && obj instanceof fabric.FabricImage) {
            obj.filters = enabled
              ? [
                  new fabric.filters.Grayscale(),
                  new fabric.filters.Contrast({ contrast: 0.42 }),
                ]
              : [];
            obj.applyFilters();
          }
        });
        canvas.requestRenderAll();
      };

      const addImageFromFile = async (file: File, id?: string) => {
        const dataUrl = await fileToImageDataUrl(file);
        const image = await fabric.FabricImage.fromURL(dataUrl);
        const safe = viewRef.current.safe_zone_bounds;
        const maxW = safe.width * 0.72;
        if ((image.width ?? 1) * (image.scaleX ?? 1) > maxW) {
          image.scaleToWidth(maxW);
        }
        image.set({
          left: safe.left + safe.width / 2,
          top: safe.top + safe.height / 2,
          originX: "center",
          originY: "center",
          selectable: true,
          evented: true,
        });
        (image as { isDesignLayer?: boolean; designAssetId?: string }).isDesignLayer = true;
        if (id) (image as { designAssetId?: string }).designAssetId = id;
        canvas.add(image);
        canvas.setActiveObject(image);
        applyLaser(laserRef.current);
        checkBleed();
      };
      addImageRef.current = addImageFromFile;

      const addText = (startEditing = true) => {
        const draft = textDraftRef.current;
        const safe = viewRef.current.safe_zone_bounds;
        const text = new fabric.IText(draft.content || "BOO", {
          left: safe.left + safe.width / 2,
          top: safe.top + safe.height / 2,
          originX: "center",
          originY: "center",
          fontFamily: draft.fontFamily,
          fill: draft.fill,
          fontSize: 42,
          selectable: true,
          evented: true,
        });
        (text as { isDesignLayer?: boolean }).isDesignLayer = true;
        canvas.add(text);
        canvas.setActiveObject(text);
        if (startEditing) text.enterEditing();
        canvas.requestRenderAll();
        checkBleed();
      };

      const applyTextDraft = () => {
        const draft = textDraftRef.current;
        const isText = (obj: { type?: string } | null | undefined) =>
          obj?.type === "i-text" || obj?.type === "text";
        let obj = canvas.getActiveObject();
        if (!isText(obj)) {
          obj = canvas.getObjects().find((item) => isText(item) && isDesign(item));
        }
        if (!obj) {
          if (!draft.content.trim()) return;
          addText(false);
          return;
        }
        obj.set({
          text: draft.content,
          fontFamily: draft.fontFamily,
          fill: draft.fill,
        });
        canvas.requestRenderAll();
        checkBleed();
      };

      const setObjectPreview = (preview: boolean) => {
        canvas.discardActiveObject();
        canvas.selection = !preview;
        canvas.getObjects().forEach((obj) => {
          if (!isDesign(obj)) return;
          obj.set({
            hasControls: !preview,
            hasBorders: !preview,
            selectable: !preview,
            evented: !preview,
          });
          (obj as { isDesignLayer?: boolean }).isDesignLayer = true;
        });
        canvas.requestRenderAll();
      };

      const captureNative = () => {
        canvas.discardActiveObject();
        canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
        canvas.setDimensions({
          width: productRef.current.canvasWidth,
          height: productRef.current.canvasHeight,
        });
        const el = canvas.toCanvasElement(1);
        fit();
        return el;
      };

      const overlayDataUrl = () => captureNative().toDataURL("image/png");

      const exportOverlay = () => {
        if (!canvas.getObjects().some(isDesign)) return null;
        const el = captureNative();
        if (!viewRef.current.wrap) return el.toDataURL("image/png");
        const safe = viewRef.current.safe_zone_bounds;
        const crop = document.createElement("canvas");
        crop.width = Math.max(1, Math.round(safe.width));
        crop.height = Math.max(1, Math.round(safe.height));
        const ctx = crop.getContext("2d");
        if (!ctx) return el.toDataURL("image/png");
        ctx.drawImage(el, -safe.left, -safe.top);
        return crop.toDataURL("image/png");
      };

      const compositeMockup = async (mockupSrc: string, overlaySrc: string) => {
        const dest = document.createElement("canvas");
        dest.width = productRef.current.canvasWidth;
        dest.height = productRef.current.canvasHeight;
        const ctx = dest.getContext("2d");
        if (!ctx) throw new Error("Could not export mockup");
        ctx.fillStyle = "#f6f3ee";
        ctx.fillRect(0, 0, dest.width, dest.height);
        const productImage = await loadHtmlImage(mockupSrc);
        ctx.drawImage(productImage, 0, 0, dest.width, dest.height);
        const overlayImage = await loadHtmlImage(overlaySrc);
        ctx.drawImage(overlayImage, 0, 0, dest.width, dest.height);
        return await new Promise<Blob>((resolve, reject) => {
          dest.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error("blob failed"))),
            "image/jpeg",
            0.55,
          );
        });
      };

      const exportMockup = async () => {
        const overlay = overlayDataUrl();
        if (viewRef.current.wrap) {
          return compositeMockup(MUG_WRAP_FLAT.mockup, overlay);
        }
        return compositeMockup(viewRef.current.mockup, overlay);
      };

      const loadJson = async (json?: string) => {
        canvas.clear();
        if (json) {
          try {
            await canvas.loadFromJSON(JSON.parse(json));
            canvas.getObjects().forEach((obj) => {
              (obj as { isDesignLayer?: boolean }).isDesignLayer = true;
            });
          } catch {
            /* empty or invalid layer */
          }
        }
        applyLaser(laserRef.current);
        setObjectPreview(previewRef.current);
        checkBleed();
        canvas.requestRenderAll();
      };

      onReadyRef.current({
        addImageFromFile,
        addText,
        applyTextDraft,
        applyLaser,
        setPreviewMode: (preview) => {
          try {
            setObjectPreview(preview);
          } catch {
            /* canvas may be mid-render */
          }
        },
        applyView: async (nextView, json) => {
          viewRef.current = nextView;
          applyWrapClip();
          await loadJson(json);
        },
        deleteSelected: () => {
          const obj = canvas.getActiveObject();
          if (obj && isDesign(obj)) {
            canvas.remove(obj);
            checkBleed();
            notifyDesign();
          }
        },
        removeAsset: (id) => {
          canvas.getObjects().forEach((obj) => {
            if ((obj as { designAssetId?: string }).designAssetId === id) {
              canvas.remove(obj);
            }
          });
          checkBleed();
          notifyDesign();
        },
        exportMockup,
        exportOverlay,
        exportViewMockups: async (designs) => {
          const currentJson = JSON.stringify(canvas.toJSON());
          const currentView = viewRef.current;
          const results: ViewMockup[] = [];
          for (const item of productViews(productRef.current)) {
            viewRef.current = item;
            await loadJson(item.id === currentView.id ? currentJson : designs[item.id]);
            results.push({
              id: item.id,
              label: item.label,
              blob: await exportMockup(),
            });
          }
          viewRef.current = currentView;
          await loadJson(currentJson);
          return results;
        },
        exportJson: () =>
          JSON.stringify({
            objects: canvas.getObjects().map((obj) => ({
              type: obj.type,
              left: obj.left,
              top: obj.top,
            })),
          }),
        hasDesign: () => canvas.getObjects().some(isDesign),
      });

      canvas.requestRenderAll();
    }

    void boot();

    return () => {
      disposed = true;
      window.clearTimeout(notifyTimer);
      observer?.disconnect();
      canvasRef.current?.dispose();
      canvasRef.current = null;
    };
  }, [setBleedWarning, setSelectedKind, setTextDraft]);

  useEffect(() => {
    pickImageRef.current = () => fileRef.current?.click();
  });

  useEffect(() => {
    canvasRef.current
      ?.getObjects()
      .forEach((obj) => {
        const fabric = fabricRef.current;
        if (!fabric || !isDesign(obj) || !(obj instanceof fabric.FabricImage)) {
          return;
        }
        obj.filters = laserPreview
          ? [
              new fabric.filters.Grayscale(),
              new fabric.filters.Contrast({ contrast: 0.42 }),
            ]
          : [];
        obj.applyFilters();
      });
    canvasRef.current?.requestRenderAll();
  }, [laserPreview]);

  return (
    <div
      ref={wrapRef}
      className="relative isolate mx-auto aspect-square w-full max-w-[min(100%,20rem)] overflow-hidden rounded-[1.4rem] bg-[#f6f3ee] ring-1 ring-foreground/10 sm:max-w-none sm:rounded-[1.6rem]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={view.mockup}
        alt=""
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-contain"
      />
      <input
        ref={fileRef}
        type="file"
        accept={CUSTOMER_FILE_ACCEPT}
        className="sr-only"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          if (customerFileProblem(file)) {
            toast.error(t(customerFileProblem(file) === "large" ? "fileTooBig" : "fileType"));
            return;
          }
          const id = crypto.randomUUID();
          rememberFile(id, file);
          addAsset({
            id,
            name: file.name,
            type: file.type,
            previewUrl: URL.createObjectURL(file),
          });
          try {
            await addImageRef.current(file, id);
          } catch {
            /* canvas unready */
          }
        }}
      />
      <div className="absolute inset-0 z-10 overflow-hidden">
        <canvas ref={hostRef} className="max-h-full max-w-full" />
      </div>
      <div
        className={
          !previewMode && product.showSafeZone !== false
            ? "pointer-events-none absolute z-30 rounded-md border-2 border-dashed border-[#32B7B2]/80"
            : "hidden"
        }
        style={{
          left: `${(view.safe_zone_bounds.left / product.canvasWidth) * 100}%`,
          top: `${(view.safe_zone_bounds.top / product.canvasHeight) * 100}%`,
          width: `${(view.safe_zone_bounds.width / product.canvasWidth) * 100}%`,
          height: `${(view.safe_zone_bounds.height / product.canvasHeight) * 100}%`,
        }}
      />
    </div>
  );
}

function isDesign(obj: { selectable?: boolean; evented?: boolean; isDesignLayer?: boolean }) {
  return obj.isDesignLayer === true;
}

function loadHtmlImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    if (/^https?:/i.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

async function fileToImageDataUrl(file: File) {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not rasterize PDF");
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    return canvas.toDataURL("image/png");
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
