-- Elja Ekonomipilot — initial schema
-- Alla tabeller är org-scopade med RLS.

create extension if not exists "pgcrypto";

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create table public.organization_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  bank_balance numeric(14,2) not null default 0,
  vat_rate_percent numeric(6,3) not null default 25,
  employer_fee_percent numeric(6,3) not null default 31.42,
  vacation_provision_percent numeric(6,3) not null default 12,
  employee_tax_percent numeric(6,3) not null default 30,
  mileage_rate_sek numeric(10,2) not null default 25,
  vat_period text not null default 'kvartal' check (vat_period in ('manad', 'kvartal')),
  onboarding_completed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  customer_id uuid references public.customers (id) on delete set null,
  name text not null,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.customer_invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  customer_id uuid not null references public.customers (id),
  project_id uuid references public.projects (id) on delete set null,
  invoice_number text not null,
  invoice_date date not null,
  due_date date not null,
  amount_ex_vat numeric(14,2) not null,
  vat_amount numeric(14,2) not null,
  amount_inc_vat numeric(14,2) not null,
  status text not null check (status in ('utkast', 'skickad', 'delbetald', 'betald', 'forfallen', 'bestridd')),
  paid_amount numeric(14,2) not null default 0,
  remaining_amount numeric(14,2) not null,
  notes text,
  archived_at timestamptz,
  voided_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.customer_invoice_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  invoice_id uuid not null references public.customer_invoices (id) on delete cascade,
  amount numeric(14,2) not null,
  paid_at date not null,
  notes text,
  created_at timestamptz not null default now()
);

create table public.supplier_invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  supplier_id uuid not null references public.suppliers (id),
  invoice_number text not null,
  original_amount numeric(14,2) not null,
  remaining_debt numeric(14,2) not null,
  interest numeric(14,2) not null default 0,
  due_date date not null,
  priority text not null check (priority in ('kritisk', 'hog', 'normal', 'lag')),
  installment_amount numeric(14,2) not null default 0,
  next_payment_date date,
  status text not null check (status in ('obeslutad', 'planerad', 'delbetald', 'betald', 'forfallen', 'arkiverad')),
  notes text,
  archived_at timestamptz,
  voided_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.supplier_invoice_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  invoice_id uuid not null references public.supplier_invoices (id) on delete cascade,
  amount numeric(14,2) not null,
  paid_at date not null,
  notes text,
  created_at timestamptz not null default now()
);

create table public.debts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  supplier_invoice_id uuid references public.supplier_invoices (id) on delete set null,
  label text not null,
  remaining_amount numeric(14,2) not null,
  due_date date,
  priority text not null default 'normal',
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  hourly_wage numeric(14,2) not null default 0,
  hours_worked numeric(10,2) not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.payroll_periods (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  label text not null,
  period_start date not null,
  period_end date not null,
  created_at timestamptz not null default now()
);

create table public.work_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  work_date date not null,
  customer_id uuid references public.customers (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  start_time time not null,
  end_time time not null,
  break_minutes integer not null default 0,
  billable_hours numeric(10,2) not null default 0,
  mileage_fee numeric(14,2) not null default 0,
  work_description text not null default '',
  materials text not null default '',
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.recurring_costs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  amount numeric(14,2) not null,
  day_of_month integer not null check (day_of_month between 1 and 28),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.cashflow_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  event_date date not null,
  event_type text not null,
  description text not null,
  amount numeric(14,2) not null,
  weight_cautious numeric(5,3) not null default 1,
  weight_expected numeric(5,3) not null default 1,
  weight_optimistic numeric(5,3) not null default 1,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.tax_reserves (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('moms', 'arbetsgivaravgift', 'personalskatt', 'semester')),
  label text not null,
  amount numeric(14,2) not null,
  reserved_at date not null,
  notes text,
  created_at timestamptz not null default now()
);

create table public.vat_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('utgaende', 'ingaende')),
  entry_date date not null,
  description text not null,
  base_amount numeric(14,2) not null,
  vat_amount numeric(14,2) not null,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  user_name text not null,
  created_at timestamptz not null default now(),
  change_type text not null,
  entity_type text not null,
  entity_id text not null,
  value_before text,
  value_after text
);

create or replace function public.is_org_member(org_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = org_id
      and m.user_id = auth.uid()
  );
$$;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_settings enable row level security;
alter table public.customers enable row level security;
alter table public.suppliers enable row level security;
alter table public.projects enable row level security;
alter table public.customer_invoices enable row level security;
alter table public.customer_invoice_payments enable row level security;
alter table public.supplier_invoices enable row level security;
alter table public.supplier_invoice_payments enable row level security;
alter table public.debts enable row level security;
alter table public.employees enable row level security;
alter table public.payroll_periods enable row level security;
alter table public.work_logs enable row level security;
alter table public.recurring_costs enable row level security;
alter table public.cashflow_events enable row level security;
alter table public.tax_reserves enable row level security;
alter table public.vat_entries enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles_self" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

create policy "orgs_member_select" on public.organizations
  for select using (public.is_org_member(id));

create policy "members_select" on public.organization_members
  for select using (public.is_org_member(organization_id));

create policy "settings_member_all" on public.organization_settings
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "customers_member_all" on public.customers
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "suppliers_member_all" on public.suppliers
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "projects_member_all" on public.projects
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "customer_invoices_member_all" on public.customer_invoices
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "customer_invoice_payments_member_all" on public.customer_invoice_payments
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "supplier_invoices_member_all" on public.supplier_invoices
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "supplier_invoice_payments_member_all" on public.supplier_invoice_payments
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "debts_member_all" on public.debts
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "employees_member_all" on public.employees
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "payroll_periods_member_all" on public.payroll_periods
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "work_logs_member_all" on public.work_logs
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "recurring_costs_member_all" on public.recurring_costs
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "cashflow_events_member_all" on public.cashflow_events
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "tax_reserves_member_all" on public.tax_reserves
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "vat_entries_member_all" on public.vat_entries
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

create policy "audit_logs_member_select" on public.audit_logs
  for select using (public.is_org_member(organization_id));

create policy "audit_logs_member_insert" on public.audit_logs
  for insert with check (public.is_org_member(organization_id));
