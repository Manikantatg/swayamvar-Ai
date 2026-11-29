import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { addVariant, adminListProducts, saveProduct } from "@/lib/admin.functions";
import { AdminTitle, Gate, adminHead, btnCls, inputCls, useMyRoles } from "@/components/admin/AdminKit";
import { canEditProducts } from "@/lib/roles";
import { images, productImage } from "@/lib/images";
import { formatINR } from "@/lib/pricing";
import type { ProductWithVariants } from "@/lib/types";

type Row = ProductWithVariants;

export const Route = createFileRoute("/_authenticated/admin/products")({
  head: adminHead("Products"),
  component: () => <Gate section="products"><Products /></Gate>,
});

const CATEGORIES = ["Sherwani", "Kurta Set", "Bandhgala", "Indo-Western", "Jodhpuri", "Safa", "Mojari", "Stole", "Accessories"];
const OCCASIONS = ["Wedding", "Reception", "Sangeet", "Festive", "Haldi"];

function Products() {
  const qc = useQueryClient();
  const { roles } = useMyRoles();
  const editable = canEditProducts(roles);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const { data } = useQuery({
    queryKey: ["admin-products"],
    queryFn: () => adminListProducts(),
  });
  const list = (data ?? []).filter((p) => [p.name, p.sku, p.category, p.colour].join(" ").toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <AdminTitle
        title="Products & SKUs"
        sub={`${data?.length ?? 0} products`}
        action={editable && <button className={btnCls} onClick={() => setEditing({ occasion: [], is_new: true, image_key: "sherwani-maroon", category: "Sherwani" })}><Plus className="mr-1 inline h-4 w-4" />New product</button>}
      />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, SKU, colour…" className={`${inputCls} mb-4`} />
      <div className="overflow-x-auto border">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider"><tr><th className="p-3">Product</th><th>SKU</th><th>Price</th><th>Stock</th><th /></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className="border-t transition-colors hover:bg-muted/30">
                <td className="flex items-center gap-3 p-3"><img src={productImage(p.image_key)} alt="" className="h-12 w-9 object-cover" />{p.name}</td>
                <td className="text-xs text-muted-foreground">{p.sku}</td>
                <td>{formatINR(p.sale_price ?? p.price)}</td>
                <td>{p.variants.reduce((s, v) => s + v.stock, 0)}</td>
                <td className="pr-3 text-right">{editable && <button className="link-lux text-xs" onClick={() => setEditing(p)}>Edit</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AnimatePresence>{editing && <Editor initial={editing} onClose={() => setEditing(null)} onSaved={() => qc.invalidateQueries({ queryKey: ["admin-products"] })} />}</AnimatePresence>
    </>
  );
}

function Editor({ initial, onClose, onSaved }: { initial: Partial<Row>; onClose: () => void; onSaved: () => void }) {
  const [p, setP] = useState<Partial<Row>>(initial);
  const [saving, setSaving] = useState(false);
  const [newSize, setNewSize] = useState("");
  const set = <K extends keyof Row>(k: K, v: Row[K]) => setP((x) => ({ ...x, [k]: v }));

  const save = async () => {
    if (!p.name || !p.sku || !p.price || !p.colour || !p.fabric) return void toast.error("Name, SKU, price, colour and fabric are required");
    setSaving(true);
    const body = {
      name: p.name, sku: p.sku, category: p.category ?? "Sherwani", occasion: p.occasion ?? [], colour: p.colour, fabric: p.fabric,
      price: Number(p.price), sale_price: p.sale_price ? Number(p.sale_price) : null, image_key: p.image_key ?? "sherwani-maroon",
      description: p.description ?? "", craft: p.craft ?? "", care: p.care ?? "", is_new: !!p.is_new, is_bestseller: !!p.is_bestseller,
      tryon_enabled: !!p.tryon_enabled, slug: p.slug || p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    };
    let data: Row;
    try {
      data = await saveProduct({ data: { ...body, id: p.id } });
    } catch (e) {
      setSaving(false);
      return void toast.error(e instanceof Error ? e.message : "Couldn't save the product");
    }
    setSaving(false);
    toast.success("Product saved");
    setP(data);
    onSaved();
  };

  const addSize = async () => {
    if (!p.id || !newSize.trim()) return;
    const size = newSize.trim().toUpperCase();
    let data;
    try {
      data = await addVariant({ data: { productId: p.id, size } });
    } catch (e) {
      return void toast.error(e instanceof Error ? e.message : "Couldn't add that size");
    }
    setP((x) => ({ ...x, variants: [...(x.variants ?? []), data] }));
    setNewSize("");
    onSaved();
    toast.success(`Size ${size} added — add stock in Stock movements`);
  };

  return (
    <motion.div className="fixed inset-0 z-50 flex justify-end bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div onClick={(e) => e.stopPropagation()} initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="h-full w-full max-w-xl overflow-y-auto bg-background p-6">
        <div className="mb-6 flex items-center justify-between"><h2 className="text-3xl">{p.id ? "Edit product" : "New product"}</h2><button aria-label="Close" onClick={onClose}><X className="h-5 w-5" /></button></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <L label="Name" full><input className={inputCls} value={p.name ?? ""} onChange={(e) => set("name", e.target.value)} /></L>
          <L label="SKU"><input className={inputCls} value={p.sku ?? ""} onChange={(e) => set("sku", e.target.value)} /></L>
          <L label="Category"><select className={inputCls} value={p.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></L>
          <L label="Price (₹)"><input type="number" className={inputCls} value={p.price ?? ""} onChange={(e) => set("price", Number(e.target.value))} /></L>
          <L label="Sale price (₹, optional)"><input type="number" className={inputCls} value={p.sale_price ?? ""} onChange={(e) => set("sale_price", e.target.value ? Number(e.target.value) : null)} /></L>
          <L label="Colour"><input className={inputCls} value={p.colour ?? ""} onChange={(e) => set("colour", e.target.value)} /></L>
          <L label="Fabric"><input className={inputCls} value={p.fabric ?? ""} onChange={(e) => set("fabric", e.target.value)} /></L>
          <L label="Occasions" full>
            <div className="flex flex-wrap gap-2">{OCCASIONS.map((o) => {
              const on = p.occasion?.includes(o);
              return <button type="button" key={o} onClick={() => set("occasion", on ? p.occasion!.filter((x) => x !== o) : [...(p.occasion ?? []), o])} className={`border px-3 py-1 text-xs ${on ? "border-primary bg-primary text-primary-foreground" : ""}`}>{o}</button>;
            })}</div>
          </L>
          <L label="Image" full>
            <div className="flex flex-wrap gap-2">{Object.keys(images).filter((k) => k !== "hero" && k !== "craft").map((k) => (
              <button type="button" key={k} onClick={() => set("image_key", k)} className={`border-2 ${p.image_key === k ? "border-primary" : "border-transparent"}`}><img src={productImage(k)} alt={k} className="h-16 w-12 object-cover" /></button>
            ))}</div>
          </L>
          <L label="Description" full><textarea rows={3} className={inputCls} value={p.description ?? ""} onChange={(e) => set("description", e.target.value)} /></L>
          <L label="Craft" full><textarea rows={2} className={inputCls} value={p.craft ?? ""} onChange={(e) => set("craft", e.target.value)} /></L>
          <L label="Care" full><textarea rows={2} className={inputCls} value={p.care ?? ""} onChange={(e) => set("care", e.target.value)} /></L>
          <div className="flex flex-wrap gap-4 text-sm sm:col-span-2">
            {(["is_new", "is_bestseller", "tryon_enabled"] as const).map((k) => (
              <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={!!p[k]} onChange={(e) => set(k, e.target.checked)} />{k === "is_new" ? "New arrival" : k === "is_bestseller" ? "Bestseller" : "Try-On ready"}</label>
            ))}
          </div>
        </div>
        <button className={`${btnCls} mt-6 w-full py-3`} disabled={saving} onClick={save}>{saving ? "Saving…" : "Save product"}</button>
        {p.id && (
          <div className="mt-8 border-t pt-6">
            <p className="eyebrow mb-3">Sizes / SKUs</p>
            {(p.variants ?? []).map((v) => <p key={v.id} className="flex justify-between border-b py-2 text-sm"><span>{v.size} · <span className="text-muted-foreground">{v.sku}</span></span><span>{v.stock} in stock</span></p>)}
            <div className="mt-3 flex gap-2"><input className={inputCls} placeholder="New size e.g. XL" value={newSize} onChange={(e) => setNewSize(e.target.value)} /><button className={btnCls} onClick={addSize}>Add</button></div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

function L({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
  return <label className={`block ${full ? "sm:col-span-2" : ""}`}><span className="mb-1 block text-xs text-muted-foreground">{label}</span>{children}</label>;
}
