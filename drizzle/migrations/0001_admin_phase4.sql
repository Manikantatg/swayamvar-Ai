CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.has_any_role(_user_id uuid, _roles public.app_role[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = ANY(_roles))
$$;

-- order items
CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.variants(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  size text NOT NULL,
  unit_price integer NOT NULL,
  qty integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own order items" ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()));
CREATE POLICY "staff read order items" ON public.order_items FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','store_manager','order_manager']::public.app_role[]));

-- stock movements
CREATE TABLE public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES public.variants(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('restock','adjustment','sale','return')),
  delta integer NOT NULL,
  reason text,
  actor_id uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.stock_movements TO authenticated;
GRANT ALL ON public.stock_movements TO service_role;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "inventory staff read movements" ON public.stock_movements FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','store_manager','inventory_manager']::public.app_role[]));
CREATE POLICY "inventory staff add movements" ON public.stock_movements FOR INSERT TO authenticated
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','store_manager','inventory_manager']::public.app_role[]) AND actor_id = auth.uid());

CREATE OR REPLACE FUNCTION public.apply_stock_movement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cur integer;
BEGIN
  SELECT stock INTO cur FROM public.variants WHERE id = NEW.variant_id FOR UPDATE;
  IF cur + NEW.delta < 0 THEN RAISE EXCEPTION 'Stock cannot go below zero'; END IF;
  UPDATE public.variants SET stock = cur + NEW.delta WHERE id = NEW.variant_id;
  RETURN NEW;
END $$;
CREATE TRIGGER stock_movement_apply AFTER INSERT ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.apply_stock_movement();

-- site content (CMS)
CREATE TABLE public.site_content (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT ON public.site_content TO anon;
GRANT SELECT, INSERT, UPDATE ON public.site_content TO authenticated;
GRANT ALL ON public.site_content TO service_role;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read content" ON public.site_content FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "content staff insert" ON public.site_content FOR INSERT TO authenticated
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','marketing_manager','content_manager']::public.app_role[]));
CREATE POLICY "content staff update" ON public.site_content FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','marketing_manager','content_manager']::public.app_role[]));

-- audit log
CREATE TABLE public.audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid,
  table_name text NOT NULL,
  action text NOT NULL,
  row_key text,
  before jsonb,
  after jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit readers" ON public.audit_log FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','store_manager']::public.app_role[]));

CREATE OR REPLACE FUNCTION public.write_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  r := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  INSERT INTO public.audit_log(actor_id, table_name, action, row_key, before, after)
  VALUES (auth.uid(), TG_TABLE_NAME, TG_OP, COALESCE(r->>'id', r->>'code', r->>'key'),
    CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END);
  RETURN NULL;
END $$;
CREATE TRIGGER audit_products AFTER INSERT OR UPDATE OR DELETE ON public.products FOR EACH ROW EXECUTE FUNCTION public.write_audit();
CREATE TRIGGER audit_variants AFTER INSERT OR UPDATE OR DELETE ON public.variants FOR EACH ROW EXECUTE FUNCTION public.write_audit();
CREATE TRIGGER audit_coupons AFTER INSERT OR UPDATE OR DELETE ON public.coupons FOR EACH ROW EXECUTE FUNCTION public.write_audit();
CREATE TRIGGER audit_orders AFTER UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.write_audit();
CREATE TRIGGER audit_content AFTER INSERT OR UPDATE ON public.site_content FOR EACH ROW EXECUTE FUNCTION public.write_audit();
CREATE TRIGGER audit_roles AFTER INSERT OR DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.write_audit();
CREATE TRIGGER audit_movements AFTER INSERT ON public.stock_movements FOR EACH ROW EXECUTE FUNCTION public.write_audit();

-- staff policies on existing tables
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
CREATE POLICY "store staff write products" ON public.products FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','store_manager']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','store_manager']::public.app_role[]));

GRANT INSERT, UPDATE, DELETE ON public.variants TO authenticated;
CREATE POLICY "store staff write variants" ON public.variants FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','store_manager']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','store_manager']::public.app_role[]));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.coupons TO authenticated;
CREATE POLICY "marketing read coupons" ON public.coupons FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','marketing_manager']::public.app_role[]));
CREATE POLICY "marketing write coupons" ON public.coupons FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','marketing_manager']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','marketing_manager']::public.app_role[]));

GRANT UPDATE ON public.orders TO authenticated;
CREATE POLICY "order staff read orders" ON public.orders FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','store_manager','order_manager','marketing_manager']::public.app_role[]));
CREATE POLICY "order staff update orders" ON public.orders FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','store_manager','order_manager']::public.app_role[]));

GRANT INSERT, DELETE ON public.user_roles TO authenticated;
CREATE POLICY "super admin read roles" ON public.user_roles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "super admin add roles" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "super admin remove roles" ON public.user_roles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'));
