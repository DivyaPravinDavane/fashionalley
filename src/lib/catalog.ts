import { RowDataPacket } from "mysql2";
import {
  getPool,
  resolveImageUrl,
  decodeHtmlEntities,
  getThemeImageSizes,
  ImageDimensions,
  ThemeImageSizes,
} from "./db";
import { DEFAULT_THEME_IMAGE_SIZES } from "./ocImage";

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
  thumbImages?: string[];
  popupImages?: string[];
  description: string;
  categoryId?: number;
  categoryName?: string;
}

export interface DbBannerSlide {
  id: number;
  image: string;
  url: string;
}

export interface DbHeroBannerSlide {
  bannerImageId: number;
  title: string;
  link: string;
  image: string;
  sortOrder: number;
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
  minOrderTotal: number;
  gstRate: number;
}

function normalizeCategoryName(raw: string): string {
  return raw
    .replace(/\bAcc+esor(?:y|ies)\b/gi, (m) =>
      m.toLowerCase().endsWith("y") ? "Accessory" : "Accessories"
    )
    .replace(/\bHair\s+Clwas\s+Clutches\b/gi, "Hair Claws & Clutches")
    .replace(/\s+/g, " ")
    .trim();
}

export interface IndiaZone {
  zoneId: number;
  name: string;
  code: string;
}

function mapProductRow(
  r: RowDataPacket,
  sizes: ThemeImageSizes = DEFAULT_THEME_IMAGE_SIZES,
  customDim?: ImageDimensions
): DbProduct {
  const basePrice = Math.round(Number(r.price || 0));
  const spec = r.special_price !== null && r.special_price !== undefined
    ? Math.round(Number(r.special_price))
    : null;
  const effectivePrice = spec !== null && spec > 0 && spec < basePrice ? spec : basePrice;
  const discountPercent =
    spec !== null && spec > 0 && spec < basePrice
      ? Math.round(((basePrice - spec) / basePrice) * 100)
      : 0;
  const imgUrl = resolveImageUrl(r.image, undefined, customDim || sizes.product);
  const thumbUrl = resolveImageUrl(r.image, undefined, sizes.thumb);
  const popupUrl = resolveImageUrl(r.image, undefined, sizes.popup);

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
    thumbImages: [thumbUrl],
    popupImages: [popupUrl],
    description: decodeHtmlEntities(String(r.description || "")),
    categoryId: r.category_id ? Number(r.category_id) : undefined,
    categoryName: r.category_name ? decodeHtmlEntities(String(r.category_name)) : undefined,
  };
}

interface CategoryNameImageRule {
  matchCategory: RegExp;
  defaultImage: string;
  acceptFallbackProduct: (prodName: string, prodImg: string) => boolean;
}

const CATEGORY_NAME_IMAGE_RULES: CategoryNameImageRule[] = [
  {
    matchCategory: /banana\s*clip/i,
    defaultImage: "catalog/IMG_6073 (1).PNG",
    acceptFallbackProduct: (prodName) => /banana\s*clip/i.test(prodName),
  },
  {
    matchCategory: /scrunchie/i,
    defaultImage: "catalog/IMG_6589.PNG",
    acceptFallbackProduct: (prodName, prodImg) =>
      /scrunchie/i.test(prodName) &&
      !/\bbow\b/i.test(prodName) &&
      !/IMG_2917\.PNG$/i.test(prodImg),
  },
  {
    matchCategory: /back\s*clip/i,
    defaultImage: "catalog/IMG_6255.PNG",
    acceptFallbackProduct: (prodName) => /back\s*clip/i.test(prodName),
  },
  {
    matchCategory: /ti[ck]\s*(tac|tok)/i,
    defaultImage: "catalog/IMG_6413.PNG",
    acceptFallbackProduct: (prodName) => /ti[ck]\s*(tac|tok)/i.test(prodName),
  },
  {
    matchCategory: /hair\s*clip|clip\s*card/i,
    defaultImage: "catalog/IMG_6831.PNG",
    acceptFallbackProduct: (prodName) => /\b(clip|pin)\b/i.test(prodName),
  },
  {
    matchCategory: /hair\s*band/i,
    defaultImage: "catalog/3 IMG_3480.PNG",
    acceptFallbackProduct: (prodName) => /hair\s*band/i.test(prodName),
  },
  {
    matchCategory: /claw|clutch/i,
    defaultImage: "catalog/IMG_3841.PNG",
    acceptFallbackProduct: (prodName) => /claw|clutch/i.test(prodName),
  },
  {
    matchCategory: /hair\s*pin/i,
    defaultImage: "catalog/IMG_6830.PNG",
    acceptFallbackProduct: (prodName) => /\bpin\b/i.test(prodName),
  },
  {
    matchCategory: /rubber\s*band/i,
    defaultImage: "catalog/IMG_6675.PNG",
    acceptFallbackProduct: (prodName) => /rubber\s*band/i.test(prodName),
  },
  {
    matchCategory: /juda/i,
    defaultImage: "catalog/IMG_6650.PNG",
    acceptFallbackProduct: (prodName) => /juda|stick|\bbun\b/i.test(prodName),
  },
  {
    matchCategory: /extension|\bbuns?\b/i,
    defaultImage: "catalog/41AyPZ3qxcL.jpg",
    acceptFallbackProduct: (prodName) => /extension|\bbuns?\b|pony/i.test(prodName),
  },
  {
    matchCategory: /gift\s*combo/i,
    defaultImage: "catalog/IMG_6915.PNG",
    acceptFallbackProduct: (prodName) => /gift|combo/i.test(prodName),
  },
  {
    matchCategory: /\bcomb\b/i,
    defaultImage: "/images/categories/comb.jpg",
    acceptFallbackProduct: (prodName) => /\bcomb\b/i.test(prodName),
  },
  {
    matchCategory: /eye\s*lash|eyelash/i,
    defaultImage: "/images/categories/eyelash.jpg",
    acceptFallbackProduct: (prodName) => /lash/i.test(prodName),
  },
  {
    matchCategory: /makeup\s*brush|\bbrush\b/i,
    defaultImage: "/images/categories/makeup-brush.svg",
    acceptFallbackProduct: (prodName) => /brush/i.test(prodName),
  },
  {
    matchCategory: /nail\s*art|\bnails?\b/i,
    defaultImage: "/images/categories/nail-art.jpg",
    acceptFallbackProduct: (prodName) => /nail/i.test(prodName),
  },
];

function resolveCategoryRowImage(
  categoryName: string,
  catImage: unknown,
  fallbackProductImage: unknown,
  fallbackProductName: unknown,
  sizes: ThemeImageSizes
): string {
  const direct = String(catImage || "").trim();
  if (direct) {
    return resolveImageUrl(direct, undefined, sizes.category);
  }
  const fallbackProd = String(fallbackProductImage || "").trim();
  const fallbackProdName = decodeHtmlEntities(String(fallbackProductName || ""));

  for (const rule of CATEGORY_NAME_IMAGE_RULES) {
    if (rule.matchCategory.test(categoryName)) {
      if (fallbackProd && rule.acceptFallbackProduct(fallbackProdName, fallbackProd)) {
        return resolveImageUrl(fallbackProd, undefined, sizes.product);
      }
      return resolveImageUrl(rule.defaultImage, undefined, sizes.product);
    }
  }

  if (fallbackProd) {
    return resolveImageUrl(fallbackProd, undefined, sizes.product);
  }
  return resolveImageUrl("");
}

export async function getCategoriesTree(): Promise<DbCategory[]> {
  const pool = getPool();
  const [sizes, [rows]] = await Promise.all([
    getThemeImageSizes(),
    pool.query<RowDataPacket[]>(`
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
      ) AS fallback_image,
      (
        SELECT pd.name
        FROM oc_category_path cp
        JOIN oc_product_to_category p2c ON cp.category_id = p2c.category_id
        JOIN oc_product p ON p2c.product_id = p.product_id AND p.status = 1 AND p.image != ''
        JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
        WHERE cp.path_id = c.category_id
        ORDER BY p.product_id DESC
        LIMIT 1
      ) AS fallback_product_name
    FROM oc_category c
    JOIN oc_category_description cd ON c.category_id = cd.category_id AND cd.language_id = 1
    WHERE c.status = 1
    ORDER BY c.parent_id ASC, c.sort_order ASC, cd.name ASC
  `),
  ]);

  const all: DbCategory[] = rows.map((r) => {
    const name = normalizeCategoryName(decodeHtmlEntities(String(r.name || "")));
    return {
      categoryId: Number(r.category_id),
      parentId: Number(r.parent_id),
      name,
      image: resolveCategoryRowImage(
        name,
        r.image,
        r.fallback_image,
        r.fallback_product_name,
        sizes
      ),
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
    } else if (cat.productCount > 0) {
      const parent = map.get(cat.parentId);
      if (parent) {
        parent.subcategories = parent.subcategories || [];
        parent.subcategories.push(cat);
      }
    }
  }
  return roots.filter((c) => c.productCount > 0 || (c.subcategories && c.subcategories.length > 0));
}

export async function getHomeBanners(): Promise<DbBannerSlide[]> {
  const pool = getPool();
  const [[modRow]] = await pool.query<RowDataPacket[]>(
    `SELECT setting FROM oc_module WHERE module_id = 367 LIMIT 1`
  );
  let sliderDim: ImageDimensions = { width: 1366, height: 450 };
  if (modRow?.setting) {
    try {
      const parsed = JSON.parse(String(modRow.setting));
      const w = Number(parsed.width);
      const h = Number(parsed.height);
      if (w > 0 && h > 0) sliderDim = { width: Math.round(w), height: Math.round(h) };
    } catch {
      // keep default 1366x450
    }
  }

  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT id, image, url
    FROM oc_so_homeslider
    WHERE module_id = 367 AND status = 1 AND image != ''
    ORDER BY position ASC
    LIMIT 6
  `);
  return rows.map((r) => ({
    id: Number(r.id),
    image: resolveImageUrl(r.image, undefined, sliderDim),
    url: String(r.url || "").trim(),
  }));
}

export async function getLatestProducts(
  limit = 12,
  options: { inStockOnly?: boolean } = {}
): Promise<DbProduct[]> {
  const pool = getPool();
  const stockClause = options.inStockOnly ? "AND p.quantity > 0" : "";
  const [sizes, [rows]] = await Promise.all([
    getThemeImageSizes(),
    pool.query<RowDataPacket[]>(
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
    ),
  ]);
  return rows.map((r) => mapProductRow(r, sizes));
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
    dimensions?: ImageDimensions;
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
    const modW = Number(setting.width);
    const modH = Number(setting.height);
    const dimensions =
      Number.isFinite(modW) && modW > 0 && Number.isFinite(modH) && modH > 0
        ? { width: Math.round(modW), height: Math.round(modH) }
        : undefined;

    parsedModules.push({
      moduleId: Number(row.module_id),
      name: displayName,
      limit,
      dimensions,
      productIds,
    });
  }

  if (parsedModules.length === 0 || allProductIds.size === 0) {
    return [];
  }

  const uniqueIds = Array.from(allProductIds);
  const prodPlaceholders = uniqueIds.map(() => "?").join(", ");

  const [sizes, [prodRows]] = await Promise.all([
    getThemeImageSizes(),
    pool.query<RowDataPacket[]>(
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
    ),
  ]);

  const rawRowMap = new Map<number, RowDataPacket>();
  for (const r of prodRows) {
    rawRowMap.set(Number(r.product_id), r);
  }

  const result: DbFeaturedModule[] = [];
  for (const mod of parsedModules) {
    const resolved = mod.productIds
      .map((id) => {
        const rawRow = rawRowMap.get(id);
        return rawRow ? mapProductRow(rawRow, sizes, mod.dimensions) : undefined;
      })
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
  const [sizes, [rows]] = await Promise.all([
    getThemeImageSizes(),
    pool.query<RowDataPacket[]>(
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
    ),
  ]);
  return rows.map((r) => mapProductRow(r, sizes));
}

export async function getCategoryPageData(
  categoryId: number,
  options: { sort?: string; page?: number; limit?: number; minPrice?: number; maxPrice?: number } = {}
) {
  const pool = getPool();
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(48, Math.max(8, options.limit || 24));
  const offset = (page - 1) * limit;

  const sizes = await getThemeImageSizes();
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
      ) AS fallback_image,
      (
        SELECT pd.name
        FROM oc_category_path cp
        JOIN oc_product_to_category p2c ON cp.category_id = p2c.category_id
        JOIN oc_product p ON p2c.product_id = p.product_id AND p.status = 1 AND p.image != ''
        JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
        WHERE cp.path_id = c.category_id
        ORDER BY p.product_id DESC LIMIT 1
      ) AS fallback_product_name
    FROM oc_category c
    JOIN oc_category_description cd ON c.category_id = cd.category_id AND cd.language_id = 1
    WHERE c.parent_id = ? AND c.status = 1
    ORDER BY c.sort_order ASC, cd.name ASC
    `,
    [categoryId]
  );

  const subcategories: DbCategory[] = subRows
    .map((r) => {
      const name = normalizeCategoryName(decodeHtmlEntities(String(r.name || "")));
      return {
        categoryId: Number(r.category_id),
        parentId: Number(r.parent_id),
        name,
        image: resolveCategoryRowImage(
          name,
          r.image,
          r.fallback_image,
          r.fallback_product_name,
          sizes
        ),
        productCount: Number(r.product_count || 0),
      };
    })
    .filter((sub) => sub.productCount > 0);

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
      image: resolveImageUrl(catRow.image, undefined, sizes.category),
    },
    parentCategory,
    subcategories,
    products: prodRows.map((r) => mapProductRow(r, sizes)),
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
  const [sizes, [[row]]] = await Promise.all([
    getThemeImageSizes(),
    pool.query<RowDataPacket[]>(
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
    ),
  ]);

  if (!row) return null;

  const product = mapProductRow(row, sizes, sizes.product);

  // Extra gallery images from oc_product_image
  const [imgRows] = await pool.query<RowDataPacket[]>(
    `SELECT image FROM oc_product_image WHERE product_id = ? AND image != '' ORDER BY sort_order ASC`,
    [productId]
  );
  const rawGallery = Array.from(
    new Set(
      [String(row.image || "").trim(), ...imgRows.map((ir) => String(ir.image || "").trim())].filter(
        Boolean
      )
    )
  );
  if (rawGallery.length > 0) {
    product.images = rawGallery.map((rel, idx) =>
      resolveImageUrl(rel, undefined, idx === 0 ? sizes.product : sizes.additional)
    );
    product.thumbImages = rawGallery.map((rel) =>
      resolveImageUrl(rel, undefined, sizes.thumb)
    );
    product.popupImages = rawGallery.map((rel) =>
      resolveImageUrl(rel, undefined, sizes.popup)
    );
  }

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
    relatedProducts: relatedRows.map((r) => mapProductRow(r, sizes, sizes.related)),
  };
}

const SEARCH_SYNONYM_GROUPS: string[][] = [
  ["scrunchy", "scrunchie", "scrunchies", "scrunchi", "scrunch"],
  ["claw", "claws", "clwa", "clwas", "clutch", "clutches", "clutcher", "clutchers"],
  ["tictac", "tic-tac", "tiktac", "tik-tac"],
  ["hairband", "hairbands", "headband", "headbands", "band", "bands"],
  ["rubberband", "rubberbands", "rubber"],
  ["hairpin", "hairpins", "pin", "pins", "bobby"],
  ["hairclip", "hairclips", "clip", "clips"],
  ["bead", "beads", "beat", "beats"],
  ["piece", "pieces", "peace", "pc", "pcs"],
  ["bow", "bows", "ribbon", "ribbons"],
  ["juda", "bun", "buns", "extension", "extensions"],
  ["accessory", "accessories", "acccesories", "accesories"],
  ["gift", "combo", "combos", "set", "sets", "hamper"],
];

function expandSearchToken(token: string): string[] {
  const lower = token.toLowerCase().trim();
  const variants = new Set<string>([lower]);

  // Basic English plural / singular / -y <-> -ies stemming
  if (lower.length >= 4 && lower.endsWith("ies")) {
    variants.add(lower.slice(0, -3) + "y");
    variants.add(lower.slice(0, -3) + "ie");
    variants.add(lower.slice(0, -3) + "i");
  } else if (lower.length >= 4 && lower.endsWith("y")) {
    variants.add(lower.slice(0, -1) + "ie");
    variants.add(lower.slice(0, -1) + "ies");
    variants.add(lower.slice(0, -1) + "i");
  } else if (lower.length >= 4 && lower.endsWith("es")) {
    variants.add(lower.slice(0, -2));
    variants.add(lower.slice(0, -1));
  } else if (lower.length >= 4 && lower.endsWith("s")) {
    variants.add(lower.slice(0, -1));
  } else if (lower.length >= 4 && lower.endsWith("ie")) {
    variants.add(lower + "s");
    variants.add(lower.slice(0, -2) + "y");
  }

  for (const group of SEARCH_SYNONYM_GROUPS) {
    if (group.includes(lower)) {
      for (const syn of group) variants.add(syn);
    }
  }

  return Array.from(variants).filter((v) => v.length >= 2);
}

export async function searchProducts(query: string, page = 1, limit = 24) {
  const pool = getPool();
  const q = query.trim();
  const offset = (Math.max(1, page) - 1) * limit;

  if (!q) {
    const latest = await getLatestProducts(limit);
    return { products: latest, total: latest.length, page: 1, totalPages: 1 };
  }

  const rawTokens = q
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 1)
    .slice(0, 6);

  const tokenClauses: string[] = [];
  const tokenParams: string[] = [];

  for (const tok of rawTokens) {
    const variants = expandSearchToken(tok);
    const orParts: string[] = [];
    for (const v of variants) {
      const likeV = `%${v}%`;
      orParts.push(
        "LOWER(pd.name) LIKE ? OR LOWER(p.model) LIKE ? OR LOWER(pd.tag) LIKE ? OR LOWER(pd.description) LIKE ?"
      );
      tokenParams.push(likeV, likeV, likeV, likeV);
    }
    if (orParts.length > 0) {
      tokenClauses.push(`(${orParts.join(" OR ")})`);
    }
  }

  const fullLike = `%${q.toLowerCase()}%`;
  const whereMatch =
    tokenClauses.length > 0
      ? tokenClauses.join(" AND ")
      : "(LOWER(pd.name) LIKE ? OR LOWER(p.model) LIKE ?)";
  const whereParams =
    tokenClauses.length > 0 ? tokenParams : [fullLike, fullLike];

  const [[countRow]] = await pool.query<RowDataPacket[]>(
    `
    SELECT COUNT(*) as total
    FROM oc_product p
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE p.status = 1 AND p.price > 0 AND UPPER(p.model) != 'TEST102'
      AND (${whereMatch})
    `,
    whereParams
  );

  const [sizes, [rows]] = await Promise.all([
    getThemeImageSizes(),
    pool.query<RowDataPacket[]>(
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
      WHERE p.status = 1 AND p.price > 0 AND UPPER(p.model) != 'TEST102'
        AND (${whereMatch})
      ORDER BY (LOWER(p.model) = ?) DESC, (LOWER(p.model) LIKE ?) DESC, (LOWER(pd.name) LIKE ?) DESC, p.quantity DESC, p.product_id DESC
      LIMIT ? OFFSET ?
      `,
      [...whereParams, q.toLowerCase(), fullLike, fullLike, limit, offset]
    ),
  ]);

  const total = Number(countRow?.total || 0);
  return {
    products: rows.map((r) => mapProductRow(r, sizes)),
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
    WHERE i.status = 1 AND i.information_id != 6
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
  const [[rows], [taxRows]] = await Promise.all([
    pool.query<RowDataPacket[]>(`
      SELECT \`key\`, \`value\`
      FROM oc_setting
      WHERE \`key\` IN (
        'shipping_flat_cost',
        'shipping_flat_status',
        'shipping_free_total',
        'shipping_free_status',
        'config_min_order_total',
        'fa_min_order_total'
      )
    `),
    pool
      .query<RowDataPacket[]>(
        `SELECT rate FROM oc_tax_rate WHERE tax_rate_id = 89 OR LOWER(name) LIKE '%gst5%' LIMIT 1`
      )
      .catch(() => [[] as RowDataPacket[]]),
  ]);

  const map: Record<string, string> = {};
  for (const r of rows) map[String(r.key)] = String(r.value || "");

  const envMin = Number(process.env.MIN_ORDER_TOTAL || 0);
  const dbMin = Number(map.config_min_order_total || map.fa_min_order_total || 0);
  const minOrderTotal = dbMin > 0 ? dbMin : envMin > 0 ? envMin : 3000;

  const dbGst = Number(taxRows[0]?.rate || 0);
  const gstRate = dbGst > 0 ? dbGst : 5;

  return {
    flatCost: Number(map.shipping_flat_cost || 300),
    flatEnabled: map.shipping_flat_status !== "0",
    freeTotal: Number(map.shipping_free_total || 10000),
    freeEnabled: map.shipping_free_status !== "0",
    minOrderTotal,
    gstRate,
  };
}

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.SITE_URL ||
  "https://new.fashionalley.co.in/"
).replace(/\/+$/, "/");

export async function getRazorpayCredentials(): Promise<{
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  orderStatusId: number;
}> {
  const envId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const envSecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  const envWebhook = (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();

  let map: Record<string, string> = {};
  if (!envId || !envSecret || !envWebhook) {
    try {
      const pool = getPool();
      const [rows] = await pool.query<RowDataPacket[]>(`
        SELECT \`key\`, \`value\`
        FROM oc_setting
        WHERE code = 'payment_razorpay'
          AND \`key\` IN (
            'payment_razorpay_key_id',
            'payment_razorpay_key_secret',
            'payment_razorpay_webhook_secret',
            'payment_razorpay_order_status_id'
          )
      `);
      for (const r of rows) map[String(r.key)] = String(r.value || "").trim();
    } catch {
      map = {};
    }
  }

  const parsedStatusId = Number(map.payment_razorpay_order_status_id || 1);
  return {
    keyId: envId || map.payment_razorpay_key_id || "",
    keySecret: envSecret || map.payment_razorpay_key_secret || "",
    webhookSecret: envWebhook || map.payment_razorpay_webhook_secret || "",
    orderStatusId: Number.isFinite(parsedStatusId) && parsedStatusId > 0 ? parsedStatusId : 1,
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

export async function getHeroBannerSlides(
  bannerName = "New Site Hero"
): Promise<DbHeroBannerSlide[]> {
  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    `
    SELECT bi.banner_image_id, bi.title, bi.link, bi.image, bi.sort_order
    FROM oc_banner b
    JOIN oc_banner_image bi ON bi.banner_id = b.banner_id AND bi.language_id = 1
    WHERE b.status = 1 AND LOWER(b.name) = LOWER(?)
    ORDER BY bi.sort_order ASC, bi.banner_image_id ASC
    `,
    [bannerName]
  );

  return rows
    .map((r) => {
      const rawImg = String(r.image || "").trim();
      return {
        bannerImageId: Number(r.banner_image_id),
        title: decodeHtmlEntities(String(r.title || "")).trim(),
        link: decodeHtmlEntities(String(r.link || "")).trim(),
        image: rawImg ? resolveImageUrl(rawImg) : "",
        sortOrder: Number(r.sort_order || 0),
      };
    })
    .filter((r) => r.title.length > 0);
}
