import { RowDataPacket, ResultSetHeader } from "mysql2";
import { getPool } from "./db";
import { getShippingConfig, validateCouponCode } from "./catalog";

export interface CheckoutItemInput {
  productId: number;
  quantity: number;
}

export interface CheckoutCustomerInput {
  customerId?: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  address1: string;
  address2?: string;
  city: string;
  postcode: string;
  zoneId: number;
  zoneName: string;
  company?: string;
  gstNumber?: string;
  comment?: string;
  couponCode?: string;
}

export async function calculateOrderTotals(
  items: CheckoutItemInput[],
  couponCode?: string
) {
  const pool = getPool();
  if (!items || items.length === 0) {
    throw new Error("Your cart is empty.");
  }

  const merged = new Map<number, number>();
  for (const i of items) {
    const pid = Number(i.productId);
    const q = Math.max(1, Math.floor(Number(i.quantity || 1)));
    if (Number.isFinite(pid) && pid > 0) {
      merged.set(pid, (merged.get(pid) || 0) + q);
    }
  }
  const ids = Array.from(merged.keys());
  if (ids.length === 0) throw new Error("Invalid cart items.");

  const placeholders = ids.map(() => "?").join(",");
  const [rows] = await pool.query<RowDataPacket[]>(
    `
    SELECT
      p.product_id, p.model, p.price, p.quantity, p.subtract, pd.name,
      (
        SELECT ps.price FROM oc_product_special ps
        WHERE ps.product_id = p.product_id
          AND (ps.date_start = '0000-00-00' OR ps.date_start <= NOW())
          AND (ps.date_end = '0000-00-00' OR ps.date_end >= NOW())
        ORDER BY ps.priority ASC, ps.price ASC LIMIT 1
      ) AS special_price
    FROM oc_product p
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE p.product_id IN (${placeholders}) AND p.status = 1
    `,
    ids
  );

  const prodMap = new Map<
    number,
    { name: string; model: string; unitPrice: number; stockQty: number; subtract: boolean }
  >();
  for (const r of rows) {
    const base = Math.round(Number(r.price || 0));
    const spec =
      r.special_price !== null && r.special_price !== undefined
        ? Math.round(Number(r.special_price))
        : null;
    const unitPrice = spec !== null && spec > 0 && spec < base ? spec : base;
    prodMap.set(Number(r.product_id), {
      name: String(r.name || "Product"),
      model: String(r.model || ""),
      unitPrice,
      stockQty: Math.max(0, Number(r.quantity || 0)),
      subtract: Number(r.subtract ?? 1) === 1,
    });
  }

  const lineItems = ids
    .map((pid) => {
      const p = prodMap.get(pid);
      if (!p) return null;
      const qty = merged.get(pid) || 1;
      if (p.subtract && p.stockQty <= 0) {
        throw new Error(`"${p.name}" is currently out of stock.`);
      }
      if (p.subtract && qty > p.stockQty) {
        throw new Error(`Only ${p.stockQty} left in stock for "${p.name}".`);
      }
      return {
        productId: pid,
        name: p.name,
        model: p.model,
        quantity: qty,
        unitPrice: p.unitPrice,
        lineTotal: p.unitPrice * qty,
      };
    })
    .filter(Boolean) as {
      productId: number;
      name: string;
      model: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }[];

  if (lineItems.length === 0) throw new Error("No valid active products found.");

  const subtotal = lineItems.reduce((acc, l) => acc + l.lineTotal, 0);

  let discount = 0;
  let appliedCoupon: { couponId: number; code: string; freeShipping: boolean } | null = null;
  if (couponCode && couponCode.trim()) {
    const cRes = await validateCouponCode(couponCode, subtotal);
    if (cRes.valid) {
      discount = cRes.discountAmount || 0;
      appliedCoupon = {
        couponId: cRes.couponId!,
        code: cRes.code!,
        freeShipping: Boolean(cRes.freeShipping),
      };
    }
  }

  const shipCfg = await getShippingConfig();
  let shippingCost = shipCfg.flatEnabled ? shipCfg.flatCost : 0;
  if (
    (shipCfg.freeEnabled && subtotal >= shipCfg.freeTotal) ||
    appliedCoupon?.freeShipping
  ) {
    shippingCost = 0;
  }

  const total = Math.max(1, subtotal - discount + shippingCost);

  return {
    lineItems,
    subtotal,
    discount,
    shippingCost,
    total,
    appliedCoupon,
  };
}

export async function createOpenCartOrder(params: {
  customer: CheckoutCustomerInput;
  items: CheckoutItemInput[];
  paymentMethod: string;
  paymentCode: string;
  orderStatusId: number;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
}) {
  const pool = getPool();
  const totals = await calculateOrderTotals(params.items, params.customer.couponCode);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const c = params.customer;
    const companyName = String(c.company || "").trim().slice(0, 60);
    const gstNumber = String(c.gstNumber || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 20);
    const addressCustomField = JSON.stringify({ "2": gstNumber });

    const [orderRes] = await conn.query<ResultSetHeader>(
      `
      INSERT INTO oc_order (
        invoice_no, invoice_prefix, store_id, store_name, store_url,
        customer_id, customer_group_id, firstname, lastname, email, telephone, fax, custom_field,
        payment_firstname, payment_lastname, payment_company, payment_address_1, payment_address_2,
        payment_city, payment_postcode, payment_country, payment_country_id, payment_zone, payment_zone_id,
        payment_address_format, payment_custom_field, payment_method, payment_code,
        shipping_firstname, shipping_lastname, shipping_company, shipping_address_1, shipping_address_2,
        shipping_city, shipping_postcode, shipping_country, shipping_country_id, shipping_zone, shipping_zone_id,
        shipping_address_format, shipping_custom_field, shipping_method, shipping_code,
        comment, awbno, courier_id, total, order_status_id,
        razorpay_order_id, razorpay_payment_id, affiliate_id, commission, marketing_id, tracking,
        language_id, currency_id, currency_code, currency_value,
        ip, forwarded_ip, user_agent, accept_language, date_added, date_modified, payment_id
      ) VALUES (
        0, 'FA-2026-', 0, 'Fashion Alley', 'https://fashionalley.co.in/',
        ?, 1, ?, ?, ?, ?, '', '[]',
        ?, ?, ?, ?, ?,
        ?, ?, 'India', 99, ?, ?,
        '', ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, 'India', 99, ?, ?,
        '', ?, ?, ?,
        ?, '', 0, ?, ?,
        ?, ?, 0, 0, 0, '',
        1, 1, 'INR', 1.00000000,
        '127.0.0.1', '', 'NextJS Storefront', 'en-IN', NOW(), NOW(), ?
      )
      `,
      [
        c.customerId || 0,
        c.firstname.slice(0, 32),
        c.lastname.slice(0, 32),
        c.email.slice(0, 96),
        c.telephone.slice(0, 32),

        c.firstname.slice(0, 32),
        c.lastname.slice(0, 32),
        companyName,
        c.address1.slice(0, 128),
        (c.address2 || "").slice(0, 128),
        c.city.slice(0, 128),
        c.postcode.slice(0, 10),
        c.zoneName.slice(0, 128),
        c.zoneId || 0,
        addressCustomField,
        params.paymentMethod,
        params.paymentCode,

        c.firstname.slice(0, 32),
        c.lastname.slice(0, 32),
        companyName,
        c.address1.slice(0, 128),
        (c.address2 || "").slice(0, 128),
        c.city.slice(0, 128),
        c.postcode.slice(0, 10),
        c.zoneName.slice(0, 128),
        c.zoneId || 0,
        addressCustomField,
        totals.shippingCost === 0 ? "Free Shipping" : "Flat Shipping Rate",
        totals.shippingCost === 0 ? "free.free" : "flat.flat",

        c.comment || "",
        totals.total,
        params.orderStatusId,
        params.razorpayOrderId || "",
        params.razorpayPaymentId || "",
        params.razorpayPaymentId || "",
      ]
    );

    const orderId = orderRes.insertId;

    // Verify & atomically decrement real-time stock, then insert order products
    for (const item of totals.lineItems) {
      const [[lockedProd]] = await conn.query<RowDataPacket[]>(
        `SELECT quantity, subtract, status FROM oc_product WHERE product_id = ? FOR UPDATE`,
        [item.productId]
      );
      if (!lockedProd || Number(lockedProd.status) !== 1) {
        throw new Error(`"${item.name}" is no longer available.`);
      }
      if (Number(lockedProd.subtract ?? 1) === 1) {
        const available = Math.max(0, Number(lockedProd.quantity || 0));
        if (available < item.quantity) {
          throw new Error(
            available <= 0
              ? `"${item.name}" is out of stock.`
              : `Only ${available} left in stock for "${item.name}".`
          );
        }
        await conn.query(
          `
          UPDATE oc_product
          SET quantity = GREATEST(0, quantity - ?),
              stock_status_id = CASE WHEN quantity - ? <= 0 THEN 5 ELSE stock_status_id END,
              date_modified = NOW()
          WHERE product_id = ?
          `,
          [item.quantity, item.quantity, item.productId]
        );
      }

      await conn.query(
        `
        INSERT INTO oc_order_product (
          order_id, product_id, name, model, quantity, price, total, tax, reward, options, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, '', '1')
        `,
        [
          orderId,
          item.productId,
          item.name.slice(0, 255),
          item.model.slice(0, 64),
          item.quantity,
          item.unitPrice,
          item.lineTotal,
        ]
      );
    }

    // Insert order totals
    await conn.query(
      `INSERT INTO oc_order_total (order_id, code, title, value, sort_order) VALUES (?, 'sub_total', 'Sub-Total', ?, 1)`,
      [orderId, totals.subtotal]
    );
    if (totals.discount > 0 && totals.appliedCoupon) {
      await conn.query(
        `INSERT INTO oc_order_total (order_id, code, title, value, sort_order) VALUES (?, 'coupon', ?, ?, 2)`,
        [orderId, `Coupon (${totals.appliedCoupon.code})`, -totals.discount]
      );
    }
    await conn.query(
      `INSERT INTO oc_order_total (order_id, code, title, value, sort_order) VALUES (?, 'shipping', ?, ?, 3)`,
      [
        orderId,
        totals.shippingCost === 0 ? "Free Shipping" : "Flat Shipping Rate",
        totals.shippingCost,
      ]
    );
    await conn.query(
      `INSERT INTO oc_order_total (order_id, code, title, value, sort_order) VALUES (?, 'total', 'Total', ?, 9)`,
      [orderId, totals.total]
    );

    // Order history
    await conn.query(
      `INSERT INTO oc_order_history (order_id, order_status_id, notify, comment, date_added) VALUES (?, ?, 1, ?, NOW())`,
      [
        orderId,
        params.orderStatusId,
        params.razorpayPaymentId
          ? `Razorpay Payment ID: ${params.razorpayPaymentId}`
          : "Order placed via Fashion Alley Checkout",
      ]
    );

    // Customer transaction record if logged in & online paid
    if ((c.customerId || 0) > 0 && params.razorpayPaymentId) {
      await conn.query(
        `INSERT INTO oc_customer_transaction (customer_id, order_id, description, amount, date_added) VALUES (?, ?, ?, ?, NOW())`,
        [
          c.customerId,
          orderId,
          `Online Payment (${params.razorpayPaymentId}) for Order #${orderId}`,
          totals.total,
        ]
      );
    }

    // Clear customer's oc_cart rows on completed order
    if ((c.customerId || 0) > 0) {
      await conn.query(`DELETE FROM oc_cart WHERE customer_id = ?`, [c.customerId]);
    }

    await conn.commit();
    return { orderId, ...totals };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
