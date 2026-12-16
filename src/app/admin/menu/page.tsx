"use client";

import * as React from "react";
import { Plus, Edit3, CheckCircle2, Ban } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { useAdminAuth } from "@/components/admin/AdminShell";
import { useToast } from "@/components/ui/toast";
import { formatINR, toPaise } from "@/lib/domain/money";
import type { CategoryDoc, ProductStatus } from "@/lib/domain/types";
import type { EnrichedProduct } from "@/lib/services/catalog.service";

export default function AdminMenuPage() {
  const { hasPerm } = useAdminAuth();
  const { toast } = useToast();
  const [categories, setCategories] = React.useState<CategoryDoc[]>([]);
  const [products, setProducts] = React.useState<EnrichedProduct[]>([]);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = React.useState<ProductStatus>("out_of_stock");

  const [catModal, setCatModal] = React.useState(false);
  const [catName, setCatName] = React.useState("");
  const [catDesc, setCatDesc] = React.useState("");

  const [prodModal, setProdModal] = React.useState<EnrichedProduct | "new" | null>(null);
  const [name, setName] = React.useState("");
  const [categoryId, setCategoryId] = React.useState("");
  const [shortDesc, setShortDesc] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [priceRupees, setPriceRupees] = React.useState("399");
  const [servingSize, setServingSize] = React.useState("200g jar");
  const [ingredients, setIngredients] = React.useState("");
  const [allergens, setAllergens] = React.useState("Dairy, Gluten (Wheat)");
  const [imageUrl, setImageUrl] = React.useState("/images/products/classic-tiramisu.jpg");
  const [status, setStatus] = React.useState<ProductStatus>("available");
  const [prepTime, setPrepTime] = React.useState("35");
  const [codAllowed, setCodAllowed] = React.useState(true);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/products", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setCategories(d.categories ?? []);
      setProducts(d.products ?? []);
      if (!categoryId && d.categories?.[0]) setCategoryId(d.categories[0]._id);
    }
  }, [categoryId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  function openEdit(p: EnrichedProduct) {
    setProdModal(p);
    setName(p.name);
    setCategoryId(p.categoryId);
    setShortDesc(p.shortDescription);
    setDesc(p.description);
    setPriceRupees(String(p.basePricePaise / 100));
    setServingSize(p.servingSize);
    setIngredients(p.ingredients);
    setAllergens(p.allergens.join(", "));
    setImageUrl(p.images[0] ?? "/images/products/classic-tiramisu.jpg");
    setStatus(p.status);
    setPrepTime(String(p.prepTimeMinutes));
    setCodAllowed(p.codAllowed);
  }

  function openNew() {
    setProdModal("new");
    setName("");
    setShortDesc("");
    setDesc("");
    setPriceRupees("399");
    setServingSize("200g jar");
    setIngredients("Mascarpone cheese, fresh cream, espresso, vegetarian sponge, Dutch cocoa.");
    setAllergens("Dairy, Gluten (Wheat)");
    setImageUrl("/images/products/classic-tiramisu.jpg");
    setStatus("available");
    setPrepTime("35");
    setCodAllowed(true);
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    const body = {
      name,
      categoryId,
      shortDescription: shortDesc,
      description: desc,
      basePricePaise: toPaise(Number(priceRupees)),
      images: [imageUrl],
      isEggless: true,
      isPureVeg: true,
      dietaryTags: ["Eggless", "Pure Vegetarian"],
      allergens: allergens.split(",").map((s) => s.trim()).filter(Boolean),
      ingredients,
      servingSize,
      prepTimeMinutes: Number(prepTime) || 35,
      status,
      codAllowed,
    };

    const isNew = prodModal === "new";
    const res = await fetch(
      isNew ? "/api/admin/products" : `/api/admin/products/${(prodModal as EnrichedProduct)._id}`,
      {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );
    const j = await res.json();
    if (!res.ok) {
      toast(j.error ?? "Failed to save product", "error");
      return;
    }
    toast(isNew ? "Product created!" : "Product updated!", "success");
    setProdModal(null);
    await load();
  }

  async function toggleCategoryStatus(cat: CategoryDoc) {
    const next = cat.status === "active" ? "temporarily_unavailable" : "active";
    const res = await fetch(`/api/admin/categories/${cat._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      toast(`Category "${cat.name}" marked ${next}`, "success");
      await load();
    }
  }

  async function createCategory(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: catName, description: catDesc, status: "active", sortOrder: categories.length + 1 }),
    });
    if (res.ok) {
      setCatName("");
      setCatDesc("");
      setCatModal(false);
      toast("Category created", "success");
      await load();
    }
  }

  async function handleBulkUpdate() {
    if (selectedIds.length === 0) return;
    const res = await fetch("/api/admin/products/bulk-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productIds: selectedIds, status: bulkStatus }),
    });
    if (res.ok) {
      toast(`Updated ${selectedIds.length} products`, "success");
      setSelectedIds([]);
      await load();
    }
  }

  async function handleImageUpload(file: File) {
    const form = new FormData();
    form.append("file", file);
    form.append("prefix", "product");
    const res = await fetch("/api/admin/uploads", { method: "POST", body: form });
    const j = await res.json();
    if (res.ok && j.url) {
      setImageUrl(j.url);
      toast("Image uploaded!", "success");
    } else {
      toast(j.error ?? "Upload failed", "error");
    }
  }

  const canManage = hasPerm("menu:manage");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Menu & Products
          </h1>
          <p className="text-xs text-[#725A4E]">
            Manage eggless dessert categories, prices, allergens, images, and bulk availability.
          </p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setCatModal(true)}>
              + Category
            </Button>
            <Button size="sm" onClick={openNew}>
              <Plus className="h-4 w-4" /> New Product
            </Button>
          </div>
        )}
      </div>

      {/* Categories strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {categories.map((cat) => (
          <Card key={cat._id} className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-sm text-[#2A1A12]">{cat.name}</p>
              <Badge variant={cat.status === "active" ? "success" : "danger"}>
                {cat.status}
              </Badge>
            </div>
            {canManage && (
              <Button size="sm" variant="secondary" onClick={() => void toggleCategoryStatus(cat)}>
                {cat.status === "active" ? <Ban className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                {cat.status === "active" ? "Pause" : "Activate"}
              </Button>
            )}
          </Card>
        ))}
      </div>

      {/* Bulk actions */}
      {canManage && selectedIds.length > 0 && (
        <Card className="p-3 flex flex-wrap items-center gap-3 bg-[#FAF2E1] border-[#E6D0A7]">
          <span className="text-xs font-bold text-[#805B22]">
            {selectedIds.length} selected
          </span>
          <Select
            value={bulkStatus}
            onChange={(e) => setBulkStatus(e.target.value as ProductStatus)}
            className="w-48 h-9 text-xs"
          >
            <option value="available">Available</option>
            <option value="out_of_stock">Out of stock</option>
            <option value="temporarily_unavailable">Temporarily unavailable</option>
            <option value="pre_order">Pre-order only</option>
            <option value="hidden">Hidden</option>
          </Select>
          <Button size="sm" onClick={() => void handleBulkUpdate()}>
            Apply Bulk Status
          </Button>
        </Card>
      )}

      {/* Products list */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {products.map((p) => {
          const checked = selectedIds.includes(p._id);
          return (
            <Card key={p._id} className="p-4 flex gap-3.5 items-start">
              {canManage && (
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setSelectedIds((prev) =>
                      checked ? prev.filter((id) => id !== p._id) : [...prev, p._id]
                    )
                  }
                  className="mt-1 accent-[#3D2418] h-4 w-4"
                />
              )}
              <img
                src={p.images[0] || "/images/products/classic-tiramisu.jpg"}
                alt={p.name}
                className="h-20 w-20 rounded-xl object-cover shrink-0 bg-[#EFE6DA]"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-xl font-semibold text-[#2A1A12] leading-tight">
                    {p.name}
                  </h3>
                  {canManage && (
                    <Button size="sm" variant="ghost" onClick={() => openEdit(p)}>
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
                <p className="text-xs text-[#725A4E]">{p.categoryName} · From {formatINR(p.startingPricePaise)}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Badge variant={p.status === "available" || p.status === "pre_order" ? "success" : "danger"}>
                    {p.status}
                  </Badge>
                  <Badge variant="veg">Eggless · Pure Veg</Badge>
                  {!p.codAllowed && <Badge variant="gold">No COD</Badge>}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Category Modal */}
      <Modal open={catModal} onClose={() => setCatModal(false)} title="Create Category">
        <form onSubmit={createCategory} className="space-y-4">
          <div>
            <Label>Name *</Label>
            <Input required value={catName} onChange={(e) => setCatName(e.target.value)} />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea value={catDesc} onChange={(e) => setCatDesc(e.target.value)} />
          </div>
          <Button type="submit">Create Category</Button>
        </form>
      </Modal>

      {/* Product Modal */}
      <Modal
        open={Boolean(prodModal)}
        onClose={() => setProdModal(null)}
        title={prodModal === "new" ? "New Dessert Product" : "Edit Product"}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={saveProduct} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Product Name *</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label>Category *</Label>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Base Price (₹ INR) *</Label>
              <Input required type="number" step="1" min="1" value={priceRupees} onChange={(e) => setPriceRupees(e.target.value)} />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)}>
                <option value="available">Available</option>
                <option value="pre_order">Pre-order only</option>
                <option value="out_of_stock">Out of stock</option>
                <option value="available_later">Available later</option>
                <option value="temporarily_unavailable">Temporarily unavailable</option>
                <option value="hidden">Hidden</option>
              </Select>
            </div>
            <div>
              <Label>Serving Size</Label>
              <Input value={servingSize} onChange={(e) => setServingSize(e.target.value)} />
            </div>
            <div>
              <Label>Prep Time (mins)</Label>
              <Input type="number" min="5" value={prepTime} onChange={(e) => setPrepTime(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Short Description *</Label>
            <Input required value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} />
          </div>
          <div>
            <Label>Full Description *</Label>
            <Textarea required value={desc} onChange={(e) => setDesc(e.target.value)} />
          </div>
          <div>
            <Label>Ingredients</Label>
            <Textarea value={ingredients} onChange={(e) => setIngredients(e.target.value)} className="min-h-[60px]" />
          </div>
          <div>
            <Label>Allergens (comma separated)</Label>
            <Input value={allergens} onChange={(e) => setAllergens(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <Label>Image URL</Label>
              <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
            </div>
            <div>
              <Label>Or Upload Photo</Label>
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImageUpload(f);
                }}
                className="pt-2.5 text-xs"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#4E3427] cursor-pointer">
            <input
              type="checkbox"
              checked={codAllowed}
              onChange={(e) => setCodAllowed(e.target.checked)}
              className="accent-[#3D2418]"
            />
            Eligible for Cash on Delivery (when COD is enabled)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setProdModal(null)}>Cancel</Button>
            <Button type="submit">Save Product</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
