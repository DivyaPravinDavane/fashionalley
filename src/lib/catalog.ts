import { RowDataPacket } from "mysql2";
import { getPool, resolveImageUrl, decodeHtmlEntities } from "./db";

export interface DbCategory {
  categoryId: number;
  parentId: number;
  name: string;
  image: string;
  productCount: number;
  subcategories?: DbCategory[];
}

export interface DbProduct {
  productId: number;
  name: string;
  model: string;
  price: number;
  specialPrice: number | null;
  effectivePrice: number;
  discountPercent: number;
  quantity: number;
  image: string;
  images: string[];
  description: string;
  categoryId?: number;
  categoryName?: string;
}

export interface DbBannerSlide {
  id: number;
  image: string;
  url: string;
}

export interface DbFeaturedModule {
  moduleId: number;
  name: string;
  limit: number;
  products: DbProduct[];
}

export interface DbInformationPage {
  informationId: number;
  title: string;
  description: string;
}

export interface ShippingConfig {
  flatCost: number;
  flatEnabled: boolean;
  freeTotal: number;
  freeEnabled: boolean;
}

export interface IndiaZone {
  zoneId: number;
  name: string;
  code: string;
}

function mapProductRow(r: RowDataPacket): DbProduct {
  const basePrice = Math.round(Number(r.price || 0));
  const spec = r.special_price !== null && r.special_price !== undefined
    ? Math.round(Number(r.special_price))
    : null;
  const effectivePrice = spec !== null && spec > 0 && spec < basePrice ? spec : basePrice;
  const discountPercent =
    spec !== null && spec > 0 && spec < basePrice
      ? Math.round(((basePrice - spec) / basePrice) * 100)
      : 0;
  const imgUrl = resolveImageUrl(r.image);

  return {
    productId: Number(r.product_id),
    name: decodeHtmlEntities(String(r.name || "")),
    model: decodeHtmlEntities(String(r.model || "")),
    price: basePrice,
    specialPrice: spec,
    effectivePrice,
    discountPercent,
    quantity: Number(r.quantity || 0),
    image: imgUrl,
    images: [imgUrl],
    description: decodeHtmlEntities(String(r.description || "")),
    categoryId: r.category_id ? Number(r.category_id) : undefined,
    categoryName: r.category_name ? decodeHtmlEntities(String(r.category_name)) : undefined,
  };
}

export async function getCategoriesTree(): Promise<DbCategory[]> {
  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT
      c.category_id,
      c.parent_id,
      c.image,
      c.sort_order,
      cd.name,
      (
        SELECT COUNT(DISTINCT p2c.product_id)
        FROM oc_category_path cp
        JOIN oc_product_to_category p2c ON cp.category_id = p2c.category_id
        JOIN oc_product p ON p2c.product_id = p.product_id AND p.status = 1
        WHERE cp.path_id = c.category_id
      ) AS product_count,
      (
        SELECT p.image
        FROM oc_category_path cp
        JOIN oc_product_to_category p2c ON cp.category_id = p2c.category_id
        JOIN oc_product p ON p2c.product_id = p.product_id AND p.status = 1 AND p.image != ''
        WHERE cp.path_id = c.category_id
        ORDER BY p.product_id DESC
        LIMIT 1
      ) AS fallback_image
    FROM oc_category c
    JOIN oc_category_description cd ON c.category_id = cd.category_id AND cd.language_id = 1
    WHERE c.status = 1
    ORDER BY c.parent_id ASC, c.sort_order ASC, cd.name ASC
  `);

  const all: DbCategory[] = rows.map((r) => {
    const rawImg = (r.image || "").trim() || (r.fallback_image || "").trim();
    return {
      categoryId: Number(r.category_id),
      parentId: Number(r.parent_id),
      name: decodeHtmlEntities(String(r.name || "")),
      image: resolveImageUrl(rawImg),
      productCount: Number(r.product_count || 0),
      subcategories: [],
    };
  });

  const map = new Map<number, DbCategory>();
  for (const cat of all) map.set(cat.categoryId, cat);

  const roots: DbCategory[] = [];
  for (const cat of all) {
    if (cat.parentId === 0) {
      roots.push(cat);
    } else {
      const parent = map.get(cat.parentId);
      if (parent) {
        parent.subcategories = parent.subcategories || [];
        parent.subcategories.push(cat);
      }
    }
  }
  return roots;
}

export async function getHomeBanners(): Promise<DbBannerSlide[]> {
  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT id, image, url
    FROM oc_so_homeslider
    WHERE module_id = 367 AND status = 1 AND image != ''
    ORDER BY position ASC
    LIMIT 6
  `);
  return rows.map((r) => ({
    id: Number(r.id),
    image: resolveImageUrl(r.image),
    url: String(r.url || "").trim(),
  }));
}

export async function getLatestProducts(
  limit = 12,
  options: { inStockOnly?: boolean } = {}
): Promise<DbProduct[]> {
  const pool = getPool();
  const stockClause = options.inStockOnly ? "AND p.quantity > 0" : "";
  const [rows] = await pool.query<RowDataPacket[]>(
    `
    SELECT
      p.product_id, p.model, p.image, p.price, p.quantity,
      pd.name, pd.description,
      (
        SELECT ps.price FROM oc_product_special ps
        WHERE ps.product_id = p.product_id
          AND (ps.date_start = '0000-00-00' OR ps.date_start <= NOW())
          AND (ps.date_end = '0000-00-00' OR ps.date_end >= NOW())
        ORDER BY ps.priority ASC, ps.price ASC LIMIT 1
      ) AS special_price
    FROM oc_product p
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE p.status = 1 ${stockClause} AND p.price > 0
    ORDER BY p.product_id DESC
    LIMIT ?
    `,
    [limit]
  );
  return rows.map(mapProductRow);
}

export async function getFeaturedModules(
  moduleIds: number[] = [28, 424]
): Promise<DbFeaturedModule[]> {
  const pool = getPool();
  const cleanIds = moduleIds.filter((id) => Number.isInteger(id) && id > 0);
  const idPlaceholders = cleanIds.map(() => "?").join(", ");

  const whereClause =
    cleanIds.length > 0
      ? `module_id IN (${idPlaceholders}) OR code = 'featured'`
      : `code = 'featured'`;

  const [modRows] = await pool.query<RowDataPacket[]>(
    `
    SELECT module_id, name, code, setting
    FROM oc_module
    WHERE ${whereClause}
    ORDER BY module_id ASC
    `,
    cleanIds
  );

  // Prioritize explicit moduleIds order (e.g. 28, then 424), followed by any additional featured modules
  const priorityMap = new Map<number, number>();
  cleanIds.forEach((id, idx) => priorityMap.set(id, idx));
  modRows.sort((a, b) => {
    const idA = Number(a.module_id);
    const idB = Number(b.module_id);
    const pA = priorityMap.has(idA) ? priorityMap.get(idA)! : Number.MAX_SAFE_INTEGER;
    const pB = priorityMap.has(idB) ? priorityMap.get(idB)! : Number.MAX_SAFE_INTEGER;
    if (pA !== pB) return pA - pB;
    return idA - idB;
  });

  interface ParsedFeatured {
    moduleId: number;
    name: string;
    limit: number;
    productIds: number[];
  }

  const parsedModules: ParsedFeatured[] = [];
  const allProductIds = new Set<number>();

  for (const row of modRows) {
    let setting: Record<string, unknown> = {};
    try {
      const raw = String(row.setting || "").trim();
      if (raw) setting = JSON.parse(raw);
    } catch {
      continue;
    }

    // Respect OpenCart module enabled/disabled toggle
    if (setting.status !== undefined && String(setting.status) !== "1") {
      continue;
    }

    const rawProducts = setting.product;
    let rawList: unknown[] = [];
    if (Array.isArray(rawProducts)) {
      rawList = rawProducts;
    } else if (typeof rawProducts === "string" && rawProducts.trim()) {
      rawList = rawProducts.split(",");
    }

    const productIds: number[] = [];
    const seen = new Set<number>();
    for (const item of rawList) {
      const pid = Number(item);
      if (Number.isInteger(pid) && pid > 0 && !seen.has(pid)) {
        seen.add(pid);
        productIds.push(pid);
        allProductIds.add(pid);
      }
    }

    if (productIds.length === 0) continue;

    const rawName = decodeHtmlEntities(
      String(setting.name || row.name || "")
    ).trim();
    const displayName =
      !rawName || rawName.toLowerCase() === "home page"
        ? "Featured Products"
        : rawName;

    const limit = Math.max(0, Number(setting.limit || 0));

    parsedModules.push({
      moduleId: Number(row.module_id),
      name: displayName,
      limit,
      productIds,
    });
  }

  if (parsedModules.length === 0 || allProductIds.size === 0) {
    return [];
  }

  const uniqueIds = Array.from(allProductIds);
  const prodPlaceholders = uniqueIds.map(() => "?").join(", ");

  const [prodRows] = await pool.query<RowDataPacket[]>(
    `
    SELECT
      p.product_id, p.model, p.image, p.price, p.quantity,
      pd.name, pd.description,
      (
        SELECT ps.price FROM oc_product_special ps
        WHERE ps.product_id = p.product_id
          AND (ps.date_start = '0000-00-00' OR ps.date_start <= NOW())
          AND (ps.date_end = '0000-00-00' OR ps.date_end >= NOW())
        ORDER BY ps.priority ASC, ps.price ASC LIMIT 1
      ) AS special_price
    FROM oc_product p
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE p.product_id IN (${prodPlaceholders})
      AND p.status = 1
      AND p.price > 0
    `,
    uniqueIds
  );

  const productMap = new Map<number, DbProduct>();
  for (const r of prodRows) {
    const mapped = mapProductRow(r);
    productMap.set(mapped.productId, mapped);
  }

  const result: DbFeaturedModule[] = [];
  for (const mod of parsedModules) {
    const resolved = mod.productIds
      .map((id) => productMap.get(id))
      .filter((p): p is DbProduct => Boolean(p));

    const products = mod.limit > 0 ? resolved.slice(0, mod.limit) : resolved;
    if (products.length > 0) {
      result.push({
        moduleId: mod.moduleId,
        name: mod.name,
        limit: mod.limit,
        products,
      });
    }
  }

  return result;
}

export async function getPopularProducts(limit = 10): Promise<DbProduct[]> {
  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    `
    SELECT
      p.product_id, p.model, p.image, p.price, p.quantity,
      pd.name, pd.description,
      (
        SELECT ps.price FROM oc_product_special ps
        WHERE ps.product_id = p.product_id
          AND (ps.date_start = '0000-00-00' OR ps.date_start <= NOW())
          AND (ps.date_end = '0000-00-00' OR ps.date_end >= NOW())
        ORDER BY ps.priority ASC, ps.price ASC LIMIT 1
      ) AS special_price
    FROM oc_product p
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE p.status = 1 AND p.price > 0 AND p.image != ''
    ORDER BY p.viewed DESC, p.product_id DESC
    LIMIT ?
    `,
    [limit]
  );
  return rows.map(mapProductRow);
}

export async function getCategoryPageData(
  categoryId: number,
  options: { sort?: string; page?: number; limit?: number; minPrice?: number; maxPrice?: number } = {}
) {
  const pool = getPool();
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(48, Math.max(8, options.limit || 24));
  const offset = (page - 1) * limit;

  const [[catRow]] = await pool.query<RowDataPacket[]>(
    `
    SELECT c.category_id, c.parent_id, c.image, cd.name, cd.description
    FROM oc_category c
    JOIN oc_category_description cd ON c.category_id = cd.category_id AND cd.language_id = 1
    WHERE c.category_id = ? AND c.status = 1
    LIMIT 1
    `,
    [categoryId]
  );

  if (!catRow) return null;

  let parentCategory: { categoryId: number; name: string } | null = null;
  if (Number(catRow.parent_id) > 0) {
    const [[pRow]] = await pool.query<RowDataPacket[]>(
      `SELECT c.category_id, cd.name FROM oc_category c JOIN oc_category_description cd ON c.category_id = cd.category_id AND cd.language_id = 1 WHERE c.category_id = ? LIMIT 1`,
      [catRow.parent_id]
    );
    if (pRow) {
      parentCategory = {
        categoryId: Number(pRow.category_id),
        name: decodeHtmlEntities(String(pRow.name)),
      };
    }
  }

  // Direct Subcategories
  const [subRows] = await pool.query<RowDataPacket[]>(
    `
    SELECT
      c.category_id, c.parent_id, c.image, cd.name,
      (
        SELECT COUNT(DISTINCT p2c.product_id)
        FROM oc_category_path cp
        JOIN oc_product_to_category p2c ON cp.category_id = p2c.category_id
        JOIN oc_product p ON p2c.product_id = p.product_id AND p.status = 1
        WHERE cp.path_id = c.category_id
      ) AS product_count,
      (
        SELECT p.image
        FROM oc_category_path cp
        JOIN oc_product_to_category p2c ON cp.category_id = p2c.category_id
        JOIN oc_product p ON p2c.product_id = p.product_id AND p.status = 1 AND p.image != ''
        WHERE cp.path_id = c.category_id
        ORDER BY p.product_id DESC LIMIT 1
      ) AS fallback_image
    FROM oc_category c
    JOIN oc_category_description cd ON c.category_id = cd.category_id AND cd.language_id = 1
    WHERE c.parent_id = ? AND c.status = 1
    ORDER BY c.sort_order ASC, cd.name ASC
    `,
    [categoryId]
  );

  const subcategories: DbCategory[] = subRows.map((r) => ({
    categoryId: Number(r.category_id),
    parentId: Number(r.parent_id),
    name: decodeHtmlEntities(String(r.name || "")),
    image: resolveImageUrl((r.image || "").trim() || (r.fallback_image || "").trim()),
    productCount: Number(r.product_count || 0),
  }));

  // Price conditions
  const params: (number | string)[] = [categoryId];
  let priceClause = "";
  if (typeof options.minPrice === "number" && options.minPrice > 0) {
    priceClause += " AND p.price >= ?";
    params.push(options.minPrice);
  }
  if (typeof options.maxPrice === "number" && options.maxPrice > 0) {
    priceClause += " AND p.price <= ?";
    params.push(options.maxPrice);
  }

  let orderBy = "p.product_id DESC";
  if (options.sort === "price-asc") orderBy = "p.price ASC";
  else if (options.sort === "price-desc") orderBy = "p.price DESC";
  else if (options.sort === "name-asc") orderBy = "pd.name ASC";

  const [[countRow]] = await pool.query<RowDataPacket[]>(
    `
    SELECT COUNT(DISTINCT p.product_id) as total
    FROM oc_category_path cp
    JOIN oc_product_to_category p2c ON cp.category_id = p2c.category_id
    JOIN oc_product p ON p2c.product_id = p.product_id
    WHERE cp.path_id = ? AND p.status = 1 AND p.price > 0 ${priceClause}
    `,
    params
  );

  const [prodRows] = await pool.query<RowDataPacket[]>(
    `
    SELECT DISTINCT
      p.product_id, p.model, p.image, p.price, p.quantity,
      pd.name, pd.description,
      (
        SELECT ps.price FROM oc_product_special ps
        WHERE ps.product_id = p.product_id
          AND (ps.date_start = '0000-00-00' OR ps.date_start <= NOW())
          AND (ps.date_end = '0000-00-00' OR ps.date_end >= NOW())
        ORDER BY ps.priority ASC, ps.price ASC LIMIT 1
      ) AS special_price
    FROM oc_category_path cp
    JOIN oc_product_to_category p2c ON cp.category_id = p2c.category_id
    JOIN oc_product p ON p2c.product_id = p.product_id
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE cp.path_id = ? AND p.status = 1 AND p.price > 0 ${priceClause}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
    `,
    [...params, limit, offset]
  );

  const totalProducts = Number(countRow?.total || 0);
  return {
    category: {
      categoryId: Number(catRow.category_id),
      parentId: Number(catRow.parent_id),
      name: decodeHtmlEntities(String(catRow.name)),
      description: decodeHtmlEntities(String(catRow.description || "")),
      image: resolveImageUrl(catRow.image),
    },
    parentCategory,
    subcategories,
    products: prodRows.map(mapProductRow),
    pagination: {
      page,
      limit,
      totalProducts,
      totalPages: Math.max(1, Math.ceil(totalProducts / limit)),
    },
  };
}

export async function getProductDetail(productId: number) {
  const pool = getPool();
  const [[row]] = await pool.query<RowDataPacket[]>(
    `
    SELECT
      p.product_id, p.model, p.image, p.price, p.quantity, p.viewed,
      pd.name, pd.description,
      (
        SELECT ps.price FROM oc_product_special ps
        WHERE ps.product_id = p.product_id
          AND (ps.date_start = '0000-00-00' OR ps.date_start <= NOW())
          AND (ps.date_end = '0000-00-00' OR ps.date_end >= NOW())
        ORDER BY ps.priority ASC, ps.price ASC LIMIT 1
      ) AS special_price
    FROM oc_product p
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE p.product_id = ? AND p.status = 1
    LIMIT 1
    `,
    [productId]
  );

  if (!row) return null;

  const product = mapProductRow(row);

  // Extra gallery images from oc_product_image
  const [imgRows] = await pool.query<RowDataPacket[]>(
    `SELECT image FROM oc_product_image WHERE product_id = ? AND image != '' ORDER BY sort_order ASC`,
    [productId]
  );
  const extraImages = imgRows.map((ir) => resolveImageUrl(ir.image));
  product.images = Array.from(new Set([product.image, ...extraImages]));

  // Categories for breadcrumb & related lookup
  const [catRows] = await pool.query<RowDataPacket[]>(
    `
    SELECT c.category_id, c.parent_id, cd.name
    FROM oc_product_to_category p2c
    JOIN oc_category c ON p2c.category_id = c.category_id AND c.status = 1
    JOIN oc_category_description cd ON c.category_id = cd.category_id AND cd.language_id = 1
    WHERE p2c.product_id = ?
    ORDER BY c.parent_id DESC
    `,
    [productId]
  );

  const primaryCat = catRows[0]
    ? {
        categoryId: Number(catRows[0].category_id),
        name: decodeHtmlEntities(String(catRows[0].name)),
      }
    : null;

  if (primaryCat) {
    product.categoryId = primaryCat.categoryId;
    product.categoryName = primaryCat.name;
  }

  // Related products: check oc_product_related first, fallback to same-category active products
  let [relatedRows] = await pool.query<RowDataPacket[]>(
    `
    SELECT
      p.product_id, p.model, p.image, p.price, p.quantity, pd.name, '' as description,
      (SELECT ps.price FROM oc_product_special ps WHERE ps.product_id = p.product_id LIMIT 1) AS special_price
    FROM oc_product_related pr
    JOIN oc_product p ON pr.related_id = p.product_id AND p.status = 1
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE pr.product_id = ?
    LIMIT 10
    `,
    [productId]
  );

  if (relatedRows.length === 0 && primaryCat) {
    [relatedRows] = await pool.query<RowDataPacket[]>(
      `
      SELECT DISTINCT
        p.product_id, p.model, p.image, p.price, p.quantity, pd.name, '' as description,
        (SELECT ps.price FROM oc_product_special ps WHERE ps.product_id = p.product_id LIMIT 1) AS special_price
      FROM oc_product_to_category p2c
      JOIN oc_product p ON p2c.product_id = p.product_id AND p.status = 1 AND p.image != '' AND p.price > 0
      JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
      WHERE p2c.category_id = ? AND p.product_id != ?
      ORDER BY p.product_id DESC
      LIMIT 10
      `,
      [primaryCat.categoryId, productId]
    );
  }

  return {
    product,
    primaryCategory: primaryCat,
    relatedProducts: relatedRows.map(mapProductRow),
  };
}

export async function searchProducts(query: string, page = 1, limit = 24) {
  const pool = getPool();
  const q = query.trim();
  const offset = (Math.max(1, page) - 1) * limit;

  if (!q) {
    const latest = await getLatestProducts(limit);
    return { products: latest, total: latest.length, page: 1, totalPages: 1 };
  }

  const like = `%${q}%`;
  const [[countRow]] = await pool.query<RowDataPacket[]>(
    `
    SELECT COUNT(*) as total
    FROM oc_product p
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE p.status = 1 AND p.price > 0
      AND (pd.name LIKE ? OR p.model LIKE ? OR pd.tag LIKE ? OR pd.description LIKE ?)
    `,
    [like, like, like, like]
  );

  const [rows] = await pool.query<RowDataPacket[]>(
    `
    SELECT
      p.product_id, p.model, p.image, p.price, p.quantity,
      pd.name, pd.description,
      (
        SELECT ps.price FROM oc_product_special ps
        WHERE ps.product_id = p.product_id
          AND (ps.date_start = '0000-00-00' OR ps.date_start <= NOW())
          AND (ps.date_end = '0000-00-00' OR ps.date_end >= NOW())
        ORDER BY ps.priority ASC, ps.price ASC LIMIT 1
      ) AS special_price
    FROM oc_product p
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE p.status = 1 AND p.price > 0
      AND (pd.name LIKE ? OR p.model LIKE ? OR pd.tag LIKE ? OR pd.description LIKE ?)
    ORDER BY (pd.name LIKE ?) DESC, p.product_id DESC
    LIMIT ? OFFSET ?
    `,
    [like, like, like, like, like, limit, offset]
  );

  const total = Number(countRow?.total || 0);
  return {
    products: rows.map(mapProductRow),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getAllInformationPages(): Promise<DbInformationPage[]> {
  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT i.information_id, id.title, id.description
    FROM oc_information i
    JOIN oc_information_description id ON i.information_id = id.information_id AND id.language_id = 1
    WHERE i.status = 1
    ORDER BY i.sort_order ASC, i.information_id ASC
  `);
  return rows.map((r) => ({
    informationId: Number(r.information_id),
    title: decodeHtmlEntities(String(r.title || "")),
    description: decodeHtmlEntities(String(r.description || "")),
  }));
}

export async function getInformationPage(id: number): Promise<DbInformationPage | null> {
  const pool = getPool();
  const [[row]] = await pool.query<RowDataPacket[]>(
    `
    SELECT i.information_id, id.title, id.description
    FROM oc_information i
    JOIN oc_information_description id ON i.information_id = id.information_id AND id.language_id = 1
    WHERE i.information_id = ? AND i.status = 1
    LIMIT 1
    `,
    [id]
  );
  if (!row) return null;
  return {
    informationId: Number(row.information_id),
    title: decodeHtmlEntities(String(row.title || "")),
    description: decodeHtmlEntities(String(row.description || "")),
  };
}

export async function getShippingConfig(): Promise<ShippingConfig> {
  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT \`key\`, \`value\`
    FROM oc_setting
    WHERE \`key\` IN ('shipping_flat_cost', 'shipping_flat_status', 'shipping_free_total', 'shipping_free_status')
  `);
  const map: Record<string, string> = {};
  for (const r of rows) map[String(r.key)] = String(r.value || "");
  return {
    flatCost: Number(map.shipping_flat_cost || 300),
    flatEnabled: map.shipping_flat_status !== "0",
    freeTotal: Number(map.shipping_free_total || 10000),
    freeEnabled: map.shipping_free_status !== "0",
  };
}

export async function getRazorpayCredentials(): Promise<{ keyId: string; keySecret: string }> {
  const envId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const envSecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (envId && envSecret) return { keyId: envId, keySecret: envSecret };

  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT \`key\`, \`value\`
    FROM oc_setting
    WHERE code = 'payment_razorpay' AND \`key\` IN ('payment_razorpay_key_id', 'payment_razorpay_key_secret')
  `);
  const map: Record<string, string> = {};
  for (const r of rows) map[String(r.key)] = String(r.value || "").trim();
  return {
    keyId: envId || map.payment_razorpay_key_id || "",
    keySecret: envSecret || map.payment_razorpay_key_secret || "",
  };
}

export async function validateCouponCode(code: string, subtotal: number) {
  const pool = getPool();
  const cleanCode = code.trim();
  if (!cleanCode) return { valid: false, message: "Please enter a coupon code." };

  const [[coupon]] = await pool.query<RowDataPacket[]>(
    `SELECT * FROM oc_coupon WHERE LOWER(code) = LOWER(?) AND status = 1 LIMIT 1`,
    [cleanCode]
  );

  if (!coupon) {
    return { valid: false, message: `Coupon "${cleanCode}" is invalid or inactive.` };
  }

  const minTotal = Number(coupon.total || 0);
  if (subtotal < minTotal) {
    return {
      valid: false,
      message: `Minimum order total of ₹${minTotal.toLocaleString("en-IN")} is required for ${coupon.code}.`,
    };
  }

  const type = String(coupon.type || "P");
  const discVal = Number(coupon.discount || 0);
  const discountAmount =
    type === "P" ? Math.round((subtotal * discVal) / 100) : Math.min(subtotal, Math.round(discVal));

  return {
    valid: true,
    couponId: Number(coupon.coupon_id),
    code: String(coupon.code),
    name: decodeHtmlEntities(String(coupon.name)),
    type,
    discountValue: discVal,
    discountAmount,
    freeShipping: Number(coupon.shipping || 0) === 1,
    message:
      Number(coupon.shipping || 0) === 1
        ? `Coupon ${coupon.code} applied (Free Shipping unlocked)!`
        : `Coupon ${coupon.code} applied (-₹${discountAmount.toLocaleString("en-IN")})!`,
  };
}

export async function getIndiaZones(): Promise<IndiaZone[]> {
  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT zone_id, name, code FROM oc_zone WHERE country_id = 99 AND status = 1 ORDER BY name ASC`
  );
  return rows.map((r) => ({
    zoneId: Number(r.zone_id),
    name: String(r.name),
    code: String(r.code),
  }));
}

export async function getActiveCouponsList() {
  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT coupon_id, name, code, type, discount, shipping, total FROM oc_coupon WHERE status = 1 ORDER BY total ASC`
  );
  return rows.map((r) => ({
    couponId: Number(r.coupon_id),
    name: decodeHtmlEntities(String(r.name)),
    code: String(r.code),
    type: String(r.type),
    discount: Number(r.discount),
    freeShipping: Number(r.shipping) === 1,
    minTotal: Number(r.total),
  }));
}
