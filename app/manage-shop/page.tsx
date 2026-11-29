import Link from "next/link";
import { ClipboardList, Globe, Sheet } from "lucide-react";
import { OrdersDatabaseNotice } from "@/components/admin/orders-database-notice";
import { listOrders, ordersRemoteError } from "@/lib/local-db";
import { orderLineItems } from "@/lib/order-view";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const CARDS = [
  {
    href: "/manage-shop/inquiries",
    title: "Orders",
    body: "Every checkout from the shop lands here. Open an order for customer details, mockups, and status.",
    icon: ClipboardList,
  },
  {
    href: "/manage-shop/website",
    title: "Website Settings",
    body: "Pages, products, categories, promo, forms, and shop settings — everything that shapes the storefront.",
    icon: Globe,
  },
  {
    href: "/manage-shop/accounting",
    title: "Accounting sheet",
    body: "Free cash, revenue, sales, spendings, and assets.",
    icon: Sheet,
  },
];

export default async function AdminHomePage() {
  const orders = await listOrders();
  const remoteError = ordersRemoteError();
  const recent = orders.slice(0, 6);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <p className="font-script text-2xl text-boo-teal">studio</p>
      <h1 className="mt-1 font-heading text-4xl text-oxford sm:text-5xl">Desk</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
        Pick a desk. Orders, the website, or accounting.
      </p>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group flex min-h-[18rem] flex-col rounded-[1.8rem] bg-white p-7 shadow-sm ring-1 ring-oxford/8 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl"
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-cream text-oxford ring-1 ring-oxford/8">
                <Icon className="size-6" />
              </span>
              <h2 className="mt-8 font-heading text-3xl text-oxford">{card.title}</h2>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{card.body}</p>
              <span className="mt-6 text-sm font-semibold text-oxford/50 transition group-hover:text-oxford">
                Open →
              </span>
            </Link>
          );
        })}
      </div>

      <section className="mt-12">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-2xl text-oxford">Recent orders</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {remoteError
                ? "Waiting on the database."
                : `${orders.length} ${orders.length === 1 ? "order" : "orders"} in the database. Every status is listed here.`}
            </p>
          </div>
          <Link href="/manage-shop/inquiries" className="font-heading text-sm text-oxford/70 hover:text-oxford">
            All orders
          </Link>
        </div>
        {remoteError ? (
          <div className="mb-4">
            <OrdersDatabaseNotice error={remoteError} />
          </div>
        ) : null}
        {remoteError ? null : recent.length ? (
          <div className="grid gap-3">
            {recent.map((order) => {
              const lines = orderLineItems(order);
              const title = lines.length > 1 ? `${lines.length} products` : lines[0]?.name || order.product_name;
              return (
                <Link
                  key={order.id}
                  href={`/manage-shop/inquiries/${order.id}`}
                  className="flex items-center justify-between gap-4 rounded-[1.4rem] bg-white px-5 py-4 ring-1 ring-oxford/8 transition hover:bg-cream/70"
                >
                  <div className="min-w-0">
                    <p className="font-heading text-sm text-boo-teal">
                      #{String(order.reference_code || "order").replace("#", "")}
                    </p>
                    <p className="truncate font-heading text-lg text-oxford">{title}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {order.customer_name} · {order.customer_phone}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs font-heading capitalize">
                    {order.status}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[1.4rem] bg-white px-6 py-10 text-center text-sm text-muted-foreground ring-1 ring-oxford/8">
            No orders in the database yet. A checkout from the shop shows up here and under Orders.
          </div>
        )}
      </section>
    </div>
  );
}
