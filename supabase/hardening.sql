-- Aachari International Exim — Supabase hardening & performance
-- Run in Supabase Dashboard → SQL Editor (project used by the website).
-- Safe to re-run. Review section 2 output before running section 3.
-- Section 3 replaces public READ access with "active rows only" policies and gives
-- anon/authenticated NO write access. The admin panel is unaffected (service role).

-- ─────────────────────────────────────────────────────────────
-- 1. Indexes for the queries the site runs on every page
-- ─────────────────────────────────────────────────────────────
create index if not exists products_active_sort_idx     on public.products (is_active, sort_order);
create index if not exists products_featured_idx        on public.products (is_featured) where is_active;
create index if not exists products_category_idx        on public.products (category_id);
create index if not exists products_slug_idx            on public.products (slug);
create index if not exists product_images_product_idx   on public.product_images (product_id, sort_order);
create index if not exists product_specs_product_idx    on public.product_specs (product_id, sort_order);
create index if not exists categories_slug_idx          on public.categories (slug);
create index if not exists certificate_images_cert_idx  on public.certificate_images (certificate_id, sort_order);
create index if not exists enquiries_created_idx        on public.enquiries (created_at desc);

-- ─────────────────────────────────────────────────────────────
-- 2. Check: which tables have RLS OFF, and which policies exist
-- ─────────────────────────────────────────────────────────────
select relname as table, relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by 2, 1;

select tablename, policyname, roles, cmd, qual
from pg_policies where schemaname = 'public' order by 1, 2;

-- ─────────────────────────────────────────────────────────────
-- 3. Lock down: RLS on everywhere; public can only READ active rows.
--    All writes go through /api/admin/* which uses the service-role key
--    (service role bypasses RLS), so the site keeps working.
-- ─────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['products','categories','product_images','product_specs','faqs',
                           'certificates','certificate_images','testimonials','stats',
                           'payment_terms','inco_terms','enquiries']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
    end if;
  end loop;
end $$;

-- Customer enquiries (names, emails, phones): NO anon/authenticated access at all.
-- (Inserts are done server-side with the service role.)
drop policy if exists "public read enquiries" on public.enquiries;

-- Example read-only policies (adjust names if you already have equivalents):
drop policy if exists "public read active products" on public.products;
create policy "public read active products" on public.products
  for select to anon, authenticated using (is_active = true);

drop policy if exists "public read active categories" on public.categories;
create policy "public read active categories" on public.categories
  for select to anon, authenticated using (is_active = true);

drop policy if exists "public read product images" on public.product_images;
create policy "public read product images" on public.product_images
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));

drop policy if exists "public read product specs" on public.product_specs;
create policy "public read product specs" on public.product_specs
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));

do $$
declare t text;
begin
  foreach t in array array['faqs','certificates','testimonials','stats','payment_terms','inco_terms']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists %I on public.%I', 'public read active ' || t, t);
      execute format('create policy %I on public.%I for select to anon, authenticated using (is_active = true)',
                     'public read active ' || t, t);
    end if;
  end loop;
end $$;

drop policy if exists "public read certificate images" on public.certificate_images;
create policy "public read certificate images" on public.certificate_images
  for select to anon, authenticated
  using (exists (select 1 from public.certificates c where c.id = certificate_id and c.is_active));

-- After running: re-run section 2 and check that every table shows rls_enabled = true,
-- then open the website and confirm products / FAQ / certificates still load.
-- Remove any OLD policies that allow INSERT/UPDATE/DELETE for anon or authenticated.
