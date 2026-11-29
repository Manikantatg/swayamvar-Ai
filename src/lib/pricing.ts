// Pure pricing rules — used by the server-side totals function.
export type PricedLine = { unitPrice: number; qty: number };
export type Coupon = { code: string; percent_off: number; min_subtotal: number; active: boolean };

export const FREE_SHIPPING_THRESHOLD = 10000;
export const SHIPPING_FEE = 299;

export function computeTotals(lines: PricedLine[], coupon: Coupon | null) {
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  let discount = 0;
  let couponApplied: string | null = null;
  let couponError: string | null = null;
  if (coupon) {
    if (!coupon.active) couponError = "This code is no longer active";
    else if (subtotal < coupon.min_subtotal)
      couponError = `Spend ${formatINR(coupon.min_subtotal)} to use this code`;
    else {
      discount = Math.round((subtotal * coupon.percent_off) / 100);
      couponApplied = coupon.code;
    }
  }
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  return { subtotal, discount, shipping, total: subtotal - discount + shipping, couponApplied, couponError };
}

export function formatINR(n: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}
