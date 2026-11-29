import Link from "next/link";
import { OrdersDatabaseNotice } from "@/components/admin/orders-database-notice";
import { FinanceChart } from "@/components/admin/finance-chart";
import { financeSummary, formatEgp, salesByMonth } from "@/lib/finance";
import { getFinanceBooks, ordersRemoteError } from "@/lib/local-db";
import { orderLineItems } from "@/lib/order-view";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AccountingDashboardPage() {
  const { doc, orders } = await getFinanceBooks();
  const remoteError = ordersRemoteError();
  const summary = financeSummary(doc);
  const points = salesByMonth(doc);
  const openOrders = orders.filter((order) => order.status === "pending" || order.status === "quoted");

  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        <article className="rounded-[1.8rem] bg-oxford p-7 text-white shadow-sm sm:min-h-[11rem] sm:p-8">
          <p className="text-xs font-semibold tracking-[0.16em] text-white/50 uppercase">Free cash</p>
          <p className="mt-4 font-heading text-4xl sm:text-5xl">{formatEgp(summary.freeCash)}</p>
          <p className="mt-3 text-sm text-white/60">
            Starting capital {formatEgp(summary.startingCapital)} · after costs, spendings, and assets
          </p>
        </article>
        <article className="rounded-[1.8rem] bg-white p-7 ring-1 ring-oxford/8 sm:min-h-[11rem] sm:p-8">
          <p className="text-xs font-semibold tracking-[0.16em] text-oxford/40 uppercase">Total revenue</p>
          <p className="mt-4 font-heading text-4xl text-oxford sm:text-5xl">{formatEgp(summary.revenue)}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            Profit {formatEgp(summary.profit)} after product cost {formatEgp(summary.cogs)}
          </p>
        </article>
      </div>
      <FinanceChart points={points} />
      <section className="rounded-[1.8rem] bg-white p-6 ring-1 ring-oxford/8 sm:p-7">
        {remoteError ? <OrdersDatabaseNotice error={remoteError} /> : null}
        <div className={`${remoteError ? "mt-4" : ""} flex flex-wrap items-end justify-between gap-3`}>
          <div>
            <h2 className="font-heading text-2xl text-oxford">Open orders</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sales on this sheet are fulfilled orders only. Pending and quoted orders stay here until you confirm them.
            </p>
          </div>
          <Link href="/manage-shop/inquiries" className="font-heading text-sm text-oxford/70 hover:text-oxford">
            Orders inbox
          </Link>
        </div>
        {openOrders.length ? (
          <div className="mt-5 grid gap-3">
            {openOrders.slice(0, 8).map((order) => {
              const lines = orderLineItems(order);
              const title = lines.length > 1 ? `${lines.length} products` : lines[0]?.name || order.product_name;
              return (
                <Link
                  key={order.id}
                  href={`/manage-shop/inquiries/${order.id}`}
                  className="flex items-center justify-between gap-4 rounded-2xl bg-cream/70 px-4 py-3 ring-1 ring-oxford/8 hover:bg-cream"
                >
                  <div className="min-w-0">
                    <p className="font-heading text-sm text-boo-teal">
                      #{String(order.reference_code || "order").replace("#", "")}
                    </p>
                    <p className="truncate text-sm text-oxford">
                      {title} · {order.customer_name}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-heading capitalize ring-1 ring-oxford/10">
                    {order.status}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : remoteError ? null : (
          <p className="mt-5 text-sm text-muted-foreground">No open orders. Fulfilled ones are already in sales.</p>
        )}
      </section>
    </div>
  );
}
