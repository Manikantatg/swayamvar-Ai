export type AppRole =
  | "super_admin"
  | "store_manager"
  | "inventory_manager"
  | "order_manager"
  | "marketing_manager"
  | "content_manager"
  | "finance_manager"
  | "support_agent";

export type AdminSection =
  | "dashboard" | "products" | "stock" | "orders" | "coupons" | "content" | "staff" | "audit"
  | "customers" | "crm" | "suppliers" | "purchasing" | "returns" | "finance" | "settings" | "calls" | "marketing";

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super Admin",
  store_manager: "Store Manager",
  inventory_manager: "Inventory Manager",
  order_manager: "Order Manager",
  marketing_manager: "Marketing Manager",
  content_manager: "Content Manager",
  finance_manager: "Finance Manager",
  support_agent: "Customer Support",
};

export const ACCESS: Record<AdminSection, AppRole[]> = {
  dashboard: ["super_admin", "store_manager", "order_manager", "marketing_manager", "finance_manager"],
  products: ["super_admin", "store_manager", "inventory_manager"],
  stock: ["super_admin", "store_manager", "inventory_manager"],
  orders: ["super_admin", "store_manager", "order_manager", "support_agent"],
  coupons: ["super_admin", "marketing_manager"],
  content: ["super_admin", "marketing_manager", "content_manager"],
  staff: ["super_admin"],
  audit: ["super_admin", "store_manager"],
  customers: ["super_admin", "store_manager", "marketing_manager", "support_agent", "order_manager"],
  crm: ["super_admin", "store_manager", "marketing_manager", "support_agent"],
  suppliers: ["super_admin", "store_manager", "inventory_manager"],
  purchasing: ["super_admin", "store_manager", "inventory_manager"],
  returns: ["super_admin", "store_manager", "order_manager", "support_agent"],
  finance: ["super_admin", "finance_manager"],
  settings: ["super_admin"],
  calls: ["super_admin", "store_manager", "marketing_manager", "support_agent"],
  marketing: ["super_admin", "marketing_manager"],
};

/** Inventory managers see products but may only change stock. */
export const canEditProducts = (roles: AppRole[]) => roles.some((r) => r === "super_admin" || r === "store_manager");

export const canAccess = (roles: AppRole[], section: AdminSection) => roles.some((r) => ACCESS[section].includes(r));

export const ORDER_STATUSES = ["pending", "paid", "packed", "shipped", "delivered", "cancelled", "returned"] as const;
