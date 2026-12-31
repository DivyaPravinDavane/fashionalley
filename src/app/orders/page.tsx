import Link from "next/link";
import { RowDataPacket } from "mysql2";
import { Package, Lock, ArrowRight, Receipt } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import {
  getPool,
  resolveImageUrl,
  decodeHtmlEntities,
  getThemeImageSizes,
} from "@/lib/db";
import { LogoutButton } from "@/components/LogoutButton";
import { OcImage } from "@/components/OcImage";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = getSessionUser();

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="p-8 rounded-3xl bg-white/90 border border-blush/60 shadow-card space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-blush-soft flex items-center justify-center text-espresso">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-3xl text-espresso">My Orders</h1>
          <p className="text-sm text-cocoa/75">
            Sign in to view your Fashion Alley order history, payment status, and tracking details.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              href="/login"
              className="px-6 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="px-6 py-3 rounded-full bg-blush-soft text-espresso text-xs font-semibold uppercase tracking-wider"
            >
              Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pool = getPool();
  const sizes = await getThemeImageSizes();
  const [orders] = await pool.query<RowDataPacket[]>(
    `
    SELECT o.order_id, o.total, o.date_added, o.payment_method, o.razorpay_payment_id,
           o.payment_company, o.payment_custom_field, o.shipping_address_1,
           o.shipping_city, o.shipping_postcode, o.shipping_zone, os.name as status_name
    FROM oc_order o
    LEFT JOIN oc_order_status os ON o.order_status_id = os.order_status_id AND os.language_id = 1
    WHERE o.customer_id = ?
      AND o.order_status_id > 0
      AND o.payment_code != 'checkout_visit'
    ORDER BY o.order_id DESC
    LIMIT 30
    `,
    [user.customerId]
  );

  const orderIds = orders.map((o) => Number(o.order_id));
  const productsByOrder = new Map<number, RowDataPacket[]>();
  if (orderIds.length > 0) {
    const placeholders = orderIds.map(() => "?").join(",");
    const [opRows] = await pool.query<RowDataPacket[]>(
      `SELECT op.order_id, op.product_id, op.name, op.model, op.quantity, op.price, op.total,
              p.image as product_image
       FROM oc_order_product op
       LEFT JOIN oc_product p ON op.product_id = p.product_id
       WHERE op.order_id IN (${placeholders})`,
      orderIds
    );
    for (const r of opRows) {
      const oid = Number(r.order_id);
      if (!productsByOrder.has(oid)) productsByOrder.set(oid, []);
      productsByOrder.get(oid)!.push(r);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-blush/60 mb-8">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
            ACCOUNT · {user.firstname} {user.lastname}
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl text-espresso">
            My Orders
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/account"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-blush text-espresso text-xs font-semibold hover:bg-blush-soft transition-colors"
          >
            <span>Profile &amp; Address</span>
          </Link>
          <Link
            href="/transactions"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blush-soft hover:bg-blush text-espresso text-xs font-semibold transition-colors"
          >
            <Receipt className="w-4 h-4" />
            <span>My Transactions</span>
          </Link>
          <LogoutButton variant="solid" />
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white/85 border border-blush/50 text-center">
          <Package className="w-10 h-10 text-espresso/60 mx-auto mb-3" />
          <p className="font-serif text-2xl text-espresso mb-2">No orders placed yet</p>
          <p className="text-sm text-cocoa/70 mb-6">
            When you complete checkout, your orders will appear here immediately.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold"
          >
            <span>Start Shopping</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((ord) => {
            const oid = Number(ord.order_id);
            const items = productsByOrder.get(oid) || [];
            let gstNo = "";
            try {
              const parsed = JSON.parse(String(ord.payment_custom_field || "{}"));
              if (parsed && typeof parsed["2"] === "string") gstNo = parsed["2"].trim();
            } catch {
              // ignore non-JSON
            }
            const company = String(ord.payment_company || "").trim();
            return (
              <div
                key={oid}
                className="p-5 sm:p-6 rounded-3xl bg-white/90 border border-blush/55 shadow-card space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-blush/40 pb-4">
                  <div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-serif text-xl text-espresso">
                        Order #{oid}
                      </span>
                      <span className="px-3 py-0.5 rounded-full bg-blush-soft text-espresso text-xs font-semibold">
                        {ord.status_name || "Processing"}
                      </span>
                    </div>
                    <p className="text-xs text-cocoa/65 mt-1">
                      {new Date(ord.date_added).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      · {ord.payment_method}
                      {ord.shipping_city ? ` · ${ord.shipping_city}` : ""}
                      {ord.shipping_zone ? `, ${ord.shipping_zone}` : ""}
                      {ord.shipping_postcode ? ` - ${ord.shipping_postcode}` : ""}
                    </p>
                    {(company || gstNo) && (
                      <p className="text-[11px] text-cocoa/70 mt-1">
                        {company ? `Company: ${company}` : ""}
                        {company && gstNo ? " · " : ""}
                        {gstNo ? `GST: ${gstNo}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="sm:text-right">
                    <span className="text-lg font-bold text-espresso">
                      ₹{Math.round(Number(ord.total)).toLocaleString("en-IN")}
                    </span>
                    {ord.razorpay_payment_id && (
                      <p className="text-[11px] text-cocoa/55">
                        Ref: {ord.razorpay_payment_id}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {items.map((it, i) => {
                    const imgSrc = resolveImageUrl(it.product_image, undefined, sizes.cart);
                    const itemName = decodeHtmlEntities(String(it.name || ""));
                    return (
                      <Link
                        key={`${oid}-${i}`}
                        href={`/product/${it.product_id}`}
                        className="flex items-center gap-3 p-3 rounded-xl bg-ivory border border-blush/45 hover:border-blush text-xs transition-colors"
                      >
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden bg-blush-soft shrink-0">
                          <OcImage
                            src={imgSrc}
                            alt={itemName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-espresso line-clamp-2 leading-snug">
                            {itemName}
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-cocoa/65">
                            <span>
                              Qty: {it.quantity} × ₹{Math.round(Number(it.price || 0)).toLocaleString("en-IN")}
                              {it.model ? ` · ${it.model}` : ""}
                            </span>
                            <span className="font-bold text-espresso text-xs shrink-0">
                              ₹{Math.round(Number(it.total)).toLocaleString("en-IN")}
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
