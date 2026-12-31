import { RowDataPacket, ResultSetHeader } from "mysql2";
import { getPool } from "./db";
import { getShippingConfig, validateCouponCode, SITE_URL } from "./catalog";
import {
  OC_STATUS,
  syncCheckoutSessionByOrder,
  upsertCheckoutSession,
} from "./checkoutSession";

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
  couponCode?: string,
  options?: { enforceMinOrder?: boolean; enforceStock?: boolean }
) {
  const enforceMinOrder = options?.enforceMinOrder ?? true;
  const enforceStock = options?.enforceStock ?? true;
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
      if (enforceStock && p.subtract && p.stockQty <= 0) {
        throw new Error(`"${p.name}" is currently out of stock.`);
      }
      if (enforceStock && p.subtract && qty > p.stockQty) {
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
  const minOrderTotal = shipCfg.minOrderTotal || 3000;
  if (enforceMinOrder && subtotal < minOrderTotal) {
    const remaining = minOrderTotal - subtotal;
    throw new Error(
      `Minimum order amount is ₹${minOrderTotal.toLocaleString("en-IN")}. Please add ₹${remaining.toLocaleString("en-IN")} more to proceed.`
    );
  }

  const taxableAmount = Math.max(0, subtotal - discount);
  const gstRate = shipCfg.gstRate || 5;
  const gstAmount = Math.round(taxableAmount * (gstRate / 100));

  let shippingCost = shipCfg.flatEnabled ? shipCfg.flatCost : 0;
  if (
    (shipCfg.freeEnabled && subtotal >= shipCfg.freeTotal) ||
    appliedCoupon?.freeShipping
  ) {
    shippingCost = 0;
  }

  const total = Math.max(1, taxableAmount + gstAmount + shippingCost);

  return {
    lineItems,
    subtotal,
    discount,
    taxableAmount,
    gstRate,
    gstAmount,
    shippingCost,
    minOrderTotal,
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
  cartSessionId?: string;
  existingOrderId?: number;
  sessionToken?: string;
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

    // Reuse an existing unpaid checkout-visit draft order if present for this customer
    let orderId = 0;
    if (params.existingOrderId && params.existingOrderId > 0) {
      const [[existing]] = await conn.query<RowDataPacket[]>(
        `SELECT order_id, customer_id, order_status_id, razorpay_payment_id
         FROM oc_order
         WHERE order_id = ?
         LIMIT 1 FOR UPDATE`,
        [params.existingOrderId]
      );
      if (
        existing &&
        Number(existing.customer_id) === Number(c.customerId || 0) &&
        !String(existing.razorpay_payment_id || "").trim() &&
        ([OC_STATUS.MISSING, OC_STATUS.UNPAID, OC_STATUS.FAILED] as number[]).includes(
          Number(existing.order_status_id)
        )
      ) {
        orderId = Number(existing.order_id);
        await conn.query(
          `
          UPDATE oc_order SET
            firstname = ?, lastname = ?, email = ?, telephone = ?,
            payment_firstname = ?, payment_lastname = ?, payment_company = ?,
            payment_address_1 = ?, payment_address_2 = ?, payment_city = ?, payment_postcode = ?,
            payment_zone = ?, payment_zone_id = ?, payment_custom_field = ?,
            payment_method = ?, payment_code = ?,
            shipping_firstname = ?, shipping_lastname = ?, shipping_company = ?,
            shipping_address_1 = ?, shipping_address_2 = ?, shipping_city = ?, shipping_postcode = ?,
            shipping_zone = ?, shipping_zone_id = ?, shipping_custom_field = ?,
            shipping_method = ?, shipping_code = ?,
            comment = ?, total = ?, order_status_id = ?,
            razorpay_order_id = ?, razorpay_payment_id = ?, payment_id = ?,
            date_modified = NOW()
          WHERE order_id = ?
          `,
          [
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
            orderId,
          ]
        );
        await conn.query(`DELETE FROM oc_order_product WHERE order_id = ?`, [orderId]);
        await conn.query(`DELETE FROM oc_order_total WHERE order_id = ?`, [orderId]);
      }
    }

    if (orderId === 0) {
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
          0, 'FA-2026-', 0, 'Fashion Alley', ?,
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
          SITE_URL,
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

      orderId = orderRes.insertId;
    }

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
    if (totals.gstAmount > 0) {
      await conn.query(
        `INSERT INTO oc_order_total (order_id, code, title, value, sort_order) VALUES (?, 'tax', ?, ?, 4)`,
        [orderId, `GST (${totals.gstRate}%)`, totals.gstAmount]
      );
    }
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

    // Clear customer or guest oc_cart rows on completed order
    if ((c.customerId || 0) > 0) {
      await conn.query(`DELETE FROM oc_cart WHERE customer_id = ?`, [c.customerId]);
    }
    if (params.cartSessionId) {
      await conn.query(`DELETE FROM oc_cart WHERE customer_id = 0 AND session_id = ?`, [
        params.cartSessionId,
      ]);
    }

    await conn.commit();

    // Sync fa_checkout_sessions for phpMyAdmin visibility
    const isPaidOnline = Boolean(params.razorpayPaymentId);
    const isCod = params.paymentCode === "cod";
    await upsertCheckoutSession({
      sessionToken: params.sessionToken || `ord_${orderId}_${Date.now()}`,
      customerId: c.customerId || 0,
      customerName: `${c.firstname} ${c.lastname}`.trim(),
      email: c.email,
      telephone: c.telephone,
      opencartOrderId: orderId,
      razorpayOrderId: params.razorpayOrderId || "",
      razorpayPaymentId: params.razorpayPaymentId || "",
      paymentMethod: params.paymentMethod,
      paymentStatus: isPaidOnline ? "PAID" : isCod ? "COD_UNPAID" : "NOT_PAID",
      opencartStatusId: params.orderStatusId,
      opencartStatusName: isPaidOnline
        ? "Paid Online"
        : isCod
          ? "Processing (COD - Not Paid)"
          : "Un-Paid",
      itemCount: totals.lineItems.reduce((sum, i) => sum + i.quantity, 0),
      cartSubtotal: totals.subtotal,
      totalAmount: totals.total,
      statusNote: isPaidOnline
        ? `Paid online (${params.razorpayPaymentId})`
        : isCod
          ? "Cash On Delivery placed — payment to be collected on delivery"
          : "Order created — not paid",
    }).catch(() => {});

    return { orderId, ...totals };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Record (or update) a checkout visit in OpenCart (`oc_order` + `oc_order_history`)
 * and `fa_checkout_sessions` as soon as a logged-in customer enters the ordering session.
 * Status is saved as `18` ("Un-Paid") in OpenCart so it is immediately visible in
 * OpenCart Admin (Sales -> Orders) and phpMyAdmin (`oc_order` & `fa_checkout_sessions`).
 */
export async function createOrUpdateCheckoutVisitOrder(params: {
  sessionToken: string;
  existingOrderId?: number;
  customer: CheckoutCustomerInput;
  items: CheckoutItemInput[];
}) {
  const pool = getPool();
  const totals = await calculateOrderTotals(params.items, params.customer.couponCode, {
    enforceMinOrder: false,
    enforceStock: false,
  });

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

    let orderId = 0;
    let isNew = false;

    if (params.existingOrderId && params.existingOrderId > 0) {
      const [[existing]] = await conn.query<RowDataPacket[]>(
        `SELECT order_id, customer_id, order_status_id, razorpay_payment_id, payment_code
         FROM oc_order WHERE order_id = ? LIMIT 1 FOR UPDATE`,
        [params.existingOrderId]
      );
      if (
        existing &&
        Number(existing.customer_id) === Number(c.customerId || 0) &&
        !String(existing.razorpay_payment_id || "").trim() &&
        String(existing.payment_code || "") !== "cod" &&
        ([OC_STATUS.MISSING, OC_STATUS.UNPAID] as number[]).includes(Number(existing.order_status_id))
      ) {
        orderId = Number(existing.order_id);
        await conn.query(
          `
          UPDATE oc_order SET
            firstname = ?, lastname = ?, email = ?, telephone = ?,
            payment_firstname = ?, payment_lastname = ?, payment_company = ?,
            payment_address_1 = ?, payment_address_2 = ?, payment_city = ?, payment_postcode = ?,
            payment_zone = ?, payment_zone_id = ?, payment_custom_field = ?,
            shipping_firstname = ?, shipping_lastname = ?, shipping_company = ?,
            shipping_address_1 = ?, shipping_address_2 = ?, shipping_city = ?, shipping_postcode = ?,
            shipping_zone = ?, shipping_zone_id = ?, shipping_custom_field = ?,
            shipping_method = ?, shipping_code = ?,
            total = ?, date_modified = NOW()
          WHERE order_id = ?
          `,
          [
            c.firstname.slice(0, 32),
            (c.lastname || ".").slice(0, 32),
            c.email.slice(0, 96),
            c.telephone.slice(0, 32),
            c.firstname.slice(0, 32),
            (c.lastname || ".").slice(0, 32),
            companyName,
            (c.address1 || "").slice(0, 128),
            (c.address2 || "").slice(0, 128),
            (c.city || "").slice(0, 128),
            (c.postcode || "").slice(0, 10),
            (c.zoneName || "Delhi").slice(0, 128),
            c.zoneId || 0,
            addressCustomField,
            c.firstname.slice(0, 32),
            (c.lastname || ".").slice(0, 32),
            companyName,
            (c.address1 || "").slice(0, 128),
            (c.address2 || "").slice(0, 128),
            (c.city || "").slice(0, 128),
            (c.postcode || "").slice(0, 10),
            (c.zoneName || "Delhi").slice(0, 128),
            c.zoneId || 0,
            addressCustomField,
            totals.shippingCost === 0 ? "Free Shipping" : "Flat Shipping Rate",
            totals.shippingCost === 0 ? "free.free" : "flat.flat",
            totals.total,
            orderId,
          ]
        );
        await conn.query(`DELETE FROM oc_order_product WHERE order_id = ?`, [orderId]);
        await conn.query(`DELETE FROM oc_order_total WHERE order_id = ?`, [orderId]);
      }
    }

    if (orderId === 0) {
      isNew = true;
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
          0, 'FA-2026-', 0, 'Fashion Alley', ?,
          ?, 1, ?, ?, ?, ?, '', '[]',
          ?, ?, ?, ?, ?,
          ?, ?, 'India', 99, ?, ?,
          '', ?, 'Checkout Visit (Not Paid)', 'checkout_visit',
          ?, ?, ?, ?, ?,
          ?, ?, 'India', 99, ?, ?,
          '', ?, ?, ?,
          '[NOT PAID] Customer visited checkout session — payment not completed yet', '', 0, ?, ?,
          '', '', 0, 0, 0, '',
          1, 1, 'INR', 1.00000000,
          '127.0.0.1', '', 'NextJS Storefront', 'en-IN', NOW(), NOW(), ''
        )
        `,
        [
          SITE_URL,
          c.customerId || 0,
          c.firstname.slice(0, 32),
          (c.lastname || ".").slice(0, 32),
          c.email.slice(0, 96),
          c.telephone.slice(0, 32),

          c.firstname.slice(0, 32),
          (c.lastname || ".").slice(0, 32),
          companyName,
          (c.address1 || "").slice(0, 128),
          (c.address2 || "").slice(0, 128),
          (c.city || "").slice(0, 128),
          (c.postcode || "").slice(0, 10),
          (c.zoneName || "Delhi").slice(0, 128),
          c.zoneId || 0,
          addressCustomField,

          c.firstname.slice(0, 32),
          (c.lastname || ".").slice(0, 32),
          companyName,
          (c.address1 || "").slice(0, 128),
          (c.address2 || "").slice(0, 128),
          (c.city || "").slice(0, 128),
          (c.postcode || "").slice(0, 10),
          (c.zoneName || "Delhi").slice(0, 128),
          c.zoneId || 0,
          addressCustomField,
          totals.shippingCost === 0 ? "Free Shipping" : "Flat Shipping Rate",
          totals.shippingCost === 0 ? "free.free" : "flat.flat",

          totals.total,
          OC_STATUS.UNPAID,
        ]
      );
      orderId = orderRes.insertId;
    }

    for (const item of totals.lineItems) {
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
    if (totals.gstAmount > 0) {
      await conn.query(
        `INSERT INTO oc_order_total (order_id, code, title, value, sort_order) VALUES (?, 'tax', ?, ?, 4)`,
        [orderId, `GST (${totals.gstRate}%)`, totals.gstAmount]
      );
    }
    await conn.query(
      `INSERT INTO oc_order_total (order_id, code, title, value, sort_order) VALUES (?, 'total', 'Total', ?, 9)`,
      [orderId, totals.total]
    );

    if (isNew) {
      await conn.query(
        `INSERT INTO oc_order_history (order_id, order_status_id, notify, comment, date_added)
         VALUES (?, ?, 0, ?, NOW())`,
        [orderId, OC_STATUS.UNPAID, "Not Paid — Customer entered checkout session"]
      );
    }

    await conn.commit();

    await upsertCheckoutSession({
      sessionToken: params.sessionToken,
      customerId: c.customerId || 0,
      customerName: `${c.firstname} ${c.lastname || ""}`.trim(),
      email: c.email,
      telephone: c.telephone,
      opencartOrderId: orderId,
      paymentMethod: "Checkout Visit (Not Paid)",
      paymentStatus: "NOT_PAID",
      opencartStatusId: OC_STATUS.UNPAID,
      opencartStatusName: "Un-Paid",
      itemCount: totals.lineItems.reduce((sum, i) => sum + i.quantity, 0),
      cartSubtotal: totals.subtotal,
      totalAmount: totals.total,
      statusNote: "Customer visited checkout — payment not started yet",
    }).catch(() => {});

    return { orderId, ...totals };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Create (or reuse an existing checkout-visit draft) pre-payment order (`order_status_id = 18` Un-Paid)
 * BEFORE opening Razorpay Checkout so that OpenCart Admin, phpMyAdmin, webhook, and verify
 * all track the exact same order across Not Paid -> Missed Payment / Failed / Paid Online.
 */
export async function createPendingRazorpayOrder(params: {
  customer: CheckoutCustomerInput;
  items: CheckoutItemInput[];
  existingOrderId?: number;
  sessionToken?: string;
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

    let orderId = 0;

    if (params.existingOrderId && params.existingOrderId > 0) {
      const [[existing]] = await conn.query<RowDataPacket[]>(
        `SELECT order_id, customer_id, order_status_id, razorpay_payment_id
         FROM oc_order WHERE order_id = ? LIMIT 1 FOR UPDATE`,
        [params.existingOrderId]
      );
      if (
        existing &&
        Number(existing.customer_id) === Number(c.customerId || 0) &&
        !String(existing.razorpay_payment_id || "").trim() &&
        ([OC_STATUS.MISSING, OC_STATUS.UNPAID, OC_STATUS.FAILED] as number[]).includes(
          Number(existing.order_status_id)
        )
      ) {
        orderId = Number(existing.order_id);
        await conn.query(
          `
          UPDATE oc_order SET
            firstname = ?, lastname = ?, email = ?, telephone = ?,
            payment_firstname = ?, payment_lastname = ?, payment_company = ?,
            payment_address_1 = ?, payment_address_2 = ?, payment_city = ?, payment_postcode = ?,
            payment_zone = ?, payment_zone_id = ?, payment_custom_field = ?,
            payment_method = 'Razorpay (Not Paid Yet)', payment_code = 'razorpay',
            shipping_firstname = ?, shipping_lastname = ?, shipping_company = ?,
            shipping_address_1 = ?, shipping_address_2 = ?, shipping_city = ?, shipping_postcode = ?,
            shipping_zone = ?, shipping_zone_id = ?, shipping_custom_field = ?,
            shipping_method = ?, shipping_code = ?,
            comment = ?, total = ?, order_status_id = ?,
            date_modified = NOW()
          WHERE order_id = ?
          `,
          [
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

            c.comment || "[NOT PAID] Razorpay payment initiated",
            totals.total,
            OC_STATUS.UNPAID,
            orderId,
          ]
        );
        await conn.query(`DELETE FROM oc_order_product WHERE order_id = ?`, [orderId]);
        await conn.query(`DELETE FROM oc_order_total WHERE order_id = ?`, [orderId]);
      }
    }

    if (orderId === 0) {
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
          0, 'FA-2026-', 0, 'Fashion Alley', ?,
          ?, 1, ?, ?, ?, ?, '', '[]',
          ?, ?, ?, ?, ?,
          ?, ?, 'India', 99, ?, ?,
          '', ?, 'Razorpay (Not Paid Yet)', 'razorpay',
          ?, ?, ?, ?, ?,
          ?, ?, 'India', 99, ?, ?,
          '', ?, ?, ?,
          ?, '', 0, ?, ?,
          '', '', 0, 0, 0, '',
          1, 1, 'INR', 1.00000000,
          '127.0.0.1', '', 'NextJS Storefront', 'en-IN', NOW(), NOW(), ''
        )
        `,
        [
          SITE_URL,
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

          c.comment || "[NOT PAID] Razorpay payment initiated",
          totals.total,
          OC_STATUS.UNPAID,
        ]
      );

      orderId = orderRes.insertId;
    }

    for (const item of totals.lineItems) {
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
    if (totals.gstAmount > 0) {
      await conn.query(
        `INSERT INTO oc_order_total (order_id, code, title, value, sort_order) VALUES (?, 'tax', ?, ?, 4)`,
        [orderId, `GST (${totals.gstRate}%)`, totals.gstAmount]
      );
    }
    await conn.query(
      `INSERT INTO oc_order_total (order_id, code, title, value, sort_order) VALUES (?, 'total', 'Total', ?, 9)`,
      [orderId, totals.total]
    );

    await conn.query(
      `INSERT INTO oc_order_history (order_id, order_status_id, notify, comment, date_added)
       VALUES (?, ?, 0, ?, NOW())`,
      [orderId, OC_STATUS.UNPAID, "Razorpay Checkout opened — awaiting payment (Un-Paid)"]
    );

    await conn.commit();

    await upsertCheckoutSession({
      sessionToken: params.sessionToken || `ord_${orderId}_${Date.now()}`,
      customerId: c.customerId || 0,
      customerName: `${c.firstname} ${c.lastname}`.trim(),
      email: c.email,
      telephone: c.telephone,
      opencartOrderId: orderId,
      paymentMethod: "Razorpay (Not Paid Yet)",
      paymentStatus: "NOT_PAID",
      opencartStatusId: OC_STATUS.UNPAID,
      opencartStatusName: "Un-Paid",
      itemCount: totals.lineItems.reduce((sum, i) => sum + i.quantity, 0),
      cartSubtotal: totals.subtotal,
      totalAmount: totals.total,
      statusNote: "Opened Razorpay checkout — awaiting payment",
    }).catch(() => {});

    return { orderId, ...totals };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function attachRazorpayOrderId(
  orderId: number,
  razorpayOrderId: string,
  sessionToken?: string
) {
  const pool = getPool();
  await pool.query(
    `UPDATE oc_order SET razorpay_order_id = ?, date_modified = NOW() WHERE order_id = ?`,
    [razorpayOrderId, orderId]
  );
  await syncCheckoutSessionByOrder({
    sessionToken,
    opencartOrderId: orderId,
    razorpayOrderId,
    paymentMethod: "Razorpay (Not Paid Yet)",
    paymentStatus: "NOT_PAID",
    opencartStatusId: OC_STATUS.UNPAID,
    opencartStatusName: "Un-Paid",
    statusNote: `Razorpay order created (${razorpayOrderId}) — awaiting payment`,
  }).catch(() => {});
}

/**
 * Idempotently finalize a Razorpay payment (safe to call from BOTH /api/razorpay/verify
 * and /api/razorpay/webhook concurrently without double-creating orders or double-decrementing stock).
 */
export async function finalizeRazorpayOrderPaid(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentMethod: string;
  orderStatusId: number;
  opencartOrderId?: number;
  sessionToken?: string;
  cartSessionId?: string;
  fallbackCustomer?: CheckoutCustomerInput;
  fallbackItems?: CheckoutItemInput[];
}) {
  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Idempotency check by razorpay_payment_id
    const [[paidRow]] = await conn.query<RowDataPacket[]>(
      `SELECT order_id, total, payment_method, order_status_id
       FROM oc_order
       WHERE razorpay_payment_id = ?
       LIMIT 1 FOR UPDATE`,
      [params.razorpayPaymentId]
    );
    if (paidRow && Number(paidRow.order_status_id) === params.orderStatusId) {
      await conn.commit();
      await syncCheckoutSessionByOrder({
        sessionToken: params.sessionToken,
        opencartOrderId: Number(paidRow.order_id),
        razorpayOrderId: params.razorpayOrderId,
        razorpayPaymentId: params.razorpayPaymentId,
        paymentMethod: String(paidRow.payment_method || params.paymentMethod),
        paymentStatus: "PAID",
        opencartStatusId: params.orderStatusId,
        opencartStatusName: "Paid Online",
        statusNote: `Paid online via ${String(paidRow.payment_method || params.paymentMethod)} (${params.razorpayPaymentId})`,
      }).catch(() => {});
      return {
        orderId: Number(paidRow.order_id),
        total: Math.round(Number(paidRow.total || 0)),
        paymentMethod: String(paidRow.payment_method || params.paymentMethod),
        alreadyPaid: true,
      };
    }

    // 2. Find pending/unpaid order by razorpay_order_id (or explicit opencartOrderId)
    let targetOrder: RowDataPacket | undefined;
    if (params.razorpayOrderId) {
      const [[byRzp]] = await conn.query<RowDataPacket[]>(
        `SELECT order_id, customer_id, total, order_status_id, payment_method, razorpay_payment_id
         FROM oc_order
         WHERE razorpay_order_id = ?
         ORDER BY order_id DESC
         LIMIT 1 FOR UPDATE`,
        [params.razorpayOrderId]
      );
      targetOrder = byRzp;
    }
    if (!targetOrder && params.opencartOrderId && params.opencartOrderId > 0) {
      const [[byId]] = await conn.query<RowDataPacket[]>(
        `SELECT order_id, customer_id, total, order_status_id, payment_method, razorpay_payment_id
         FROM oc_order
         WHERE order_id = ?
         LIMIT 1 FOR UPDATE`,
        [params.opencartOrderId]
      );
      targetOrder = byId;
    }

    if (targetOrder) {
      const orderId = Number(targetOrder.order_id);
      const total = Math.round(Number(targetOrder.total || 0));
      const customerId = Number(targetOrder.customer_id || 0);

      // Already finalized by webhook or prior verify call
      if (
        Number(targetOrder.order_status_id) === params.orderStatusId &&
        String(targetOrder.razorpay_payment_id || "").trim()
      ) {
        await conn.commit();
        await syncCheckoutSessionByOrder({
          sessionToken: params.sessionToken,
          opencartOrderId: orderId,
          razorpayOrderId: params.razorpayOrderId,
          razorpayPaymentId: params.razorpayPaymentId,
          paymentMethod: String(targetOrder.payment_method || params.paymentMethod),
          paymentStatus: "PAID",
          opencartStatusId: params.orderStatusId,
          opencartStatusName: "Paid Online",
          statusNote: `Paid online (${params.razorpayPaymentId})`,
        }).catch(() => {});
        return {
          orderId,
          total,
          paymentMethod: String(targetOrder.payment_method || params.paymentMethod),
          alreadyPaid: true,
        };
      }

      // Decrement stock for the order's products (clamped at 0 so captured payment always records)
      const [orderProds] = await conn.query<RowDataPacket[]>(
        `SELECT product_id, quantity FROM oc_order_product WHERE order_id = ?`,
        [orderId]
      );
      for (const op of orderProds) {
        const pid = Number(op.product_id);
        const qty = Math.max(1, Number(op.quantity || 1));
        const [[lockedProd]] = await conn.query<RowDataPacket[]>(
          `SELECT subtract FROM oc_product WHERE product_id = ? FOR UPDATE`,
          [pid]
        );
        if (lockedProd && Number(lockedProd.subtract ?? 1) === 1) {
          await conn.query(
            `
            UPDATE oc_product
            SET quantity = GREATEST(0, quantity - ?),
                stock_status_id = CASE WHEN quantity - ? <= 0 THEN 5 ELSE stock_status_id END,
                date_modified = NOW()
            WHERE product_id = ?
            `,
            [qty, qty, pid]
          );
        }
      }

      await conn.query(
        `
        UPDATE oc_order
        SET order_status_id = ?,
            payment_method = ?,
            payment_code = 'razorpay',
            razorpay_order_id = COALESCE(NULLIF(razorpay_order_id, ''), ?),
            razorpay_payment_id = ?,
            payment_id = ?,
            date_modified = NOW()
        WHERE order_id = ?
        `,
        [
          params.orderStatusId,
          params.paymentMethod,
          params.razorpayOrderId,
          params.razorpayPaymentId,
          params.razorpayPaymentId,
          orderId,
        ]
      );

      await conn.query(
        `INSERT INTO oc_order_history (order_id, order_status_id, notify, comment, date_added)
         VALUES (?, ?, 1, ?, NOW())`,
        [orderId, params.orderStatusId, `PAID — Razorpay Payment ID: ${params.razorpayPaymentId}`]
      );

      if (customerId > 0) {
        await conn.query(
          `INSERT INTO oc_customer_transaction (customer_id, order_id, description, amount, date_added)
           VALUES (?, ?, ?, ?, NOW())`,
          [
            customerId,
            orderId,
            `Online Payment (${params.razorpayPaymentId}) for Order #${orderId}`,
            total,
          ]
        );
        await conn.query(`DELETE FROM oc_cart WHERE customer_id = ?`, [customerId]);
      }

      if (params.cartSessionId) {
        await conn.query(`DELETE FROM oc_cart WHERE customer_id = 0 AND session_id = ?`, [
          params.cartSessionId,
        ]);
      }

      await conn.commit();

      await syncCheckoutSessionByOrder({
        sessionToken: params.sessionToken,
        opencartOrderId: orderId,
        razorpayOrderId: params.razorpayOrderId,
        razorpayPaymentId: params.razorpayPaymentId,
        paymentMethod: params.paymentMethod,
        paymentStatus: "PAID",
        opencartStatusId: params.orderStatusId,
        opencartStatusName: "Paid Online",
        statusNote: `Paid online via ${params.paymentMethod} (${params.razorpayPaymentId})`,
      }).catch(() => {});

      return {
        orderId,
        total,
        paymentMethod: params.paymentMethod,
        alreadyPaid: false,
      };
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  // Fallback if no pending order existed (e.g., older client payload)
  if (params.fallbackCustomer && params.fallbackItems && params.fallbackItems.length > 0) {
    const created = await createOpenCartOrder({
      customer: params.fallbackCustomer,
      items: params.fallbackItems,
      paymentMethod: params.paymentMethod,
      paymentCode: "razorpay",
      orderStatusId: params.orderStatusId,
      razorpayOrderId: params.razorpayOrderId,
      razorpayPaymentId: params.razorpayPaymentId,
      cartSessionId: params.cartSessionId,
      sessionToken: params.sessionToken,
    });
    return {
      orderId: created.orderId,
      total: created.total,
      paymentMethod: params.paymentMethod,
      alreadyPaid: false,
    };
  }

  return null;
}

/**
 * Mark an unpaid order as MISSED PAYMENT (e.g. user opened Razorpay popup and closed/dismissed it without paying).
 */
export async function markOrderMissedPayment(params: {
  opencartOrderId?: number;
  razorpayOrderId?: string;
  sessionToken?: string;
  reason?: string;
}) {
  const pool = getPool();
  const note =
    params.reason || "Customer closed Razorpay payment window without completing payment";

  let row: RowDataPacket | undefined;
  if (params.opencartOrderId && params.opencartOrderId > 0) {
    const [[r]] = await pool.query<RowDataPacket[]>(
      `SELECT order_id, order_status_id, razorpay_payment_id, payment_code
       FROM oc_order WHERE order_id = ? LIMIT 1`,
      [params.opencartOrderId]
    );
    row = r;
  } else if (params.razorpayOrderId) {
    const [[r]] = await pool.query<RowDataPacket[]>(
      `SELECT order_id, order_status_id, razorpay_payment_id, payment_code
       FROM oc_order WHERE razorpay_order_id = ? ORDER BY order_id DESC LIMIT 1`,
      [params.razorpayOrderId]
    );
    row = r;
  }

  if (row) {
    // Never overwrite a paid or COD-placed order
    if (
      String(row.razorpay_payment_id || "").trim() ||
      Number(row.order_status_id) === OC_STATUS.PAID_ONLINE ||
      String(row.payment_code || "") === "cod"
    ) {
      return;
    }

    const orderId = Number(row.order_id);
    await pool.query(
      `UPDATE oc_order
       SET order_status_id = ?,
           payment_method = 'Razorpay (Missed Payment)',
           comment = '[MISSED PAYMENT] Customer closed payment window without paying',
           date_modified = NOW()
       WHERE order_id = ? AND (razorpay_payment_id = '' OR razorpay_payment_id IS NULL)`,
      [OC_STATUS.UNPAID, orderId]
    );
    await pool.query(
      `INSERT INTO oc_order_history (order_id, order_status_id, notify, comment, date_added)
       VALUES (?, ?, 0, ?, NOW())`,
      [orderId, OC_STATUS.UNPAID, `MISSED PAYMENT — ${note.slice(0, 200)}`]
    );

    await syncCheckoutSessionByOrder({
      sessionToken: params.sessionToken,
      opencartOrderId: orderId,
      razorpayOrderId: params.razorpayOrderId,
      paymentMethod: "Razorpay (Missed Payment)",
      paymentStatus: "MISSED_PAYMENT",
      opencartStatusId: OC_STATUS.UNPAID,
      opencartStatusName: "Un-Paid (Missed Payment)",
      statusNote: note,
    }).catch(() => {});
  } else if (params.sessionToken) {
    await syncCheckoutSessionByOrder({
      sessionToken: params.sessionToken,
      razorpayOrderId: params.razorpayOrderId,
      paymentMethod: "Razorpay (Missed Payment)",
      paymentStatus: "MISSED_PAYMENT",
      opencartStatusId: OC_STATUS.UNPAID,
      opencartStatusName: "Un-Paid (Missed Payment)",
      statusNote: note,
    }).catch(() => {});
  }
}

/**
 * Mark a checkout visit as NOT PAID / ABANDONED when the customer leaves checkout without completing payment.
 */
export async function markOrderAbandoned(params: {
  opencartOrderId?: number;
  sessionToken?: string;
}) {
  const pool = getPool();
  if (params.opencartOrderId && params.opencartOrderId > 0) {
    const [[row]] = await pool.query<RowDataPacket[]>(
      `SELECT order_id, order_status_id, razorpay_payment_id, payment_code, payment_method
       FROM oc_order WHERE order_id = ? LIMIT 1`,
      [params.opencartOrderId]
    );
    if (
      row &&
      !String(row.razorpay_payment_id || "").trim() &&
      Number(row.order_status_id) !== OC_STATUS.PAID_ONLINE &&
      Number(row.order_status_id) !== OC_STATUS.FAILED &&
      String(row.payment_code || "") !== "cod"
    ) {
      const orderId = Number(row.order_id);
      const alreadyMissed = String(row.payment_method || "").includes("Missed Payment");
      if (!alreadyMissed) {
        await pool.query(
          `UPDATE oc_order
           SET order_status_id = ?,
               payment_method = 'Checkout Abandoned (Not Paid)',
               comment = '[NOT PAID] Customer left checkout page without paying',
               date_modified = NOW()
           WHERE order_id = ? AND (razorpay_payment_id = '' OR razorpay_payment_id IS NULL)`,
          [OC_STATUS.UNPAID, orderId]
        );
        await pool.query(
          `INSERT INTO oc_order_history (order_id, order_status_id, notify, comment, date_added)
           VALUES (?, ?, 0, ?, NOW())`,
          [orderId, OC_STATUS.UNPAID, "NOT PAID — Customer left checkout page without paying"]
        );
      }

      await syncCheckoutSessionByOrder({
        sessionToken: params.sessionToken,
        opencartOrderId: orderId,
        paymentMethod: alreadyMissed
          ? "Razorpay (Missed Payment)"
          : "Checkout Abandoned (Not Paid)",
        paymentStatus: alreadyMissed ? "MISSED_PAYMENT" : "NOT_PAID",
        opencartStatusId: OC_STATUS.UNPAID,
        opencartStatusName: alreadyMissed ? "Un-Paid (Missed Payment)" : "Un-Paid",
        statusNote: alreadyMissed
          ? "Customer dismissed Razorpay and left checkout without paying"
          : "Customer left checkout without paying",
      }).catch(() => {});
    }
  }
}

export async function markRazorpayOrderFailed(
  razorpayOrderId: string,
  reason: string,
  options?: { opencartOrderId?: number; sessionToken?: string }
) {
  const pool = getPool();
  let row: RowDataPacket | undefined;

  if (razorpayOrderId) {
    const [[r]] = await pool.query<RowDataPacket[]>(
      `SELECT order_id, order_status_id, razorpay_payment_id
       FROM oc_order WHERE razorpay_order_id = ? ORDER BY order_id DESC LIMIT 1`,
      [razorpayOrderId]
    );
    row = r;
  }
  if (!row && options?.opencartOrderId && options.opencartOrderId > 0) {
    const [[r]] = await pool.query<RowDataPacket[]>(
      `SELECT order_id, order_status_id, razorpay_payment_id
       FROM oc_order WHERE order_id = ? LIMIT 1`,
      [options.opencartOrderId]
    );
    row = r;
  }

  if (!row) return;
  if (
    String(row.razorpay_payment_id || "").trim() ||
    Number(row.order_status_id) === OC_STATUS.PAID_ONLINE
  ) {
    return;
  }

  const orderId = Number(row.order_id);
  const cleanReason = (reason || "Payment failed").slice(0, 200);

  await pool.query(
    `UPDATE oc_order
     SET order_status_id = ?,
         payment_method = 'Razorpay (Payment Failed)',
         comment = ?,
         date_modified = NOW()
     WHERE order_id = ? AND (razorpay_payment_id = '' OR razorpay_payment_id IS NULL)`,
    [OC_STATUS.FAILED, `[PAYMENT FAILED] ${cleanReason}`, orderId]
  );
  await pool.query(
    `INSERT INTO oc_order_history (order_id, order_status_id, notify, comment, date_added)
     VALUES (?, ?, 0, ?, NOW())`,
    [orderId, OC_STATUS.FAILED, `PAYMENT FAILED — ${cleanReason}`]
  );

  await syncCheckoutSessionByOrder({
    sessionToken: options?.sessionToken,
    opencartOrderId: orderId,
    razorpayOrderId,
    paymentMethod: "Razorpay (Payment Failed)",
    paymentStatus: "PAYMENT_FAILED",
    opencartStatusId: OC_STATUS.FAILED,
    opencartStatusName: "Failed",
    statusNote: `Payment failed: ${cleanReason}`,
  }).catch(() => {});
}

export async function markRazorpayOrderRefunded(
  razorpayPaymentId: string,
  amountInr: number,
  fullRefund: boolean
) {
  if (!razorpayPaymentId) return;
  const pool = getPool();
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT order_id, order_status_id FROM oc_order WHERE razorpay_payment_id = ? LIMIT 1`,
    [razorpayPaymentId]
  );
  if (!row) return;

  const orderId = Number(row.order_id);
  const nextStatus = fullRefund ? 11 : Number(row.order_status_id || 1);
  if (fullRefund) {
    await pool.query(
      `UPDATE oc_order SET order_status_id = 11, date_modified = NOW() WHERE order_id = ?`,
      [orderId]
    );
  }
  await pool.query(
    `INSERT INTO oc_order_history (order_id, order_status_id, notify, comment, date_added)
     VALUES (?, ?, 1, ?, NOW())`,
    [
      orderId,
      nextStatus,
      `Razorpay ${fullRefund ? "full" : "partial"} refund processed (₹${amountInr.toLocaleString("en-IN")}) for payment ${razorpayPaymentId}`,
    ]
  );
}
