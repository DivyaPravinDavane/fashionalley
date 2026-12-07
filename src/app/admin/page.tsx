"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  Package,
  FolderTree,
  ShoppingBag,
  Tag,
  FileText,
  Plus,
  Save,
  LogOut,
  Loader2,
  Trash2,
} from "lucide-react";
import { handleOcImageError } from "@/lib/ocImage";

interface AdminUser {
  userId: number;
  username: string;
  firstname: string;
  lastname: string;
}

interface AdminProduct {
  productId: number;
  name: string;
  model: string;
  image: string;
  previewUrl: string;
  price: number;
  quantity: number;
  status: number;
  categoryId: number;
  description: string;
}

interface AdminCategory {
  categoryId: number;
  parentId: number;
  name: string;
  image: string;
  status: number;
}

interface AdminOrder {
  order_id: number;
  firstname: string;
  lastname: string;
  email: string;
  total: number;
  order_status_id: number;
  status_name: string;
  payment_method: string;
  payment_company?: string;
  gst_number?: string;
  date_added: string;
}

interface AdminCoupon {
  coupon_id: number;
  name: string;
  code: string;
  type: string;
  discount: number;
  shipping: number;
  total: number;
  status: number;
}

interface AdminInfo {
  informationId: number;
  title: string;
  description: string;
}

export default function AdminDashboardPage() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<
    "products" | "categories" | "orders" | "settings" | "info"
  >("products");
  const [toast, setToast] = useState<string | null>(null);

  // Data states
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [prodSearch, setProdSearch] = useState("");
  const [editingProduct, setEditingProduct] = useState<Partial<AdminProduct> | null>(
    null
  );

  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [newCatName, setNewCatName] = useState("");
  const [newCatParent, setNewCatParent] = useState(0);
  const [newCatImage, setNewCatImage] = useState("");

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [statuses, setStatuses] = useState<{ order_status_id: number; name: string }[]>([]);

  const [shippingFlat, setShippingFlat] = useState(300);
  const [shippingFree, setShippingFree] = useState(10000);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [newCoupon, setNewCoupon] = useState({
    code: "",
    name: "",
    type: "P",
    discount: 10,
    minTotal: 0,
    freeShipping: false,
  });

  const [infos, setInfos] = useState<AdminInfo[]>([]);
  const [selectedInfo, setSelectedInfo] = useState<AdminInfo | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const loadAll = useCallback(async () => {
    const [pRes, cRes, oRes, sRes] = await Promise.all([
      fetch(`/api/admin/products?q=${encodeURIComponent(prodSearch)}`),
      fetch("/api/admin/categories"),
      fetch("/api/admin/orders"),
      fetch("/api/admin/settings"),
    ]);
    if (pRes.ok) {
      const pd = await pRes.json();
      setProducts(pd.products || []);
    }
    if (cRes.ok) {
      const cd = await cRes.json();
      setCategories(cd.categories || []);
    }
    if (oRes.ok) {
      const od = await oRes.json();
      setOrders(od.orders || []);
      setStatuses(od.statuses || []);
    }
    if (sRes.ok) {
      const sd = await sRes.json();
      if (sd.shipping) {
        setShippingFlat(sd.shipping.flatCost);
        setShippingFree(sd.shipping.freeTotal);
      }
      setCoupons(sd.coupons || []);
      setInfos(sd.infos || []);
      if (sd.infos?.length && !selectedInfo) setSelectedInfo(sd.infos[0]);
    }
  }, [prodSearch, selectedInfo]);

  useEffect(() => {
    fetch("/api/admin/auth")
      .then((r) => r.json())
      .then((d) => {
        setAdmin(d.admin || null);
        if (d.admin) loadAll();
      })
      .finally(() => setChecking(false));
  }, [loadAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || "Invalid credentials");
      return;
    }
    setAdmin(data.admin);
    loadAll();
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAdmin(null);
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const isNew = !editingProduct.productId;
    const res = await fetch("/api/admin/products", {
      method: isNew ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingProduct),
    });
    if (res.ok) {
      notify(isNew ? "Product created in MySQL!" : "Product updated in MySQL!");
      setEditingProduct(null);
      loadAll();
    }
  };

  const disableProduct = async (productId: number) => {
    await fetch(`/api/admin/products?productId=${productId}`, { method: "DELETE" });
    notify("Product disabled in oc_product");
    loadAll();
  };

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newCatName,
        parentId: newCatParent,
        image: newCatImage,
      }),
    });
    if (res.ok) {
      notify("Category saved to MySQL!");
      setNewCatName("");
      setNewCatImage("");
      loadAll();
    }
  };

  const updateOrderStatus = async (orderId: number, orderStatusId: number) => {
    const res = await fetch("/api/admin/orders", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, orderStatusId }),
    });
    if (res.ok) {
      notify(`Order #${orderId} status updated in MySQL!`);
      loadAll();
    }
  };

  const saveShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "shipping",
        flatCost: shippingFlat,
        freeTotal: shippingFree,
      }),
    });
    if (res.ok) notify("Live shipping rates updated in oc_setting!");
  };

  const addCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "coupon", ...newCoupon }),
    });
    if (res.ok) {
      notify("Coupon created in oc_coupon!");
      setNewCoupon({
        code: "",
        name: "",
        type: "P",
        discount: 10,
        minTotal: 0,
        freeShipping: false,
      });
      loadAll();
    }
  };

  const toggleCoupon = async (couponId: number, status: number) => {
    await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggleCoupon", couponId, status: status ? 0 : 1 }),
    });
    loadAll();
  };

  const saveInfoPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInfo) return;
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "info", ...selectedInfo }),
    });
    if (res.ok) {
      notify("Information page updated in MySQL!");
      loadAll();
    }
  };

  if (checking) {
    return (
      <div className="py-20 text-center text-sm text-cocoa/70 flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Checking admin session...</span>
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="p-8 rounded-3xl bg-white/95 border border-blush shadow-luxe space-y-5">
          <div className="text-center">
            <ShieldCheck className="w-10 h-10 text-espresso mx-auto mb-2" />
            <h1 className="font-serif text-3xl text-espresso">Admin Backend</h1>
            <p className="text-xs text-cocoa/70 mt-1">
              Sign in with your OpenCart <code className="text-espresso font-semibold">oc_user</code> credentials to manage live MySQL data.
            </p>
          </div>
          <form onSubmit={handleLogin} className="space-y-3.5">
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Admin Username"
              className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin Password"
              className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none"
            />
            {authError && (
              <p className="text-xs text-rose-700 bg-rose-50 px-3 py-2 rounded-xl border border-rose-200">
                {authError}
              </p>
            )}
            <button
              type="submit"
              className="w-full py-3.5 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider hover:bg-cocoa"
            >
              Sign In to Admin
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10">
      {toast && (
        <div className="fixed bottom-6 left-6 z-50 px-5 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold shadow-luxe">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-blush/60 mb-7">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
            LIVE MYSQL BACKEND · {admin.username}
          </span>
          <h1 className="mt-1 font-serif text-3xl text-espresso">
            Fashion Alley Store Manager
          </h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-blush text-xs font-semibold text-espresso hover:bg-blush-soft self-start"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-7">
        {[
          { id: "products", label: "Products", icon: Package },
          { id: "categories", label: "Categories", icon: FolderTree },
          { id: "orders", label: "Orders", icon: ShoppingBag },
          { id: "settings", label: "Coupons & Shipping", icon: Tag },
          { id: "info", label: "Information Pages", icon: FileText },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-colors ${
                tab === t.id
                  ? "bg-espresso text-ivory"
                  : "bg-white border border-blush text-espresso hover:bg-blush-soft"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: PRODUCTS */}
      {tab === "products" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex gap-2">
              <input
                type="text"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Search products by name or SKU..."
                className="px-4 py-2 rounded-full bg-white border border-blush text-xs w-64 focus:outline-none"
              />
              <button
                type="button"
                onClick={loadAll}
                className="px-4 py-2 rounded-full bg-blush-soft text-xs font-semibold text-espresso"
              >
                Filter
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditingProduct({
                  name: "",
                  model: "FA-NEW",
                  price: 299,
                  quantity: 20,
                  status: 1,
                  image: "catalog/IMG_6915.PNG",
                  categoryId: categories[0]?.categoryId || 78,
                  description: "",
                })
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-espresso text-ivory text-xs font-semibold self-start"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Product</span>
            </button>
          </div>

          {editingProduct && (
            <form
              onSubmit={saveProduct}
              className="p-6 rounded-3xl bg-white border border-blush shadow-soft space-y-4"
            >
              <h2 className="font-serif text-xl text-espresso">
                {editingProduct.productId
                  ? `Edit Product #${editingProduct.productId}`
                  : "New Product"}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={editingProduct.name || ""}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  placeholder="Product Name"
                  className="px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  required
                  value={editingProduct.model || ""}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, model: e.target.value })
                  }
                  placeholder="Model / SKU"
                  className="px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-xs"
                />
                <input
                  type="number"
                  required
                  value={editingProduct.price ?? 0}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                  }
                  placeholder="Price (INR)"
                  className="px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-xs"
                />
                <input
                  type="number"
                  required
                  value={editingProduct.quantity ?? 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      quantity: Number(e.target.value),
                    })
                  }
                  placeholder="Stock Quantity"
                  className="px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-xs"
                />
                <select
                  value={editingProduct.categoryId || 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      categoryId: Number(e.target.value),
                    })
                  }
                  className="px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-xs"
                >
                  {categories.map((c) => (
                    <option key={c.categoryId} value={c.categoryId}>
                      {c.parentId > 0 ? `↳ ${c.name}` : c.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={editingProduct.image || ""}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, image: e.target.value })
                }
                placeholder="Image relative path (e.g. catalog/IMG_6915.PNG)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-xs"
              />
              <textarea
                rows={3}
                value={editingProduct.description || ""}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, description: e.target.value })
                }
                placeholder="Description"
                className="w-full px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-xs"
              />
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-espresso text-ivory text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save to MySQL</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-5 py-2.5 rounded-full bg-blush-soft text-espresso text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="rounded-3xl bg-white/90 border border-blush/55 overflow-x-auto shadow-card">
            <table className="w-full text-left text-xs">
              <thead className="bg-blush-soft/75 text-espresso font-semibold">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Qty</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/40">
                {products.map((p) => (
                  <tr key={p.productId} className="hover:bg-ivory/70">
                    <td className="py-3 px-4 flex items-center gap-3">
                      <img
                        src={p.previewUrl}
                        alt=""
                        onError={handleOcImageError}
                        className="w-10 h-10 rounded-lg object-cover bg-blush-soft shrink-0"
                      />
                      <span className="font-medium text-espresso line-clamp-1">
                        {p.name}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-cocoa/70">{p.model}</td>
                    <td className="py-3 px-4 font-bold text-espresso">
                      ₹{Math.round(p.price)}
                    </td>
                    <td className="py-3 px-4">{p.quantity}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          p.status
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {p.status ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setEditingProduct(p)}
                        className="px-3 py-1 rounded-full bg-blush-soft text-espresso font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => disableProduct(p.productId)}
                        className="p-1.5 text-cocoa/50 hover:text-rose-700"
                        aria-label="Disable product"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: CATEGORIES */}
      {tab === "categories" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={createCategory}
            className="lg:col-span-4 p-6 rounded-3xl bg-white border border-blush shadow-card space-y-4"
          >
            <h2 className="font-serif text-xl text-espresso">
              Add Category / SubCategory
            </h2>
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Category Name"
              className="w-full px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-xs"
            />
            <select
              value={newCatParent}
              onChange={(e) => setNewCatParent(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-xs"
            >
              <option value={0}>Top-Level Category</option>
              {categories
                .filter((c) => c.parentId === 0)
                .map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    Parent: {c.name}
                  </option>
                ))}
            </select>
            <input
              type="text"
              value={newCatImage}
              onChange={(e) => setNewCatImage(e.target.value)}
              placeholder="Image path (e.g. catalog/404/banner1-1.jpg)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-xs"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-full bg-espresso text-ivory text-xs font-semibold"
            >
              Create Category
            </button>
          </form>

          <div className="lg:col-span-8 rounded-3xl bg-white border border-blush/55 p-5 shadow-card space-y-2 max-h-[540px] overflow-y-auto">
            {categories.map((c) => (
              <div
                key={c.categoryId}
                className="flex items-center justify-between py-2 px-3 rounded-xl hover:bg-ivory text-xs"
              >
                <span className="font-medium text-espresso">
                  {c.parentId > 0 ? `↳ ${c.name}` : c.name}{" "}
                  <span className="text-cocoa/50">(#{c.categoryId})</span>
                </span>
                <span className="text-cocoa/60">{c.status ? "Active" : "Hidden"}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: ORDERS */}
      {tab === "orders" && (
        <div className="rounded-3xl bg-white border border-blush/55 overflow-x-auto shadow-card">
          <table className="w-full text-left text-xs">
            <thead className="bg-blush-soft/75 text-espresso font-semibold">
              <tr>
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Total</th>
                <th className="py-3 px-4">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blush/40">
              {orders.map((o) => (
                <tr key={o.order_id} className="hover:bg-ivory/70">
                  <td className="py-3 px-4 font-bold text-espresso">#{o.order_id}</td>
                  <td className="py-3 px-4">
                    <div>
                      {o.firstname} {o.lastname}
                    </div>
                    <div className="text-[11px] text-cocoa/60">{o.email}</div>
                    {(o.payment_company || o.gst_number) && (
                      <div className="text-[10.5px] font-semibold text-espresso mt-0.5">
                        {o.payment_company ? o.payment_company : ""}
                        {o.payment_company && o.gst_number ? " · " : ""}
                        {o.gst_number ? `GST: ${o.gst_number}` : ""}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4">{o.payment_method}</td>
                  <td className="py-3 px-4 font-bold">
                    ₹{Math.round(Number(o.total)).toLocaleString("en-IN")}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={o.order_status_id}
                      onChange={(e) =>
                        updateOrderStatus(o.order_id, Number(e.target.value))
                      }
                      className="px-3 py-1.5 rounded-full bg-blush-soft text-espresso font-semibold text-xs"
                    >
                      {statuses.map((st) => (
                        <option key={st.order_status_id} value={st.order_status_id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: COUPONS & SHIPPING */}
      {tab === "settings" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <form
            onSubmit={saveShipping}
            className="p-6 rounded-3xl bg-white border border-blush shadow-card space-y-4"
          >
            <h2 className="font-serif text-xl text-espresso">Live Shipping Rates</h2>
            <div>
              <label className="block text-xs text-cocoa/70 mb-1">
                Flat Shipping Cost (₹)
              </label>
              <input
                type="number"
                value={shippingFlat}
                onChange={(e) => setShippingFlat(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-cocoa/70 mb-1">
                Free Shipping Minimum Cart Total (₹)
              </label>
              <input
                type="number"
                value={shippingFree}
                onChange={(e) => setShippingFree(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-ivory border border-blush text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold"
            >
              Update Shipping in MySQL
            </button>
          </form>

          <div className="p-6 rounded-3xl bg-white border border-blush shadow-card space-y-4">
            <h2 className="font-serif text-xl text-espresso">Create Coupon</h2>
            <form onSubmit={addCoupon} className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newCoupon.code}
                onChange={(e) =>
                  setNewCoupon({ ...newCoupon, code: e.target.value })
                }
                placeholder="Code (e.g. SAVE15)"
                className="px-3.5 py-2 rounded-xl bg-ivory border border-blush text-xs"
              />
              <input
                type="number"
                required
                value={newCoupon.discount}
                onChange={(e) =>
                  setNewCoupon({ ...newCoupon, discount: Number(e.target.value) })
                }
                placeholder="Discount (%)"
                className="px-3.5 py-2 rounded-xl bg-ivory border border-blush text-xs"
              />
              <input
                type="number"
                value={newCoupon.minTotal}
                onChange={(e) =>
                  setNewCoupon({ ...newCoupon, minTotal: Number(e.target.value) })
                }
                placeholder="Min Order (₹)"
                className="px-3.5 py-2 rounded-xl bg-ivory border border-blush text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-espresso text-ivory text-xs font-semibold"
              >
                Add Coupon
              </button>
            </form>

            <div className="space-y-2 pt-2 border-t border-blush/40">
              {coupons.map((c) => (
                <div
                  key={c.coupon_id}
                  className="flex items-center justify-between text-xs py-1.5"
                >
                  <span>
                    <strong className="text-espresso">{c.code}</strong> · {Number(c.discount)}
                    {c.type === "P" ? "%" : "₹"} (Min ₹{Math.round(Number(c.total))})
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleCoupon(c.coupon_id, c.status)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                      c.status
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {c.status ? "Active" : "Inactive"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: INFO PAGES */}
      {tab === "info" && selectedInfo && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 rounded-3xl bg-white border border-blush p-4 space-y-1.5">
            {infos.map((inf) => (
              <button
                key={inf.informationId}
                type="button"
                onClick={() => setSelectedInfo(inf)}
                className={`w-full text-left px-4 py-2.5 rounded-xl text-xs font-medium ${
                  selectedInfo.informationId === inf.informationId
                    ? "bg-espresso text-ivory"
                    : "text-espresso hover:bg-blush-soft"
                }`}
              >
                {inf.title}
              </button>
            ))}
          </div>
          <form
            onSubmit={saveInfoPage}
            className="lg:col-span-8 p-6 rounded-3xl bg-white border border-blush shadow-card space-y-4"
          >
            <input
              type="text"
              value={selectedInfo.title}
              onChange={(e) =>
                setSelectedInfo({ ...selectedInfo, title: e.target.value })
              }
              className="w-full px-4 py-2.5 rounded-xl bg-ivory border border-blush text-sm font-medium"
            />
            <textarea
              rows={10}
              value={selectedInfo.description}
              onChange={(e) =>
                setSelectedInfo({ ...selectedInfo, description: e.target.value })
              }
              className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-xs font-mono"
            />
            <button
              type="submit"
              className="px-6 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold"
            >
              Save Info Page to MySQL
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
