create type public.app_role as enum ('super_admin','store_manager','inventory_manager','order_manager','marketing_manager','content_manager');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "own profile insert" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update to authenticated using (auth.uid() = id);

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'));
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles read" on public.user_roles for select to authenticated using (auth.uid() = user_id);
create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  sku text unique not null,
  name text not null,
  category text not null,
  occasion text[] not null default '{}',
  collection text,
  colour text not null,
  fabric text not null,
  price integer not null,
  sale_price integer,
  image_key text not null,
  description text not null,
  craft text not null,
  care text not null,
  is_new boolean not null default false,
  is_bestseller boolean not null default false,
  tryon_enabled boolean not null default false,
  created_at timestamptz not null default now()
);
grant select on public.products to anon, authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "public read products" on public.products for select to anon, authenticated using (true);

create table public.variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text unique not null,
  size text not null,
  stock integer not null default 0,
  unique (product_id, size)
);
grant select on public.variants to anon, authenticated;
grant all on public.variants to service_role;
alter table public.variants enable row level security;
create policy "public read variants" on public.variants for select to anon, authenticated using (true);

create table public.coupons (
  code text primary key,
  percent_off integer not null,
  min_subtotal integer not null default 0,
  active boolean not null default true
);
grant all on public.coupons to service_role;
alter table public.coupons enable row level security;

create table public.wishlists (
  user_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
grant select, insert, delete on public.wishlists to authenticated;
grant all on public.wishlists to service_role;
alter table public.wishlists enable row level security;
create policy "own wishlist" on public.wishlists for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  full_name text not null,
  phone text not null,
  line1 text not null,
  line2 text,
  city text not null,
  state text not null,
  pincode text not null,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.addresses to authenticated;
grant all on public.addresses to service_role;
alter table public.addresses enable row level security;
create policy "own addresses" on public.addresses for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  status text not null default 'pending',
  total integer not null,
  created_at timestamptz not null default now()
);
grant select on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "own orders" on public.orders for select to authenticated using (auth.uid() = user_id);

insert into public.coupons (code, percent_off, min_subtotal) values ('SWAYAM10', 10, 0), ('ROYAL15', 15, 50000);

insert into public.products (slug, sku, name, category, occasion, collection, colour, fabric, price, sale_price, image_key, description, craft, care, is_new, is_bestseller, tryon_enabled) values
('maharaja-velvet-sherwani','SWY-SH-1001','Maharaja Velvet Sherwani','Sherwani','{Wedding,Reception}','Royal Groom','Maroon','Velvet',124900,null,'sherwani-maroon','A regal maroon velvet sherwani hand-embellished with antique gold zardozi, paired with ivory churidar.','Zardozi hand embroidery, 140 artisan hours','Dry clean only',true,true,true),
('noor-ivory-sherwani','SWY-SH-1002','Noor Ivory Sherwani','Sherwani','{Wedding}','Royal Groom','Ivory','Raw Silk',149900,134900,'hero','Ivory raw silk sherwani with tonal gold resham work, finished with a maroon velvet dupatta.','Resham and dabka embroidery','Dry clean only',false,true,true),
('neelam-navy-sherwani','SWY-SH-1003','Neelam Navy Sherwani','Sherwani','{Wedding,Reception}','Midnight Durbar','Navy','Silk Blend',98900,null,'sherwani-navy','Royal navy sherwani with silver kasab embroidery and matching stole.','Kasab thread embroidery','Dry clean only',true,false,true),
('shahi-maroon-achkan','SWY-SH-1004','Shahi Maroon Achkan','Sherwani','{Reception}','Royal Groom','Maroon','Velvet',89900,79900,'sherwani-maroon','A shorter-length achkan in maroon velvet for receptions and evening celebrations.','Hand-set gold buttons','Dry clean only',false,false,false),
('chandan-silk-kurta-set','SWY-KS-2001','Chandan Silk Kurta Set','Kurta Set','{Festive,Sangeet}','Festive Edit','Ivory','Silk',24900,null,'kurta-ivory','Ivory silk kurta with delicate gold motifs and a tailored churidar.','Hand block motifs','Dry clean recommended',true,true,true),
('meher-mirror-kurta','SWY-KS-2002','Meher Mirror Kurta','Kurta Set','{Sangeet,Festive}','Sangeet Nights','Sage','Georgette',19900,16900,'kurta-sage','Sage georgette kurta alive with hand-placed mirror work for sangeet evenings.','Mirror and sequin work','Gentle hand wash',true,false,true),
('dhruv-ivory-kurta','SWY-KS-2003','Dhruv Ivory Kurta Set','Kurta Set','{Festive}','Festive Edit','Ivory','Cotton Silk',14900,null,'kurta-ivory','An everyday-festive ivory kurta in breathable cotton silk.','Thread-work placket','Machine wash cold',false,true,false),
('basant-sage-kurta','SWY-KS-2004','Basant Sage Kurta','Kurta Set','{Sangeet}','Sangeet Nights','Sage','Chanderi',17900,null,'kurta-sage','Light chanderi kurta in sage with silver mirror detailing.','Mirror work','Dry clean recommended',false,false,false),
('raj-jodhpuri-bandhgala','SWY-BG-3001','Raj Jodhpuri Bandhgala','Bandhgala','{Reception,Festive}','Midnight Durbar','Black','Wool Blend',54900,null,'bandhgala-black','A sharply tailored black jodhpuri bandhgala with antique gold buttons.','Hand-finished canvassing','Dry clean only',true,true,true),
('kesar-bandhgala','SWY-BG-3002','Kesar Charcoal Bandhgala','Bandhgala','{Reception}','Midnight Durbar','Black','Terry Rayon',44900,39900,'bandhgala-black','Charcoal bandhgala suit with a soft gold pocket square.','Structured tailoring','Dry clean only',false,false,false),
('panna-indo-western','SWY-IW-4001','Panna Emerald Indo-Western','Indo-Western','{Sangeet,Reception}','Sangeet Nights','Emerald','Jacquard',64900,null,'indowestern-emerald','Emerald jacquard jacket layered over an ivory kurta, with a gold brooch chain.','Jacquard weave, hand-finished brooch','Dry clean only',true,true,true),
('hara-nehru-set','SWY-IW-4002','Hara Nehru Jacket Set','Indo-Western','{Festive}','Festive Edit','Emerald','Silk Blend',34900,29900,'indowestern-emerald','A festive Nehru jacket set in deep emerald.','Hand-set buttons','Dry clean only',false,false,false),
('zari-mojari','SWY-AC-5001','Zari Embroidered Mojari','Accessories','{Wedding,Festive}','Royal Groom','Gold','Leather',8900,null,'accessories','Handcrafted gold zari mojaris with cushioned soles.','Hand-stitched zari','Wipe with soft cloth',true,true,false),
('rani-velvet-stole','SWY-AC-5002','Velvet Zari Stole','Accessories','{Wedding,Reception}','Royal Groom','Maroon','Velvet',12900,null,'accessories','Maroon velvet stole with a woven gold zari border.','Zari weaving','Dry clean only',false,false,false),
('moti-brooch','SWY-AC-5003','Moti Pearl Brooch','Accessories','{Wedding,Reception,Sangeet}','Royal Groom','Gold','Pearl & Brass',4900,null,'accessories','A gold-tone brooch set with freshwater pearls.','Hand-set pearls','Store in pouch',true,false,false),
('safa-wedding-turban','SWY-AC-5004','Royal Wedding Safa','Accessories','{Wedding}','Royal Groom','Maroon','Silk',9900,8900,'hero','Pre-tied maroon silk safa with a jewelled kalgi.','Hand pre-tied','Dry clean only',false,true,false);

insert into public.variants (product_id, sku, size, stock)
select p.id, p.sku || '-' || s.size, s.size,
  case when s.size = 'XXL' and p.is_new then 0 else (5 + (abs(hashtext(p.sku || s.size)) % 20)) end
from public.products p
cross join (values ('S'),('M'),('L'),('XL'),('XXL')) as s(size)
where p.category <> 'Accessories';

insert into public.variants (product_id, sku, size, stock)
select p.id, p.sku || '-OS', 'One Size', 12 from public.products p where p.category = 'Accessories';