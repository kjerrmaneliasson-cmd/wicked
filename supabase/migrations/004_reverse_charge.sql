-- Omvänd moms (omvänd skattskyldighet) på kundfakturor — vanligt i bygg B2B.

alter table public.customer_invoices
  add column if not exists reverse_charge boolean not null default false;
