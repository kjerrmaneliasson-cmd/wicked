-- Byggkredit / checkkredit på organisationsinställningar

alter table public.organization_settings
  add column if not exists has_credit_facility boolean not null default false,
  add column if not exists credit_limit numeric(14,2) not null default 0,
  add column if not exists credit_available numeric(14,2) not null default 0;
