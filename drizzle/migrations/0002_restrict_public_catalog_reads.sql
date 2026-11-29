DROP POLICY IF EXISTS "public read products" ON public.products;
DROP POLICY IF EXISTS "public read variants" ON public.variants;
DROP POLICY IF EXISTS "public read content" ON public.site_content;
REVOKE SELECT ON public.products, public.variants, public.site_content FROM anon;
CREATE POLICY "staff read products" ON public.products FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff read variants" ON public.variants FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff read content" ON public.site_content FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));