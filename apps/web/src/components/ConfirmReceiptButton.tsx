"use client";

import { useTransition } from "react";
import { confirmReceiptAction } from "@/app/payment-actions";

export function ConfirmReceiptButton({ orderId }: { orderId: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const data = new FormData();
          data.set("orderId", orderId);
          await confirmReceiptAction(data);
        })
      }
      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
    >
      {pending ? "…" : "Confirm receipt"}
    </button>
  );
}
