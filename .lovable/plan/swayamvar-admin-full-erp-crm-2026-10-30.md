# Swayamvar Admin: full ERP + CRM

Swayamvar already has Dashboard, Products, Stock, Orders, Coupons, Content, Staff and Audit pages. This plan builds those out and adds the missing business sections so the admin works as one complete back office. All data stays in Firebase. Access rules stay in one place, the same as now.

## 1. Analytics (new home dashboard)
- Revenue, orders, average order value, units sold, new and returning customers. Each shows today, 7 days, 30 days and a custom date range, plus the change from the previous period.
- Charts: daily revenue line, orders by status, top 10 products, sales by category and occasion, sales by city and state, and a hour-of-day heatmap.
- Try-On analytics: photo try-ons, live mirror sessions, minutes used, estimated cost in ₹, and how many try-ons turned into adding to the bag or buying.
- Conversion funnel: product views → added to bag → checkout → paid. To feed this, the shop will log a small event for each step (no personal data).
- Export to CSV on every chart and table.

## 2. Orders (ERP)
- Filter by status, date, amount and city. Search by order ID, name or phone.
- Order detail page: items, address, payment, timeline of status changes, notes from staff, and a printable GST invoice and packing slip.
- Change many orders at once (for example mark them packed or shipped). Add a courier name and tracking number.
- Returns and refunds: a return request with a reason, approval, putting the stock back, and the refund amount.

## 3. Inventory and purchasing (ERP)
- Low-stock alerts with a limit you set for each size. A reorder list.
- Suppliers: name, GSTIN, contact details and lead time.
- Purchase orders: draft → sent → received (fully or partly). Receiving stock adds it through the existing stock ledger.
- Stock value report (cost × quantity) and products that have stopped selling.
- Product cost price field, so the dashboard can show margin.

## 4. Customers (CRM)
- Customer list: lifetime spend, order count, last order, city, and segments (VIP, repeat, at risk, new). Search and filters.
- Customer profile: orders, addresses, wishlist, try-on history, staff notes, tags, and a timeline of activity.
- Leads and follow-ups: tasks given to staff with due dates (for example "call about sherwani fitting"), with open and done states.
- Abandoned bags: signed-in shoppers who left items in the bag, with a "contact" action.

## 5. Marketing
- Coupons upgraded: start and end dates, usage limit, per-customer limit, usage count and the revenue each coupon brought in.
- Saved customer segments you can export for WhatsApp or email campaigns.

## 6. Finance
- Daily sales summary, GST collected (CGST/SGST/IGST split by state), refunds, and net revenue.
- Monthly profit and loss: revenue minus product cost, discounts, refunds and try-on AI spend.
- Download as CSV for your accountant.

## 7. Settings and staff
- Store settings: business name, GSTIN, invoice prefix, shipping charges, low-stock default, try-on daily limits.
- A new "Finance" role and a "Support" (CRM) role. The access table gets updated to match.
- The audit log covers every new kind of change.

## 8. Admin layout and UX
- Sidebar grouped by Overview, Sales, Inventory, Customers, Marketing, Finance and Settings, which collapses into a drawer on phones.
- Global search (Ctrl+K) across orders, customers and products.
- The same table pattern everywhere: sorting, paging, a message when empty, and loading placeholders.
- Keeps the Swayamvar look: pearl background, maroon highlights, gold details.

## Order of build
1. Layout, settings, roles and event tracking
2. Analytics dashboard
3. Orders, invoices and returns
4. Customers CRM and tasks
5. Inventory, suppliers and purchase orders
6. Marketing and finance reports

## Out of scope (please confirm)
- Real payment gateway refunds (refunds are recorded only), and live courier tracking APIs.
- Actually sending WhatsApp or email campaigns. Segments are exported only.

## Technical details
- New Firestore collections: `events`, `suppliers`, `purchase_orders`, `returns`, `customer_notes`, `crm_tasks`, `settings/store`, `carts/{uid}` (synced from the client bag for abandoned-bag tracking). Product docs gain `costPrice` and a per-variant `lowStock`. Orders gain `timeline`, `tracking` and `notes`.
- `AdminSection` and `ACCESS` in `src/lib/roles.ts` are extended with `analytics`, `customers`, `crm`, `suppliers`, `purchasing`, `returns`, `finance` and `settings`. New roles: `finance_manager` and `support_agent`. Every new server function calls `assertSection` and writes to `audit_log`.
- Split the server functions into `admin-analytics.functions.ts`, `admin-crm.functions.ts`, `admin-erp.functions.ts` and `admin-finance.functions.ts`. Totals are worked out by pure helpers in `src/lib/analytics.ts` and `src/lib/gst.ts`.
- Tests: GST split (intra-state vs inter-state), margin and P&L math, customer segment rules, low-stock detection, PO partial receive, and coupon limits.
- Charts use recharts through the existing shadcn chart component.
- Routes: `admin.analytics`, `admin.orders.$id`, `admin.customers`, `admin.customers.$id`, `admin.tasks`, `admin.suppliers`, `admin.purchase-orders`, `admin.returns`, `admin.finance` and `admin.settings`, all under `_authenticated`.
