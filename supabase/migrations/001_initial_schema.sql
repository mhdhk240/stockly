-- Stockly Initial PostgreSQL Schema & Row-Level Security (RLS)
-- Designed for Supabase PostgreSQL + Supabase Auth

create extension if not exists "pgcrypto";

-- 1. Shops
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  currency_code text not null default 'INR',
  created_at timestamptz not null default now()
);

-- 2. Shop Members (links auth.users to a shop with a role)
create table if not exists public.shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  role text not null check (role in ('owner', 'supervisor', 'counter')),
  assigned_categories text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (shop_id, email)
);

-- 3. Products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  code text not null,
  name text not null,
  category text not null default 'General',
  unit text not null,
  base_unit text,
  units_per_pack numeric(14, 3) check (units_per_pack > 0),
  purchase_price numeric(14, 2) not null check (purchase_price >= 0),
  selling_price numeric(14, 2) not null check (selling_price >= 0),
  assigned_to_member_id uuid references public.shop_members(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, code)
);

-- 4. Price History
create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  purchase_price numeric(14, 2) not null,
  selling_price numeric(14, 2) not null,
  changed_by uuid references public.shop_members(id) on delete set null,
  reason text,
  changed_at timestamptz not null default now()
);

-- 5. Stock Sessions
create table if not exists public.stock_sessions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  session_date date not null default current_date,
  valuation_basis text not null default 'Purchase Cost Basis',
  status text not null default 'active' check (status in ('active', 'review', 'locked')),
  approved_by uuid references public.shop_members(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. Dated Price Snapshot per Session (ensures historical reports never drift)
create table if not exists public.session_price_snapshots (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  session_id uuid not null references public.stock_sessions(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  product_code text not null,
  product_name text not null,
  category text not null,
  unit text not null,
  base_unit text,
  units_per_pack numeric(14, 3),
  purchase_price numeric(14, 2) not null,
  selling_price numeric(14, 2) not null,
  snapshot_date date not null default current_date,
  unique (session_id, product_id)
);

-- 7. Stock Counts (with optimistic concurrency version)
create table if not exists public.stock_counts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  session_id uuid not null references public.stock_sessions(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  counted_quantity numeric(14, 3) check (counted_quantity >= 0),
  status text not null default 'pending' check (status in ('pending', 'counted', 'needs_review')),
  counted_by_member_id uuid references public.shop_members(id) on delete set null,
  counted_at timestamptz,
  notes text,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (session_id, product_id)
);

-- 8. Count Corrections (post-submission edits requiring Supervisor/Owner approval)
create table if not exists public.count_corrections (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  session_id uuid not null references public.stock_sessions(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  previous_quantity numeric(14, 3),
  requested_quantity numeric(14, 3) not null check (requested_quantity >= 0),
  reason text not null,
  requested_by_member_id uuid references public.shop_members(id) on delete set null,
  requested_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by_member_id uuid references public.shop_members(id) on delete set null,
  reviewed_at timestamptz
);

-- 9. Financial Entries
create table if not exists public.financial_entries (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  session_id uuid not null references public.stock_sessions(id) on delete cascade,
  category text not null check (category in (
    'cash', 'bank', 'receivables', 'supplier_payables',
    'loans_liabilities', 'expenses', 'other_assets', 'adjustments'
  )),
  description text not null,
  amount numeric(14, 2) not null,
  entry_date date not null default current_date,
  notes text,
  created_by uuid references public.shop_members(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 10. Shareholders
create table if not exists public.shareholders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  ownership_percent numeric(6, 2) not null check (ownership_percent >= 0 and ownership_percent <= 100),
  approved_distribution numeric(14, 2) not null default 0 check (approved_distribution >= 0),
  notes text,
  created_at timestamptz not null default now()
);

-- 11. Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  actor_member_id uuid references public.shop_members(id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

-- Helper functions for RLS
create or replace function public.is_shop_member(target_shop_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.shop_members
    where shop_id = target_shop_id
      and user_id = auth.uid()
      and active = true
  );
$$;

create or replace function public.has_shop_role(target_shop_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.shop_members
    where shop_id = target_shop_id
      and user_id = auth.uid()
      and active = true
      and role = any(allowed_roles)
  );
$$;

-- Enable RLS on all tables
alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.products enable row level security;
alter table public.price_history enable row level security;
alter table public.stock_sessions enable row level security;
alter table public.session_price_snapshots enable row level security;
alter table public.stock_counts enable row level security;
alter table public.count_corrections enable row level security;
alter table public.financial_entries enable row level security;
alter table public.shareholders enable row level security;
alter table public.audit_logs enable row level security;

-- RLS Policies
create policy "Members can view their shop" on public.shops
  for select using (public.is_shop_member(id));

create policy "Owners can update their shop" on public.shops
  for update using (public.has_shop_role(id, array['owner']));

create policy "Members can view shop members" on public.shop_members
  for select using (public.is_shop_member(shop_id));

create policy "Owners can manage shop members" on public.shop_members
  for all using (public.has_shop_role(shop_id, array['owner']));

create policy "Members can view products" on public.products
  for select using (public.is_shop_member(shop_id));

create policy "Owners can manage products" on public.products
  for all using (public.has_shop_role(shop_id, array['owner']));

create policy "Members can view price history" on public.price_history
  for select using (public.is_shop_member(shop_id));

create policy "Owners can insert price history" on public.price_history
  for insert with check (public.has_shop_role(shop_id, array['owner']));

create policy "Members can view sessions" on public.stock_sessions
  for select using (public.is_shop_member(shop_id));

create policy "Owners can manage sessions" on public.stock_sessions
  for all using (public.has_shop_role(shop_id, array['owner']));

create policy "Members can view session snapshots" on public.session_price_snapshots
  for select using (public.is_shop_member(shop_id));

create policy "Owners can manage session snapshots" on public.session_price_snapshots
  for all using (public.has_shop_role(shop_id, array['owner']));

create policy "Members can view stock counts" on public.stock_counts
  for select using (public.is_shop_member(shop_id));

create policy "Counters can submit assigned or unassigned counts in active session" on public.stock_counts
  for update using (
    public.is_shop_member(shop_id)
    and exists (
      select 1 from public.stock_sessions s
      where s.id = session_id and s.status <> 'locked'
    )
  );

create policy "Owners and supervisors can insert stock counts" on public.stock_counts
  for insert with check (public.has_shop_role(shop_id, array['owner', 'supervisor', 'counter']));

create policy "Members can view corrections" on public.count_corrections
  for select using (public.is_shop_member(shop_id));

create policy "Members can request corrections" on public.count_corrections
  for insert with check (public.is_shop_member(shop_id));

create policy "Supervisors and owners can review corrections" on public.count_corrections
  for update using (public.has_shop_role(shop_id, array['owner', 'supervisor']));

create policy "Owners and supervisors can view financial entries" on public.financial_entries
  for select using (public.has_shop_role(shop_id, array['owner', 'supervisor']));

create policy "Owners can manage financial entries" on public.financial_entries
  for all using (public.has_shop_role(shop_id, array['owner']));

create policy "Owners and supervisors can view shareholders" on public.shareholders
  for select using (public.has_shop_role(shop_id, array['owner', 'supervisor']));

create policy "Owners can manage shareholders" on public.shareholders
  for all using (public.has_shop_role(shop_id, array['owner']));

create policy "Members can view audit logs" on public.audit_logs
  for select using (public.is_shop_member(shop_id));

create policy "Members can insert audit logs" on public.audit_logs
  for insert with check (public.is_shop_member(shop_id));
