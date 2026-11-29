export type Variant = { id: string; sku: string; size: string; stock: number; lowStock?: number };

export type Product = {
  id: string;
  slug: string;
  name: string;
  sku: string;
  category: string;
  collection: string | null;
  occasion: string[];
  colour: string;
  fabric: string;
  price: number;
  sale_price: number | null;
  image_key: string;
  description: string;
  craft: string;
  care: string;
  is_new: boolean;
  is_bestseller: boolean;
  tryon_enabled: boolean;
  cost_price?: number | null;
  created_at: string;
};

export type ProductWithVariants = Product & { variants: Variant[] };

export type Coupon = { code: string; percent_off: number; min_subtotal: number; active: boolean };

export type Address = { id: string; full_name: string; phone: string; line1: string; city: string; state: string; pincode: string };

export type OrderItem = { product_name: string; size: string; qty: number; unit_price: number };
export type Order = {
  id: string;
  user_id: string | null;
  email: string;
  status: string;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  created_at: string;
  items: OrderItem[];
  address?: Address | null;
  coupon?: string | null;
  tracking?: { courier: string; number: string } | null;
  notes?: { at: string; by: string; text: string }[];
  timeline?: { at: string; by: string; status: string }[];
};
