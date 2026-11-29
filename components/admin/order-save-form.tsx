"use client";

import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { updateInquiryStatus } from "@/actions/admin";
import { hideRouteLoading, startRouteLoading } from "@/components/layout/route-loading";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-9 w-full rounded-full bg-boo-orange font-heading text-white"
    >
      {pending ? "Saving…" : "Save order"}
    </button>
  );
}

function ConfirmingScreen() {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <div
      className="fixed inset-0 z-[300] grid place-items-center bg-[color:var(--background)]/88 backdrop-blur-[2px]"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative size-24 sm:size-28">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/boo-mark.png" alt="" className="h-full w-full object-contain opacity-20" />
          <div className="boo-load-fill absolute inset-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/boo-mark.png" alt="" className="h-full w-full object-contain" />
          </div>
        </div>
        <p className="font-heading text-lg text-oxford">Confirming order…</p>
      </div>
    </div>
  );
}

export function OrderSaveForm({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  return (
    <form
      className="space-y-4 rounded-[1.4rem] bg-white p-5 ring-1 ring-foreground/10"
      action={async (formData) => {
        startRouteLoading();
        try {
          await updateInquiryStatus(formData);
          router.push("/manage-shop/inquiries?saved=1");
        } catch (error) {
          hideRouteLoading();
          toast.error(error instanceof Error ? error.message : "Could not save order");
        }
      }}
    >
      {children}
      <SubmitButton />
      <ConfirmingScreen />
    </form>
  );
}
