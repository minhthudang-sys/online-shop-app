-- Phase 3: orders table for collections/Orders.ts.
-- Run manually in the Supabase Studio SQL Editor BEFORE starting the dev
-- server with the Orders collection registered (same approach as the Phase 2
-- products migration: Payload's dev push is an interactive wizard).
-- Types/index names mirror what Payload/Drizzle generate for products.

-- One transaction: a failure partway (psql -f autocommits each statement
-- otherwise) must not leave orders created without RLS and revokes.
begin;

create type public.enum_orders_status as enum ('paid');

create table public.orders (
  id serial primary key,
  stripe_session_id varchar not null,
  status public.enum_orders_status not null default 'paid',
  product_id varchar not null,
  product_name varchar not null,
  quantity numeric not null,
  amount_total numeric not null,
  currency varchar not null,
  customer_email varchar,
  updated_at timestamp(3) with time zone not null default now(),
  created_at timestamp(3) with time zone not null default now()
);

-- Idempotency key: at most one order per Stripe Checkout Session.
create unique index orders_stripe_session_id_idx on public.orders (stripe_session_id);
create index orders_updated_at_idx on public.orders (updated_at);
create index orders_created_at_idx on public.orders (created_at);

-- Payload's admin tracks open documents per collection here; without this
-- column, opening an order in /admin errors.
alter table public.payload_locked_documents_rels add column orders_id integer;
alter table public.payload_locked_documents_rels
  add constraint payload_locked_documents_rels_orders_fk
  foreign key (orders_id) references public.orders (id) on delete cascade;
create index payload_locked_documents_rels_orders_id_idx
  on public.payload_locked_documents_rels (orders_id);

-- Defence in depth. The Supabase Data API currently exposes only
-- graphql_public, but new public tables inherit full grants for
-- anon/authenticated and the customer emails here must never be reachable
-- with the public anon key even if that setting changes. Payload connects as
-- the table owner, which bypasses RLS, so it is unaffected.
alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
revoke all on sequence public.orders_id_seq from anon, authenticated;

commit;
