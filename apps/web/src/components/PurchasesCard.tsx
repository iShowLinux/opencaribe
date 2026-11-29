import { Badge, Card } from "@opencaribe/ui";
import { getLocale } from "next-intl/server";
import type { Locale } from "@opencaribe/configuration";
import { formatMoney } from "@opencaribe/configuration";
import { getCurrentUser } from "@/lib/session";
import { getListingById } from "@/lib/listings-store";
import { listOrdersByBuyer } from "@/lib/store";
import { getT } from "@/lib/t";
import { ConfirmReceiptButton } from "@/components/ConfirmReceiptButton";

/** Escrow purchases for the signed-in member's wallet. */
export async function PurchasesCard() {
  const t = await getT();
  const locale = (await getLocale()) as Locale;
  const user = await getCurrentUser();
  if (!user?.walletAddress) return null;

  const orders = await listOrdersByBuyer(user.walletAddress);
  if (orders.length === 0) return null;

  const rows = await Promise.all(
    orders.map(async (order) => ({ order, title: (await getListingById(order.listingId))?.title ?? "(removed)" })),
  );

  return (
    <Card className="mt-6 p-6">
      <h2 className="text-lg font-semibold text-navy-900 dark:text-navy-50">{t("dashboard.myPurchases")}</h2>
      <div className="mt-4 grid gap-3">
        {rows.map(({ order, title }) => (
          <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <p className="font-medium text-navy-900 dark:text-navy-50">{title}</p>
              <p className="mt-1 text-sm text-teal-700 dark:text-teal-300">
                {formatMoney(order.amountMinor, order.currency as never, locale)} · {new Date(order.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={order.status === "completed" ? "success" : "warning"}>{order.status}</Badge>
              {order.status === "escrow" && <ConfirmReceiptButton orderId={order.id} />}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
