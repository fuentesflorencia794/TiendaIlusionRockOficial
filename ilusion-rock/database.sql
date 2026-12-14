-- Ejecutar una vez en un proyecto nuevo, desde SQL Editor.
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
create policy "own admin membership" on public.admins for select to authenticated using (user_id = auth.uid());
create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$ select exists(select 1 from public.admins where user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, anon;
create table public.products (id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name))>0), category text not null, description text not null default '', price numeric check(price>=0), stock integer check(stock>=0), sizes text[] not null default '{}', images text[] not null default '{}', active boolean not null default false);
alter table public.products enable row level security;
create policy "public catalog" on public.products for select to anon, authenticated using (active or public.is_admin());
create policy "admin insert" on public.products for insert to authenticated with check(public.is_admin());
create policy "admin update" on public.products for update to authenticated using(public.is_admin()) with check(public.is_admin());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy "admin upload" on storage.objects for insert to authenticated with check(bucket_id='product-images' and public.is_admin());
