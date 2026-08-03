-- Timpeng per gubbe (exkl. moms) i dagbok + standardpris på anställd.

alter table public.employees
  add column if not exists billable_rate_ex_vat numeric(14,2) not null default 0;

alter table public.work_logs
  add column if not exists employee_id uuid references public.employees (id) on delete set null,
  add column if not exists hourly_rate_ex_vat numeric(14,2) not null default 0,
  add column if not exists materials_cost_ex_vat numeric(14,2) not null default 0;
